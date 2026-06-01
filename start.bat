@echo off
REM ============================================================
REM  KPI Platform — Windows ishga tushirish skripti
REM  Ishga tushirish: start.bat (ikki marta bosing)
REM ============================================================

title KPI Platform - Ishga Tushirish
color 0A

echo.
echo ============================================
echo     KPI PLATFORM ^- Ishga Tushirish
echo ============================================
echo.

REM Docker tekshirish
docker --version >nul 2>&1
if errorlevel 1 (
    echo [XATO] Docker topilmadi!
    echo O'rnatish: https://docs.docker.com/desktop/windows/
    pause
    exit /b 1
)
echo [OK] Docker topildi

REM .env fayl
if not exist "backend\.env" (
    echo [INFO] .env fayl yaratilmoqda...
    copy "backend\.env.example" "backend\.env"
    echo [OK] backend\.env yaratildi
)

REM Docker compose ishga tushirish
echo [INFO] Konteynerlar ishga tushirilmoqda...
docker compose down --remove-orphans 2>nul
docker compose up -d --build
if errorlevel 1 (
    echo [XATO] Docker compose xato!
    pause
    exit /b 1
)
echo [OK] Konteynerlar ishga tushdi

REM PostgreSQL kutish
echo [INFO] PostgreSQL tayyor bo'lishini kutish...
:wait_db
timeout /t 2 /nobreak >nul
docker exec kpi_postgres pg_isready -U postgres >nul 2>&1
if errorlevel 1 goto wait_db
echo [OK] PostgreSQL tayyor

REM Backend kutish
echo [INFO] Backend API tayyor bo'lishini kutish...
:wait_backend
timeout /t 2 /nobreak >nul
curl -sf http://localhost:8000/api/health >nul 2>&1
if errorlevel 1 goto wait_backend
echo [OK] Backend tayyor

REM Seed data
echo [INFO] Boshlang'ich ma'lumotlar yuklanmoqda...
docker exec kpi_backend python seed.py
echo [OK] Seed data yuklandi

echo.
echo ============================================
echo   MUVAFFAQIYATLI ISHGA TUSHDI!
echo ============================================
echo   Frontend:  http://localhost:5173
echo   Backend:   http://localhost:8000
echo   API Docs:  http://localhost:8000/api/docs
echo   ----
echo   Admin: admin@kpi.uz / Admin123!
echo ============================================
echo.
echo To'xtatish uchun: docker compose down
echo.

REM Brauzer ochish
timeout /t 2 /nobreak >nul
start http://localhost:5173

pause
