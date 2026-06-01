#!/usr/bin/env python3
"""
Loyihani tekshirish va test qilish skripti.
Ishga tushirish: python check.py
"""
import os

def check_files():
    required = [
        # Backend
        "backend/app/main.py",
        "backend/app/core/config.py",
        "backend/app/core/security.py",
        "backend/app/core/dependencies.py",
        "backend/app/db/session.py",
        "backend/app/models/models.py",
        "backend/app/schemas/schemas.py",
        "backend/app/services/kpi_calculator.py",
        "backend/app/services/audit_service.py",
        "backend/app/api/v1/auth.py",
        "backend/app/api/v1/users.py",
        "backend/app/api/v1/professors.py",
        "backend/app/api/v1/indicators.py",
        "backend/app/api/v1/kpi.py",
        "backend/app/api/v1/dashboard.py",
        "backend/app/api/v1/reports.py",
        "backend/seed.py",
        "backend/requirements.txt",
        "backend/Dockerfile",
        "backend/alembic/env.py",
        "backend/alembic/versions/0001_initial.py",
        # Frontend
        "frontend/src/main.jsx",
        "frontend/src/App.jsx",
        "frontend/src/index.css",
        "frontend/src/api/index.js",
        "frontend/src/store/authStore.js",
        "frontend/src/store/kpiStore.js",
        "frontend/src/utils/kpiUtils.js",
        "frontend/src/components/layout/Sidebar.jsx",
        "frontend/src/components/layout/Topbar.jsx",
        "frontend/src/components/layout/MainLayout.jsx",
        "frontend/src/components/common/ProtectedRoute.jsx",
        "frontend/src/components/common/UI.jsx",
        "frontend/src/pages/auth/LoginPage.jsx",
        "frontend/src/pages/admin/AdminDashboard.jsx",
        "frontend/src/pages/admin/IndicatorsPage.jsx",
        "frontend/src/pages/admin/UsersPage.jsx",
        "frontend/src/pages/rahbar/RahbarDashboard.jsx",
        "frontend/src/pages/rahbar/KpiResultsPage.jsx",
        "frontend/src/pages/rahbar/ApprovePage.jsx",
        "frontend/src/pages/professor/ProfessorDashboard.jsx",
        "frontend/src/pages/professor/KpiEnterPage.jsx",
        "frontend/src/pages/professor/MyResultsPage.jsx",
        "frontend/src/pages/professor/ProfilePage.jsx",
        "frontend/src/pages/shared/ProfessorsListPage.jsx",
        "frontend/src/pages/shared/ReportsPage.jsx",
        "frontend/src/pages/shared/AnalyticsPage.jsx",
        # Root
        "docker-compose.yml",
        "README.md",
    ]

    print("=" * 55)
    print("  KPI PLATFORM — Fayl Tekshiruvi")
    print("=" * 55)
    ok, missing = 0, []
    for f in required:
        if os.path.exists(f):
            print(f"  ✅  {f}")
            ok += 1
        else:
            print(f"  ❌  {f}  ← TOPILMADI")
            missing.append(f)

    print("=" * 55)
    print(f"  Jami: {len(required)} fayl")
    print(f"  ✅ Mavjud: {ok}")
    if missing:
        print(f"  ❌ Yo'q: {len(missing)}")
    else:
        print("  🎉 Barcha fayllar mavjud!")
    print("=" * 55)

if __name__ == "__main__":
    check_files()
