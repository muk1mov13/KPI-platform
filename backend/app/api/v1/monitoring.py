"""Monitoring API — Grafik ma'lumotlar (line chart)"""
import asyncio
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from app.db.session import get_db
from app.models.models import (
    Department, Teacher, Indicator, IndicatorCategory,
    IndicatorRecord, KpiResult, User
)
from app.core.dependencies import get_current_active_user, require_rahbar
from app.services.ai_service import (
    generate_dept_indicator_advice,
    generate_teacher_monitoring_advice,
    generate_monitoring_insight,
)

router = APIRouter(tags=["Monitoring"])

MONTH_NAMES = ["", "Yan", "Fev", "Mar", "Apr", "May", "Iyun",
               "Iyul", "Avg", "Sen", "Okt", "Noy", "Dek"]


# ─── ADMIN: Kafedra kesimida monitoring ──────────────────────────────────────

@router.get("/monitoring/departments")
async def monitoring_by_dept(
    indicator_id: int = Query(...),
    year: int = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """Har bir kafedra uchun oylik o'rtacha foiz (line chart)"""
    ind = await db.get(Indicator, indicator_id)
    if not ind:
        return {"success": False, "detail": "Indikator topilmadi"}

    depts = (await db.execute(select(Department).order_by(Department.name))).scalars().all()
    months = list(range(1, 13))

    series = []
    for dept in depts:
        teachers = (await db.execute(
            select(Teacher).where(Teacher.department_id == dept.id)
        )).scalars().all()
        t_ids = [t.id for t in teachers]
        if not t_ids:
            continue

        data = []
        for month in months:
            recs = (await db.execute(
                select(IndicatorRecord).where(
                    and_(
                        IndicatorRecord.teacher_id.in_(t_ids),
                        IndicatorRecord.indicator_id == indicator_id,
                        IndicatorRecord.year == year,
                        IndicatorRecord.month == month,
                    )
                )
            )).scalars().all()

            if recs:
                avg = sum(r.score for r in recs) / len(recs)
                pct = round((avg / ind.base_score) * 100, 1) if ind.base_score else 0
            else:
                pct = None
            data.append({"month": month, "label": MONTH_NAMES[month], "value": pct})

        series.append({"name": dept.name, "dept_id": dept.id, "data": data})

    # ── AI tavsiya: Gemini (parallel) ─────────────────────────────────────────
    # Har bir kafedra uchun so'nggi mavjud qiymatni yig'amiz
    dept_last_vals = []
    for s in series:
        vals = [d["value"] for d in s["data"] if d["value"] is not None]
        if vals:
            dept_last_vals.append({"name": s["name"], "last_value": vals[-1]})

    # Barcha kafedralar o'rtachasi (oylik) — indicator trend uchun
    monthly_avg: list[float] = []
    for m_idx in range(12):
        all_vals = [
            s["data"][m_idx]["value"]
            for s in series
            if s["data"][m_idx]["value"] is not None
        ]
        if all_vals:
            monthly_avg.append(round(sum(all_vals) / len(all_vals), 1))

    # B: ikkala AI chaqiruvini parallel ishlatish (latency pasayadi)
    ai_advice, indicator_insight = await asyncio.gather(
        generate_dept_indicator_advice(ind.name, dept_last_vals),
        generate_monitoring_insight(ind.name, monthly_avg, "%"),
    )

    return {"success": True, "data": {
        "indicator": {"id": ind.id, "name": ind.name, "sign": ind.sign},
        "year": year,
        "series": series,
        "ai_advice": ai_advice,
        "indicator_insight": indicator_insight,   # ← yangi: oylik umumiy trend
    }}


@router.get("/monitoring/all-indicators")
async def monitoring_all_indicators(
    year: int = Query(...),
    department_id: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """Barcha indikatorlar bo'yicha foiz (pie/bar chart uchun)"""
    inds = (await db.execute(
        select(Indicator).where(Indicator.is_active == True)
        .order_by(Indicator.category_id, Indicator.sort_order)
    )).scalars().all()

    q = select(Teacher)
    if department_id:
        q = q.where(Teacher.department_id == department_id)
    teachers = (await db.execute(q)).scalars().all()
    t_ids = [t.id for t in teachers]

    result = []
    for ind in inds:
        recs = (await db.execute(
            select(IndicatorRecord).where(
                and_(
                    IndicatorRecord.teacher_id.in_(t_ids) if t_ids else False,
                    IndicatorRecord.indicator_id == ind.id,
                    IndicatorRecord.year == year,
                )
            )
        )).scalars().all() if t_ids else []

        done  = sum(1 for r in recs if r.is_done)
        total = len(recs)
        pct   = round(done / total * 100, 1) if total else 0

        result.append({
            "indicator_id": ind.id,
            "name":         ind.name,
            "sign":         ind.sign,
            "base_score":   ind.base_score,
            "done_count":   done,
            "total_count":  total,
            "percent":      pct,
        })

    return {"success": True, "data": result}


# ─── KAFEDRA: O'qituvchi kesimida monitoring ─────────────────────────────────

@router.get("/monitoring/teacher")
async def monitoring_by_teacher(
    teacher_id: str = Query(...),
    year: int = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Bitta o'qituvchi uchun oylik KPI dinamikasi"""
    import uuid as _uuid
    try:
        t_uuid = _uuid.UUID(teacher_id)
    except Exception:
        return {"success": False, "detail": "UUID noto'g'ri"}

    teacher = await db.get(Teacher, t_uuid)
    if not teacher:
        return {"success": False, "detail": "Topilmadi"}

    user = await db.get(User, teacher.user_id)

    results = (await db.execute(
        select(KpiResult).where(
            and_(KpiResult.teacher_id == t_uuid, KpiResult.year == year)
        ).order_by(KpiResult.month)
    )).scalars().all()

    monthly = [{"month": r.month, "label": MONTH_NAMES[r.month],
                "total": float(r.total_score), "grade": r.grade,
                "w1": float(r.w1_score), "w2": float(r.w2_score),
                "w3": float(r.w3_score), "w4": float(r.w4_score)}
               for r in results]

    scores = [float(r.total_score) for r in results]
    # A: Gemini AI tavsiya
    ai_advice = await generate_teacher_monitoring_advice(
        name=user.full_name if user else "Noma'lum",
        scores=scores,
    )

    return {"success": True, "data": {
        "teacher_id": teacher_id,
        "full_name":  user.full_name if user else None,
        "year":       year,
        "monthly":    monthly,
        "ai_advice":  ai_advice,
    }}


@router.get("/monitoring/my")
async def monitoring_my(
    year: int = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """O'qituvchi o'z monitoring ma'lumotlari"""
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        return {"success": True, "data": {"monthly": [], "ai_advice": ""}}

    results = (await db.execute(
        select(KpiResult).where(
            and_(KpiResult.teacher_id == teacher.id, KpiResult.year == year)
        ).order_by(KpiResult.month)
    )).scalars().all()

    # Indikator kesimida ham qaytarish
    inds = (await db.execute(
        select(Indicator).where(Indicator.is_active == True)
    )).scalars().all()

    ind_trends = []
    for ind in inds:
        recs = (await db.execute(
            select(IndicatorRecord).where(
                and_(
                    IndicatorRecord.teacher_id == teacher.id,
                    IndicatorRecord.indicator_id == ind.id,
                    IndicatorRecord.year == year,
                )
            ).order_by(IndicatorRecord.month)
        )).scalars().all()

        if recs:
            ind_trends.append({
                "indicator_id": ind.id,
                "name":         ind.name,
                "sign":         ind.sign,
                "monthly": [{"month": r.month, "score": r.score, "is_done": r.is_done}
                            for r in recs],
            })

    scores = [float(r.total_score) for r in results]
    # A: Gemini AI tavsiya
    ai_advice = await generate_teacher_monitoring_advice(
        name=current_user.full_name,
        scores=scores,
    )

    return {"success": True, "data": {
        "monthly": [{"month": r.month, "label": MONTH_NAMES[r.month],
                     "total": float(r.total_score), "grade": r.grade}
                    for r in results],
        "indicator_trends": ind_trends,
        "ai_advice":        ai_advice,
    }}
