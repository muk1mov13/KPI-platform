# Quiz Proctoring — Dizayn Spesifikatsiyasi

**Sana:** 2026-06-01  
**Muallif:** muk1mov13  
**Status:** Tasdiqlangan

---

## Maqsad

O'qituvchi o'z testini yechayotganda shaffoflikni ta'minlash: tab almashtirish, full-screen dan chiqish va copy-paste harakatlarini aniqlash, ogohlantirish, buzilishlarni backendga yozish va 5 ta buzilishdan keyin testni avtomatik topshirish.

---

## Qamrov

- **Fayl (frontend):** `frontend/src/pages/teacher/TeacherQuizzes.jsx`
- **Fayl (backend):** `backend/app/api/v1/quizzes.py`, `backend/app/models/models.py`
- **Migration:** `backend/alembic/versions/0002_quiz_proctoring.py`
- **Admin panel:** `frontend/src/pages/admin/AdminQuizzes.jsx` (violations ko'rinishi)

---

## Frontend arxitekturasi

### Yangi komponentlar (`TeacherQuizzes.jsx` ichida)

```
SolveScreen
  ├── PreTestWarning     ← test boshlanishidan oldin ogohlantirish ekrani
  ├── ProctoringEngine   ← render qilmaydi, faqat eventlarni tinglaydi
  ├── TimerBar           ← countdown + progress bar
  └── [mavjud savollar UI — o'zgarmaydi]
```

### PreTestWarning

- `solving` set bo'lganda, savollar ko'rsatilishidan oldin chiqadi
- Ko'rsatadigan ma'lumotlar:
  - Vaqt limiti: `questions.length × 2` daqiqa
  - Full-screen rejim majburiy
  - Tab almashtirish taqiqlangan (5 ta buzilish = avtomatik topshirish)
  - Copy-paste taqiqlangan
- "Boshlash" tugmasi bosilganda: `document.documentElement.requestFullscreen()` chaqiriladi va `testStarted = true` holatga o'tadi

### ProctoringEngine (hidden komponent)

`useEffect` ichida event listenerlar:

| Event | Trigger sharti | Buzilish turi |
|-------|---------------|---------------|
| `visibilitychange` | `document.hidden === true` | `"tab_switch"` |
| `fullscreenchange` | `!document.fullscreenElement` | `"fullscreen_exit"` |
| `copy` | har doim | `"copy_attempt"` |
| `keydown` | `Ctrl+C`, `Ctrl+A`, `Ctrl+V` | `"copy_attempt"` |
| `contextmenu` | har doim | `"copy_attempt"` (preventDefault) |

Har buzilishda:
1. `violations` array ga `{ type: string, timestamp: ISO-string }` qo'shiladi
2. Toast ogohlantirish: "⚠️ Buzilish #{n}: [tur]. 5 tadan keyin test avtomatik topshiriladi."
3. `violationCount >= 5` bo'lsa → `submitSolve(autoSubmit=true)` chaqiriladi

Copy-paste uchun `event.preventDefault()` — brauzerda nusxalash bloklanadi.

Fullscreen chiqilganda: `requestFullscreen()` qayta chaqiriladi (bir marta, keyin buzilish hisoblanadi).

### TimerBar

- Boshlang'ich qiymat: `questions.length × 120` soniya
- `setInterval(1s)` bilan kamayadi
- Visual: progress bar (to'liq → bo'sh), ranglar:
  - `> 50%` → ko'k (`#3b82f6`)
  - `20–50%` → sariq (`#f59e0b`)
  - `< 20%` → qizil (`#ef4444`) + pulsatsiya
- `timeLeft === 0` → `submitSolve(autoSubmit=true)` (vaqt tugadi)
- Format: `MM:SS`

### State o'zgarishlari `SolveScreen` da

```js
const [testStarted, setTestStarted] = useState(false);
const [violations, setViolations] = useState([]);       // [{type, timestamp}]
const [timeLeft, setTimeLeft] = useState(null);         // soniyalarda
const [autoSubmitted, setAutoSubmitted] = useState(false);
```

`submitSolve` funksiyasiga `autoSubmit = false` parametr qo'shiladi. Submit paytida:
```js
body: {
  answers,
  violations_count: violations.length,
  violation_log: violations,
  auto_submitted: autoSubmit || timeLeft === 0,
}
```

---

## Backend o'zgarishlari

### `QuizSubmission` modeli — yangi ustunlar

```python
violations_count = Column(Integer,  default=0,    nullable=True)
violation_log    = Column(JSONB,    default=list,  nullable=True)
auto_submitted   = Column(Boolean,  default=False, nullable=True)
```

### `submit_quiz` endpointi — qo'shimcha maydonlar

```python
violations_count = body.get("violations_count", 0)
violation_log    = body.get("violation_log", [])
auto_submitted   = body.get("auto_submitted", False)
```

`QuizSubmission` yaratilganda bu uch maydon saqlanadi. KPI hisoblash logikasi o'zgarmaydi.

### `list_quiz_submissions` endpointi — response ga qo'shiladi

```python
"violations_count": s.violations_count or 0,
"auto_submitted":   s.auto_submitted or False,
```

### Alembic migration — `0002_quiz_proctoring.py`

```sql
ALTER TABLE quiz_submissions ADD COLUMN violations_count INTEGER DEFAULT 0;
ALTER TABLE quiz_submissions ADD COLUMN violation_log    JSONB   DEFAULT '[]';
ALTER TABLE quiz_submissions ADD COLUMN auto_submitted   BOOLEAN DEFAULT false;
```

---

## Admin paneli

### Submissions jadvalida

- `violations_count > 0` bo'lsa sariq badge: `⚠️ 3 buzilish`
- `auto_submitted = true` bo'lsa qizil badge: `🚨 Avtomatik`
- Badge bosilganda violation log modali ochiladi

### Violations log modali

```
┌─ Proctoring Hisoboti ─────────────────────────┐
│ Test: [quiz_title]  O'qituvchi: [name]         │
│ Jami buzilish: 3    Avtomatik topshirildi: Yo'q│
├───────────────────────────────────────────────┤
│ # │ Tur             │ Vaqt                     │
│ 1 │ 🔀 Tab switch   │ 14:23:01                 │
│ 2 │ 📋 Copy attempt │ 14:25:44                 │
│ 3 │ 🖥️ Fullscreen   │ 14:27:12                 │
└───────────────────────────────────────────────┘
```

---

## Cheklovlar va eslatmalar

- **Fullscreen API** ba'zi mobil brauzerlarda ishlamaydi — bu holda ogohlantirish ko'rsatiladi, lekin bloklanmaydi.
- **`copy` event bloklash** faqat `SolveScreen` aktiv bo'lganda ishlaydi (cleanup `useEffect` return da).
- **Vaqt o'tishi submit** ham `violations_count` ga ta'sir qilmaydi — alohida holat.
- Mavjud submissionlar uchun yangi ustunlar `NULL` bo'ladi — migration `DEFAULT` bilan xavfsiz.
