"""
Hemis API Mock Service — O'qituvchi faolligi tekshiruvi
Haqiqiy Hemis API kaliti bo'lganda HEMIS_API_URL va HEMIS_API_KEY ni .env ga qo'shiladi.
Hozircha mock data bilan ishlaydi.
"""
import uuid
from datetime import datetime, date
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.models import Teacher, User, Indicator, IndicatorRecord


# ─────────────────────────────────────────────────────────────────────────────
# MOCK: Haqiqiy API tayyor bo'lganda bu blok almashtiriladi
# ─────────────────────────────────────────────────────────────────────────────

async def _check_hemis_activity(teacher_employee_id: str) -> dict:
    """
    Hemis tizimidan o'qituvchi faolligini tekshiradi.
    Returns: {"active": bool, "last_login": date | None, "lessons_entered": int}
    
    TODO: Haqiqiy Hemis API integratsiyasi:
    import httpx
    async with httpx.AsyncClient() as client:
        r = await client.get(f"{HEMIS_API_URL}/teachers/{teacher_employee_id}/activity",
                             headers={"Authorization": f"Bearer {HEMIS_API_KEY}"})
        return r.json()
    """
    # MOCK — barcha o'qituvchilar faol deb hisoblaydi
    # Haqiqiy integrasiton uchun yuqoridagi TODO ni bajaring
    return {
        "active": True,
        "last_login": date.today().isoformat(),
        "lessons_entered": 15,
        "hemis_id": teacher_employee_id,
        "is_mock": True,
    }


async def _check_lms_activity(teacher_id_str: str) -> dict:
    """
    LMS/EOTM tizimidan o'qituvchi kontent va faolligini tekshiradi.
    
    TODO: Haqiqiy LMS API:
    import httpx
    async with httpx.AsyncClient() as client:
        r = await client.get(f"{LMS_API_URL}/users/{teacher_id_str}/activity",
                             headers={"Authorization": f"Bearer {LMS_API_KEY}"})
        return r.json()
    """
    # MOCK
    return {
        "active": True,
        "courses_updated": 2,
        "last_upload": date.today().isoformat(),
        "content_count": 10,
        "is_mock": True,
    }


# ─────────────────────────────────────────────────────────────────────────────
# Asosiy service funksiyalari
# ─────────────────────────────────────────────────────────────────────────────

async def check_and_apply_hemis(
    teacher: Teacher,
    year: int,
    month: int,
    admin_user_id,
    db: AsyncSession,
) -> dict:
    """
    O'qituvchi uchun Hemis faolligini tekshirib, -5% indikator qo'shadi (agar faolsiz bo'lsa)
    """
    user = await db.get(User, teacher.user_id)
    employee_id = str(teacher.id)  # Haqiqiy integratsiyada employee_id ishlatiladi

    result = await _check_hemis_activity(employee_id)

    # Indikatorni topish
    ind = (await db.execute(
        select(Indicator).where(Indicator.code == "W1_HEMIS_YOQ")
    )).scalar_one_or_none()

    if not ind:
        return {"status": "skipped", "reason": "W1_HEMIS_YOQ indikatori topilmadi", "hemis": result}

    # Mavjud yozuvni tekshirish
    existing = (await db.execute(
        select(IndicatorRecord).where(
            IndicatorRecord.teacher_id == teacher.id,
            IndicatorRecord.indicator_id == ind.id,
            IndicatorRecord.year == year,
            IndicatorRecord.month == month,
        )
    )).scalar_one_or_none()

    if existing:
        return {"status": "already_recorded", "hemis": result}

    applied = False
    if not result.get("active", True):
        # Faolsiz — -5% yozish
        db.add(IndicatorRecord(
            id=uuid.uuid4(),
            teacher_id=teacher.id,
            indicator_id=ind.id,
            year=year,
            month=month,
            is_done=False,
            score=-abs(ind.base_score),
            note=f"Hemis: {month}/{year} oyida tizimga kirish aniqlanmadi (oxirgi kirish: {result.get('last_login', 'unknown')})",
            created_by=admin_user_id,
        ))
        await db.commit()
        applied = True

    return {
        "status": "applied" if applied else "ok",
        "teacher": user.full_name if user else str(teacher.id),
        "hemis_active": result.get("active"),
        "last_login": result.get("last_login"),
        "is_mock": result.get("is_mock"),
        "indicator_applied": applied,
    }


async def check_and_apply_lms(
    teacher: Teacher,
    year: int,
    month: int,
    admin_user_id,
    db: AsyncSession,
) -> dict:
    """
    O'qituvchi uchun LMS/EOTM faolligini tekshirib, -5% indikator qo'shadi (agar faolsiz bo'lsa)
    """
    user = await db.get(User, teacher.user_id)
    result = await _check_lms_activity(str(teacher.id))

    # W1_ZAMONAVIY: LMS kontenti tayyorlash (musbat indikator)
    # Faol o'qituvchiga +5% yoziladi; faolsiz bo'lsa jarima qo'llanmaydi (yangi tizimda LMS uchun alohida jarima indikatori yo'q)
    ind = (await db.execute(
        select(Indicator).where(Indicator.code == "W1_ZAMONAVIY")
    )).scalar_one_or_none()

    if not ind:
        return {"status": "skipped", "reason": "W1_ZAMONAVIY indikatori topilmadi", "lms": result}

    existing = (await db.execute(
        select(IndicatorRecord).where(
            IndicatorRecord.teacher_id == teacher.id,
            IndicatorRecord.indicator_id == ind.id,
            IndicatorRecord.year == year,
            IndicatorRecord.month == month,
        )
    )).scalar_one_or_none()

    if existing:
        return {"status": "already_recorded", "lms": result}

    applied = False
    if result.get("active", False) and result.get("courses_updated", 0) > 0:
        db.add(IndicatorRecord(
            id=uuid.uuid4(),
            teacher_id=teacher.id,
            indicator_id=ind.id,
            year=year,
            month=month,
            is_done=True,
            score=abs(ind.base_score),
            note=f"LMS/EOTM: {month}/{year} oyida {result.get('content_count', 0)} ta kontent yuklangan",
            created_by=admin_user_id,
        ))
        await db.commit()
        applied = True

    return {
        "status": "applied" if applied else "ok",
        "teacher": user.full_name if user else str(teacher.id),
        "lms_active": result.get("active"),
        "courses_updated": result.get("courses_updated"),
        "is_mock": result.get("is_mock"),
        "indicator_applied": applied,
    }


async def run_monthly_check(year: int, month: int, admin_user_id, db: AsyncSession) -> dict:
    """
    Barcha o'qituvchilar uchun oylik Hemis + LMS tekshiruvini bajaradi.
    Admin panelidan yoki Cron job orqali chaqiriladi.
    """
    from sqlalchemy import select as sel
    from app.models.models import Teacher

    teachers = (await db.execute(sel(Teacher))).scalars().all()
    results = {"total": len(teachers), "hemis": [], "lms": []}

    for teacher in teachers:
        h_res = await check_and_apply_hemis(teacher, year, month, admin_user_id, db)
        l_res = await check_and_apply_lms(teacher, year, month, admin_user_id, db)
        results["hemis"].append(h_res)
        results["lms"].append(l_res)

    results["hemis_applied"] = sum(1 for r in results["hemis"] if r.get("indicator_applied"))
    results["lms_applied"] = sum(1 for r in results["lms"] if r.get("indicator_applied"))
    return results
