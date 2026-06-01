# Quiz Proctoring Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O'qituvchi testni yechayotganda shaffoflikni ta'minlash: tab switch, fullscreen exit, copy-paste buzilishlarini aniqlash, 5 ta buzilishda avtomatik submit, buzilishlarni DB ga saqlash va admin panelida ko'rsatish.

**Architecture:** Frontend — `SolveScreen` ichiga `PreTestWarning`, `ProctoringEngine` (event listener), `TimerBar` komponentlari qo'shiladi. Backend — `QuizSubmission` modeliga 3 yangi ustun, `submit_quiz` endpointiga violations ma'lumotlari qabul qilinadi. Admin — submissions ro'yxatida violations badge va modal.

**Tech Stack:** React 18 (useState, useEffect, useRef), Fullscreen API, Visibility API, FastAPI, SQLAlchemy 2, Alembic, PostgreSQL JSONB

---

## Fayl xaritasi

| Fayl | O'zgarish turi |
|------|---------------|
| `backend/app/models/models.py` | Modify — `QuizSubmission`ga 3 ustun |
| `backend/alembic/versions/0008_quiz_proctoring.py` | Create — yangi migration |
| `backend/app/api/v1/quizzes.py` | Modify — `submit_quiz` + `list_quiz_submissions` |
| `frontend/src/pages/teacher/TeacherQuizzes.jsx` | Modify — 3 yangi komponent + SolveScreen yangilanishi |
| `frontend/src/pages/admin/QuizzesAdminPage.jsx` | Modify — violations badge + ViolationsModal |

---

## Task 1: Backend — QuizSubmission modeli va migration

**Files:**
- Modify: `backend/app/models/models.py` (lines 435–446)
- Create: `backend/alembic/versions/0008_quiz_proctoring.py`

- [ ] **Step 1: `QuizSubmission` modeliga 3 ustun qo'shish**

`backend/app/models/models.py` — `QuizSubmission` klassi oxiriga (line 446 dan keyin, `quiz = relationship(...)` dan oldin):

```python
class QuizSubmission(Base):
    __tablename__ = "quiz_submissions"
    id                = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    quiz_id           = Column(UUID(as_uuid=True), ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False)
    teacher_id        = Column(UUID(as_uuid=True), ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False)
    answers           = Column(JSONB, nullable=False)
    score_pct         = Column(Numeric(5, 2), nullable=False)
    passed            = Column(Boolean, nullable=False)
    indicator_applied = Column(Boolean, default=False)
    violations_count  = Column(Integer, default=0, nullable=True)
    violation_log     = Column(JSONB, default=list, nullable=True)
    auto_submitted    = Column(Boolean, default=False, nullable=True)
    submitted_at      = Column(DateTime, default=datetime.utcnow)
    quiz              = relationship("Quiz", back_populates="submissions")
    teacher           = relationship("Teacher")
```

- [ ] **Step 2: Yangi alembic migration fayl yaratish**

`backend/alembic/versions/0008_quiz_proctoring.py` ni to'liq quyidagi kontent bilan yarating:

```python
"""Quiz submissions — proctoring columns

Revision ID: 0008_quiz_proctoring
Revises: 0007_task_priority_review
Create Date: 2026-06-01
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0008_quiz_proctoring"
down_revision = "0007_task_priority_review"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "quiz_submissions",
        sa.Column("violations_count", sa.Integer(), nullable=True, server_default="0"),
    )
    op.add_column(
        "quiz_submissions",
        sa.Column("violation_log", postgresql.JSONB(), nullable=True, server_default="'[]'"),
    )
    op.add_column(
        "quiz_submissions",
        sa.Column("auto_submitted", sa.Boolean(), nullable=True, server_default="false"),
    )


def downgrade() -> None:
    op.drop_column("quiz_submissions", "auto_submitted")
    op.drop_column("quiz_submissions", "violation_log")
    op.drop_column("quiz_submissions", "violations_count")
```

- [ ] **Step 3: Migration ni qo'llash**

```bash
cd backend
alembic upgrade head
```

Kutilgan output:
```
INFO  [alembic.runtime.migration] Running upgrade 0007_task_priority_review -> 0008_quiz_proctoring, Quiz submissions — proctoring columns
```

- [ ] **Step 4: Tekshirish — ustunlar paydo bo'lganini tasdiqlash**

```bash
cd backend
python -c "
from app.db.session import sync_engine
from sqlalchemy import text, inspect
with sync_engine.connect() as conn:
    cols = [c['name'] for c in inspect(sync_engine).get_columns('quiz_submissions')]
    print(cols)
    assert 'violations_count' in cols
    assert 'violation_log' in cols
    assert 'auto_submitted' in cols
    print('OK: barcha ustunlar mavjud')
"
```

Agar loyihada `sync_engine` yo'q bo'lsa, to'g'ridan-to'g'ri psql bilan tekshiring:
```bash
psql $DATABASE_URL -c "\d quiz_submissions" | grep -E "violations|auto_submitted"
```

- [ ] **Step 5: Commit**

```bash
git add backend/app/models/models.py backend/alembic/versions/0008_quiz_proctoring.py
git commit -m "feat: add proctoring columns to QuizSubmission model and migration"
```

---

## Task 2: Backend — endpoint yangilanishi

**Files:**
- Modify: `backend/app/api/v1/quizzes.py`

### 2a — `submit_quiz` endpointi

- [ ] **Step 1: `submit_quiz` da violations maydonlarini qabul qilish**

`backend/app/api/v1/quizzes.py` ichida `submit_quiz` funksiyasida `answers: dict = body.get("answers", {})` qatoridan keyin quyidagi 3 qatorni qo'shing:

```python
    answers: dict          = body.get("answers", {})
    violations_count: int  = body.get("violations_count", 0)
    violation_log: list    = body.get("violation_log", [])
    auto_submitted: bool   = body.get("auto_submitted", False)
```

- [ ] **Step 2: `QuizSubmission` yaratishda yangi maydonlarni uzatish**

Bir xil faylda `submission = QuizSubmission(...)` blokini toping va quyidagi ko'rinishga keltiring:

```python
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
```

### 2b — `list_quiz_submissions` endpointi

- [ ] **Step 3: Response ga violations ma'lumotlarini qo'shish**

`list_quiz_submissions` funksiyasida `out.append({...})` blokini toping. `"indicator_applied"` qatoridan keyin quyidagi ikki qatorni qo'shing:

```python
            "violations_count": s.violations_count or 0,
            "auto_submitted":   s.auto_submitted or False,
```

- [ ] **Step 4: Swagger orqali tekshirish**

Backend ishga tushirib `http://localhost:8000/api/docs` oching. `POST /api/v1/quizzes/{quiz_id}/submit` endpointini toping. Request body sifatida quyidagi JSON bilan sinab ko'ring:

```json
{
  "answers": {},
  "violations_count": 2,
  "violation_log": [
    {"type": "tab_switch", "timestamp": "2026-06-01T10:00:00.000Z"},
    {"type": "copy_attempt", "timestamp": "2026-06-01T10:01:00.000Z"}
  ],
  "auto_submitted": false
}
```

Response da hech qanday `422 Validation Error` bo'lmasligi kerak (yangi maydonlar optional).

- [ ] **Step 5: Commit**

```bash
git add backend/app/api/v1/quizzes.py
git commit -m "feat: accept and store proctoring data in submit_quiz endpoint"
```

---

## Task 3: Frontend — `PreTestWarning` komponenti

**Files:**
- Modify: `frontend/src/pages/teacher/TeacherQuizzes.jsx`

- [ ] **Step 1: `PreTestWarning` komponentini `SolveScreen` funksiyasidan OLDIN qo'shish**

`TeacherQuizzes.jsx` da `/* ── Solve Screen ──` kommentidan OLDIN (line 475 dan oldin) quyidagi komponentni qo'shing:

```jsx
/* ── Pre-Test Warning ──────────────────────────────────────────────── */
function PreTestWarning({ quiz, questionCount, onStart }) {
  const totalMinutes = questionCount * 2;
  const [starting, setStarting] = useState(false);

  const handleStart = async () => {
    setStarting(true);
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      // Fullscreen qo'llab-quvvatlanmasa — davom etamiz
    }
    onStart();
  };

  const rules = [
    { icon: "⏱", text: `Vaqt limiti: ${totalMinutes} daqiqa (${questionCount} savol × 2 daqiqa)`, color: "#1d4ed8", bg: "#eff6ff", border: "#bfdbfe" },
    { icon: "🖥️", text: "Full-screen rejim majburiy — chiqsangiz buzilish hisoblanadi", color: "#7c3aed", bg: "#f5f3ff", border: "#ddd6fe" },
    { icon: "🔀", text: "Tab almashtirish taqiqlangan — boshqa tab/oynaga o'tsangiz buzilish", color: "#d97706", bg: "#fffbeb", border: "#fde68a" },
    { icon: "📋", text: "Nusxalash (Ctrl+C) va o'ng tugma taqiqlangan", color: "#dc2626", bg: "#fef2f2", border: "#fecaca" },
    { icon: "⚠️", text: "5 ta buzilishdan keyin test avtomatik topshiriladi", color: "#991b1b", bg: "#fef2f2", border: "#fecaca" },
  ];

  return (
    <div style={{ maxWidth: 520, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16, paddingBottom: 32 }}>
      <div style={{ background: "linear-gradient(130deg,#0f172a 0%,#1e3a5f 60%,#3b82f6 100%)", borderRadius: 20, padding: "22px 24px" }}>
        <h1 style={{ fontSize: 18, fontWeight: 800, color: "white", margin: "0 0 4px" }}>{quiz.title}</h1>
        <p style={{ fontSize: 12, color: "rgba(191,219,254,0.8)", margin: 0 }}>
          {quiz.subject} — {questionCount} ta savol
        </p>
      </div>

      <div style={{ background: "white", borderRadius: 16, border: "1.5px solid #e2e8f0", padding: "20px 22px", boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }}>
        <h2 style={{ fontSize: 15, fontWeight: 800, color: "#0f172a", margin: "0 0 14px" }}>
          🔒 Proctoring qoidalari
        </h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {rules.map(({ icon, text, color, bg, border }, i) => (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 14px", borderRadius: 10, background: bg, border: `1px solid ${border}` }}>
              <span style={{ fontSize: 16, flexShrink: 0, lineHeight: 1.4 }}>{icon}</span>
              <span style={{ fontSize: 13, color, fontWeight: 600, lineHeight: 1.4 }}>{text}</span>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={handleStart}
        disabled={starting}
        style={{
          padding: "15px",
          borderRadius: 14,
          border: "none",
          background: starting ? "#e2e8f0" : "linear-gradient(135deg,#3b82f6,#6366f1)",
          color: starting ? "#94a3b8" : "white",
          fontWeight: 700,
          fontSize: 15,
          cursor: starting ? "not-allowed" : "pointer",
          boxShadow: starting ? "none" : "0 6px 20px rgba(59,130,246,0.35)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        {starting ? "Yuklanmoqda..." : <><Play size={18} /> Testni Boshlash</>}
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Sintaksis xatosiz yuklanishini tekshirish**

`npm run dev` ishga tushirib, brauzer konsolida hech qanday sintaksis xatosi yo'qligini tekshiring. `PreTestWarning` hali SolveScreen ga ulanmagan — bu Task 4 da qilinadi.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/teacher/TeacherQuizzes.jsx
git commit -m "feat: add PreTestWarning component for quiz proctoring"
```

---

## Task 4: Frontend — `ProctoringEngine` va `TimerBar` komponentlari

**Files:**
- Modify: `frontend/src/pages/teacher/TeacherQuizzes.jsx`

- [ ] **Step 1: `ProctoringEngine` komponentini `PreTestWarning` dan keyin qo'shish**

```jsx
/* ── Proctoring Engine (hidden) ────────────────────────────────────── */
function ProctoringEngine({ onViolation }) {
  const onViolationRef = useRef(onViolation);
  onViolationRef.current = onViolation;

  useEffect(() => {
    const fire = (type) => onViolationRef.current(type);

    const onVisibility = () => {
      if (document.hidden) fire("tab_switch");
    };
    const onFullscreen = () => {
      if (!document.fullscreenElement) {
        fire("fullscreen_exit");
        document.documentElement.requestFullscreen?.().catch(() => {});
      }
    };
    const onKeydown = (e) => {
      if (e.ctrlKey && ["c", "a", "v"].includes(e.key.toLowerCase())) {
        e.preventDefault();
        fire("copy_attempt");
      }
    };
    const onContextmenu = (e) => {
      e.preventDefault();
      fire("copy_attempt");
    };

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("keydown", onKeydown);
    document.addEventListener("contextmenu", onContextmenu);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("keydown", onKeydown);
      document.removeEventListener("contextmenu", onContextmenu);
    };
  }, []);

  return null;
}
```

- [ ] **Step 2: `TimerBar` komponentini `ProctoringEngine` dan keyin qo'shish**

```jsx
/* ── Timer Bar ─────────────────────────────────────────────────────── */
function TimerBar({ totalSeconds, onExpire }) {
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(id);
          setTimeout(() => onExpireRef.current(), 0);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const pct = totalSeconds > 0 ? (timeLeft / totalSeconds) * 100 : 0;
  const barColor = pct > 50 ? "#3b82f6" : pct > 20 ? "#f59e0b" : "#ef4444";
  const mins = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const secs = String(timeLeft % 60).padStart(2, "0");

  return (
    <div style={{ background: "white", borderRadius: 14, padding: "12px 18px", border: `1.5px solid ${pct < 20 ? "#fecaca" : "#e2e8f0"}`, boxShadow: "0 2px 8px rgba(0,0,0,0.05)", transition: "border-color 0.5s" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#64748b" }}>⏱ Qolgan vaqt</span>
        <span style={{ fontSize: 20, fontWeight: 900, color: barColor, fontVariantNumeric: "tabular-nums" }}>
          {mins}:{secs}
        </span>
      </div>
      <div style={{ height: 6, background: "#f1f5f9", borderRadius: 99, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: barColor, borderRadius: 99, transition: "width 1s linear, background 0.5s" }} />
      </div>
    </div>
  );
}
```

- [ ] **Step 3: `SolveScreen` state va `submitSolve` ni yangilash**

`SolveScreen` funksiyasini quyidagicha yangilang (faqat o'zgargan qismlar ko'rsatilgan):

```jsx
function SolveScreen({ solving, onBack, onDone }) {
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [testStarted, setTestStarted] = useState(false);
  const [violations, setViolations] = useState([]);

  // Fullscreen'dan chiqish yordamchi funksiya
  const exitFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleBack = () => {
    exitFullscreen();
    onBack();
  };

  const submitSolve = async (autoSubmit = false) => {
    if (submitting) return;
    if (!autoSubmit) {
      const unanswered = solving.questions.filter((q) => !answers[q.id]);
      if (unanswered.length > 0)
        return toast.error(`${unanswered.length} ta savol javobsiz`);
    }
    setSubmitting(true);
    exitFullscreen();
    try {
      const r = await quizzesAPI.submit(solving.quiz.id, {
        answers,
        violations_count: violations.length,
        violation_log: violations,
        auto_submitted: autoSubmit,
      });
      setResult(r.data.data);
      onDone();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Yuborishda xato");
    } finally {
      setSubmitting(false);
    }
  };

  // Violation qo'shish va 5 ta to'lganda avtomatik submit
  const addViolation = (type) => {
    const labels = {
      tab_switch: "Tab almashtirildi",
      fullscreen_exit: "Full-screen dan chiqildi",
      copy_attempt: "Nusxalash urinishi",
    };
    setViolations((prev) => {
      const newV = [...prev, { type, timestamp: new Date().toISOString() }];
      const count = newV.length;
      toast.error(
        `⚠️ Buzilish #${count}: ${labels[type] || type}.${count < 5 ? ` ${5 - count} ta qoldi.` : " Test topshirilmoqda!"}`,
        { duration: 3000 }
      );
      return newV;
    });
  };

  // 5 ta buzilishda avtomatik submit
  useEffect(() => {
    if (violations.length >= 5 && testStarted && !result) {
      submitSolve(true);
    }
  }, [violations.length]);

  // PreTestWarning ekrani
  if (!testStarted) {
    return (
      <PreTestWarning
        quiz={solving.quiz}
        questionCount={solving.questions.length}
        onStart={() => setTestStarted(true)}
      />
    );
  }

  // Natija ekrani (mavjud result render kodi o'zgarmaydi)
  if (result) {
    // ... mavjud result JSX ...
  }

  // Test yechish ekrani
  const answered = Object.keys(answers).length;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, paddingBottom: 32, maxWidth: 720, margin: "0 auto" }}>
      <ProctoringEngine onViolation={addViolation} />

      {/* Timer */}
      <TimerBar
        totalSeconds={solving.questions.length * 120}
        onExpire={() => submitSolve(true)}
      />

      {/* Violations counter */}
      {violations.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderRadius: 12, background: violations.length >= 4 ? "#fef2f2" : "#fffbeb", border: `1.5px solid ${violations.length >= 4 ? "#fecaca" : "#fde68a"}` }}>
          <AlertTriangle size={15} color={violations.length >= 4 ? "#dc2626" : "#d97706"} />
          <span style={{ fontSize: 13, fontWeight: 700, color: violations.length >= 4 ? "#dc2626" : "#92400e" }}>
            Buzilishlar: {violations.length}/5
            {violations.length >= 4 && " — Keyingi buzilishda test topshiriladi!"}
          </span>
        </div>
      )}

      {/* Mavjud header (title, subject, savol soni) */}
      {/* ... onBack → handleBack bilan almashtiring ... */}

      {/* Mavjud progress bar */}
      {/* Mavjud questions list */}
      {/* Mavjud submit button */}
    </div>
  );
}
```

**MUHIM:** Mavjud header ichidagi `onClick={onBack}` ni `onClick={handleBack}` bilan almashtiring (ikkita joy: header `X` tugmasi va progress seksiyasidagi orqaga tugma).

- [ ] **Step 4: `onBack` → `handleBack` almashtirishni bajarish**

`SolveScreen` ichidagi test yechish ekranida `onBack` ikki joyda ishlatilgan:
1. Header dagi `<button onClick={onBack}>` (line ~866) → `onClick={handleBack}` qiling
2. Header dagi orqaga tugma ham `onBack` dan foydalanadi → `handleBack` qiling

- [ ] **Step 5: Brauzerda to'liq oqimni tekshirish**

1. `approved` statusli testga kiring → `PreTestWarning` ekrani ko'rinishi kerak
2. "Testni Boshlash" bosing → Brauzer fullscreen so'rashi kerak
3. Test ekranida `TimerBar` va `ProctoringEngine` active bo'lishi kerak
4. Boshqa tabga o'ting → Toast ogohlantirish ko'rinishi kerak: "⚠️ Buzilish #1: Tab almashtirildi. 4 ta qoldi."
5. Violations counter: `Buzilishlar: 1/5`
6. `Ctrl+C` bosing → ogohlantirish, nusxalash bloklanishi kerak

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/teacher/TeacherQuizzes.jsx
git commit -m "feat: add ProctoringEngine, TimerBar, and proctoring state to SolveScreen"
```

---

## Task 5: Admin paneli — violations badge va modal

**Files:**
- Modify: `frontend/src/pages/admin/QuizzesAdminPage.jsx`

- [ ] **Step 1: `ViolationsModal` komponentini faylning boshiga (boshqa komponentlar orasiga) qo'shish**

`QuizzesAdminPage.jsx` da `FilterTab` funksiyasidan OLDIN quyidagi komponentni qo'shing:

```jsx
/* ── Violations Modal ───────────────────────────────────────────────── */
function ViolationsModal({ submission, onClose }) {
  const log = submission.violation_log || [];
  const typeLabels = {
    tab_switch:      { icon: "🔀", label: "Tab almashtirish" },
    fullscreen_exit: { icon: "🖥️", label: "Full-screen chiqish" },
    copy_attempt:    { icon: "📋", label: "Nusxalash urinishi" },
  };

  return (
    <ModalWrap onClose={onClose}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
        <div>
          <h2 style={{ fontSize: 16, fontWeight: 800, color: "#0f172a", margin: "0 0 2px" }}>
            🔒 Proctoring Hisoboti
          </h2>
          <p style={{ fontSize: 12, color: "#64748b", margin: 0 }}>{submission.teacher_name}</p>
        </div>
        <button onClick={onClose} style={{ background: "#f1f5f9", border: "none", borderRadius: 8, padding: 8, cursor: "pointer" }}>
          <X size={16} color="#64748b" />
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
        <div style={{ padding: "12px 16px", borderRadius: 12, background: submission.violations_count > 0 ? "#fef2f2" : "#f0fdf4", border: `1.5px solid ${submission.violations_count > 0 ? "#fecaca" : "#bbf7d0"}` }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", marginBottom: 4 }}>JAMI BUZILISH</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: submission.violations_count > 0 ? "#dc2626" : "#16a34a" }}>
            {submission.violations_count}
          </div>
        </div>
        <div style={{ padding: "12px 16px", borderRadius: 12, background: submission.auto_submitted ? "#fef2f2" : "#f0fdf4", border: `1.5px solid ${submission.auto_submitted ? "#fecaca" : "#bbf7d0"}` }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#64748b", marginBottom: 4 }}>AVTOMATIK</div>
          <div style={{ fontSize: 14, fontWeight: 800, color: submission.auto_submitted ? "#dc2626" : "#16a34a", marginTop: 6 }}>
            {submission.auto_submitted ? "🚨 Ha" : "✅ Yo'q"}
          </div>
        </div>
      </div>

      {log.length === 0 ? (
        <div style={{ textAlign: "center", padding: "24px", color: "#94a3b8", fontSize: 13 }}>
          ✅ Buzilishlar qayd etilmagan
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#374151", marginBottom: 4 }}>Buzilishlar ro'yxati:</div>
          {log.map((v, i) => {
            const meta = typeLabels[v.type] || { icon: "❓", label: v.type };
            const time = v.timestamp ? new Date(v.timestamp).toLocaleTimeString() : "—";
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 10, background: "#fef2f2", border: "1px solid #fecaca" }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>{meta.icon}</span>
                <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: "#7f1d1d" }}>{meta.label}</span>
                <span style={{ fontSize: 11, color: "#94a3b8", flexShrink: 0 }}>{time}</span>
              </div>
            );
          })}
        </div>
      )}
    </ModalWrap>
  );
}
```

**ESLATMA:** `ViolationsModal` `ModalWrap` va `X` komponentlaridan foydalanadi — ular allaqachon faylda mavjud.

- [ ] **Step 2: Violations modal uchun state qo'shish**

`QuizzesAdminPage` asosiy komponentida state qo'shish. `const [detail, setDetail] = useState(null)` qatoridan keyin:

```jsx
const [violationsModal, setViolationsModal] = useState(null); // submission object
```

- [ ] **Step 3: Submissions ro'yxatida violations badge qo'shish**

`submissions.map((s) => { ... })` blokida score_pct ko'rsatilgan joydan (`{Number(s.score_pct).toFixed(0)}%`) keyin violations badge qo'shing:

```jsx
{s.violations_count > 0 && (
  <button
    onClick={(e) => {
      e.stopPropagation();
      setViolationsModal(s);
    }}
    style={{
      display: "flex",
      alignItems: "center",
      gap: 4,
      padding: "3px 8px",
      borderRadius: 8,
      background: s.auto_submitted ? "#fef2f2" : "#fffbeb",
      border: `1px solid ${s.auto_submitted ? "#fecaca" : "#fde68a"}`,
      color: s.auto_submitted ? "#dc2626" : "#d97706",
      fontSize: 11,
      fontWeight: 700,
      cursor: "pointer",
    }}
  >
    {s.auto_submitted ? "🚨" : "⚠️"} {s.violations_count}
  </button>
)}
```

- [ ] **Step 4: `ViolationsModal` ni render qilish**

`QuizzesAdminPage` return blokining eng oxirida (boshqa modallar yonida) qo'shing:

```jsx
{violationsModal && (
  <ViolationsModal
    submission={violationsModal}
    onClose={() => setViolationsModal(null)}
  />
)}
```

- [ ] **Step 5: Brauzerda tekshirish**

1. Admin panelida `Yechildi` statusli test tanlang
2. "Yechgan o'qituvchilar" bo'limida submission ko'rinishi kerak
3. Agar `violations_count > 0` bo'lsa — sariq/qizil badge ko'rinishi kerak
4. Badge bosing → `ViolationsModal` ochilishi kerak
5. Modal ichida buzilishlar ro'yxati ko'rinishi kerak

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/admin/QuizzesAdminPage.jsx
git commit -m "feat: add violations badge and ViolationsModal to admin quiz submissions"
```

---

## Task 6: Yakuniy integratsiya tekshiruvi

- [ ] **Step 1: To'liq oqimni sinash**

1. Teacher sifatida kirib, `approved` statusli testni toping
2. "Yechish" tugmasini bosing → `PreTestWarning` ko'rinishi kerak
3. "Testni Boshlash" bosing → Brauzer fullscreen so'rashi kerak, `TimerBar` ko'rinishi kerak
4. Boshqa tabga o'ting → ogohlantirish, violations counter ko'rinishi kerak
5. Barcha savollarga javob bering va "Natijani ko'rish" bosing
6. Natija ekranida result ko'rinishi kerak

- [ ] **Step 2: Backend violations saqlanganligini tekshirish**

```bash
psql $DATABASE_URL -c "
SELECT violations_count, auto_submitted, violation_log
FROM quiz_submissions
ORDER BY submitted_at DESC
LIMIT 3;
"
```

Yangi submissionlarda `violations_count` va `violation_log` to'ldirilgan bo'lishi kerak.

- [ ] **Step 3: Admin panelda violations ko'rinishini tekshirish**

Admin sifatida kirib, yechildi statusli testda submission badge va modal ochilishini tekshiring.

- [ ] **Step 4: Yakuniy commit**

```bash
git add .
git commit -m "feat: complete quiz proctoring — PreTestWarning, timer, violation tracking, admin view"
```

---

## Tezkor muammolar va yechimlar

| Muammo | Yechim |
|--------|--------|
| `requestFullscreen()` ishlamaydi | Xatolikni `catch` da ushlab, testni davom ettirish |
| Violations `useEffect` ikki marta ishlaydi (React StrictMode) | `submitting` check yoki `autoSubmittedRef` ishlatish |
| `violation_log` DB da `null` | `s.violation_log \|\| []` bilan tekshirish |
| Timer unmount da `setTimeLeft` xatosi | `useEffect` cleanup da `clearInterval` — allaqachon bor |
| Admin da `violations_count` undefined | `s.violations_count or 0` backend da kafolatlangan |
