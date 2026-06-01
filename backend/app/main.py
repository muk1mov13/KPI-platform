"""
OXU KPI Platform — FastAPI Main
"""
import os
import calendar
from datetime import datetime
from contextlib import asynccontextmanager

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.core.config import settings


async def _auto_calc_kpi():
    """Oyning oxirgi kunida barcha o'qituvchilar KPIsini avtomatik hisoblash"""
    from sqlalchemy import select
    from app.db.session import AsyncSessionLocal
    from app.models.models import Teacher
    from app.services.kpi_service import calculate_monthly_kpi

    now = datetime.now()
    year, month = now.year, now.month
    last_day = calendar.monthrange(year, month)[1]

    if now.day != last_day:
        return  # Faqat oyning oxirgi kunida ishlaydi

    async with AsyncSessionLocal() as db:
        teachers = (await db.execute(select(Teacher))).scalars().all()
        count = 0
        for teacher in teachers:
            try:
                await calculate_monthly_kpi(db, teacher.id, year, month)
                count += 1
            except Exception as e:
                print(f"[scheduler] ERROR: {teacher.id} — {e}")
        await db.commit()
        print(f"[scheduler] OK {year}/{month:02d} -- {count} ta KPI hisoblandi")


scheduler = AsyncIOScheduler()
# Har kuni soat 23:00 da ishga tushadi, faqat oyning oxirgi kuni execute qiladi
scheduler.add_job(
    _auto_calc_kpi,
    trigger=CronTrigger(hour=23, minute=0),
    id="monthly_kpi_calc",
    replace_existing=True,
)


@asynccontextmanager
async def lifespan(app):
    scheduler.start()
    print("[scheduler] OK Oylik KPI hisoblash scheduleri ishga tushdi")
    yield
    scheduler.shutdown()


app = FastAPI(
    title="OXU KPI Platform",
    description="O'qituvchilar oylik KPI hisoblash tizimi",
    version="3.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static fayllar
os.makedirs("uploads/articles", exist_ok=True)
os.makedirs("uploads/avatars", exist_ok=True)
os.makedirs("uploads/quizzes", exist_ok=True)
os.makedirs("uploads/applications", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")


def include_routers():
    from app.api.v1 import (
        auth, users, teachers, departments,
        indicators, kpi, applications, articles,
        tasks, messages, monitoring, reports, ai,
        surveys, quizzes, integrations, kafedra,
    )
    PREFIX = "/api/v1"
    app.include_router(auth.router,         prefix=PREFIX)
    app.include_router(users.router,        prefix=PREFIX)
    app.include_router(teachers.router,     prefix=PREFIX)
    app.include_router(departments.router,  prefix=PREFIX)
    app.include_router(indicators.router,   prefix=PREFIX)
    app.include_router(kpi.router,          prefix=PREFIX)
    app.include_router(applications.router, prefix=PREFIX)
    app.include_router(articles.router,     prefix=PREFIX)
    app.include_router(tasks.router,        prefix=PREFIX)
    app.include_router(messages.router,     prefix=PREFIX)
    app.include_router(monitoring.router,   prefix=PREFIX)
    app.include_router(reports.router,      prefix=PREFIX)
    app.include_router(ai.router,           prefix=PREFIX)
    app.include_router(surveys.router,        prefix=PREFIX)
    app.include_router(quizzes.router,        prefix=PREFIX)
    app.include_router(integrations.router,   prefix=PREFIX)
    app.include_router(kafedra.router,        prefix=PREFIX)


include_routers()


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "app": "OXU KPI Platform", "version": "3.0.0"}
