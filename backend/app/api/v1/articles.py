"""Articles API — Maqolalar + Gemini AI tahlil"""
import uuid, os, shutil
from typing import Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from app.db.session import get_db
from app.models.models import (
    Article, Teacher, User, ArticleStatus, ArticleLevel,
    Indicator, IndicatorRecord
)
from app.schemas.schemas import ArticleReview
from app.core.dependencies import get_current_active_user, require_rahbar
from app.services.ai_service import analyze_article as ai_analyze_article, LEVEL_SCORES
from app.services.kpi_service import calculate_monthly_kpi

router = APIRouter(tags=["Articles"])

UPLOAD_DIR = "uploads/articles"

# Maqola darajasi → ArticleLevel enum
LEVEL_TO_ENUM = {
    "Scopus/WoS": ArticleLevel.scopus,
    "OAK":        ArticleLevel.vak,
    "Mahalliy":   ArticleLevel.mahalliy,
}

# Foiz
LEVEL_BONUS_PCT = {
    "Scopus/WoS": 15,
    "OAK":        10,
    "Mahalliy":    5,
}


async def _out(art: Article, db: AsyncSession) -> dict:
    teacher = await db.get(Teacher, art.teacher_id)
    user = await db.get(User, teacher.user_id) if teacher else None

    # AI tahlilidagi ma'lumotlarni olish
    ai = art.ai_analysis or {}
    level_str = art.ai_level.value if art.ai_level and hasattr(art.ai_level, 'value') \
                else (str(art.ai_level).split('.')[-1] if art.ai_level else None)

    # Level → display name (OAK, Mahalliy, Scopus/WoS)
    level_display_map = {
        "Scopus/WoS": "Scopus/WoS",
        "scopus":     "Scopus/WoS",
        "OAK":        "OAK",
        "vak":        "OAK",
        "Mahalliy":   "Mahalliy",
        "mahalliy":   "Mahalliy",
    }
    level_display = level_display_map.get(level_str, level_str)
    bonus_pct = LEVEL_BONUS_PCT.get(level_display, ai.get("kpi_bonus_percent", 5))

    return {
        "id":              str(art.id),
        "teacher_id":      str(art.teacher_id),
        "teacher_name":    user.full_name if user else None,
        "title":           art.title,
        "article_url":     art.article_url,
        "pdf_path":        art.pdf_path,
        "ai_level":        level_display,
        "ai_level_raw":    level_str,
        "kpi_bonus_pct":   bonus_pct,
        "kpi_score":       LEVEL_SCORES.get(level_display, 5),
        "ai_analysis":     ai,
        "status":          art.status.value if hasattr(art.status, 'value') else str(art.status).split('.')[-1],
        "review_note":     art.review_note,
        "journal_type":    ai.get("journal_type", ""),
        "ai_powered":      ai.get("ai_powered", False),
        "created_at":      str(art.created_at) if art.created_at else None,
    }


@router.get("/articles")
async def list_articles(
    status: Optional[str] = Query(None),
    department_id: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    q = select(Article)
    if status:
        q = q.where(Article.status == status)
    arts = (await db.execute(q.order_by(Article.created_at.desc()))).scalars().all()
    result = []
    for a in arts:
        if department_id:
            t = await db.get(Teacher, a.teacher_id)
            if not t or t.department_id != department_id:
                continue
        result.append(await _out(a, db))
    return {"success": True, "data": result}


@router.get("/articles/my")
async def my_articles(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        return {"success": True, "data": []}
    arts = (await db.execute(
        select(Article).where(Article.teacher_id == teacher.id)
        .order_by(Article.created_at.desc())
    )).scalars().all()
    return {"success": True, "data": [await _out(a, db) for a in arts]}


@router.post("/articles")
async def submit_article(
    title:   str              = Form(...),
    url:     Optional[str]    = Form(None),
    content: Optional[str]    = Form(None),
    pdf:     Optional[UploadFile] = File(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        raise HTTPException(400, "Teacher profil topilmadi")

    pdf_path = None
    if pdf:
        os.makedirs(UPLOAD_DIR, exist_ok=True)
        filename = f"{uuid.uuid4()}_{pdf.filename}"
        filepath = os.path.join(UPLOAD_DIR, filename)
        with open(filepath, "wb") as f:
            shutil.copyfileobj(pdf.file, f)
        pdf_path = f"/uploads/articles/{filename}"

    # AI tahlili — 3 darajali tizim
    analysis = await ai_analyze_article(title, url or "", content or "")
    level_text = analysis.get("level", "Mahalliy")
    ai_level_enum = LEVEL_TO_ENUM.get(level_text, ArticleLevel.mahalliy)

    art = Article(
        id=uuid.uuid4(), teacher_id=teacher.id,
        title=title, article_url=url, pdf_path=pdf_path, content=content,
        ai_level=ai_level_enum,
        ai_analysis=analysis, status=ArticleStatus.reviewing,
    )
    db.add(art)
    await db.commit()
    return {"success": True, "data": await _out(art, db)}


@router.post("/articles/{art_id}/review")
async def review_article(
    art_id: uuid.UUID,
    body: ArticleReview,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    art = await db.get(Article, art_id)
    if not art:
        raise HTTPException(404, "Maqola topilmadi")

    old_status = art.status.value if hasattr(art.status, 'value') else str(art.status).split('.')[-1]

    # Rad etishda sabab majburiy (qo'shimcha xavfsizlik — schema validator ham tekshiradi)
    if body.status == "rejected" and (not body.review_note or not body.review_note.strip()):
        raise HTTPException(400, "Rad etish uchun sabab majburiy")

    # Admin tanlagan daraja (agar yuborilgan bo'lsa) — AI taklifini bekor qiladi
    if body.level and body.level in LEVEL_TO_ENUM:
        art.ai_level = LEVEL_TO_ENUM[body.level]

    art.status = body.status
    art.review_note = body.review_note
    art.reviewed_by = current_user.id
    art.reviewed_at = datetime.utcnow()
    await db.flush()

    new_status = body.status.value if hasattr(body.status, 'value') else str(body.status)
    now = datetime.utcnow()

    # Tasdiqlanganda → W2_MAQOLA indikatoriga dinamik ball yozish + KPI qayta hisoblash
    # Model: ArticleStatus.accepted = "accepted"
    if new_status == "accepted" and old_status != "accepted":
        await _write_article_indicator(db, art, current_user.id)
        await db.flush()
        # ✅ KPI ni qayta hisoblash — asosiy tuzatish
        await calculate_monthly_kpi(db, art.teacher_id, now.year, now.month)
        print(f"[articles] KPI recalculated: teacher={art.teacher_id} ({now.year}/{now.month})")

    # Rad etilganda → avvalgi yozuvni o'chirish + KPI qayta hisoblash
    if new_status == "rejected" and old_status == "accepted":
        await _remove_article_indicator(db, art)
        await db.flush()
        await calculate_monthly_kpi(db, art.teacher_id, now.year, now.month)

    await db.commit()
    return {"success": True, "data": await _out(art, db)}


async def _write_article_indicator(db: AsyncSession, art: Article, reviewer_id: uuid.UUID):
    """
    Maqola tasdiqlananda W2_MAQOLA indikatoriga daraja bo'yicha foiz yozish:
      Mahalliy   → +5%
      OAK        → +10%
      Scopus/WoS → +15%
    """
    # W2_MAQOLA indikatorini topish
    ind = (await db.execute(
        select(Indicator).where(Indicator.code == "W2_MAQOLA")
    )).scalar_one_or_none()
    if not ind:
        print("[articles] W2_MAQOLA indikatori topilmadi, yozilmadi")
        return

    # Ball: AI darajasiga qarab dinamik
    ai = art.ai_analysis or {}
    level_display = _get_level_display(art)
    dynamic_score = LEVEL_SCORES.get(level_display, 5)

    now = datetime.utcnow()
    year, month = now.year, now.month

    # Mavjud yozuvni tekshirish (upsert)
    existing = (await db.execute(
        select(IndicatorRecord).where(
            and_(
                IndicatorRecord.teacher_id == art.teacher_id,
                IndicatorRecord.indicator_id == ind.id,
                IndicatorRecord.year == year,
                IndicatorRecord.month == month,
            )
        )
    )).scalar_one_or_none()

    note = f"Maqola: «{art.title}» | Daraja: {level_display} | +{dynamic_score}%"

    if existing:
        existing.is_done = True
        existing.score   = dynamic_score
        existing.note    = note
    else:
        db.add(IndicatorRecord(
            id=uuid.uuid4(),
            teacher_id=art.teacher_id,
            indicator_id=ind.id,
            year=year, month=month,
            is_done=True,
            score=dynamic_score,
            note=note,
            created_by=reviewer_id,
        ))
    print(f"[articles] W2_MAQOLA: {level_display} → +{dynamic_score}% yozildi")


async def _remove_article_indicator(db: AsyncSession, art: Article):
    """Maqola rad etilganda indicator yozuvini o'chirish"""
    ind = (await db.execute(
        select(Indicator).where(Indicator.code == "W2_MAQOLA")
    )).scalar_one_or_none()
    if not ind:
        return

    now = datetime.utcnow()
    rec = (await db.execute(
        select(IndicatorRecord).where(
            and_(
                IndicatorRecord.teacher_id == art.teacher_id,
                IndicatorRecord.indicator_id == ind.id,
                IndicatorRecord.year == now.year,
                IndicatorRecord.month == now.month,
            )
        )
    )).scalar_one_or_none()
    if rec:
        await db.delete(rec)


def _get_level_display(art: Article) -> str:
    """Article model dan level display nomini olish"""
    level_map = {
        "scopus":   "Scopus/WoS",
        "Scopus/WoS": "Scopus/WoS",
        "vak":      "OAK",
        "OAK":      "OAK",
        "mahalliy": "Mahalliy",
        "Mahalliy": "Mahalliy",
    }
    if art.ai_level:
        v = art.ai_level.value if hasattr(art.ai_level, 'value') else str(art.ai_level).split('.')[-1]
        return level_map.get(v, "Mahalliy")
    return "Mahalliy"
