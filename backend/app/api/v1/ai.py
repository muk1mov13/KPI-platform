"""AI API — Gemini bilan kuchaytirilgan reyting, bashorat va tahlil"""
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from app.db.session import get_db
from app.models.models import KpiResult, Teacher, User, Department, Indicator, IndicatorRecord
from app.core.dependencies import get_current_active_user
from app.services.ai_service import (
    analyze_teacher_ai, analyze_department_ai, generate_monitoring_insight
)

router = APIRouter(tags=["AI"])

MONTH_NAMES = ["", "Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun",
               "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"]


def _linear_forecast(scores: list, months_ahead: int = 1) -> int:
    """Chiziqli regressiya bilan bashorat — butun son qaytaradi (KPI har doim butun son)"""
    if len(scores) < 2:
        return int(round(float(scores[-1]))) if scores else 0
    try:
        import numpy as np
        x = np.arange(len(scores))
        y = np.array([float(s) for s in scores])
        coeffs = np.polyfit(x, y, 1)
        pred = float(np.polyval(coeffs, len(scores) + months_ahead - 1))
        return int(round(pred))
    except ImportError:
        n = len(scores)
        slope = (float(scores[-1]) - float(scores[0])) / max(n - 1, 1)
        return int(round(float(scores[-1]) + slope * months_ahead))


def _grade(score: float) -> str:
    if score > 0:  return "Ustama"
    if score < 0:  return "Jarima"
    return "Neytral"


# ─────────────────────────────────────────────────────────────────────────────
@router.get("/ai/teacher-analysis")
async def teacher_analysis(
    teacher_id: str = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Bir o'qituvchi uchun to'liq AI (Gemini) tahlil"""
    import uuid
    try:
        t_uuid = uuid.UUID(teacher_id)
    except Exception:
        return {"success": False, "data": None}

    teacher = await db.get(Teacher, t_uuid)
    if not teacher:
        return {"success": False, "detail": "Topilmadi"}

    user = await db.get(User, teacher.user_id) if teacher else None
    dept = await db.get(Department, teacher.department_id) if teacher.department_id else None

    # Barcha natijalar
    results = (await db.execute(
        select(KpiResult).where(KpiResult.teacher_id == t_uuid)
        .order_by(KpiResult.year, KpiResult.month)
    )).scalars().all()

    # KPI foizlari har doim butun son — int ga o'tkazamiz
    scores = [int(round(float(r.total_score))) for r in results if r.total_score is not None]
    if not scores:
        return {"success": True, "data": {
            "teacher_name": user.full_name if user else None,
            "message": "Hali KPI natijalari mavjud emas",
        }}

    # Trend va bashorat
    if len(scores) >= 2:
        diff = scores[-1] - scores[-2]
        trend = "up" if diff > 3 else "down" if diff < -3 else "stable"
    else:
        trend = "stable"

    forecast_1m = _linear_forecast(scores, 1)
    forecast_3m = _linear_forecast(scores, 3)

    # Kuchli/zaif tomonlar (W1/W2/W3 foizlar asosida)
    latest = results[-1] if results else None
    strengths, weaknesses = [], []
    if latest:
        cat_data = {
            "O'quv-uslubiy (W1)":  int(round(float(latest.w1_score or 0))),
            "Ilmiy-tadqiqot (W2)": int(round(float(latest.w2_score or 0))),
            "Ustoz-shogird (W3)":  int(round(float(latest.w3_score or 0))),
        }
        for name, val in cat_data.items():
            (strengths if val > 0 else weaknesses).append(f"{name}: {val:+d}%")

    # Gemini AI tahlil
    history = [{"year": r.year, "month": r.month,
                 "score": int(round(float(r.total_score))), "grade": r.grade}
                for r in results]
    ai_analysis = await analyze_teacher_ai(
        teacher_name=user.full_name if user else "Noma'lum",
        department=dept.name if dept else None,
        history=history,
        latest_score=scores[-1],
        strengths=strengths,
        weaknesses=weaknesses,
    )

    return {"success": True, "data": {
        "teacher_id": teacher_id,
        "teacher_name": user.full_name if user else None,
        "department": dept.name if dept else None,
        "history": history,
        "latest_score": scores[-1],
        "latest_grade": _grade(scores[-1]),
        "avg_score": int(round(sum(scores) / len(scores))),
        "trend": trend,
        "forecast_next_month": forecast_1m,
        "forecast_next_quarter": forecast_3m,
        "forecast_grade": _grade(forecast_1m),
        "strengths": strengths,
        "weaknesses": weaknesses,
        "ai_analysis": ai_analysis,            # ← Gemini tahlil
    }}


# ─────────────────────────────────────────────────────────────────────────────
@router.get("/ai/department-ranking")
async def dept_ranking(
    year: int = Query(...),
    month: int = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Kafedralar reytingi va Gemini AI tahlil"""
    depts = (await db.execute(select(Department).order_by(Department.name))).scalars().all()
    ranking = []

    for dept in depts:
        teachers = (await db.execute(
            select(Teacher).where(Teacher.department_id == dept.id)
        )).scalars().all()
        t_ids = [t.id for t in teachers]
        if not t_ids:
            continue

        results = (await db.execute(
            select(KpiResult).where(
                and_(KpiResult.teacher_id.in_(t_ids),
                     KpiResult.year == year, KpiResult.month == month)
            )
        )).scalars().all()
        if not results:
            continue

        avg = round(sum(float(r.total_score) for r in results) / len(results), 2)

        prev_m, prev_y = (month - 1, year) if month > 1 else (12, year - 1)
        prev_results = (await db.execute(
            select(KpiResult).where(
                and_(KpiResult.teacher_id.in_(t_ids),
                     KpiResult.year == prev_y, KpiResult.month == prev_m)
            )
        )).scalars().all()

        trend = "stable"
        if prev_results:
            prev_avg = sum(float(r.total_score) for r in prev_results) / len(prev_results)
            diff = avg - prev_avg
            trend = "up" if diff > 2 else "down" if diff < -2 else "stable"

        ranking.append({
            "dept_id": dept.id, "dept_name": dept.name,
            "teacher_count": len(teachers), "avg_score": avg,
            "grade": _grade(avg), "trend": trend, "result_count": len(results),
        })

    ranking.sort(key=lambda x: x["avg_score"], reverse=True)
    for i, d in enumerate(ranking):
        d["rank"] = i + 1

    # Gemini AI umumiy tahlil
    ai_advice = await analyze_department_ai(ranking, year, month)

    return {"success": True, "data": {
        "year": year, "month": month,
        "ranking": ranking,
        "ai_advice": ai_advice,          # ← Gemini tahlil
    }}


# ─────────────────────────────────────────────────────────────────────────────
@router.get("/ai/forecast-all")
async def forecast_all(
    department_id: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Barcha o'qituvchilar uchun keyingi oy Gemini bashorati"""
    q = select(Teacher)
    if department_id:
        q = q.where(Teacher.department_id == department_id)
    teachers = (await db.execute(q)).scalars().all()

    result = []
    for teacher in teachers:
        user = await db.get(User, teacher.user_id)
        results = (await db.execute(
            select(KpiResult).where(KpiResult.teacher_id == teacher.id)
            .order_by(KpiResult.year, KpiResult.month).limit(12)
        )).scalars().all()

        scores = [float(r.total_score) for r in results if r.total_score is not None]
        if not scores:
            continue

        forecast = _linear_forecast(scores, 1)
        current  = int(round(float(scores[-1])))
        change   = forecast - current

        result.append({
            "teacher_id": str(teacher.id),
            "full_name": user.full_name if user else None,
            "current_score":  current,
            "forecast_score": forecast,
            "change":         change,
            "change_direction": "up" if change > 1 else "down" if change < -1 else "stable",
            "forecast_grade": _grade(forecast),
        })

    result.sort(key=lambda x: x["forecast_score"], reverse=True)
    return {"success": True, "data": result}


# ─────────────────────────────────────────────────────────────────────────────
@router.post("/ai/analyze-article-text")
async def analyze_article_text(
    title: str,
    url: str = "",
    content: str = "",
    current_user=Depends(get_current_active_user),
):
    """Maqolani Gemini orqali tahlil qilish (API orqali chaqirish uchun)"""
    from app.services.ai_service import analyze_article
    result = await analyze_article(title=title, content=content, url=url)
    return {"success": True, "data": result}
