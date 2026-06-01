"""Reports API — Hisobot va Export"""
import io
from typing import Optional
from datetime import datetime
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func

from app.db.session import get_db
from app.models.models import (
    KpiResult, Teacher, User, Department,
    Indicator, IndicatorCategory, IndicatorRecord
)
from app.core.dependencies import require_admin, require_rahbar

router = APIRouter(tags=["Reports"])


@router.get("/reports/summary")
async def summary_report(
    year: int = Query(...),
    month: int = Query(...),
    department_id: Optional[int] = Query(None),
    teacher_type: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """Kafedralar va indikatorlar bo'yicha umumiy hisobot"""
    depts = (await db.execute(select(Department).order_by(Department.name))).scalars().all()
    inds = (await db.execute(
        select(Indicator).where(Indicator.is_active == True)
        .order_by(Indicator.category_id, Indicator.sort_order)
    )).scalars().all()

    dept_summary = []
    for dept in depts:
        if department_id and dept.id != department_id:
            continue
        teachers = (await db.execute(
            select(Teacher).where(Teacher.department_id == dept.id)
        )).scalars().all()

        if teacher_type:
            teachers = [t for t in teachers if str(t.teacher_type) == teacher_type]

        t_ids = [t.id for t in teachers]
        if not t_ids:
            continue

        results = (await db.execute(
            select(KpiResult).where(
                and_(
                    KpiResult.teacher_id.in_(t_ids),
                    KpiResult.year == year,
                    KpiResult.month == month,
                )
            )
        )).scalars().all()

        avg_score = round(sum(float(r.total_score) for r in results) / len(results), 2) if results else 0
        grade_counts = {"Ustama": 0, "Neytral": 0, "Jarima": 0}
        for r in results:
            if r.grade in grade_counts:
                grade_counts[r.grade] += 1
            elif float(r.total_score or 0) > 0:
                grade_counts["Ustama"] += 1
            elif float(r.total_score or 0) < 0:
                grade_counts["Jarima"] += 1
            else:
                grade_counts["Neytral"] += 1

        # Indikatorlar bo'yicha foizlar
        ind_stats = []
        for ind in inds:
            recs = (await db.execute(
                select(IndicatorRecord).where(
                    and_(
                        IndicatorRecord.teacher_id.in_(t_ids),
                        IndicatorRecord.indicator_id == ind.id,
                        IndicatorRecord.year == year,
                        IndicatorRecord.month == month,
                    )
                )
            )).scalars().all()

            done = sum(1 for r in recs if r.is_done)
            total = len(recs)
            ind_stats.append({
                "indicator_id": ind.id,
                "name": ind.name,
                "sign": ind.sign,
                "done_count": done,
                "total_count": total,
                "percent": round(done / total * 100, 1) if total else 0,
            })

        dept_summary.append({
            "dept_id": dept.id,
            "dept_name": dept.name,
            "teacher_count": len(teachers),
            "avg_score": avg_score,
            "grade_counts": grade_counts,
            "indicator_stats": ind_stats,
        })

    return {"success": True, "data": {
        "year": year, "month": month,
        "departments": dept_summary,
        "total_teachers": sum(d["teacher_count"] for d in dept_summary),
        "overall_avg": round(
            sum(d["avg_score"] * d["teacher_count"] for d in dept_summary) /
            max(sum(d["teacher_count"] for d in dept_summary), 1), 2
        ),
    }}


@router.get("/reports/teacher-detail")
async def teacher_detail_report(
    year: int = Query(...),
    month: int = Query(...),
    department_id: Optional[int] = Query(None),
    teacher_type: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """O'qituvchi kesimida har bir indikator bo'yicha ma'lumot"""
    inds = (await db.execute(
        select(Indicator).where(Indicator.is_active == True)
        .order_by(Indicator.category_id, Indicator.sort_order)
    )).scalars().all()

    q = select(Teacher, User).join(User, Teacher.user_id == User.id)
    if department_id:
        q = q.where(Teacher.department_id == department_id)
    if teacher_type:
        q = q.where(Teacher.teacher_type == teacher_type)

    rows = (await db.execute(q.order_by(User.full_name))).all()

    data = []
    for teacher, user in rows:
        dept = await db.get(Department, teacher.department_id) if teacher.department_id else None
        kpi = (await db.execute(
            select(KpiResult).where(
                and_(
                    KpiResult.teacher_id == teacher.id,
                    KpiResult.year == year, KpiResult.month == month,
                )
            )
        )).scalar_one_or_none()

        records = {r.indicator_id: r for r in (await db.execute(
            select(IndicatorRecord).where(
                and_(
                    IndicatorRecord.teacher_id == teacher.id,
                    IndicatorRecord.year == year, IndicatorRecord.month == month,
                )
            )
        )).scalars().all()}

        ind_values = {}
        for ind in inds:
            rec = records.get(ind.id)
            ind_values[ind.code] = {
                "is_done": rec.is_done if rec else None,
                "score": rec.score if rec else None,
            }

        data.append({
            "teacher_id": str(teacher.id),
            "full_name": user.full_name,
            "dept_name": dept.name if dept else None,
            "teacher_type": str(teacher.teacher_type),
            "total_score": float(kpi.total_score) if kpi else 0,
            "grade": kpi.grade if kpi else None,
            "indicators": ind_values,
        })

    return {"success": True, "data": {
        "year": year, "month": month,
        "indicators": [{"id": i.id, "code": i.code, "name": i.name, "sign": i.sign} for i in inds],
        "teachers": data,
    }}


@router.get("/reports/export-xlsx")
async def export_xlsx(
    year: int = Query(...),
    month: int = Query(...),
    department_id: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """XLSX formatda export"""
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment
    except ImportError:
        return {"success": False, "detail": "openpyxl kutubxonasi o'rnatilmagan"}

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = f"{year}-{month:02d} KPI"

    inds = (await db.execute(
        select(Indicator).where(Indicator.is_active == True).order_by(Indicator.sort_order)
    )).scalars().all()

    # Header
    headers = ["F.I.O", "Kafedra", "Tur", "Jami foiz (%)", "Baho"] + [i.name for i in inds]
    for col, h in enumerate(headers, 1):
        cell = ws.cell(row=1, column=col, value=h)
        cell.font = Font(bold=True)
        cell.fill = PatternFill("solid", fgColor="366092")
        cell.font = Font(bold=True, color="FFFFFF")

    q = select(Teacher, User).join(User, Teacher.user_id == User.id)
    if department_id:
        q = q.where(Teacher.department_id == department_id)
    rows = (await db.execute(q.order_by(User.full_name))).all()

    for row_i, (teacher, user) in enumerate(rows, 2):
        dept = await db.get(Department, teacher.department_id) if teacher.department_id else None
        kpi = (await db.execute(
            select(KpiResult).where(
                and_(KpiResult.teacher_id == teacher.id, KpiResult.year == year, KpiResult.month == month)
            )
        )).scalar_one_or_none()
        records = {r.indicator_id: r for r in (await db.execute(
            select(IndicatorRecord).where(
                and_(IndicatorRecord.teacher_id == teacher.id, IndicatorRecord.year == year, IndicatorRecord.month == month)
            )
        )).scalars().all()}

        ws.cell(row=row_i, column=1, value=user.full_name)
        ws.cell(row=row_i, column=2, value=dept.name if dept else "")
        ws.cell(row=row_i, column=3, value=str(teacher.teacher_type))
        ws.cell(row=row_i, column=4, value=float(kpi.total_score) if kpi else 0)
        ws.cell(row=row_i, column=5, value=kpi.grade if kpi else "")

        for col_i, ind in enumerate(inds, 6):
            rec = records.get(ind.id)
            ws.cell(row=row_i, column=col_i, value=rec.score if rec else "")

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    filename = f"kpi_{year}_{month:02d}.xlsx"
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
