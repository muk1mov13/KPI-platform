#!/bin/bash
# ============================================================
#  Docker O'RNATILMAGAN BO'LSA — Qo'lda ishga tushirish
#  Talab: Python 3.10+, Node.js 18+, PostgreSQL 14+
# ============================================================

# ─── QADAM 1: PostgreSQL ──────────────────────────────────
# Ubuntu/Debian:
#   sudo apt install postgresql postgresql-contrib -y
#   sudo systemctl start postgresql
#   sudo -u postgres psql -c "CREATE DATABASE kpi_db;"
#   sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'root123';"
#
# Mac (Homebrew):
#   brew install postgresql@16
#   brew services start postgresql@16
#   createdb kpi_db
#
# Windows:
#   https://www.postgresql.org/download/windows/
#   pgAdmin yoki psql orqali kpi_db bazasini yarating

# ─── QADAM 2: Backend ─────────────────────────────────────
cd backend

# Virtual muhit yaratish
python3 -m venv venv

# Aktivlashtirish (Linux/Mac)
source venv/bin/activate
# Windows: venv\Scripts\activate

# Paketlar o'rnatish
pip install -r requirements.txt

# .env fayl yaratish
cat > .env << 'EOF'
DATABASE_URL=postgresql+asyncpg://postgres:root123@localhost:5432/kpi_db
SECRET_KEY=my-super-secret-key-for-development-change-in-prod
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=7
BACKEND_CORS_ORIGINS=["http://localhost:5173"]
APP_NAME=KPI Platform
EOF

# Boshlang'ich ma'lumotlar yuklash
python seed.py

# Serverni ishga tushirish (yangi terminal)
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# ─── QADAM 3: Frontend (yangi terminal) ───────────────────
cd ../frontend
npm install
npm run dev

# ─── NATIJA ───────────────────────────────────────────────
# Frontend: http://localhost:5173
# Backend:  http://localhost:8000
# API Docs: http://localhost:8000/api/docs
# Login:    admin@kpi.uz / Admin123!
