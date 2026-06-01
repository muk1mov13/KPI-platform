# 🎓 Professor KPI Hisoblash Platformasi

Oliy ta'lim muassasalarida professor-o'qituvchilarning KPI ko'rsatkichlarini
avtomatlashtirilgan tarzda hisoblash, monitoring qilish va hisobot berish uchun web platforma.

---

## 📁 Loyiha Tuzilmasi

```
kpi-platform/
├── backend/               ← FastAPI (Python)
│   ├── app/
│   │   ├── api/v1/        ← API Routerlar
│   │   │   ├── auth.py        Login, Register, Refresh
│   │   │   ├── users.py       Foydalanuvchilar CRUD
│   │   │   ├── professors.py  Professorlar CRUD
│   │   │   ├── indicators.py  Kategoriya va Indikatorlar
│   │   │   ├── kpi.py         KPI yozuv, hisoblash, natija
│   │   │   ├── dashboard.py   Dashboard statistikasi
│   │   │   └── reports.py     Excel/PDF export
│   │   ├── core/
│   │   │   ├── config.py      Environment sozlamalari
│   │   │   ├── security.py    JWT, password hashing
│   │   │   └── dependencies.py Role-based auth
│   │   ├── db/
│   │   │   └── session.py     DB connection
│   │   ├── models/
│   │   │   └── models.py      SQLAlchemy modellari
│   │   ├── schemas/
│   │   │   └── schemas.py     Pydantic schemalar
│   │   ├── services/
│   │   │   ├── kpi_calculator.py  KPI hisoblash logikasi
│   │   │   ├── report_generator.py Hisobot
│   │   │   └── audit_service.py   Audit log
│   │   └── main.py            FastAPI app
│   ├── seed.py                Boshlang'ich ma'lumotlar
│   ├── Dockerfile
│   └── requirements.txt
│
├── frontend/              ← React + Vite + Tailwind
│   ├── src/
│   │   ├── api/           ← Axios instance + API funksiyalar
│   │   ├── components/
│   │   │   ├── layout/    ← Sidebar, Topbar, MainLayout
│   │   │   └── common/    ← UI komponentlar, ProtectedRoute
│   │   ├── pages/
│   │   │   ├── auth/      ← Login
│   │   │   ├── admin/     ← AdminDashboard, IndicatorsPage
│   │   │   ├── rahbar/    ← KpiResultsPage, ApprovePage
│   │   │   ├── professor/ ← Dashboard, KpiEnter, Results, Profile
│   │   │   └── shared/    ← ProfessorsList, Reports
│   │   ├── store/         ← Zustand (auth, kpi)
│   │   └── utils/         ← KPI yordamchi funksiyalar
│   ├── Dockerfile
│   ├── package.json
│   └── vite.config.js
│
└── docker-compose.yml
```

---

## 🚀 Ishga Tushirish

### Talab qilinadi:
- Docker Desktop (tavsiya) YOKI Python 3.12+ va Node.js 20+
- PostgreSQL 16+

---

### 1-usul: Docker bilan (eng oson)

```bash
# Loyihani klonlash
git clone <repo-url>
cd kpi-platform

# Barcha xizmatlarni ishga tushirish
docker compose up -d

# Boshlang'ich ma'lumotlarni yuklash
docker exec kpi_backend python seed.py

# Brauzerda oching:
# http://localhost:5173
```

---

### 2-usul: Qo'lda (local development)

#### Backend

```bash
cd backend

# Virtual muhit
python -m venv venv
source venv/bin/activate      # Linux/Mac
# venv\Scripts\activate       # Windows

# Paketlarni o'rnatish
pip install -r requirements.txt

# .env faylini yaratish
cp .env.example .env
# .env ichida DATABASE_URL ni to'g'rilang

# PostgreSQL da baza yaratish
psql -U postgres -c "CREATE DATABASE kpi_db;"

# Boshlang'ich ma'lumot yuklash (jadvallar va seed data)
python seed.py

# Serverni ishga tushirish
uvicorn app.main:app --reload --port 8000
```

#### Frontend

```bash
cd frontend

# Paketlar o'rnatish
npm install

# Dev serverni ishga tushirish
npm run dev

# Brauzerda: http://localhost:5173
```

---

## 🔐 Demo Hisoblar

| Rol       | Email              | Parol      |
|-----------|--------------------|------------|
| Admin     | admin@kpi.uz       | Admin123!  |

Qo'shimcha foydalanuvchilar qo'shish uchun:
```
POST /api/v1/auth/register
{
  "email": "rahbar@uni.uz",
  "password": "Rahbar123!",
  "full_name": "Dekan Abdullayev",
  "role_id": 2
}
```

Rollar: `1=admin`, `2=rahbar`, `3=professor`

---

## 📊 KPI Hisoblash Formulasi

```
KPI_total = B1 × 0.40 + B2 × 0.30 + B3 × 0.15 + B4 × 0.15

B1 = O'quv-uslubiy faoliyat (40%)
B2 = Ilmiy-tadqiqot faoliyati (30%)
B3 = Tashkiliy va ijtimoiy faoliyat (15%)
B4 = Innovatsion va raqamli faoliyat (15%)

Har bir Bi = (Yig'ilgan ball / Maksimal ball) × 100
```

| Ball     | Baho         |
|----------|--------------|
| 90–100   | A'lo (✅)    |
| 75–89    | Yaxshi (🟦)  |
| 60–74    | Qoniqarli (🟡)|
| 0–59     | Qoniqarsiz (🔴)|

---

## 🌐 API Hujjatlar

Backend ishga tushgandan so'ng:
- Swagger UI: http://localhost:8000/api/docs
- ReDoc: http://localhost:8000/api/redoc

---

## 🎯 Rollar va Huquqlar

| Amal                    | Admin | Rahbar | Professor |
|-------------------------|-------|--------|-----------|
| Foydalanuvchilar CRUD   | ✅    | ❌     | ❌        |
| Indikatorlar boshqaruvi | ✅    | ❌     | ❌        |
| Professor profili       | ✅    | ✅     | Faqat o'zi|
| KPI yozuv kiritish      | ❌    | ❌     | ✅        |
| KPI tasdiqlash          | ✅    | ✅     | ❌        |
| KPI hisoblash           | ✅    | ✅     | ❌        |
| Barcha natijalar        | ✅    | ✅     | Faqat o'zi|
| Excel/PDF export        | ✅    | ✅     | ❌        |
| Audit log               | ✅    | ❌     | ❌        |

---

## 🔧 Keyingi Bosqichda Qo'shilishi Kerak

1. **Foydalanuvchilar sahifasi** (admin/users) — CRUD interfeysi
2. **Analitika dashboard** — Recharts bilan kengaytirilgan grafik
3. **Alembic migrations** — Production uchun DB migration
4. **Email xabarnomalar** — KPI tasdiqlash/rad bildirishnomasi
5. **File upload** — Tasdiqlovchi hujjat yuklash
6. **Pagination** — Barcha ro'yxatlar uchun
7. **Audit log UI** — Admin uchun o'zgarishlar tarixi
8. **Analytics sahifasi** — Kafedra/fakultet taqqoslash
9. **Multi-tenant** — Bir nechta universitet qo'llab-quvvatlash
10. **Xabar tizimi (Notifications)** — In-app notifications

---

## 🗄️ Database Jadvallari

| Jadval          | Maqsad                              |
|-----------------|-------------------------------------|
| `roles`         | Admin, Rahbar, Professor rollari    |
| `users`         | Tizim foydalanuvchilari             |
| `departments`   | Kafedra va fakultetlar              |
| `professors`    | Professor profillari                |
| `kpi_categories`| 3 ta asosiy yo'nalish               |
| `indicators`    | Har yo'nalish uchun indikatorlar    |
| `score_rules`   | Ball hisoblash qoidalari            |
| `kpi_records`   | Professor kiritgan ma'lumotlar      |
| `kpi_results`   | Hisoblangan yakuniy natijalar       |
| `reports`       | Hisobot tarixi                      |
| `audit_logs`    | Barcha o'zgarishlar logi            |

---

## 🏗️ Texnologiyalar

| Layer     | Texnologiya                    |
|-----------|-------------------------------|
| Frontend  | React 18, Vite, Tailwind CSS  |
| Charts    | Recharts                      |
| State     | Zustand + persist             |
| Forms     | React Hook Form + Zod         |
| Backend   | FastAPI (Python 3.12)         |
| ORM       | SQLAlchemy 2.0 (async)        |
| DB        | PostgreSQL 16                 |
| Auth      | JWT (python-jose)             |
| Export    | openpyxl, reportlab           |
| Deploy    | Docker + Docker Compose       |

---

## 📞 Muammo va savollar

Tizim ishlamay qolsa:

```bash
# Loglarni ko'rish
docker compose logs backend
docker compose logs frontend
docker compose logs db

# Qayta ishga tushirish
docker compose restart

# To'liq tozalab qayta boshlash
docker compose down -v
docker compose up -d
docker exec kpi_backend python seed.py
```
