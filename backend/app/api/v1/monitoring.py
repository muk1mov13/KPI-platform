"""Monitoring API — Grafik ma'lumotlar (line chart)"""
from typing import Optional, List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from app.db.session import get_db
from app.models.models import (
    Department, Teacher, Indicator, IndicatorCategory,
    IndicatorRecord, KpiResult, User
)
from app.core.dependencies import get_current_active_user, require_rahbar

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

    # AI tavsiya
    ai_advice = _gen_dept_advice(series, ind.name)

    return {"success": True, "data": {
        "indicator": {"id": ind.id, "name": ind.name, "sign": ind.sign},
        "year": year,
        "series": series,
        "ai_advice": ai_advice,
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

        done = sum(1 for r in recs if r.is_done)
        total = len(recs)
        pct = round(done / total * 100, 1) if total else 0

        result.append({
            "indicator_id": ind.id,
            "name": ind.name,
            "sign": ind.sign,
            "done_count": done,
            "total_count": total,
            "percent": pct,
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

    scores = [r.total_score for r in results]
    ai_advice = _gen_teacher_advice(scores, user.full_name if user else "")

    return {"success": True, "data": {
        "teacher_id": teacher_id,
        "full_name": user.full_name if user else None,
        "year": year,
        "monthly": monthly,
        "ai_advice": ai_advice,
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

    # Indikator kesimda ham qaytarish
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
                "name": ind.name,
                "sign": ind.sign,
                "monthly": [{"month": r.month, "score": r.score, "is_done": r.is_done} for r in recs]
            })

    scores = [float(r.total_score) for r in results]
    ai_advice = _gen_teacher_advice(scores, current_user.full_name)

    return {"success": True, "data": {
        "monthly": [{"month": r.month, "label": MONTH_NAMES[r.month],
                     "total": float(r.total_score), "grade": r.grade} for r in results],
        "indicator_trends": ind_trends,
        "ai_advice": ai_advice,
    }}


# ─── AI Tavsiyalar ────────────────────────────────────────────────────────────

def _gen_dept_advice(series: list, ind_name: str) -> str:
    if not series:
        return "Ma'lumot yo'q."
    # Eng past kafedra
    last_vals = []
    for s in series:
        vals = [d["value"] for d in s["data"] if d["value"] is not None]
        if vals:
            last_vals.append((s["name"], vals[-1]))
    if not last_vals:
        return "Hali ma'lumotlar to'ldirilmagan."
    last_vals.sort(key=lambda x: x[1])
    worst = last_vals[0]
    best  = last_vals[-1]
    return (
        f"📊 '{ind_name}' bo'yicha tahlil:\n"
        f"• Eng yuqori natija: {best[0]} ({best[1]:.0f}%)\n"
        f"• Eng past natija: {worst[0]} ({worst[1]:.0f}%) — bu kafedra e'tiborni talab qiladi.\n"
        f"• Tavsiya: {worst[0]} kafedrasi o'qituvchilariga qo'shimcha treninglar va nazorat zarur."
    )


def _gen_teacher_advice(scores: list, name: str) -> str:
    if not scores:
        return "Hali natijalar mavjud emas."
    avg = sum(scores) / len(scores)
    trend = ""
    if len(scores) >= 2:
        diff = float(scores[-1]) - float(scores[-2])
        trend = (f"📈 So'nggi oyda foiz {'+' if diff > 0 else ''}{diff:.1f}% ga o'zgardi. "
                 f"{'Ijobiy dinamika!' if diff > 0 else 'E\'tibor talab qiladi.'}")

    # Bashorat (linear) — unbounded, 0-100 chegarasi yo'q
    forecast = ""
    if len(scores) >= 3:
        try:
            import numpy as np
            x = np.arange(len(scores))
            y = np.array([float(s) for s in scores])
            coeffs = np.polyfit(x, y, 1)
            next_val = round(float(np.polyval(coeffs, len(scores))), 1)
            forecast = f"🔮 Keyingi oy bashorati: taxminan {next_val:+.1f}%."
        except ImportError:
            n = len(scores)
            slope = (float(scores[-1]) - float(scores[0])) / max(n - 1, 1)
            next_val = round(float(scores[-1]) + slope, 1)
            forecast = f"🔮 Keyingi oy bashorati: taxminan {next_val:+.1f}%."

    advice = "✅ Ustama natija! Davom eting." if avg > 20 else \
             "⚠️ Musbat natija. Zaif indikatorlarga e'tibor bering." if avg > 0 else \
             "❗ Jarima zonasi. Darhol chora ko'rish zarur."

    return f"{trend}\n{forecast}\n{advice}".strip()
