"""AppType enum kengaytirish va applications ustunlarini nullable qilish

Revision ID: 0005_extend_apptype
Revises: 0004_add_missing_tables
Create Date: 2026-05-22
"""
from alembic import op
import sqlalchemy as sa

revision = '0005_extend_apptype'
down_revision = '0004_add_missing_tables'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ── 1. PostgreSQL native enum ga yangi qiymatlar qo'shish ────────
    # PG 16: ALTER TYPE ... ADD VALUE IF NOT EXISTS is transaction-safe
    op.execute(sa.text("ALTER TYPE apptype ADD VALUE IF NOT EXISTS 'oquv_qollanma'"))
    op.execute(sa.text("ALTER TYPE apptype ADD VALUE IF NOT EXISTS 'ilmiy_daraja'"))
    op.execute(sa.text("ALTER TYPE apptype ADD VALUE IF NOT EXISTS 'iqtidorli'"))
    op.execute(sa.text("ALTER TYPE apptype ADD VALUE IF NOT EXISTS 'ttj_tadbir'"))

    # ── 2. Hisobot turlari uchun shart emas ustunlarni nullable qilish ─
    op.alter_column('applications', 'subject',
                    existing_type=sa.String(500), nullable=True)
    op.alter_column('applications', 'course_name',
                    existing_type=sa.String(255), nullable=True)
    op.alter_column('applications', 'group_number',
                    existing_type=sa.String(50), nullable=True)
    op.alter_column('applications', 'group_name',
                    existing_type=sa.String(255), nullable=True)
    op.alter_column('applications', 'lesson_date',
                    existing_type=sa.Date(), nullable=True)
    op.alter_column('applications', 'lesson_time',
                    existing_type=sa.String(10), nullable=True)
    op.alter_column('applications', 'lesson_pair',
                    existing_type=sa.SmallInteger(), nullable=True)
    op.alter_column('applications', 'location',
                    existing_type=sa.String(500), nullable=True)


def downgrade() -> None:
    # Reverse nullable changes (only if columns have no NULLs)
    for col, type_ in [
        ('subject',      sa.String(500)),
        ('course_name',  sa.String(255)),
        ('group_number', sa.String(50)),
        ('group_name',   sa.String(255)),
        ('lesson_time',  sa.String(10)),
        ('location',     sa.String(500)),
    ]:
        op.alter_column('applications', col, existing_type=type_, nullable=False)
    op.alter_column('applications', 'lesson_date',
                    existing_type=sa.Date(), nullable=False)
    op.alter_column('applications', 'lesson_pair',
                    existing_type=sa.SmallInteger(), nullable=False)
    # Note: enum values cannot be removed in PostgreSQL
