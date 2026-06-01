"""Applications API — Ochiq/Sayyor dars arizalari + KPI Hisobotlari"""
import uuid, os, shutil
from datetime import date, datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from app.db.session import get_db
from app.models.models import (
    Application, Teacher, User, AppStatus, AppType,
    Indicator, IndicatorRecord, Message
)
from app.schemas.schemas import AppCreate, AppReview
from app.core.dependencies import get_current_active_user, require_rahbar
from app.services.kpi_service import calculate_monthly_kpi

router = APIRouter(tags=["Applications"])

# Juftlik → Vaqt xaritasi (ochiq/sayyor dars uchun)
PAIR_TIMES = {
    1: "08:30", 2: "10:00", 3: "11:30", 4: "13:20",
    5: "14:50", 6: "16:20", 7: "17:50",
}

# Fayl yuklash papkasi
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "uploads", "applications")
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Hisobot turlari — bu turlar uchun alohida KPI record yoziladi
REPORT_TYPES = {"oquv_qollanma", "ilmiy_daraja", "iqtidorli", "ttj_tadbir"}

# AppType → Indicator code xaritasi (tasdiqlangan hisobot uchun +X%)
APPTYPE_TO_INDICATOR = {
    "oquv_qollanma": "W1_OQUV_QOLLANMA",
    "ilmiy_daraja":  "W2_PHD_DSC",
    "iqtidorli":     "W3_IQTIDORLI",
    "ttj_tadbir":    "W3_TADBIR",
}

# AppType → Indicator code (bajarilmagan ochiq/sayyor dars uchun -5%)
MISSED_INDICATOR_MAP = {
    "ochiq_dars":  "W1_OCHIQ_YOQ",
    "sayyor_dars": "W1_OCHIQ_YOQ",
}

# AppType → UI label
APPTYPE_LABEL = {
    "ochiq_dars":    "Ochiq dars",
    "sayyor_dars":   "Sayyor dars",
    "oquv_qollanma": "O'quv qo'llanma nashr",
    "ilmiy_daraja":  "Ilmiy daraja himoya (PhD/DSc)",
    "iqtidorli":     "Iqtidorli talabalar natijalari",
    "ttj_tadbir":    "TTJ va to'garaklar tadbirlari",
}


async def _out(app: Application, db: AsyncSession) -> dict:
    teacher = await db.get(Teacher, app.teacher_id)
    user = await db.get(User, teacher.user_id) if teacher else None
    app_type_str = app.app_type.value if hasattr(app.app_type, 'value') else str(app.app_type).split('.')[-1]
    return {
        "id":           str(app.id),
        "teacher_id":   str(app.teacher_id),
        "teacher_name": user.full_name if user else None,
        "app_type":     app_type_str,
        "app_type_label": APPTYPE_LABEL.get(app_type_str, app_type_str),
        "is_report":    app_type_str in REPORT_TYPES,
        "subject":      app.subject,
        "course_name":  app.course_name,
        "group_number": app.group_number,
        "group_name":   app.group_name,
        "lesson_date":  str(app.lesson_date) if app.lesson_date else None,
        "lesson_time":  app.lesson_time,
        "lesson_pair":  app.lesson_pair,
        "location":     app.location,
        "description":  app.description,
        "status":       app.status.value if hasattr(app.status, 'value') else str(app.status).split('.')[-1],
        "review_note":  app.review_note,
        "report_files": app.report_files or [],
        "kpi_bonus":    _get_kpi_bonus(app_type_str),
        "kpi_penalty":  _get_kpi_penalty(app_type_str),
        "created_at":   str(app.created_at) if app.created_at else None,
    }


def _get_kpi_bonus(app_type_str: str) -> Optional[int]:
    """AppType uchun tasdiqlanganda qo'shiladigan KPI foizini qaytaradi (positive)"""
    bonuses = {
        "oquv_qollanma": 10,
        "ilmiy_daraja":  25,
        "iqtidorli":     10,
        "ttj_tadbir":     5,
    }
    return bonuses.get(app_type_str)


def _get_kpi_penalty(app_type_str: str) -> Optional[int]:
    """AppType uchun bajarilmaganda qo'llaniladigan KPI jarima foizini qaytaradi (positive number, manfiy belgilanadi)"""
    penalties = {
        "ochiq_dars":  5,
        "sayyor_dars": 5,
    }
    return penalties.get(app_type_str)


@router.get("/applications")
async def list_apps(
    app_type: Optional[str] = Query(None),
    status:   Optional[str] = Query(None),
    department_id: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    q = select(Application)
    if app_type:
        q = q.where(Application.app_type == app_type)
    if status:
        q = q.where(Application.status == status)
    apps = (await db.execute(q.order_by(Application.created_at.desc()))).scalars().all()

    result = []
    for a in apps:
        if department_id:
            t = await db.get(Teacher, a.teacher_id)
            if not t or t.department_id != department_id:
                continue
        result.append(await _out(a, db))
    return {"success": True, "data": result}


@router.get("/applications/my")
async def my_apps(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        return {"success": True, "data": []}

    apps = (await db.execute(
        select(Application)
        .where(Application.teacher_id == teacher.id)
        .order_by(Application.created_at.desc())
    )).scalars().all()

    return {"success": True, "data": [await _out(a, db) for a in apps]}


@router.post("/applications")
async def create_app(
    body: AppCreate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        raise HTTPException(400, "Teacher profil topilmadi")

    app_type_str = str(body.app_type)

    # ── Faqat ochiq/sayyor dars uchun sana tekshiruvi ─────────────
    if app_type_str in ("ochiq_dars", "sayyor_dars"):
        if not body.lesson_date:
            raise HTTPException(400, "Dars sanasi kiritilishi shart")
        today = date.today()
        if body.lesson_date <= today:
            raise HTTPException(
                400,
                f"Ariza kamida 1 kun oldindan berilishi kerak. "
                f"Dars sanasi {body.lesson_date} uchun ariza bugun ({today}) yoki oldinroq berilishi lozim."
            )

    # ── Juftlik bo'yicha vaqtni avtomatik belgilash ───────────────
    auto_time = PAIR_TIMES.get(body.lesson_pair, body.lesson_time) if body.lesson_pair else body.lesson_time

    app = Application(
        id=uuid.uuid4(),
        teacher_id=teacher.id,
        app_type=body.app_type,
        subject=body.subject,
        course_name=body.course_name,
        group_number=body.group_number,
        group_name=body.group_name,
        lesson_date=body.lesson_date,
        lesson_time=auto_time,
        lesson_pair=body.lesson_pair,
        location=body.location,
        description=body.description,
        status=AppStatus.pending,
    )
    db.add(app)
    await db.commit()
    return {"success": True, "data": await _out(app, db)}


@router.post("/applications/{app_id}/review")
async def review_app(
    app_id: uuid.UUID,
    body: AppReview,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    app = await db.get(Application, app_id)
    if not app:
        raise HTTPException(404, "Ariza topilmadi")

    try:
        status_str = body.status
        if status_str == "not_completed":
            status_str = "missed"
        new_status = AppStatus(status_str)
    except ValueError:
        raise HTTPException(400, f"Noto'g'ri status: {body.status}")

    old_status = app.status.value if hasattr(app.status, 'value') else str(app.status).split('.')[-1]
    app.status = new_status
    app.review_note = body.review_note
    app.reviewed_by = current_user.id
    app.reviewed_at = datetime.utcnow()
    await db.flush()

    app_type_str = app.app_type.value if hasattr(app.app_type, 'value') else str(app.app_type).split('.')[-1]
    kpi_bonus = None
    kpi_penalty = None

    # ── Hisobot turi tasdiqlanganda KPI IndicatorRecord yozish ────
    if status_str == "approved" and old_status != "approved" and app_type_str in REPORT_TYPES:
        kpi_bonus = await _write_report_indicator(db, app, current_user.id, app_type_str)

    # ── Hisobot turi rad etilganda (oldin tasdiqlangan bo'lsa) ─────
    if status_str == "rejected" and old_status == "approved" and app_type_str in REPORT_TYPES:
        await _remove_report_indicator(db, app, app_type_str)

    # ── Bajarilmagan ochiq/sayyor dars uchun W1_OCHIQ_YOQ (-5%) yozish ─
    if status_str == "missed" and old_status != "missed" and app_type_str in MISSED_INDICATOR_MAP:
        kpi_penalty = await _write_missed_indicator(db, app, current_user.id, app_type_str)

    # ── missed dan boshqa holatga revert qilinganda penalty olib tashlash ─
    if old_status == "missed" and status_str != "missed" and app_type_str in MISSED_INDICATOR_MAP:
        await _remove_missed_indicator(db, app, app_type_str)

    # ── Teacherga xabar yuborish ───────────────────────────────────
    teacher = await db.get(Teacher, app.teacher_id)
    if teacher:
        if status_str == "approved":
            if kpi_bonus:
                msg_body = f"Hisobotingiz tasdiqlandi! '{APPTYPE_LABEL.get(app_type_str, app_type_str)}' uchun +{kpi_bonus}% KPI foiz qo'shildi."
            else:
                msg_body = f"Arizangiz tasdiqlandi: '{APPTYPE_LABEL.get(app_type_str, app_type_str)}'."
        elif status_str == "rejected":
            reason = body.review_note or "sabab ko'rsatilmagan"
            msg_body = f"Hisobotingiz rad etildi. Sabab: {reason}"
        elif status_str == "missed":
            penalty_txt = f"-{kpi_penalty}%" if kpi_penalty else "jarima"
            msg_body = (
                f"Arizangiz BAJARILMAGAN deb belgilandi: "
                f"'{APPTYPE_LABEL.get(app_type_str, app_type_str)}'. "
                f"W1_OCHIQ_YOQ indikatori bo'yicha {penalty_txt} KPI jarima qo'llanildi."
            )
        else:
            msg_body = None

        if msg_body:
            db.add(Message(
                id=uuid.uuid4(),
                sender_id=current_user.id,
                recipient_id=teacher.user_id,
                subject=f"Ariza natijasi: {APPTYPE_LABEL.get(app_type_str, app_type_str)}",
                body=msg_body,
            ))

    await db.commit()
    return {
        "success": True,
        "message": f"Ariza holati: {body.status}",
        "kpi_bonus": kpi_bonus,
        "kpi_penalty": kpi_penalty,
    }


async def _write_report_indicator(
    db: AsyncSession,
    app: Application,
    reviewer_id: uuid.UUID,
    app_type_str: str,
) -> Optional[int]:
    """Tasdiqlangan hisobot uchun KPI IndicatorRecord yozadi. Yozilgan score ni qaytaradi."""
    ind_code = APPTYPE_TO_INDICATOR.get(app_type_str)
    if not ind_code:
        return None

    ind = (await db.execute(
        select(Indicator).where(Indicator.code == ind_code)
    )).scalar_one_or_none()
    if not ind:
        print(f"[applications] {ind_code} indikatori topilmadi")
        return None

    now = datetime.utcnow()
    year, month = now.year, now.month
    score = float(ind.base_score)

    existing = (await db.execute(
        select(IndicatorRecord).where(
            and_(
                IndicatorRecord.teacher_id == app.teacher_id,
                IndicatorRecord.indicator_id == ind.id,
                IndicatorRecord.year == year,
                IndicatorRecord.month == month,
            )
        )
    )).scalar_one_or_none()

    note = f"Avtomatik: {APPTYPE_LABEL.get(app_type_str)} ariza #{str(app.id)[:8]} tasdiqlandi"

    if existing:
        existing.is_done = True
        existing.score   = score
        existing.note    = note
    else:
        db.add(IndicatorRecord(
            id=uuid.uuid4(),
            teacher_id=app.teacher_id,
            indicator_id=ind.id,
            year=year,
            month=month,
            is_done=True,
            score=score,
            note=note,
            created_by=reviewer_id,
        ))

    await db.flush()
    await calculate_monthly_kpi(db, app.teacher_id, year, month)
    print(f"[applications] {ind_code}: +{score}% yozildi (teacher={str(app.teacher_id)[:8]})")
    return int(score)


async def _remove_report_indicator(
    db: AsyncSession,
    app: Application,
    app_type_str: str,
) -> None:
    """Rad etilganda avval yozilgan IndicatorRecord ni o'chiradi."""
    ind_code = APPTYPE_TO_INDICATOR.get(app_type_str)
    if not ind_code:
        return

    ind = (await db.execute(
        select(Indicator).where(Indicator.code == ind_code)
    )).scalar_one_or_none()
    if not ind:
        return

    now = datetime.utcnow()
    rec = (await db.execute(
        select(IndicatorRecord).where(
            and_(
                IndicatorRecord.teacher_id == app.teacher_id,
                IndicatorRecord.indicator_id == ind.id,
                IndicatorRecord.year == now.year,
                IndicatorRecord.month == now.month,
            )
        )
    )).scalar_one_or_none()

    if rec:
        await db.delete(rec)
        await db.flush()
        await calculate_monthly_kpi(db, app.teacher_id, now.year, now.month)


async def _write_missed_indicator(
    db: AsyncSession,
    app: Application,
    reviewer_id: uuid.UUID,
    app_type_str: str,
) -> Optional[int]:
    """Bajarilmagan ochiq/sayyor dars uchun W1_OCHIQ_YOQ (-5%) yozadi. Penalty miqdorini (positive int) qaytaradi."""
    ind_code = MISSED_INDICATOR_MAP.get(app_type_str)
    if not ind_code:
        return None

    ind = (await db.execute(
        select(Indicator).where(Indicator.code == ind_code)
    )).scalar_one_or_none()
    if not ind:
        print(f"[applications] {ind_code} indikatori topilmadi")
        return None

    # Ariza sanasi bo'yicha (lesson_date) yoki ariza yaratilgan oy bo'yicha
    target = app.lesson_date or app.created_at or datetime.utcnow()
    year = target.year
    month = target.month
    penalty = float(ind.base_score)  # base_score positive saqlanadi
    score_val = -penalty             # IndicatorRecord ga manfiy yoziladi

    existing = (await db.execute(
        select(IndicatorRecord).where(
            and_(
                IndicatorRecord.teacher_id == app.teacher_id,
                IndicatorRecord.indicator_id == ind.id,
                IndicatorRecord.year == year,
                IndicatorRecord.month == month,
            )
        )
    )).scalar_one_or_none()

    note = f"Avtomatik: {APPTYPE_LABEL.get(app_type_str)} ariza #{str(app.id)[:8]} bajarilmagan"

    if existing:
        existing.is_done = True
        existing.score = score_val
        existing.note = note
    else:
        db.add(IndicatorRecord(
            id=uuid.uuid4(),
            teacher_id=app.teacher_id,
            indicator_id=ind.id,
            year=year,
            month=month,
            is_done=True,
            score=score_val,
            note=note,
            created_by=reviewer_id,
        ))

    await db.flush()
    await calculate_monthly_kpi(db, app.teacher_id, year, month)
    print(f"[applications] {ind_code}: {score_val}% yozildi (teacher={str(app.teacher_id)[:8]})")
    return int(penalty)


async def _remove_missed_indicator(
    db: AsyncSession,
    app: Application,
    app_type_str: str,
) -> None:
    """missed dan boshqa holatga o'tkazilganda W1_OCHIQ_YOQ penalty yozuvini o'chiradi."""
    ind_code = MISSED_INDICATOR_MAP.get(app_type_str)
    if not ind_code:
        return

    ind = (await db.execute(
        select(Indicator).where(Indicator.code == ind_code)
    )).scalar_one_or_none()
    if not ind:
        return

    target = app.lesson_date or app.created_at or datetime.utcnow()
    rec = (await db.execute(
        select(IndicatorRecord).where(
            and_(
                IndicatorRecord.teacher_id == app.teacher_id,
                IndicatorRecord.indicator_id == ind.id,
                IndicatorRecord.year == target.year,
                IndicatorRecord.month == target.month,
            )
        )
    )).scalar_one_or_none()

    if rec:
        await db.delete(rec)
        await db.flush()
        await calculate_monthly_kpi(db, app.teacher_id, target.year, target.month)


@router.post("/applications/{app_id}/report")
async def upload_report(
    app_id: uuid.UUID,
    files: List[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Teacher tomonidan ariza uchun dalil fayl yuklash (PDF/rasm/video)"""
    app = await db.get(Application, app_id)
    if not app:
        raise HTTPException(404, "Ariza topilmadi")

    app_type_str = app.app_type.value if hasattr(app.app_type, 'value') else str(app.app_type).split('.')[-1]

    # Ochiq/sayyor dars: faqat tasdiqlangan. Hisobot turlari: istalgan status
    if app_type_str not in REPORT_TYPES and app.status != AppStatus.approved:
        raise HTTPException(400, "Faqat tasdiqlangan arizalarga hisobot yuklash mumkin")

    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher or app.teacher_id != teacher.id:
        raise HTTPException(403, "Faqat o'z arizangizga yuklash mumkin")

    ALLOWED_TYPES = {
        "image/jpeg", "image/png", "image/gif", "image/webp",
        "video/mp4", "video/webm", "video/quicktime", "video/avi",
        "application/pdf",
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }
    EXCEL_EXTS = {".xls", ".xlsx", ".xlsm"}
    MAX_SIZE_MB = 50

    saved = list(app.report_files or [])

    for f in files:
        ext = os.path.splitext(f.filename or "")[1].lower()
        is_excel_ext = ext in EXCEL_EXTS
        if f.content_type not in ALLOWED_TYPES and not is_excel_ext:
            raise HTTPException(400, f"{f.filename}: faqat rasm, video, PDF yoki Excel fayl qabul qilinadi")

        content = await f.read()
        if len(content) > MAX_SIZE_MB * 1024 * 1024:
            raise HTTPException(400, f"{f.filename}: hajmi {MAX_SIZE_MB}MB dan oshmasligi kerak")

        ext = ext or ".bin"
        fname = f"{uuid.uuid4()}{ext}"
        fpath = os.path.join(UPLOAD_DIR, fname)
        with open(fpath, "wb") as fp:
            fp.write(content)

        if f.content_type and f.content_type.startswith("image"):
            file_type = "image"
        elif f.content_type == "application/pdf":
            file_type = "pdf"
        elif is_excel_ext or f.content_type in (
            "application/vnd.ms-excel",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ):
            file_type = "excel"
        else:
            file_type = "video"

        saved.append({
            "name": f.filename,
            "url":  f"/uploads/applications/{fname}",
            "type": file_type,
            "size": len(content),
            "uploaded_at": datetime.utcnow().isoformat(),
        })

    app.report_files = saved
    await db.commit()
    return {
        "success": True,
        "message": f"{len(files)} ta fayl yuklandi",
        "data": app.report_files,
    }


@router.delete("/applications/{app_id}/report/{file_name}")
async def delete_report_file(
    app_id: uuid.UUID,
    file_name: str,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    app = await db.get(Application, app_id)
    if not app:
        raise HTTPException(404, "Ariza topilmadi")

    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher or app.teacher_id != teacher.id:
        raise HTTPException(403, "Faqat o'z arizangizga yuklash mumkin")

    files = list(app.report_files or [])
    new_files = [f for f in files if not f["url"].endswith(file_name)]

    fpath = os.path.join(UPLOAD_DIR, file_name)
    if os.path.exists(fpath):
        os.remove(fpath)

    app.report_files = new_files
    await db.commit()
    return {"success": True, "message": "Fayl o'chirildi"}
