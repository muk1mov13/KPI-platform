"""
OXU KPI Platform — KPI Service (Foizli tizim)
Oylik +/- foiz summasi asosida KPI hisoblash.
Normalizatsiya va weight (W1/W2/W3 salmoq) formulalari olib tashlandi.
"""
from __future__ import annotations
import uuid
from datetime import datetime
from typing import Dict

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, delete, or_

from app.models.models import (
    Indicator, IndicatorCategory, IndicatorRecord, KpiResult
)


def _grade(total: float) -> str:
    """Umumiy foiz yig'indisi asosida baho: musbat → Ustama, manfiy → Jarima"""
    if total > 0:
        return "Ustama"
    if total < 0:
        return "Jarima"
    return "Neytral"


async def get_indicators_with_cats(db: AsyncSession) -> tuple[list, dict]:
    """Barcha faol indikatorlar va kategoriyalarni qaytarish"""
    inds = (await db.execute(
        select(Indicator)
        .where(Indicator.is_active == True)
        .order_by(Indicator.category_id, Indicator.sort_order)
    )).scalars().all()

    # is_active NULL yoki True bo'lgan barcha kategoriyalar (NULL filter bug dan himoya)
    cats = (await db.execute(
        select(IndicatorCategory).where(
            or_(IndicatorCategory.is_active == True, IndicatorCategory.is_active.is_(None))
        ).order_by(IndicatorCategory.sort_order)
    )).scalars().all()

    cat_map = {c.id: c for c in cats}
    return inds, cat_map


async def calculate_monthly_kpi(
    db: AsyncSession,
    teacher_id: uuid.UUID,
    year: int,
    month: int,
) -> KpiResult:
    """
    Bir o'qituvchi uchun oylik KPI foizini hisoblash va saqlash.

    Formula (sof arifmetik yig'indi):
      total_pct = Σ(bajarilgan + indikatorlar foizi) − Σ(qilinmagan − indikatorlar foizi)

    Natija cheksiz (−∞ … +∞) bo'lishi mumkin, 0–100 chegarasi yo'q.
    """

    inds, cat_map = await get_indicators_with_cats(db)

    # O'qituvchining ushbu oy uchun barcha yozuvlarini olish
    records_res = await db.execute(
        select(IndicatorRecord).where(
            and_(
                IndicatorRecord.teacher_id == teacher_id,
                IndicatorRecord.year == year,
                IndicatorRecord.month == month,
            )
        )
    )
    records = {r.indicator_id: r for r in records_res.scalars().all()}

    # ── TOTAL: kategoriyadan qat'iy nazar barcha recordlardan to'g'ridan-to'g'ri ──
    # score = +N (plus bajariilgan) yoki -N (minus bajarilgan) yoki 0
    total = round(sum(float(r.score) for r in records.values()), 2)
    grade = _grade(total)

    # ── Kategoriya bo'yicha yig'indilar (monitoring/details uchun) ──
    cat_total: Dict[int, float] = {}
    cat_max:   Dict[int, float] = {}
    cat_min:   Dict[int, float] = {}

    for ind in inds:
        cat_id = ind.category_id
        cat_total.setdefault(cat_id, 0.0)
        cat_max.setdefault(cat_id, 0.0)
        cat_min.setdefault(cat_id, 0.0)

        if ind.id in records:
            cat_total[cat_id] += float(records[ind.id].score)

        if ind.sign == '+':
            cat_max[cat_id] += float(ind.base_score)
        else:
            cat_min[cat_id] -= float(ind.base_score)

    w_scores: Dict[str, float] = {}
    cat_details = []
    for cat in cat_map.values():
        total_pct = round(cat_total.get(cat.id, 0.0), 2)
        max_pct   = round(cat_max.get(cat.id, 0.0), 2)
        min_pct   = round(cat_min.get(cat.id, 0.0), 2)
        w_scores[cat.code] = total_pct
        cat_details.append({
            "cat_id":    cat.id,
            "cat_name":  cat.name,
            "cat_code":  cat.code,
            "total_pct": total_pct,
            "max_pct":   max_pct,
            "min_pct":   min_pct,
        })

    # Barcha kategoriyalar bo'yicha umumiy maksimal va minimal foiz
    max_possible = round(sum(cat_max.values()), 2)    # barcha + indikatorlar yig'indisi
    min_possible = round(sum(cat_min.values()), 2)    # barcha - indikatorlar yig'indisi (manfiy)

    # Eski natijani o'chirish (upsert)
    await db.execute(
        delete(KpiResult).where(
            and_(
                KpiResult.teacher_id == teacher_id,
                KpiResult.year == year,
                KpiResult.month == month,
            )
        )
    )

    result = KpiResult(
        id=uuid.uuid4(),
        teacher_id=teacher_id,
        year=year,
        month=month,
        w1_score=w_scores.get("W1", 0),
        w2_score=w_scores.get("W2", 0),
        w3_score=w_scores.get("W3", 0),
        w4_score=0,
        total_score=total,
        grade=grade,
        details={
            "categories": cat_details,
            "max_possible": max_possible,   # o'qituvchi olishi mumkin bo'lgan eng yuqori foiz
            "min_possible": min_possible,   # maksimal jarima chegarasi (manfiy qiymat)
        },
        calculated_at=datetime.utcnow(),
    )
    db.add(result)
    await db.flush()
    return result


async def bulk_upsert_records(
    db: AsyncSession,
    year: int,
    month: int,
    records_data: list,   # List[{teacher_id, indicator_id, is_done, note}]
    created_by: uuid.UUID,
) -> int:
    """Bir nechta yozuvni bir vaqtda saqlash va KPI qayta hisoblash"""

    indicators = {i.id: i for i in (await db.execute(
        select(Indicator).where(Indicator.is_active == True)
    )).scalars().all()}

    affected_teachers = set()

    for item in records_data:
        t_id    = item["teacher_id"]
        ind_id  = item["indicator_id"]
        is_done = item["is_done"]
        note    = item.get("note")

        ind = indicators.get(ind_id)
        if not ind:
            continue

        # W2_MAQOLA faqat articles.py orqali yoziladi (AI avto-hisob) — matrix forma uni o'zgartira olmaydi
        if ind.code == 'W2_MAQOLA':
            continue

        # Foiz hisoblash: + indikator → +N, − indikator → −N, bajarilmagan → 0
        if ind.sign == '+':
            score = ind.base_score if is_done else 0
        else:
            score = -ind.base_score if is_done else 0

        existing = (await db.execute(
            select(IndicatorRecord).where(
                and_(
                    IndicatorRecord.teacher_id == t_id,
                    IndicatorRecord.indicator_id == ind_id,
                    IndicatorRecord.year == year,
                    IndicatorRecord.month == month,
                )
            )
        )).scalar_one_or_none()

        if existing:
            existing.is_done = is_done
            existing.score   = score
            existing.note    = note
        else:
            rec = IndicatorRecord(
                id=uuid.uuid4(),
                teacher_id=t_id,
                indicator_id=ind_id,
                year=year,
                month=month,
                is_done=is_done,
                score=score,
                note=note,
                created_by=created_by,
            )
            db.add(rec)

        affected_teachers.add(t_id)

    await db.flush()

    # KPI ni qayta hisoblash (yangi foiz formula bilan)
    for t_id in affected_teachers:
        await calculate_monthly_kpi(db, t_id, year, month)

    return len(records_data)
