"""Quiz (Test) API — Excel upload, Admin review, AI check, Teacher solve"""
import uuid, io, random
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.models.models import (
    Quiz, QuizQuestion, QuizSubmission, QuizStatus,
    Teacher, User, IndicatorRecord, Indicator
)
from app.core.dependencies import get_current_active_user, require_rahbar
from app.services.ai_service import _gemini_generate

router = APIRouter(tags=["Quizzes"])

UPLOAD_DIR = "uploads/quizzes"


def _quiz_out(q: Quiz, teacher_name: str = None) -> dict:
    return {
        "id": str(q.id),
        "teacher_id": str(q.teacher_id),
        "teacher_name": teacher_name,
        "subject": q.subject,
        "title": q.title,
        "question_count": q.question_count,
        "status": q.status if isinstance(q.status, str) else q.status.value,
        "ai_quality": q.ai_quality,
        "review_note": q.review_note,
        "year": q.year,
        "month": q.month,
        "created_at": str(q.created_at) if q.created_at else None,
    }


def _parse_excel(content: bytes) -> list[dict]:
    """Excel fayldan savollarni parse qilish.
    Format: Savol | A | B | C | D | To'g'ri javob (A/B/C/D)
    """
    import openpyxl
    wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
    ws = wb.active
    questions = []
    for i, row in enumerate(ws.iter_rows(min_row=2, values_only=True), 1):
        if not row or not row[0]:
            continue
        q_text = str(row[0]).strip() if row[0] else None
        opt_a  = str(row[1]).strip() if len(row) > 1 and row[1] else None
        opt_b  = str(row[2]).strip() if len(row) > 2 and row[2] else None
        opt_c  = str(row[3]).strip() if len(row) > 3 and row[3] else None
        opt_d  = str(row[4]).strip() if len(row) > 4 and row[4] else None
        correct = str(row[5]).strip().upper() if len(row) > 5 and row[5] else "A"

        if not q_text or not opt_a or not opt_b:
            continue
        if correct not in ("A", "B", "C", "D"):
            correct = "A"

        questions.append({
            "order_num": i,
            "question": q_text,
            "option_a": opt_a,
            "option_b": opt_b,
            "option_c": opt_c,
            "option_d": opt_d,
            "correct": correct,
        })
    return questions


# ── O'QITUVCHI: Excel test yuklash ───────────────────────────────────────────

@router.post("/quizzes/upload")
async def upload_quiz(
    subject: str = Form(...),
    title: str = Form(...),
    year: int = Form(...),
    month: int = Form(...),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        raise HTTPException(400, "Teacher profil topilmadi")

    content = await file.read()
    try:
        questions = _parse_excel(content)
    except Exception as e:
        raise HTTPException(400, f"Excel fayl xatosi: {e}")

    if len(questions) < 5:
        raise HTTPException(400, "Kamida 5 ta savol bo'lishi kerak")

    import os
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    fname = f"{uuid.uuid4()}_{file.filename}"
    fpath = f"{UPLOAD_DIR}/{fname}"
    with open(fpath, "wb") as f:
        f.write(content)

    quiz = Quiz(
        id=uuid.uuid4(),
        teacher_id=teacher.id,
        subject=subject,
        title=title,
        file_path=f"/uploads/quizzes/{fname}",
        question_count=len(questions),
        status=QuizStatus.pending,
        year=year,
        month=month,
    )
    db.add(quiz)
    await db.flush()

    for q in questions:
        db.add(QuizQuestion(id=uuid.uuid4(), quiz_id=quiz.id, **q))

    await db.commit()
    return {"success": True, "data": _quiz_out(quiz), "question_count": len(questions)}


# ── ADMIN: Barcha testlar ro'yxati ──────────────────────────────────────────

@router.get("/quizzes")
async def list_quizzes(
    status: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    q = select(Quiz).order_by(Quiz.created_at.desc())
    if status:
        q = q.where(Quiz.status == status)
    quizzes = (await db.execute(q)).scalars().all()
    result = []
    for quiz in quizzes:
        teacher = await db.get(Teacher, quiz.teacher_id)
        user = await db.get(User, teacher.user_id) if teacher else None
        result.append(_quiz_out(quiz, user.full_name if user else None))
    return {"success": True, "data": result}


# ── O'QITUVCHI: O'z testlari ────────────────────────────────────────────────

@router.get("/quizzes/my")
async def my_quizzes(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        return {"success": True, "data": []}

    quizzes = (await db.execute(
        select(Quiz).where(Quiz.teacher_id == teacher.id)
        .order_by(Quiz.created_at.desc())
    )).scalars().all()
    return {"success": True, "data": [_quiz_out(q) for q in quizzes]}


# ── ADMIN: AI sifat tekshiruvi ───────────────────────────────────────────────

@router.post("/quizzes/{quiz_id}/ai-check")
async def ai_check_quiz(
    quiz_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    quiz = await db.get(Quiz, quiz_id)
    if not quiz:
        raise HTTPException(404, "Topilmadi")

    questions = (await db.execute(
        select(QuizQuestion).where(QuizQuestion.quiz_id == quiz_id)
        .order_by(QuizQuestion.order_num)
    )).scalars().all()

    qs_text = "\n".join([
        f"{i+1}. {q.question} (A:{q.option_a} | B:{q.option_b} | C:{q.option_c or '-'} | D:{q.option_d or '-'} | To'g'ri:{q.correct})"
        for i, q in enumerate(questions[:20])
    ])

    prompt = f"""
Fan: {quiz.subject}
Test nomi: {quiz.title}
Savollar soni: {quiz.question_count}

Savollar:
{qs_text}

Ushbu testni pedagogik sifat bo'yicha baholang va JSON qaytaring:
{{
  "quality_score": 0-100,
  "is_acceptable": true/false,
  "issues": ["muammo 1", "muammo 2"],
  "good_points": ["yaxshi jihat 1"],
  "verdict": "Sifatli / O'rtacha / Past sifatli",
  "summary": "2 jumlali baho (o'zbek tilida)"
}}
"""
    ai_result = await _gemini_generate(prompt, max_tokens=500)
    if not isinstance(ai_result, dict):
        ai_result = {
            "quality_score": 60,
            "is_acceptable": True,
            "issues": [],
            "good_points": ["Savollar mavjud"],
            "verdict": "O'rtacha",
            "summary": "AI tahlil vaqtincha mavjud emas. Qo'lda tekshiring.",
        }

    quiz.ai_quality = ai_result

    # ── AI sifatni baholash, lekin KPI indikatori YOZILMAYDI ──────────────
    # +/- foiz faqat o'qituvchi testni yechgandan keyin yoziladi
    # (submit_quiz endpointida AI + teacher natijalari birga tahlil qilinadi).
    auto_rejected = False
    if not ai_result.get("is_acceptable", True):
        # Sifat past → testni avto-rad etish (teacher yecha olmaydi),
        # ammo hech qanday indikator yozilmaydi.
        quiz.status = QuizStatus.rejected
        quiz.review_note = f"AI: {ai_result.get('verdict')} — {ai_result.get('summary')}"
        quiz.reviewed_by = current_user.id
        quiz.reviewed_at = datetime.utcnow()
        auto_rejected = True

    await db.commit()
    return {
        "success": True,
        "data": ai_result,
        "auto_rejected": auto_rejected,
        "indicator_applied": None,  # AI check'da hech qachon indikator yozilmaydi
    }


# ── ADMIN: Tasdiqlash yoki rad etish ─────────────────────────────────────────

@router.patch("/quizzes/{quiz_id}/review")
async def review_quiz(
    quiz_id: uuid.UUID,
    body: dict,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    quiz = await db.get(Quiz, quiz_id)
    if not quiz:
        raise HTTPException(404, "Topilmadi")

    action = body.get("action")  # "approve" | "reject"
    if action == "approve":
        quiz.status = QuizStatus.approved
    elif action == "reject":
        quiz.status = QuizStatus.rejected
    else:
        raise HTTPException(400, "action: approve yoki reject bo'lishi kerak")

    quiz.review_note = body.get("note")
    quiz.reviewed_by = current_user.id
    quiz.reviewed_at = datetime.utcnow()
    await db.commit()
    return {"success": True}


# ── O'QITUVCHI: Tasdiqlangan testni ko'rish (savollar bilan) ────────────────

@router.get("/quizzes/{quiz_id}/questions")
async def get_quiz_questions(
    quiz_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    quiz = await db.get(Quiz, quiz_id)
    if not quiz:
        raise HTTPException(404, "Topilmadi")
    if quiz.status != QuizStatus.approved:
        raise HTTPException(400, "Test hali tasdiqlanmagan")

    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher or quiz.teacher_id != teacher.id:
        raise HTTPException(403, "Ruxsat yo'q")

    # Oldin yechimini tekshir
    sub = (await db.execute(
        select(QuizSubmission).where(
            QuizSubmission.quiz_id == quiz_id,
            QuizSubmission.teacher_id == teacher.id,
        )
    )).scalar_one_or_none()
    if sub:
        return {"success": False, "detail": "Siz bu testni allaqachon yechgansiz",
                "score_pct": float(sub.score_pct), "passed": sub.passed}

    questions = (await db.execute(
        select(QuizQuestion).where(QuizQuestion.quiz_id == quiz_id)
        .order_by(QuizQuestion.order_num)
    )).scalars().all()

    # Savollarni aralash tartibda qaytarish
    shuffled = list(questions)
    random.shuffle(shuffled)

    def shuffle_options(q):
        """Javob variantlarini ham aralashtiramiz"""
        opts = [("A", q.option_a), ("B", q.option_b)]
        if q.option_c: opts.append(("C", q.option_c))
        if q.option_d: opts.append(("D", q.option_d))
        random.shuffle(opts)
        # To'g'ri javobni yangi harfga moslaymiz
        correct_text = q.option_a if q.correct == "A" else \
                       q.option_b if q.correct == "B" else \
                       q.option_c if q.correct == "C" else q.option_d
        result = {}
        for new_key, (old_key, text) in zip(["A","B","C","D"][:len(opts)], 
                                             enumerate(opts)):
            pass
        # Sodda usul: indeks bo'yicha map
        new_opts = {["A","B","C","D"][i]: opts[i][1] for i in range(len(opts))}
        new_correct = ["A","B","C","D"][[o[1] for o in opts].index(correct_text)]
        return new_opts, new_correct

    out = []
    for q in shuffled:
        new_opts, new_correct = shuffle_options(q)
        out.append({
            "id": str(q.id),
            "order_num": q.order_num,
            "question": q.question,
            "option_a": new_opts.get("A"),
            "option_b": new_opts.get("B"),
            "option_c": new_opts.get("C"),
            "option_d": new_opts.get("D"),
            "_correct": new_correct,   # Faqat server ichida (response da yo'q)
            # correct ko'rsatilmaydi talabaga!
        })
        # _correct ni olib tashlaymiz
        out[-1].pop("_correct")

    return {"success": True, "data": out}


# ── O'QITUVCHI: Testni yechish ───────────────────────────────────────────────

@router.post("/quizzes/{quiz_id}/submit")
async def submit_quiz(
    quiz_id: uuid.UUID,
    body: dict,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    quiz = await db.get(Quiz, quiz_id)
    if not quiz:
        raise HTTPException(404, "Topilmadi")
    if quiz.status != QuizStatus.approved:
        raise HTTPException(400, "Test tasdiqlanmagan")

    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher or quiz.teacher_id != teacher.id:
        raise HTTPException(403, "Ruxsat yo'q")

    # Avval yechilganini tekshir
    existing = (await db.execute(
        select(QuizSubmission).where(
            QuizSubmission.quiz_id == quiz_id,
            QuizSubmission.teacher_id == teacher.id,
        )
    )).scalar_one_or_none()
    if existing:
        raise HTTPException(400, "Bu testni allaqachon yechgansiz")

    # answers: {question_id: <chosen option text yoki letter>}
    # Eslatma: savollar va variantlar aralashtirilib yuborilgani sababli
    # talaba yuborgan harf (A/B/C/D) — aralashgan ko'rinishdagi pozitsiya.
    # To'g'ri javobni aniqlash uchun variant matnini taqqoslaymiz.
    answers: dict          = body.get("answers", {})
    violations_count: int  = body.get("violations_count", 0)
    violation_log: list    = body.get("violation_log", [])
    auto_submitted: bool   = body.get("auto_submitted", False)
    questions = (await db.execute(
        select(QuizQuestion).where(QuizQuestion.quiz_id == quiz_id)
    )).scalars().all()

    def _option_text(q, letter):
        return {"A": q.option_a, "B": q.option_b, "C": q.option_c, "D": q.option_d}.get(letter)

    def _is_correct(q, given):
        if given is None:
            return False
        given_s = str(given).strip()
        correct_text = (_option_text(q, q.correct) or "").strip()
        if not correct_text:
            return False
        # 1) Talaba variant matnini yuborgan (asosiy, aralashish-xavfsiz)
        if given_s == correct_text:
            return True
        # 2) Eski formatda harf yuborilgan bo'lsa — variant matniga aylantirib taqqos
        if len(given_s) == 1 and given_s.upper() in ("A", "B", "C", "D"):
            given_text = (_option_text(q, given_s.upper()) or "").strip()
            return given_text == correct_text
        return False

    correct_count = sum(1 for q in questions if _is_correct(q, answers.get(str(q.id))))
    score_pct = round(correct_count / len(questions) * 100, 2) if questions else 0
    passed = score_pct >= 90

    submission = QuizSubmission(
        id=uuid.uuid4(),
        quiz_id=quiz.id,
        teacher_id=teacher.id,
        answers=answers,
        score_pct=score_pct,
        passed=passed,
        violations_count=violations_count,
        violation_log=violation_log,
        auto_submitted=auto_submitted,
    )
    db.add(submission)
    quiz.status = QuizStatus.solved
    await db.flush()

    # ── Indikator: AI tahlil + teacher natijasini birga tahlil qilish ──────
    # ai_quality mavjud bo'lsa — ikkovini birga hisoblaymiz
    ai_score      = quiz.ai_quality.get("quality_score", 0) if quiz.ai_quality else 0
    ai_acceptable = quiz.ai_quality.get("is_acceptable", True) if quiz.ai_quality else True

    # ════════════════════════════════════════════════════════════════
    # YANGI TO'RT HOLAT MATRITSASI:
    #
    #  AI ✅ qabul  +  Teacher ✅ ≥90%  →  +5%  (W1_TEST_SIFAT)
    #  AI ✅ qabul  +  Teacher ❌ <90%  →  -5%  (W1_TEST_PAST)
    #  AI ❌ rad    +  Teacher ✅ ≥90%  →   0%  (hech narsa yozilmaydi)
    #  AI ❌ rad    +  Teacher ❌ <90%  →  -5%  (W1_TEST_PAST)
    # ════════════════════════════════════════════════════════════════

    applied  = False
    ind_info = None

    # AI rad etdi, teacher o'tdi → hech qanday indikator berilmaydi
    if not ai_acceptable and passed:
        # Agar avval AI check'da W1_TEST_PAST yozilgan bo'lsa — uni olib tashlaymiz
        opp_ind = (await db.execute(
            select(Indicator).where(Indicator.code == "W1_TEST_PAST")
        )).scalar_one_or_none()
        if opp_ind:
            opp_rec = (await db.execute(
                select(IndicatorRecord).where(
                    IndicatorRecord.teacher_id == teacher.id,
                    IndicatorRecord.indicator_id == opp_ind.id,
                    IndicatorRecord.year == quiz.year,
                    IndicatorRecord.month == quiz.month,
                )
            )).scalar_one_or_none()
            if opp_rec:
                await db.delete(opp_rec)
                await db.flush()

        ind_info = "0"   # natija: neytrallashdi
        analysis_note = (
            f"AI sifat: {ai_score}/100 (rad) — Teacher: {score_pct}% (o'tdi). "
            f"Natija: 0% (AI rad etdi, lekin teacher o'tdi — neytrallashdi)"
        )

    else:
        # Qolgan uchta holat: +5 yoki -5
        final_passed = passed and ai_acceptable
        ind_code = "W1_TEST_SIFAT" if final_passed else "W1_TEST_PAST"

        ind = (await db.execute(
            select(Indicator).where(Indicator.code == ind_code)
        )).scalar_one_or_none()

        if ind and quiz.year and quiz.month:
            # Qarama-qarshi kodni tozalash
            opposite_code = "W1_TEST_PAST" if ind_code == "W1_TEST_SIFAT" else "W1_TEST_SIFAT"
            opp_ind = (await db.execute(
                select(Indicator).where(Indicator.code == opposite_code)
            )).scalar_one_or_none()
            if opp_ind:
                opp_rec = (await db.execute(
                    select(IndicatorRecord).where(
                        IndicatorRecord.teacher_id == teacher.id,
                        IndicatorRecord.indicator_id == opp_ind.id,
                        IndicatorRecord.year == quiz.year,
                        IndicatorRecord.month == quiz.month,
                    )
                )).scalar_one_or_none()
                if opp_rec:
                    await db.delete(opp_rec)
                    await db.flush()

            # Mavjud yozuvni olish yoki yangi yozish
            existing_rec = (await db.execute(
                select(IndicatorRecord).where(
                    IndicatorRecord.teacher_id == teacher.id,
                    IndicatorRecord.indicator_id == ind.id,
                    IndicatorRecord.year == quiz.year,
                    IndicatorRecord.month == quiz.month,
                )
            )).scalar_one_or_none()

            score_val = ind.base_score if final_passed else -ind.base_score
            combined_note = (
                f"Birlashtirilgan tahlil: AI={ai_score}/100 "
                f"({'qabul' if ai_acceptable else 'rad'}), "
                f"Teacher={score_pct}% ({'o\'tdi' if passed else 'o\'tmadi'}). "
                f"Yakuniy: {'+' if final_passed else '-'}{ind.base_score}%"
            )

            if not existing_rec:
                db.add(IndicatorRecord(
                    id=uuid.uuid4(),
                    teacher_id=teacher.id,
                    indicator_id=ind.id,
                    year=quiz.year,
                    month=quiz.month,
                    is_done=True,  # voqea sodir bo'ldi — matritsada belgilanishi uchun
                    score=score_val,
                    note=combined_note,
                    created_by=None,
                ))
                submission.indicator_applied = True
                applied = True
                ind_info = f"{'+' if final_passed else '-'}{ind.base_score}"
            else:
                existing_rec.is_done = True  # qayta yechishda ham belgilab qoldiramiz
                existing_rec.score   = score_val
                existing_rec.note    = combined_note
                submission.indicator_applied = True
                applied = True
                ind_info = f"{'+' if final_passed else '-'}{ind.base_score} (yangilandi)"

            from app.services.kpi_service import calculate_monthly_kpi
            await calculate_monthly_kpi(db, teacher.id, quiz.year, quiz.month)

        analysis_note = (
            f"AI sifat: {ai_score}/100 — Teacher: {score_pct}% — "
            f"Yakuniy: {'✅ +' if (passed and ai_acceptable) else '❌ -'}"
            f"{ind.base_score if ind else 0}%"
        )

    await db.commit()

    # analysis_note lokal o'zgaruvchi sifatida ikki yo'nalishdan ham kelishi mumkin
    _note = locals().get("analysis_note", f"AI={ai_score}/100, Teacher={score_pct}%")

    return {
        "success": True,
        "data": {
            "score_pct":        score_pct,
            "correct_count":    correct_count,
            "total":            len(questions),
            "passed":           passed,
            "ai_score":         ai_score,
            "ai_acceptable":    ai_acceptable,
            "final_passed":     passed and ai_acceptable,
            "indicator":        ind_info,
            "indicator_applied": applied,
            "analysis_note":    _note,
        }
    }


# ── ADMIN: O'qituvchining test natijasini batafsil ko'rish ───────────────────

@router.get("/quizzes/{quiz_id}/submissions")
async def list_quiz_submissions(
    quiz_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """Test bo'yicha barcha topshiriqlarni qisqacha ro'yxati (admin)"""
    quiz = await db.get(Quiz, quiz_id)
    if not quiz:
        raise HTTPException(404, "Test topilmadi")

    subs = (await db.execute(
        select(QuizSubmission).where(QuizSubmission.quiz_id == quiz_id)
        .order_by(QuizSubmission.submitted_at.desc())
    )).scalars().all()

    out = []
    for s in subs:
        teacher = await db.get(Teacher, s.teacher_id)
        user = await db.get(User, teacher.user_id) if teacher else None
        out.append({
            "id":                str(s.id),
            "teacher_id":        str(s.teacher_id),
            "teacher_name":      user.full_name if user else None,
            "score_pct":         float(s.score_pct or 0),
            "passed":            s.passed,
            "indicator_applied": s.indicator_applied,
            "violations_count":  s.violations_count or 0,
            "auto_submitted":    s.auto_submitted or False,
            "violation_log":     s.violation_log or [],
            "submitted_at":      str(s.submitted_at) if s.submitted_at else None,
        })
    return {"success": True, "data": out}


@router.get("/quizzes/{quiz_id}/submissions/{submission_id}")
async def get_submission_detail(
    quiz_id: uuid.UUID,
    submission_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """Admin: bitta topshiriq bo'yicha savol-javob batafsil ko'rinishi"""
    quiz = await db.get(Quiz, quiz_id)
    if not quiz:
        raise HTTPException(404, "Test topilmadi")

    sub = await db.get(QuizSubmission, submission_id)
    if not sub or sub.quiz_id != quiz_id:
        raise HTTPException(404, "Topshiriq topilmadi")

    teacher = await db.get(Teacher, sub.teacher_id)
    user = await db.get(User, teacher.user_id) if teacher else None

    questions = (await db.execute(
        select(QuizQuestion).where(QuizQuestion.quiz_id == quiz_id)
        .order_by(QuizQuestion.order_num)
    )).scalars().all()

    answers = sub.answers or {}

    def _option_text(q, letter):
        return {"A": q.option_a, "B": q.option_b, "C": q.option_c, "D": q.option_d}.get(letter)

    def _normalize_given(q, given):
        """Talaba yuborgan javobni variant matniga aylantirish."""
        if given is None:
            return None
        gs = str(given).strip()
        if len(gs) == 1 and gs.upper() in ("A", "B", "C", "D"):
            return (_option_text(q, gs.upper()) or gs).strip()
        return gs

    details = []
    for q in questions:
        correct_text = (_option_text(q, q.correct) or "").strip()
        given_text   = _normalize_given(q, answers.get(str(q.id)))
        is_correct   = bool(given_text) and given_text == correct_text
        details.append({
            "id":            str(q.id),
            "order_num":     q.order_num,
            "question":      q.question,
            "options": {
                "A": q.option_a, "B": q.option_b,
                "C": q.option_c, "D": q.option_d,
            },
            "correct_letter": q.correct,
            "correct_text":   correct_text,
            "given_text":     given_text,
            "is_correct":     is_correct,
            "answered":       given_text is not None,
        })

    # Haqiqiy natijani qayta hisoblash (variant matni bo'yicha)
    correct_count = sum(1 for d in details if d["is_correct"])
    total_q       = len(questions)
    score_pct     = round(correct_count / total_q * 100, 2) if total_q else 0
    passed        = score_pct >= 90

    return {
        "success": True,
        "data": {
            "submission_id":     str(sub.id),
            "quiz_id":           str(quiz.id),
            "quiz_title":        quiz.title,
            "subject":           quiz.subject,
            "teacher_name":      user.full_name if user else None,
            "score_pct":         score_pct,
            "passed":            passed,
            "indicator_applied": sub.indicator_applied,
            "submitted_at":      str(sub.submitted_at) if sub.submitted_at else None,
            "total":             total_q,
            "correct_count":     correct_count,
            "questions":         details,
        }
    }


# ── O'QITUVCHI: O'z yechimini batafsil ko'rish ─────────────────────────────

@router.get("/quizzes/{quiz_id}/my-submission")
async def get_my_submission(
    quiz_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """O'qituvchi o'z testini batafsil ko'rish: savol-javob, AI sifat, natija"""
    quiz = await db.get(Quiz, quiz_id)
    if not quiz:
        raise HTTPException(404, "Test topilmadi")

    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher or quiz.teacher_id != teacher.id:
        raise HTTPException(403, "Faqat o'z testingizni ko'rishingiz mumkin")

    sub = (await db.execute(
        select(QuizSubmission).where(
            QuizSubmission.quiz_id == quiz_id,
            QuizSubmission.teacher_id == teacher.id,
        )
    )).scalar_one_or_none()
    if not sub:
        raise HTTPException(404, "Bu testni hali yechmagansiz")

    questions = (await db.execute(
        select(QuizQuestion).where(QuizQuestion.quiz_id == quiz_id)
        .order_by(QuizQuestion.order_num)
    )).scalars().all()

    answers = sub.answers or {}

    def _option_text(q, letter):
        return {"A": q.option_a, "B": q.option_b, "C": q.option_c, "D": q.option_d}.get(letter)

    def _normalize_given(q, given):
        if given is None:
            return None
        gs = str(given).strip()
        if len(gs) == 1 and gs.upper() in ("A", "B", "C", "D"):
            return (_option_text(q, gs.upper()) or gs).strip()
        return gs

    details = []
    for q in questions:
        correct_text = (_option_text(q, q.correct) or "").strip()
        given_text   = _normalize_given(q, answers.get(str(q.id)))
        is_correct   = bool(given_text) and given_text == correct_text
        details.append({
            "id":            str(q.id),
            "order_num":     q.order_num,
            "question":      q.question,
            "options": {
                "A": q.option_a, "B": q.option_b,
                "C": q.option_c, "D": q.option_d,
            },
            "correct_letter": q.correct,
            "correct_text":   correct_text,
            "given_text":     given_text,
            "is_correct":     is_correct,
            "answered":       given_text is not None,
        })

    # AI sifat ma'lumotlari
    ai_q = quiz.ai_quality or {}
    ai_score      = ai_q.get("quality_score", 0)
    ai_acceptable = ai_q.get("is_acceptable", True)

    # Haqiqiy natijani qayta hisoblash (variant matni bo'yicha) —
    # eski submissionlarda DB'dagi score_pct noto'g'ri bo'lishi mumkin
    correct_count = sum(1 for d in details if d["is_correct"])
    total_q       = len(questions)
    score_pct     = round(correct_count / total_q * 100, 2) if total_q else 0
    passed        = score_pct >= 90

    return {
        "success": True,
        "data": {
            "submission_id":     str(sub.id),
            "quiz_id":           str(quiz.id),
            "quiz_title":        quiz.title,
            "subject":           quiz.subject,
            "year":              quiz.year,
            "month":             quiz.month,
            "score_pct":         score_pct,
            "passed":            passed,
            "indicator_applied": sub.indicator_applied,
            "submitted_at":      str(sub.submitted_at) if sub.submitted_at else None,
            "total":             total_q,
            "correct_count":     correct_count,
            "ai_score":          ai_score,
            "ai_acceptable":     ai_acceptable,
            "ai_verdict":        ai_q.get("verdict"),
            "ai_summary":        ai_q.get("summary"),
            "final_passed":      bool(passed and ai_acceptable),
            "questions":         details,
        }
    }
