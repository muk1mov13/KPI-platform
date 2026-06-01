"""indicator_categories.weight ustunini nullable qilish (eski weight tizimi olib tashlandi)

Revision ID: 0002_weight_nullable
Revises: 0001_full_rewrite
Create Date: 2026-05-20
"""
from alembic import op
import sqlalchemy as sa

revision = '0002_weight_nullable'
down_revision = '0001_full_rewrite'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # weight ustunini NULL qabul qiluvchi qilib o'zgartirish
    op.alter_column(
        'indicator_categories', 'weight',
        existing_type=sa.Numeric(5, 4),
        nullable=True,
        server_default='0',
    )
    # Mavjud qiymatlarni 0 ga o'rnatish (eski tizim qoldig'i)
    op.execute("UPDATE indicator_categories SET weight = 0")


def downgrade() -> None:
    op.execute("UPDATE indicator_categories SET weight = 0 WHERE weight IS NULL")
    op.alter_column(
        'indicator_categories', 'weight',
        existing_type=sa.Numeric(5, 4),
        nullable=False,
    )
