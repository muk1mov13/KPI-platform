"""
OXU KPI Platform — Teachers API
O'qituvchilar: soatbay/shtat, checkbox matrix, reyting
"""
import uuid
from typing import Optional, List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func, or_

from app.db.session import get_db
from app.models.models import Teacher, User, Department, Indicator, IndicatorRecord, KpiResult, IndicatorCategory
from app.schemas.schemas import TeacherOut, TeacherUpdate, RecordBulkIn
from app.core.dependencies import get_current_active_user, require_rahbar
from app.services.kpi_service import bulk_upsert_records

router = APIRouter(tags=["Teachers"])


async def _enrich(teacher: Teacher, db: AsyncSession) -> dict:
    """Teacher ob'ektini to'liq ma'lumot bilan boyitish"""
    # Explicit async loads (not lazy relationship access)
    user = await db.get(User, teacher.user_id)
    dept = await db.get(Department, teacher.department_id) if teacher.department_id else None

    # So'nggi KPI
    latest_kpi = (await db.execute(
        select(KpiResult)
        .where(KpiResult.teacher_id == teacher.id)
        .order_by(KpiResult.year.desc(), KpiResult.month.desc())
        .limit(1)
    )).scalar_one_or_none()

    return {
        "id": str(teacher.id),
        "user_id": str(teacher.user_id),
        "department_id": teacher.department_id,
        "department_name": dept.name if dept else None,
        "employee_id": teacher.employee_id,
        "academic_degree": teacher.academic_degree,
        "academic_title": teacher.academic_title,
        "position": teacher.position,
        "teacher_type": teacher.teacher_type.value if hasattr(teacher.teacher_type, 'value') else str(teacher.teacher_type),
        "hire_date": str(teacher.hire_date) if teacher.hire_date else None,
        "avatar_url": teacher.avatar_url,
        "full_name": user.full_name if user else None,
        "email": user.email if user else None,
        "phone": user.phone if user else None,
        "latest_score": float(latest_kpi.total_score) if latest_kpi else None,
    }

def has_teacher_role(teacher_role_id):
    return or_(
        User.role_id == teacher_role_id,
        User.extra_roles.any("teacher")
    )

@router.get("/teachers")
async def get_teachers(
    teacher_type: Optional[str] = Query(None),
    department_id: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """
    O'qituvchilar ro'yxati.
    ⚠️  Faqat role_name='teacher' bo'lgan userlar qaytariladi.
    kafedra_mudiri chiqarilmaydi!
    Admin: hamma ko'radi.
    kafedra_mudiri: faqat o'z kafedrasi.
    """
    from app.models.models import Role

    # Joriy foydalanuvchi rolini aniqlash
    role = (await db.execute(
        select(Role).where(Role.id == current_user.role_id)
    )).scalar_one_or_none()
    role_name = role.name.value if role else ""

    # 'teacher' rolining id sini topish
    teacher_role = (await db.execute(
        select(Role).where(Role.name == "teacher")
    )).scalar_one_or_none()

    # Teacher profilini User bilan join qilib, FAQAT role=teacher ni olamiz
    q = (
        select(Teacher)
        .join(User, User.id == Teacher.user_id)
        .where(User.is_active == True)
    )

    # Faqat teacher roli bo'lganlarni ko'rsatish
    if teacher_role:
        q = q.where(has_teacher_role(teacher_role.id))

    # kafedra_mudiri — faqat o'z kafedrasini ko'radi
    if role_name == "kafedra_mudiri":
        mudiri_dept = current_user.department_id
        if mudiri_dept:
            q = q.where(Teacher.department_id == mudiri_dept)
        else:
            return {"success": True, "data": []}
    else:
        # Admin — query parameter bo'yicha filter
        if department_id:
            q = q.where(Teacher.department_id == department_id)

    if teacher_type:
        q = q.where(Teacher.teacher_type == teacher_type)

    teachers = (await db.execute(q)).scalars().all()
    result = []
    for t in teachers:
        result.append(await _enrich(t, db))
    return {"success": True, "data": result}


@router.get("/teachers/my")
async def my_teacher_profile(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """O'z profilim"""
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        return {"success": False, "detail": "Profil topilmadi"}
    return await _enrich(teacher, db)


@router.get("/teachers/{teacher_id}")
async def get_teacher(
    teacher_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    t = await db.get(Teacher, teacher_id)
    if not t:
        from fastapi import HTTPException
        raise HTTPException(404, "O'qituvchi topilmadi")
    return await _enrich(t, db)


@router.put("/teachers/{teacher_id}")
async def update_teacher(
    teacher_id: uuid.UUID,
    body: TeacherUpdate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    t = await db.get(Teacher, teacher_id)
    if not t:
        from fastapi import HTTPException
        raise HTTPException(404, "Topilmadi")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(t, k, v)
    await db.commit()
    return {"success": True, "message": "Yangilandi"}


# ─── CHECKBOX MATRIX ────────────────────────────────────────────────────────

@router.get("/teachers/matrix/data")
async def matrix_data(
    year:  int = Query(...),
    month: int = Query(...),
    department_id: Optional[int] = Query(None),
    teacher_type:  Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """
    Checkbox matrix uchun: {
        indicators: [...],
        teachers: [...],
        records: { "teacher_id__indicator_id": {is_done, score} }
    }
    """
    # Indikatorlar
    inds = (await db.execute(
        select(Indicator, IndicatorCategory)
        .join(IndicatorCategory, Indicator.category_id == IndicatorCategory.id)
        .where(Indicator.is_active == True)
        .order_by(IndicatorCategory.sort_order, Indicator.sort_order)
    )).all()

    indicators = [{
        "id": ind.Indicator.id,
        "name": ind.Indicator.name,
        "code": ind.Indicator.code,
        "sign": ind.Indicator.sign,
        "base_score": ind.Indicator.base_score,
        "category_id": ind.Indicator.category_id,
        "category_name": ind.IndicatorCategory.name,
        "category_code": ind.IndicatorCategory.code,
    } for ind in inds]

    # O'qituvchilar
    q = select(Teacher)
    if department_id:
        q = q.where(Teacher.department_id == department_id)
    if teacher_type:
        q = q.where(Teacher.teacher_type == teacher_type)

    teachers_raw = (await db.execute(q)).scalars().all()
    teachers = [await _enrich(t, db) for t in teachers_raw]

    # Mavjud yozuvlar
    if teachers_raw:
        t_ids = [t.id for t in teachers_raw]
        recs_res = (await db.execute(
            select(IndicatorRecord).where(
                and_(
                    IndicatorRecord.teacher_id.in_(t_ids),
                    IndicatorRecord.year == year,
                    IndicatorRecord.month == month,
                )
            )
        )).scalars().all()
    else:
        recs_res = []

    records = {}
    for r in recs_res:
        key = f"{r.teacher_id}__{r.indicator_id}"
        records[key] = {"is_done": r.is_done, "score": r.score}

    return {
        "success": True,
        "data": {
            "indicators": indicators,
            "teachers": teachers,
            "records": records,
        }
    }


@router.post("/teachers/matrix/save")
async def matrix_save(
    body: RecordBulkIn,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """Checkbox matrix o'zgarishlarini saqlash"""
    records_data = [
        {
            "teacher_id": item.teacher_id,
            "indicator_id": item.indicator_id,
            "is_done": item.is_done,
            "note": item.note,
        }
        for item in body.records
    ]
    count = await bulk_upsert_records(db, body.year, body.month, records_data, current_user.id)
    await db.commit()
    return {"success": True, "message": f"{count} ta yozuv saqlandi"}


# ─── REYTING ─────────────────────────────────────────────────────────────────


@router.get("/teachers/rating/list")
async def rating_list(
    year:  int = Query(...),
    month: int = Query(...),
    department_id: Optional[int] = Query(None),
    teacher_type: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Oylik reyting ro'yxati"""
    q = select(KpiResult, Teacher).join(Teacher, KpiResult.teacher_id == Teacher.id)
    q = q.where(and_(KpiResult.year == year, KpiResult.month == month))
    if department_id:
        q = q.where(Teacher.department_id == department_id)
    if teacher_type:
        q = q.where(Teacher.teacher_type == teacher_type)

    rows = (await db.execute(q.order_by(KpiResult.total_score.desc()))).all()
    return {"success": True, "data": await _build_rating_rows(rows, db)}


@router.get("/teachers/rating/yearly")
async def rating_yearly(
    year: int = Query(...),
    department_id: Optional[int] = Query(None),
    teacher_type: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Yillik reyting — yil bo'yicha o'rtacha hisob"""
    q = (
        select(
            KpiResult.teacher_id,
            func.avg(KpiResult.total_score).label("avg_score"),
            func.avg(KpiResult.w1_score).label("avg_w1"),
            func.avg(KpiResult.w2_score).label("avg_w2"),
            func.avg(KpiResult.w3_score).label("avg_w3"),
            func.count(KpiResult.month).label("months_count"),
        )
        .where(KpiResult.year == year)
        .group_by(KpiResult.teacher_id)
    )
    rows = (await db.execute(q)).all()

    result = []
    for i, row in enumerate(sorted(rows, key=lambda r: r.avg_score, reverse=True)):
        teacher = await db.get(Teacher, row.teacher_id)
        if not teacher:
            continue
        if department_id and teacher.department_id != department_id:
            continue
        if teacher_type and str(teacher.teacher_type) != teacher_type and \
                teacher.teacher_type.value != teacher_type:
            continue
        enriched = await _enrich(teacher, db)
        dept = await db.get(Department, teacher.department_id) if teacher.department_id else None

        score = float(row.avg_score)
        grade = _grade_from_score(score)
        trend, trend_text = await _calc_trend(teacher.id, db, period="yearly", year=year)

        result.append({
            "rank":            i + 1,
            "teacher_id":      str(teacher.id),
            "full_name":       enriched["full_name"],
            "department_name": dept.name if dept else None,
            "teacher_type":    teacher.teacher_type.value if hasattr(teacher.teacher_type, 'value') else str(teacher.teacher_type),
            "total_score":     round(score, 1),
            "w1_score":        round(float(row.avg_w1 or 0), 1),
            "w2_score":        round(float(row.avg_w2 or 0), 1),
            "w3_score":        round(float(row.avg_w3 or 0), 1),
            "grade":           grade,
            "trend":           trend,
            "trend_text":      trend_text,
            "months_count":    row.months_count,
        })

    return {"success": True, "data": result}


@router.get("/teachers/rating/overall")
async def rating_overall(
    department_id: Optional[int] = Query(None),
    teacher_type: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Umumiy reyting — barcha davrlar bo'yicha o'rtacha"""
    q = (
        select(
            KpiResult.teacher_id,
            func.avg(KpiResult.total_score).label("avg_score"),
            func.avg(KpiResult.w1_score).label("avg_w1"),
            func.avg(KpiResult.w2_score).label("avg_w2"),
            func.avg(KpiResult.w3_score).label("avg_w3"),
            func.count(KpiResult.id).label("total_months"),
        )
        .group_by(KpiResult.teacher_id)
    )
    rows = (await db.execute(q)).all()

    result = []
    for i, row in enumerate(sorted(rows, key=lambda r: r.avg_score, reverse=True)):
        teacher = await db.get(Teacher, row.teacher_id)
        if not teacher:
            continue
        if department_id and teacher.department_id != department_id:
            continue
        if teacher_type and str(teacher.teacher_type) != teacher_type and \
                teacher.teacher_type.value != teacher_type:
            continue
        enriched = await _enrich(teacher, db)
        dept = await db.get(Department, teacher.department_id) if teacher.department_id else None

        score = float(row.avg_score)
        grade = _grade_from_score(score)
        trend, trend_text = await _calc_trend(teacher.id, db, period="overall")

        result.append({
            "rank":            i + 1,
            "teacher_id":      str(teacher.id),
            "full_name":       enriched["full_name"],
            "department_name": dept.name if dept else None,
            "teacher_type":    teacher.teacher_type.value if hasattr(teacher.teacher_type, 'value') else str(teacher.teacher_type),
            "total_score":     round(score, 1),
            "w1_score":        round(float(row.avg_w1 or 0), 1),
            "w2_score":        round(float(row.avg_w2 or 0), 1),
            "w3_score":        round(float(row.avg_w3 or 0), 1),
            "grade":           grade,
            "trend":           trend,
            "trend_text":      trend_text,
            "total_months":    row.total_months,
        })

    return {"success": True, "data": result}


# ─── HELPERS ──────────────────────────────────────────────────────────────────

def _grade_from_score(score: float) -> str:
    if score > 0:  return "Ustama"
    if score < 0:  return "Jarima"
    return "Neytral"


async def _calc_trend(teacher_id, db, period="monthly", year=None):
    """Trend va izoh matni qaytarish"""
    history = (await db.execute(
        select(KpiResult)
        .where(KpiResult.teacher_id == teacher_id)
        .order_by(KpiResult.year.desc(), KpiResult.month.desc())
        .limit(6)
    )).scalars().all()

    scores = [float(h.total_score) for h in history]
    if len(scores) < 2:
        return "stable", "Ma'lumot yetarli emas (hali bitta oy hisoblanmagan)"

    diff = scores[0] - scores[1]
    if len(scores) >= 3:
        avg_3 = sum(scores[:3]) / 3
    else:
        avg_3 = scores[0]

    if diff > 5:
        trend = "up"
        trend_text = (
            f"📈 Foiz sezilarli oshdi (+{diff:.1f}%). "
            f"So'nggi 3 oy o'rtachasi: {avg_3:.1f}%. "
            "Faollik va samaradorlik yaxshilanmoqda. Davom ettiring!"
        )
    elif diff > 1:
        trend = "up"
        trend_text = (
            f"↗️ Foiz biroz oshdi (+{diff:.1f}%). "
            f"Joriy natija: {scores[0]:.1f}%, oldingi: {scores[1]:.1f}%. "
            "Ijobiy dinamika kuzatilmoqda."
        )
    elif diff < -5:
        trend = "down"
        trend_text = (
            f"📉 Foiz keskin tushdi ({diff:.1f}%). "
            f"Joriy: {scores[0]:.1f}%, oldingi: {scores[1]:.1f}%. "
            "Zudlik bilan chora ko'rish tavsiya etiladi!"
        )
    elif diff < -1:
        trend = "down"
        trend_text = (
            f"↘️ Foiz biroz pasaydi ({diff:.1f}%). "
            f"Joriy: {scores[0]:.1f}%, oldingi: {scores[1]:.1f}%. "
            "Dinamikani kuzatib boring."
        )
    else:
        trend = "stable"
        trend_text = (
            f"→ Foiz barqaror ({scores[0]:.1f}%). "
            f"O'zgarish: {diff:+.1f}%. "
            "Natija o'zgarmayapti."
        )

    return trend, trend_text


async def _build_rating_rows(rows, db) -> list:
    result = []
    for i, row in enumerate(rows):
        # SQLAlchemy Row — attribute orqali olish kerak (tuple emas)
        if hasattr(row, 'KpiResult'):
            kpi     = row.KpiResult
            teacher = row.Teacher
        elif hasattr(row, '_mapping'):
            # fallback: named mapping
            kpi, teacher = row[0], row[1]
        else:
            kpi, teacher = row

        if teacher is None:
            continue

        enriched = await _enrich(teacher, db)
        dept = await db.get(Department, teacher.department_id) if teacher.department_id else None

        trend, trend_text = await _calc_trend(teacher.id, db)
        score = float(kpi.total_score) if kpi.total_score is not None else 0.0
        grade = kpi.grade
        if hasattr(grade, 'value'):
            grade = grade.value

        result.append({
            "rank":            i + 1,
            "teacher_id":      str(teacher.id),
            "full_name":       enriched["full_name"],
            "department_name": dept.name if dept else None,
            "teacher_type":    teacher.teacher_type.value if hasattr(teacher.teacher_type, 'value') else str(teacher.teacher_type),
            "total_score":     score,
            "grade":           grade,
            "w1_score":        float(kpi.w1_score) if kpi.w1_score is not None else 0.0,
            "w2_score":        float(kpi.w2_score) if kpi.w2_score is not None else 0.0,
            "w3_score":        float(kpi.w3_score) if kpi.w3_score is not None else 0.0,
            "trend":           trend,
            "trend_text":      trend_text,
        })

    return result
