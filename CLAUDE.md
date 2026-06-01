# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

OXU KPI Platform — a university teacher performance (KPI) tracking system built for Uzbekistan higher education. Teachers earn or lose points monthly across indicator categories; scores aggregate into a monthly grade. The UI is in Uzbek.

## Development Commands

### Docker (recommended — starts everything)
```bash
docker-compose up           # start all services (db, backend, frontend)
docker-compose up --build   # rebuild images before starting
docker-compose down         # stop
```

### Local backend (from `backend/`)
```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Requires `.env` — copy from `.env.example` and fill in `DATABASE_URL`, `SECRET_KEY`.

### Local frontend (from `frontend/`)
```bash
npm install
npm run dev     # Vite dev server on port 5173
npm run build
```

### Database migrations (from `backend/`)
```bash
alembic upgrade head                              # apply all migrations
alembic revision --autogenerate -m "description"  # generate migration from model changes
alembic downgrade -1                              # rollback one step
```
There is currently only one migration (`0001_full_rewrite.py`). When adding new models or columns, always create a new migration rather than editing the existing one.

### API docs
- Swagger UI: `http://localhost:8000/api/docs`
- Health check: `http://localhost:8000/api/health`

## Architecture

### Stack
- **Backend**: Python 3.12, FastAPI, SQLAlchemy 2 (async), PostgreSQL 16, Alembic, APScheduler
- **Frontend**: React 18, Vite, Zustand, Axios, Tailwind CSS, Recharts
- **Auth**: JWT (access + refresh tokens), bcrypt

### Backend structure
```
backend/app/
  main.py          — App entry, CORS, router registration, APScheduler setup
  core/
    config.py      — Settings (pydantic-settings, reads .env)
    security.py    — JWT create/decode, bcrypt helpers
    dependencies.py — FastAPI dependencies: get_current_user, require_admin, require_rahbar, require_any
  db/session.py    — Async SQLAlchemy engine + get_db dependency
  models/models.py — All SQLAlchemy models in one file
  schemas/schemas.py — All Pydantic schemas
  api/v1/          — One router file per domain (auth, users, teachers, kpi, ai, etc.)
  services/        — Business logic (kpi_service, ai_service, hemis_lms_service, etc.)
```

All API routes are prefixed `/api/v1`. All endpoints return `{"success": bool, "data": ...}`.

### KPI Scoring System (core domain logic)

Each `Indicator` has a `sign` (`+` or `-`) and a `base_score` which represents percentage points (e.g. 5 = +5%). When an admin records an `IndicatorRecord` for a teacher, the score stored is `+base_score` (plus-indicator done), `-base_score` (minus-indicator done), or `0` (not done).

Monthly KPI formula (in `kpi_service.calculate_monthly_kpi`):
```
total_score = Σ(done + indicators' base_score) − Σ(done − indicators' base_score)
```

- **No weights, no normalization.** Pure arithmetic sum of signed scores.
- `total_score` is unbounded (can be negative or exceed 100).
- `w1_score`, `w2_score`, `w3_score` in `KpiResult` store per-category raw sums (mapped by category code `W1`/`W2`/`W3`).
- `details` JSONB stores `{categories: [{cat_id, cat_name, cat_code, total_pct, max_pct, min_pct}]}`.

Grades: `Ustama` (total > 0), `Neytral` (total == 0), `Jarima` (total < 0). Never use the old grades A'lo/Yaxshi/Qoniqarli/Qoniqarsiz — they are fully removed.

**Indicator categories (3 total):**
- `W1` — O'quv-uslubiy faoliyat (12 indicators, codes `W1_*`)
- `W2` — Ilmiy-tadqiqot faoliyat (3 indicators, codes `W2_*`, including `W2_MAQOLA` for article bonuses)
- `W3` — Ustoz-shogird faoliyat (3 indicators, codes `W3_*`)

Article bonuses (written to `W2_MAQOLA` indicator): Mahalliy +5%, OAK +10%, Scopus/WoS +15%.

`KpiResult` stores the final monthly aggregated scores. It is recomputed any time indicators are saved (`bulk_upsert_records` triggers recalculation for all affected teachers). Auto-recalculation runs via APScheduler daily at 23:00, executing only on the last day of each month.

The system is fully dynamic: adding or removing indicators from the DB automatically affects all future KPI calculations without code changes.

### Role System

Three roles: `admin`, `kafedra_mudiri` (department head), `teacher`.

Users have a primary `role_id` (FK to `roles` table) plus an `extra_roles` ARRAY for multi-role assignments. The `_has_role()` function in `dependencies.py` checks both. Pre-built dependency factories:
- `require_admin` — admin only
- `require_rahbar` — admin or kafedra_mudiri
- `require_any` — any authenticated user

### Frontend Structure

```
frontend/src/
  api/index.js       — Single axios instance + all API call functions organized by domain
  store/authStore.js — Zustand persisted store: login, logout, fetchMe, hasRole()
  store/kpiStore.js  — Shared year/month/department filter state + grade color constants
  App.jsx            — Three separate role-based route trees: /admin, /kafedra, /teacher
  pages/
    admin/           — Admin-only pages
    kafedra/         — Department head pages
    teacher/         — Teacher self-service pages
    shared/          — MessagesPage, ProfilePage (all roles), PublicSurveyPage (no auth)
  components/
    layout/          — MainLayout, Sidebar, Topbar
    common/          — ProtectedRoute, reusable UI components
```

Vite proxies all `/api` requests to `http://localhost:8000` (or `VITE_API_PROXY_TARGET` env var). The `api/index.js` axios interceptor auto-refreshes expired access tokens using the refresh token; on failure it calls `forceLogout()`.

### AI Integration

`app/services/ai_service.py` uses Google Gemini via raw `httpx` (no SDK). Configured via `.env`:
- `AI_API_KEY` — Gemini API key
- `AI_MODEL` — default `gemini-1.5-flash`
- `AI_BASE_URL` — default `https://generativelanguage.googleapis.com/v1beta`

Every AI function has a rule-based fallback when Gemini is unavailable or returns an error. AI features: article level classification (Scopus/WoS, OAK, Mahalliy), teacher performance narrative, department ranking analysis, indicator trend suggestions.

### External Integrations

- **Hemis** (university info system) and **LMS/EOTM** — currently mock implementations in `hemis_lms_service.py`. Replace `_check_hemis_activity()` and `_check_lms_activity()` with real HTTP calls when API credentials are available. They apply negative indicator records when teachers are inactive.
- **SMS (Eskiz.uz)** — `sms_service.py`, configured via `ESKIZ_EMAIL`, `ESKIZ_PASSWORD`, `ESKIZ_TOKEN` in `.env`.

### File Uploads

Uploaded files are stored in `backend/uploads/` (articles, avatars, quizzes, applications) and served as static files at `/uploads`. This directory is created on startup in `main.py`.

### Dead Code Note

`backend/app/services/kpi_calculator.py` is a legacy file that references non-existent model names (`KpiRecord`, `Professor`, `KpiCategory`). It is not imported anywhere and should be ignored or deleted.
