"""
DB Migration: users jadvaliga department_id va extra_roles qo'shish
"""
import asyncio
import sys
sys.path.insert(0, '.')

from app.db.session import engine
from sqlalchemy import text


async def migrate():
    async with engine.begin() as conn:
        # 1. department_id
        try:
            await conn.execute(text(
                "ALTER TABLE users ADD COLUMN IF NOT EXISTS "
                "department_id INTEGER REFERENCES departments(id)"
            ))
            print("OK: users.department_id qoshildi")
        except Exception as e:
            print(f"SKIP users.department_id: {e}")

        # 2. extra_roles (PostgreSQL TEXT ARRAY)
        try:
            await conn.execute(text(
                "ALTER TABLE users ADD COLUMN IF NOT EXISTS "
                "extra_roles TEXT[] DEFAULT ARRAY[]::TEXT[]"
            ))
            print("OK: users.extra_roles qoshildi")
        except Exception as e:
            print(f"SKIP users.extra_roles: {e}")

        # 3. teachers.department_id bor-yoqligini tekshirish
        try:
            res = await conn.execute(text(
                "SELECT column_name FROM information_schema.columns "
                "WHERE table_name='teachers' AND column_name='department_id'"
            ))
            row = res.fetchone()
            print(f"teachers.department_id: {'MAVJUD' if row else 'YOQ - alohida qoshiladi'}")
            if not row:
                await conn.execute(text(
                    "ALTER TABLE teachers ADD COLUMN IF NOT EXISTS "
                    "department_id INTEGER REFERENCES departments(id)"
                ))
                print("OK: teachers.department_id qoshildi")
        except Exception as e:
            print(f"SKIP teachers.department_id: {e}")

        print("\nMigration yakunlandi!")


if __name__ == "__main__":
    asyncio.run(migrate())
