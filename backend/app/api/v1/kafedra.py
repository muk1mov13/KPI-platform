"""Kafedra mudiri API — Kafedra ustamasi (W3_USTAMASI +5%)"""
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, extract

from app.db.session import get_db
from app.models.models import (
    Teacher, User, Indicator, IndicatorRecord, Role,
    Task, TaskStatus,
)
from app.core.dependencies import (
    require_roles, _get_role_name, _has_role,
)
from app.services.kpi_service import calculate_monthly_kpi


router = APIRouter(tags=["Kafedra"])

USTAMA_CODE = "W3_USTAMASI"


# ─── Schemas ────────────────────────────────────────────────────────────

class UstamaGive(BaseModel):
    teacher_id: uuid.UUID
    year: int
    month: int
    note: Optional[str] = None


# ─── Yordamchi: mudirning department_id ni aniqlash ─────────────────────

async def _get_mudir_department_id(db: AsyncSession, user: User) -> Optional[int]:
    """Mudirning kafedrasini topish (User.department_id ustuvor).
    Admin uchun None qaytaradi (cheklov yo'q)."""
    role = (await db.execute(select(Role).where(Role.id == user.role_id))).scalar_one_or_none()
    role_name = _get_role_name(user, role)
    extras = user.extra_roles or []
    if role_name == "admin" or "admin" in extras:
        return None  # Admin — barchasini ko'ra oladi
    # Kafedra mudirining kafedrasi User.department_id da saqlanadi
    if user.department_id:
        return user.department_id
    # Fallback: agar mudir Teacher sifatida ham yozilgan bo'lsa
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == user.id)
    )).scalar_one_or_none()
    return teacher.department_id if teacher else None


async def _ensure_same_department(db: AsyncSession, user: User, teacher_id: uuid.UUID):
    """Mudir faqat o'z kafedrasi o'qituvchisiga ustama bera oladi."""
    role = (await db.execute(select(Role).where(Role.id == user.role_id))).scalar_one_or_none()
    if _has_role(user, role, "admin"):
        return  # Admin uchun cheklov yo'q
    mudir_dept_id = await _get_mudir_department_id(db, user)
    target = await db.get(Teacher, teacher_id)
    if not target:
        raise HTTPException(404, "O'qituvchi topilmadi")
    if target.department_id != mudir_dept_id:
        raise HTTPException(403, "Faqat o'z kafedrangiz o'qituvchisiga ustama bera olasiz")


async def _get_ustama_indicator(db: AsyncSession) -> Indicator:
    ind = (await db.execute(
        select(Indicator).where(Indicator.code == USTAMA_CODE)
    )).scalar_one_or_none()
    if not ind:
        raise HTTPException(500, f"Indikator '{USTAMA_CODE}' topilmadi. Migration ishga tushiring.")
    return ind


# ─── 1. Kafedra o'qituvchilari + joriy oy uchun ustama holati ────────────

@router.get("/kafedra/ustama")
async def list_ustama(
    year: int = Query(...),
    month: int = Query(..., ge=1, le=12),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_roles("admin", "kafedra_mudiri")),
):
    """Mudir kafedrasidagi o'qituvchilar ro'yxati + ustama statusi."""
    if not (1 <= month <= 12):
        raise HTTPException(400, "Oy 1–12 oralig'ida bo'lishi kerak")

    ind = await _get_ustama_indicator(db)
    dept_id = await _get_mudir_department_id(db, current_user)

    q = select(Teacher)
    if dept_id is not None:
        q = q.where(Teacher.department_id == dept_id)
    teachers = (await db.execute(q)).scalars().all()

    out = []
    for t in teachers:
        user = await db.get(User, t.user_id)
        rec = (await db.execute(
            select(IndicatorRecord).where(and_(
                IndicatorRecord.teacher_id == t.id,
                IndicatorRecord.indicator_id == ind.id,
                IndicatorRecord.year == year,
                IndicatorRecord.month == month,
            ))
        )).scalar_one_or_none()

        given_by_name = None
        if rec and rec.created_by:
            giver = await db.get(User, rec.created_by)
            given_by_name = giver.full_name if giver else None

        # ── Shu oyda mavjud vazifa statistikasi ─────────────────────
        # Eligibility: completed_at month/year ustama oyiga mos
        # tasdiqlangan (approved) vazifalar soni
        teacher_tasks = (await db.execute(
            select(Task).where(Task.teacher_id == t.id)
        )).scalars().all()
        total_tasks = 0
        approved_count = 0
        pending_count = 0
        done_count = 0
        rejected_count = 0
        overdue_count = 0
        approved_titles = []
        for tk in teacher_tasks:
            # Vazifa shu oyga taalluqli — yaratilgan oy/yil bo'yicha
            if tk.created_at and tk.created_at.year == year and tk.created_at.month == month:
                total_tasks += 1
            # Tasdiqlangan vazifa shu oyda yopilgan bo'lsa, ustama eligibility'ga kiradi
            status_v = tk.status.value if hasattr(tk.status, "value") else str(tk.status).split(".")[-1]
            if status_v == "approved" and tk.completed_at \
                    and tk.completed_at.year == year and tk.completed_at.month == month:
                approved_count += 1
                approved_titles.append(tk.title)
            if tk.created_at and tk.created_at.year == year and tk.created_at.month == month:
                if   status_v == "pending":  pending_count += 1
                elif status_v == "done":     done_count += 1
                elif status_v == "rejected": rejected_count += 1
                elif status_v == "overdue":  overdue_count += 1

        out.append({
            "teacher_id":    str(t.id),
            "full_name":     user.full_name if user else None,
            "position":      t.position,
            "academic_title": t.academic_title,
            "given":         rec is not None,
            "given_by_id":   str(rec.created_by) if rec and rec.created_by else None,
            "given_by_name": given_by_name,
            "given_at":      str(rec.created_at) if rec and rec.created_at else None,
            "note":          rec.note if rec else None,
            "can_revoke":    bool(rec and rec.created_by == current_user.id),
            # Task stats
            "total_tasks":     total_tasks,
            "approved_tasks":  approved_count,
            "pending_tasks":   pending_count,
            "done_tasks":      done_count,
            "rejected_tasks":  rejected_count,
            "overdue_tasks":   overdue_count,
            "approved_titles": approved_titles,
            "eligible":        approved_count > 0,
        })

    return {
        "success": True,
        "data": out,
        "indicator": {"code": ind.code, "name": ind.name, "base_score": ind.base_score},
    }


# ─── 2. Ustama berish ────────────────────────────────────────────────────

@router.post("/kafedra/ustama")
async def give_ustama(
    body: UstamaGive,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_roles("admin", "kafedra_mudiri")),
):
    """Mudir o'qituvchiga +5% kafedra ustamasi beradi (1 oyga 1 marta)."""
    if not (1 <= body.month <= 12):
        raise HTTPException(400, "Oy 1–12 oralig'ida bo'lishi kerak")

    await _ensure_same_department(db, current_user, body.teacher_id)
    ind = await _get_ustama_indicator(db)

    # ── Eligibility qoidasi: shu oyda kamida 1 ta tasdiqlangan vazifa ──
    approved_in_month = (await db.execute(
        select(Task).where(and_(
            Task.teacher_id == body.teacher_id,
            Task.status == TaskStatus.approved,
            extract("year",  Task.completed_at) == body.year,
            extract("month", Task.completed_at) == body.month,
        ))
    )).scalars().all()
    if len(approved_in_month) == 0:
        raise HTTPException(
            400,
            "Ustama berish mumkin emas: bu oyda hech qanday vazifa tasdiqlanmagan. "
            "Avval o'qituvchiga vazifa bering va u bajarib chiqsin, keyin tasdiqlang.",
        )

    # Mavjudligini tekshirish — 1 oyga 1 marta
    existing = (await db.execute(
        select(IndicatorRecord).where(and_(
            IndicatorRecord.teacher_id == body.teacher_id,
            IndicatorRecord.indicator_id == ind.id,
            IndicatorRecord.year == body.year,
            IndicatorRecord.month == body.month,
        ))
    )).scalar_one_or_none()
    if existing:
        raise HTTPException(400, "Bu oy uchun ustama allaqachon berilgan")

    db.add(IndicatorRecord(
        id=uuid.uuid4(),
        teacher_id=body.teacher_id,
        indicator_id=ind.id,
        year=body.year,
        month=body.month,
        is_done=True,
        score=ind.base_score,  # +5
        note=(body.note or "Kafedra mudiri tomonidan ustama").strip(),
        created_by=current_user.id,
    ))
    await db.flush()
    await calculate_monthly_kpi(db, body.teacher_id, body.year, body.month)
    await db.commit()

    return {
        "success": True,
        "message": f"+{ind.base_score}% kafedra ustamasi berildi",
        "score": ind.base_score,
    }


# ─── 3. Ustamani qaytarib olish (faqat bergan mudir) ─────────────────────

@router.delete("/kafedra/ustama")
async def revoke_ustama(
    teacher_id: uuid.UUID = Query(...),
    year: int = Query(...),
    month: int = Query(..., ge=1, le=12),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_roles("admin", "kafedra_mudiri")),
):
    """Ustamani qaytarib olish — faqat bergan mudir yoki admin."""
    ind = await _get_ustama_indicator(db)

    rec = (await db.execute(
        select(IndicatorRecord).where(and_(
            IndicatorRecord.teacher_id == teacher_id,
            IndicatorRecord.indicator_id == ind.id,
            IndicatorRecord.year == year,
            IndicatorRecord.month == month,
        ))
    )).scalar_one_or_none()
    if not rec:
        raise HTTPException(404, "Bu oy uchun ustama topilmadi")

    # Faqat bergan mudir yoki admin qaytarib olishi mumkin
    role = (await db.execute(select(Role).where(Role.id == current_user.role_id))).scalar_one_or_none()
    is_admin = _has_role(current_user, role, "admin")
    if not is_admin and rec.created_by != current_user.id:
        raise HTTPException(403, "Bu ustamani faqat uni bergan mudir qaytarib olishi mumkin")

    await db.delete(rec)
    await db.flush()
    await calculate_monthly_kpi(db, teacher_id, year, month)
    await db.commit()

    return {"success": True, "message": "Ustama qaytarib olindi"}
