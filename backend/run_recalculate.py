"""
Barcha mavjud KpiResult va IndicatorRecord larni qayta hisoblash.
Ishlatish: .venv/Scripts/python run_recalculate.py
"""
import asyncio
import psycopg2
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import select, text

import sys, os
sys.path.insert(0, os.path.dirname(__file__))

from app.core.config import settings
from app.models.models import KpiResult, IndicatorRecord, Teacher
from app.services.kpi_service import calculate_monthly_kpi

DATABASE_URL = settings.DATABASE_URL


async def fix_and_recalculate():
    # ── 1. indicator_categories.is_active ni NULL → True ga tuzatish ──────────
    conn = psycopg2.connect(
        "host=localhost port=5432 dbname=kpi_db user=postgres password=root123"
    )
    cur = conn.cursor()
    cur.execute("UPDATE indicator_categories SET is_active = TRUE WHERE is_active IS NULL")
    updated = cur.rowcount
    conn.commit()
    cur.close()
    conn.close()
    print(f"[fix] indicator_categories.is_active NULL → TRUE: {updated} ta qator yangilandi")

    # ── 2. Barcha (teacher_id, year, month) juftliklarini yig'ish ─────────────
    engine = create_async_engine(DATABASE_URL, echo=False)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as db:
        # Mavjud kpi_results dan juftliklarni olish
        existing = (await db.execute(
            select(KpiResult.teacher_id, KpiResult.year, KpiResult.month)
        )).all()
        kpi_pairs = {(str(r.teacher_id), r.year, r.month) for r in existing}

        # IndicatorRecord dan ham juftliklarni qo'shish (kpi_result bo'lmagan holatlar)
        rec_rows = (await db.execute(
            select(IndicatorRecord.teacher_id, IndicatorRecord.year, IndicatorRecord.month)
            .distinct()
        )).all()
        for r in rec_rows:
            kpi_pairs.add((str(r.teacher_id), r.year, r.month))

        print(f"[recalc] Qayta hisoblash kerak bo'lgan juftliklar: {len(kpi_pairs)}")

        ok = 0
        errors = 0
        for teacher_id_str, year, month in sorted(kpi_pairs):
            try:
                import uuid
                t_id = uuid.UUID(teacher_id_str)
                result = await calculate_monthly_kpi(db, t_id, year, month)
                await db.commit()
                print(f"  [{year}/{month:02d}] teacher={teacher_id_str[:8]}... "
                      f"total={result.total_score:+.2f}% grade={result.grade}")
                ok += 1
            except Exception as e:
                await db.rollback()
                print(f"  ERROR [{year}/{month:02d}] teacher={teacher_id_str[:8]}...: {e}")
                errors += 1

        print(f"\n[done] Muvaffaqiyat: {ok}, Xato: {errors}")

    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(fix_and_recalculate())
