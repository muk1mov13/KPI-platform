"""So'rovnoma API — anonim public link orqali talaba baholaydi"""
import uuid, secrets, hashlib, io
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

from app.db.session import get_db
from app.models.models import Survey, SurveyResponse, SurveyStatus, Teacher, User, IndicatorRecord, Indicator
from app.core.dependencies import get_current_active_user, require_rahbar
from app.services.ai_service import _gemini_generate

router = APIRouter(tags=["Surveys"])


# ── Helpers ─────────────────────────────────────────────────────────────────

def _out(s: Survey, response_count: int = 0, avg_rating: float = 0.0) -> dict:
    return {
        "id": str(s.id),
        "teacher_id": str(s.teacher_id),
        "title": s.title,
        "description": s.description,
        "token": s.token,
        "year": s.year,
        "month": s.month,
        "status": s.status if isinstance(s.status, str) else s.status.value,
        "ai_result": s.ai_result,
        "response_count": response_count,
        "avg_rating": round(avg_rating, 2),
        "created_at": str(s.created_at) if s.created_at else None,
        "closed_at": str(s.closed_at) if s.closed_at else None,
    }


# ── ADMIN: So'rovnomalar ro'yxati ────────────────────────────────────────────

@router.get("/surveys")
async def list_surveys(
    teacher_id: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    q = select(Survey).order_by(Survey.created_at.desc())
    if teacher_id:
        try:
            q = q.where(Survey.teacher_id == uuid.UUID(teacher_id))
        except Exception:
            pass
    surveys = (await db.execute(q)).scalars().all()
    result = []
    for s in surveys:
        # Async session da lazy load ishlamaydi — alohida query
        rows = (await db.execute(
            select(func.count(SurveyResponse.id), func.avg(SurveyResponse.rating))
            .where(SurveyResponse.survey_id == s.id)
        )).one()
        count = rows[0] or 0
        avg   = float(rows[1]) if rows[1] else 0.0
        result.append(_out(s, count, avg))
    return {"success": True, "data": result}


# ── ADMIN: Yangi so'rovnoma yaratish ─────────────────────────────────────────

@router.post("/surveys")
async def create_survey(
    body: dict,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    teacher_id = body.get("teacher_id")
    if not teacher_id:
        raise HTTPException(400, "teacher_id kerak")
    try:
        t_uuid = uuid.UUID(teacher_id)
    except Exception:
        raise HTTPException(400, "teacher_id noto'g'ri format")

    survey = Survey(
        id=uuid.uuid4(),
        teacher_id=t_uuid,
        title=body.get("title", "O'qituvchi baholash so'rovnomasi"),
        description=body.get("description"),
        token=secrets.token_urlsafe(32),
        year=body.get("year", datetime.now().year),
        month=body.get("month", datetime.now().month),
        status=SurveyStatus.active,
        created_by=current_user.id,
    )
    db.add(survey)
    await db.commit()
    await db.refresh(survey)
    return {"success": True, "data": _out(survey)}


# ── Ichki yordamchi: AI tahlil + indikator yozish ────────────────────────────

async def _analyze_and_apply(db: AsyncSession, survey: Survey, current_user) -> dict:
    """
    So'rovnoma javoblarini AI bilan tahlil qiladi va avg_rating <= 3.75 bo'lsa
    W2_SOROVNOMA indikatoriga -5% yozadi.
    Returns: {"data": ai_result | None, "applied": bool, "no_responses": bool}
    """
    resps = (await db.execute(
        select(SurveyResponse).where(SurveyResponse.survey_id == survey.id)
    )).scalars().all()

    if not resps:
        return {"data": None, "applied": False, "no_responses": True}

    avg_rating = sum(r.rating for r in resps) / len(resps)
    comments = [r.comment for r in resps if r.comment]
    negative_count = sum(1 for r in resps if r.rating <= 2)
    negative_pct = round(negative_count / len(resps) * 100, 1)
    avg_pct = round(avg_rating / 5 * 100, 1)

    # Gemini AI sentiment tahlil
    ai_result = None
    if comments:
        prompt = f"""
O'qituvchi haqida talabalar izohlari:
{chr(10).join(f'- {c}' for c in comments[:20])}

O'rtacha reyting: {avg_rating:.1f}/5
Qoniqarsiz ovozlar: {negative_pct}%

JSON formatida tahlil ber:
{{
  "overall_sentiment": "positive/negative/neutral",
  "satisfaction_level": "yuqori/o'rta/past",
  "key_issues": ["muammo 1", "muammo 2"],
  "recommendations": ["tavsiya 1", "tavsiya 2"],
  "summary": "2 jumlali umumiy baho (o'zbek tilida)"
}}
"""
        ai_result = await _gemini_generate(prompt, max_tokens=400)

    if not isinstance(ai_result, dict):
        sentiment = "negative" if avg_rating < 3 else ("positive" if avg_rating >= 4 else "neutral")
        ai_result = {
            "overall_sentiment": sentiment,
            "satisfaction_level": "past" if avg_rating < 3 else ("yuqori" if avg_rating >= 4 else "o'rta"),
            "key_issues": [],
            "recommendations": ["Talabalar bilan muloqotni kuchaytiring"] if avg_rating < 3 else [],
            "summary": f"O'rtacha reyting: {avg_rating:.1f}/5. {negative_pct}% talaba qoniqmagan.",
        }

    ai_result["avg_rating"] = round(avg_rating, 2)
    ai_result["total_responses"] = len(resps)
    ai_result["negative_pct"] = negative_pct
    ai_result["avg_pct"] = avg_pct
    survey.ai_result = ai_result

    # Indikator: avg_rating 75% dan past (≤ 3.75/5) bo'lsa -5 ball yoziladi
    applied = False
    if avg_rating <= 3.75:
        ind = (await db.execute(
            select(Indicator).where(Indicator.code == "W2_SOROVNOMA")
        )).scalar_one_or_none()

        if ind:
            existing = (await db.execute(
                select(IndicatorRecord).where(
                    IndicatorRecord.teacher_id == survey.teacher_id,
                    IndicatorRecord.indicator_id == ind.id,
                    IndicatorRecord.year == survey.year,
                    IndicatorRecord.month == survey.month,
                )
            )).scalar_one_or_none()

            if not existing:
                db.add(IndicatorRecord(
                    id=uuid.uuid4(),
                    teacher_id=survey.teacher_id,
                    indicator_id=ind.id,
                    year=survey.year,
                    month=survey.month,
                    is_done=True,
                    score=-ind.base_score,
                    note=f"So'rovnoma: o'rtacha reyting {avg_rating:.2f}/5 ({avg_pct}%) — 75% dan past",
                    created_by=current_user.id,
                ))
                await db.flush()
                from app.services.kpi_service import calculate_monthly_kpi
                await calculate_monthly_kpi(db, survey.teacher_id, survey.year, survey.month)
                applied = True

    return {"data": ai_result, "applied": applied, "no_responses": False}


# ── ADMIN: So'rovnomani yopish + avtomatik AI tahlil ─────────────────────────

@router.patch("/surveys/{survey_id}/close")
async def close_survey(
    survey_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    survey = await db.get(Survey, survey_id)
    if not survey:
        raise HTTPException(404, "Topilmadi")

    survey.status = SurveyStatus.closed
    survey.closed_at = datetime.utcnow()

    result = await _analyze_and_apply(db, survey, current_user)
    await db.commit()

    return {
        "success": True,
        "data": result["data"],
        "indicator_applied": result["applied"],
        "no_responses": result["no_responses"],
    }


# ── ADMIN: Qo'lda AI tahlil (qayta o'tkazish uchun) ──────────────────────────

@router.post("/surveys/{survey_id}/analyze")
async def analyze_survey(
    survey_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    survey = await db.get(Survey, survey_id)
    if not survey:
        raise HTTPException(404, "Topilmadi")

    result = await _analyze_and_apply(db, survey, current_user)
    if result["no_responses"]:
        return {"success": False, "detail": "Javoblar yo'q"}

    await db.commit()
    return {"success": True, "data": result["data"], "indicator_applied": result["applied"]}


# ── PUBLIC: Token orqali so'rovnomani ko'rish (login shart emas) ─────────────

@router.get("/public/survey/{token}")
async def get_public_survey(token: str, db: AsyncSession = Depends(get_db)):
    survey = (await db.execute(
        select(Survey).where(Survey.token == token)
    )).scalar_one_or_none()
    if not survey:
        raise HTTPException(404, "So'rovnoma topilmadi")
    if survey.status == SurveyStatus.closed:
        raise HTTPException(400, "So'rovnoma yopilgan")

    teacher = await db.get(Teacher, survey.teacher_id)
    user = await db.get(User, teacher.user_id) if teacher else None
    return {
        "success": True,
        "data": {
            "survey_id": str(survey.id),
            "title": survey.title,
            "description": survey.description,
            "teacher_name": user.full_name if user else None,
            "year": survey.year,
            "month": survey.month,
        }
    }


# ── PUBLIC: Javob berish (login shart emas) ──────────────────────────────────

@router.post("/public/survey/{token}/respond")
async def respond_survey(
    token: str,
    body: dict,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    survey = (await db.execute(
        select(Survey).where(Survey.token == token)
    )).scalar_one_or_none()
    if not survey:
        raise HTTPException(404, "Topilmadi")
    if survey.status == SurveyStatus.closed:
        raise HTTPException(400, "So'rovnoma yopilgan")

    # ── Qayta ovoz bermaslik: IP + User-Agent fingerprint ──────────────────
    client_ip = request.client.host if request.client else "unknown"
    user_agent = request.headers.get("user-agent", "")
    raw = f"{survey.id}:{client_ip}:{user_agent}"
    fingerprint = hashlib.sha256(raw.encode()).hexdigest()[:64]

    already = (await db.execute(
        select(SurveyResponse).where(
            SurveyResponse.survey_id == survey.id,
            SurveyResponse.voter_fingerprint == fingerprint,
        )
    )).scalar_one_or_none()
    if already:
        raise HTTPException(409, "Siz bu so'rovnomada allaqachon ovoz bergansiz")

    rating = body.get("rating")
    if not rating or not (1 <= int(rating) <= 5):
        raise HTTPException(400, "Reyting 1-5 oralig'ida bo'lishi kerak")

    response = SurveyResponse(
        id=uuid.uuid4(),
        survey_id=survey.id,
        rating=int(rating),
        comment=body.get("comment"),
        voter_fingerprint=fingerprint,
    )
    db.add(response)
    await db.commit()
    return {"success": True, "message": "Javobingiz qabul qilindi!"}


# ── ADMIN: XLSX eksport ──────────────────────────────────────────────────────

MONTHS_UZ = ['', 'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun',
             'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr']

SENTIMENT_LABEL = {
    'positive': 'Ijobiy',
    'negative': 'Salbiy',
    'neutral':  'Neytral',
}


def _xlsx_header(ws, headers: list[str], fill_color: str = "4F46E5"):
    """Birinchi qatorga sarlavha yozadi, ustun kengligi avtomatik."""
    fill   = PatternFill("solid", fgColor=fill_color)
    font   = Font(bold=True, color="FFFFFF", size=11)
    border = Border(
        bottom=Side(style="medium", color="FFFFFF"),
        right=Side(style="thin", color="FFFFFF"),
    )
    for col_idx, title in enumerate(headers, start=1):
        cell = ws.cell(row=1, column=col_idx, value=title)
        cell.font      = font
        cell.fill      = fill
        cell.border    = border
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    ws.row_dimensions[1].height = 28


def _auto_col_width(ws, min_w: int = 12, max_w: int = 50):
    for col in ws.columns:
        length = max(len(str(c.value or "")) for c in col)
        ws.column_dimensions[get_column_letter(col[0].column)].width = min(max(length + 3, min_w), max_w)


@router.get("/surveys/export")
async def export_surveys_xlsx(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """Barcha so'rovnomalar va javoblarni .xlsx formatida eksport qilish."""
    surveys = (await db.execute(
        select(Survey).order_by(Survey.year.desc(), Survey.month.desc())
    )).scalars().all()

    # Teacher lookup xaritasi
    teacher_ids = list({s.teacher_id for s in surveys})
    teachers_map: dict = {}
    for tid in teacher_ids:
        t = await db.get(Teacher, tid)
        if t:
            u = await db.get(User, t.user_id)
            teachers_map[tid] = u.full_name if u else "Noma'lum"

    # Stats + javoblar to'plash
    survey_rows = []
    all_responses = []
    for s in surveys:
        rows = (await db.execute(
            select(func.count(SurveyResponse.id), func.avg(SurveyResponse.rating))
            .where(SurveyResponse.survey_id == s.id)
        )).one()
        count  = int(rows[0] or 0)
        avg    = round(float(rows[1]), 2) if rows[1] else 0.0
        avg_pct = round(avg / 5 * 100, 1) if avg else 0.0
        status_str = s.status if isinstance(s.status, str) else s.status.value
        teacher_name = teachers_map.get(s.teacher_id, "Noma'lum")
        ai = s.ai_result or {}

        survey_rows.append({
            "teacher_name": teacher_name,
            "title":        s.title or "",
            "year":         s.year,
            "month":        s.month,
            "month_name":   MONTHS_UZ[s.month] if 1 <= s.month <= 12 else str(s.month),
            "count":        count,
            "avg_rating":   avg,
            "avg_pct":      avg_pct,
            "status":       "Faol" if status_str == "active" else "Yopilgan",
            "sentiment":    SENTIMENT_LABEL.get(ai.get("overall_sentiment", ""), "—"),
            "summary":      ai.get("summary", "—"),
            "created_at":   s.created_at.strftime("%d.%m.%Y") if s.created_at else "—",
        })

        # Individual responses
        resps = (await db.execute(
            select(SurveyResponse).where(SurveyResponse.survey_id == s.id)
            .order_by(SurveyResponse.created_at)
        )).scalars().all()
        for resp in resps:
            all_responses.append({
                "survey_title":  s.title or "",
                "teacher_name":  teacher_name,
                "year":          s.year,
                "month_name":    MONTHS_UZ[s.month] if 1 <= s.month <= 12 else str(s.month),
                "rating":        resp.rating,
                "comment":       resp.comment or "",
                "created_at":    resp.created_at.strftime("%d.%m.%Y %H:%M") if resp.created_at else "—",
            })

    # ── Workbook yaratish ─────────────────────────────────────────────────────
    wb = openpyxl.Workbook()

    # ── Sheet 1: Xulosalar ────────────────────────────────────────────────────
    ws1 = wb.active
    ws1.title = "So'rovnomalar xulosasi"

    headers1 = [
        "#", "O'qituvchi", "Sarlavha", "Yil", "Oy",
        "Javoblar soni", "O'rtacha reyting", "Qoniqish (%)",
        "Holat", "AI sentiment", "AI xulosa", "Yaratilgan",
    ]
    _xlsx_header(ws1, headers1, fill_color="4F46E5")

    row_fill_even = PatternFill("solid", fgColor="F0F0FF")
    row_fill_odd  = PatternFill("solid", fgColor="FFFFFF")
    good_font  = Font(bold=True, color="059669")
    warn_font  = Font(bold=True, color="D97706")
    bad_font   = Font(bold=True, color="DC2626")

    for i, r in enumerate(survey_rows, start=1):
        row = i + 1
        fill = row_fill_even if i % 2 == 0 else row_fill_odd
        data = [
            i, r["teacher_name"], r["title"], r["year"], r["month_name"],
            r["count"], r["avg_rating"], r["avg_pct"],
            r["status"], r["sentiment"], r["summary"], r["created_at"],
        ]
        for col, val in enumerate(data, start=1):
            c = ws1.cell(row=row, column=col, value=val)
            c.fill      = fill
            c.alignment = Alignment(vertical="center", wrap_text=(col == 11))
        # Foiz ustuniga rang
        pct_cell = ws1.cell(row=row, column=8)
        if r["avg_pct"] >= 75:
            pct_cell.font = good_font
        elif r["avg_pct"] >= 50:
            pct_cell.font = warn_font
        elif r["avg_pct"] > 0:
            pct_cell.font = bad_font

    ws1.freeze_panes = "A2"
    _auto_col_width(ws1)

    # ── Sheet 2: Batafsil javoblar ────────────────────────────────────────────
    ws2 = wb.create_sheet("Batafsil javoblar")
    headers2 = ["#", "So'rovnoma", "O'qituvchi", "Yil", "Oy", "Reyting (1-5)", "Izoh", "Sana"]
    _xlsx_header(ws2, headers2, fill_color="7C3AED")

    star_colors = {5: "059669", 4: "10B981", 3: "F59E0B", 2: "F97316", 1: "DC2626"}
    row_fill2_even = PatternFill("solid", fgColor="F5F3FF")
    row_fill2_odd  = PatternFill("solid", fgColor="FFFFFF")

    for i, resp in enumerate(all_responses, start=1):
        row = i + 1
        fill = row_fill2_even if i % 2 == 0 else row_fill2_odd
        data = [
            i, resp["survey_title"], resp["teacher_name"],
            resp["year"], resp["month_name"],
            resp["rating"], resp["comment"], resp["created_at"],
        ]
        for col, val in enumerate(data, start=1):
            c = ws2.cell(row=row, column=col, value=val)
            c.fill      = fill
            c.alignment = Alignment(vertical="center", wrap_text=(col == 7))
        # Reyting ustuniga rang
        rating_cell = ws2.cell(row=row, column=6)
        color = star_colors.get(resp["rating"], "374151")
        rating_cell.font = Font(bold=True, color=color)

    ws2.freeze_panes = "A2"
    _auto_col_width(ws2)

    # ── BytesIO ga yozish ─────────────────────────────────────────────────────
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)

    filename = f"sorovnoma_hisobot_{datetime.now().strftime('%Y%m%d_%H%M')}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ── O'QITUVCHI: O'z so'rovnoma natijalarini ko'rish ──────────────────────────

@router.get("/surveys/my")
async def my_surveys(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        return {"success": True, "data": []}

    surveys = (await db.execute(
        select(Survey).where(Survey.teacher_id == teacher.id)
        .order_by(Survey.created_at.desc())
    )).scalars().all()

    result = []
    for s in surveys:
        # Async session da s.responses lazy load ishlamaydi
        rows = (await db.execute(
            select(func.count(SurveyResponse.id), func.avg(SurveyResponse.rating))
            .where(SurveyResponse.survey_id == s.id)
        )).one()
        count = rows[0] or 0
        avg   = float(rows[1]) if rows[1] else 0.0
        result.append(_out(s, count, avg))
    return {"success": True, "data": result}
