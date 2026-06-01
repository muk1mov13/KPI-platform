"""KPI API — hisoblash, natijalar"""
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from app.db.session import get_db
from app.models.models import KpiResult, Teacher, User, Department, IndicatorRecord, Indicator
from app.schemas.schemas import RecordBulkIn, KpiCalcIn
from app.core.dependencies import get_current_active_user, require_rahbar
from app.services.kpi_service import calculate_monthly_kpi, bulk_upsert_records

router = APIRouter(tags=["KPI"])


@router.get("/kpi/results")
async def get_results(
    year: int = Query(...),
    month: int = Query(...),
    department_id: Optional[int] = Query(None),
    teacher_type: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    q = select(KpiResult, Teacher, User, Department).join(
        Teacher, KpiResult.teacher_id == Teacher.id
    ).join(User, Teacher.user_id == User.id).outerjoin(
        Department, Teacher.department_id == Department.id
    ).where(and_(KpiResult.year == year, KpiResult.month == month))

    if department_id:
        q = q.where(Teacher.department_id == department_id)
    if teacher_type:
        q = q.where(Teacher.teacher_type == teacher_type)

    rows = (await db.execute(q.order_by(KpiResult.total_score.desc()))).all()

    return {"success": True, "data": [
        {
            "id": str(r.KpiResult.id),
            "teacher_id": str(r.KpiResult.teacher_id),
            "full_name": r.User.full_name if r.User else None,
            "department_name": r.Department.name if r.Department else None,
            "teacher_type": str(r.Teacher.teacher_type),
            "year": r.KpiResult.year,
            "month": r.KpiResult.month,
            "w1_score": float(r.KpiResult.w1_score),
            "w2_score": float(r.KpiResult.w2_score),
            "w3_score": float(r.KpiResult.w3_score),
            "total_score": float(r.KpiResult.total_score),
            "grade": r.KpiResult.grade,
            "details": r.KpiResult.details,
        }
        for r in rows
    ]}


@router.get("/kpi/my-result")
async def my_result(
    year: int = Query(...),
    month: int = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """O'qituvchi o'z KPI natijasini ko'rishi"""
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        return {"success": False, "detail": "Profil topilmadi"}

    result = (await db.execute(
        select(KpiResult).where(
            and_(
                KpiResult.teacher_id == teacher.id,
                KpiResult.year == year,
                KpiResult.month == month,
            )
        )
    )).scalar_one_or_none()

    if not result:
        return {"success": True, "data": None}

    # Indikator yozuvlar
    records = (await db.execute(
        select(IndicatorRecord, Indicator)
        .join(Indicator, IndicatorRecord.indicator_id == Indicator.id)
        .where(
            and_(
                IndicatorRecord.teacher_id == teacher.id,
                IndicatorRecord.year == year,
                IndicatorRecord.month == month,
            )
        )
    )).all()

    indicator_details = [
        {
            "indicator_id": r.Indicator.id,
            "indicator_name": r.Indicator.name,
            "sign": r.Indicator.sign,
            "base_score": r.Indicator.base_score,
            "is_done": r.IndicatorRecord.is_done,
            "score": r.IndicatorRecord.score,
        }
        for r in records
    ]

    return {"success": True, "data": {
        "year": result.year, "month": result.month,
        "w1_score": float(result.w1_score),
        "w2_score": float(result.w2_score),
        "w3_score": float(result.w3_score),
        "total_score": float(result.total_score),
        "grade": result.grade,
        "details": result.details,
        "indicators": indicator_details,
    }}


@router.get("/kpi/my-history")
async def my_history(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        return {"success": False, "data": []}

    results = (await db.execute(
        select(KpiResult)
        .where(KpiResult.teacher_id == teacher.id)
        .order_by(KpiResult.year, KpiResult.month)
    )).scalars().all()

    return {"success": True, "data": [
        {
            "year": r.year, "month": r.month,
            "total_score": float(r.total_score),
            "grade": r.grade,
            "w1": float(r.w1_score), "w2": float(r.w2_score),
            "w3": float(r.w3_score),
        }
        for r in results
    ]}


@router.post("/kpi/calculate")
async def calculate(
    body: KpiCalcIn,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    result = await calculate_monthly_kpi(db, body.teacher_id, body.year, body.month)
    await db.commit()
    return {"success": True, "data": {
        "total_score": float(result.total_score), "grade": result.grade
    }}


@router.get("/kpi/bonus-status")
async def bonus_status(
    year: int = Query(...),
    month: int = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """O'qituvchi uchun joriy oy indikatorlar holati (Bonus sahifasi)"""
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        return {"success": False, "data": []}

    inds = (await db.execute(
        select(Indicator).where(Indicator.is_active == True)
        .order_by(Indicator.category_id, Indicator.sort_order)
    )).scalars().all()

    records = {r.indicator_id: r for r in (await db.execute(
        select(IndicatorRecord).where(
            and_(
                IndicatorRecord.teacher_id == teacher.id,
                IndicatorRecord.year == year,
                IndicatorRecord.month == month,
            )
        )
    )).scalars().all()}

    from app.models.models import IndicatorCategory
    cats = {c.id: c for c in (await db.execute(select(IndicatorCategory))).scalars().all()}

    total_score = 0
    items = []
    for ind in inds:
        rec = records.get(ind.id)
        score = rec.score if rec else None
        is_done = rec.is_done if rec else None
        if score:
            total_score += score
        items.append({
            "indicator_id": ind.id,
            "name": ind.name,
            "code": ind.code,
            "sign": ind.sign,
            "base_score": ind.base_score,
            "category_id": ind.category_id,
            "category_name": cats.get(ind.category_id, {}).name if ind.category_id in cats else None,
            "is_done": is_done,
            "score": score,
            "has_record": rec is not None,
        })

    return {"success": True, "data": {"indicators": items, "total_score": total_score}}
