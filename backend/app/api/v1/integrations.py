"""Hemis & LMS Integration API — Admin trigger"""
import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.models.models import Teacher
from app.core.dependencies import get_current_active_user, require_rahbar
from app.services.hemis_lms_service import (
    check_and_apply_hemis,
    check_and_apply_lms,
    run_monthly_check,
)

router = APIRouter(tags=["Hemis & LMS"])


@router.post("/integrations/monthly-check")
async def monthly_integration_check(
    body: dict,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """Barcha o'qituvchilar uchun oylik Hemis+LMS tekshiruvi"""
    year = body.get("year", datetime.now().year)
    month = body.get("month", datetime.now().month)

    results = await run_monthly_check(year, month, current_user.id, db)
    return {
        "success": True,
        "data": {
            "total_teachers": results["total"],
            "hemis_applied": results["hemis_applied"],
            "lms_applied": results["lms_applied"],
            "year": year,
            "month": month,
            "note": "Mock rejimda ishlaydi. Haqiqiy API uchun hemis_lms_service.py ni yangilang.",
        }
    }


@router.post("/integrations/check-teacher/{teacher_id}")
async def check_teacher_integrations(
    teacher_id: uuid.UUID,
    body: dict,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """Bitta o'qituvchi uchun Hemis+LMS tekshiruvi"""
    teacher = await db.get(Teacher, teacher_id)
    if not teacher:
        raise HTTPException(404, "O'qituvchi topilmadi")

    year = body.get("year", datetime.now().year)
    month = body.get("month", datetime.now().month)

    hemis = await check_and_apply_hemis(teacher, year, month, current_user.id, db)
    lms = await check_and_apply_lms(teacher, year, month, current_user.id, db)

    return {
        "success": True,
        "data": {
            "teacher_id": str(teacher_id),
            "hemis": hemis,
            "lms": lms,
        }
    }


@router.get("/integrations/status")
async def integration_status(current_user=Depends(get_current_active_user)):
    """Integrasyon holati — qaysi tizimlar ulangan"""
    import os
    return {
        "success": True,
        "data": {
            "hemis": {
                "connected": bool(os.getenv("HEMIS_API_URL")),
                "mode": "real" if os.getenv("HEMIS_API_URL") else "mock",
                "url": os.getenv("HEMIS_API_URL", "Not configured"),
            },
            "lms": {
                "connected": bool(os.getenv("LMS_API_URL")),
                "mode": "real" if os.getenv("LMS_API_URL") else "mock",
                "url": os.getenv("LMS_API_URL", "Not configured"),
            },
            "note": "Mock rejimda barcha o'qituvchilar faol deb hisoblanadi. Haqiqiy API uchun .env ni yangilang."
        }
    }
