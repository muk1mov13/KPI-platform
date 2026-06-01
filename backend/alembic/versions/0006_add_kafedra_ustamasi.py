"""W3_USTAMASI indikatorini qo'shish (Kafedra mudiri ustamasi +5%)

Revision ID: 0006_add_kafedra_ustamasi
Revises: 0005_extend_apptype
Create Date: 2026-05-27
"""
from alembic import op
import sqlalchemy as sa

revision = "0006_add_kafedra_ustamasi"
down_revision = "0005_extend_apptype"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Idempotent insert: W3 kategoriyasi mavjud bo'lsa va indikator hali yo'q bo'lsa qo'shamiz
    op.execute(sa.text("""
        INSERT INTO indicators (category_id, name, code, sign, base_score, description, sort_order, is_active)
        SELECT c.id,
               'Kafedra mudiri tomonidan ustama (kafedra ishlarida faollik)',
               'W3_USTAMASI',
               '+',
               5,
               'Kafedra mudiri o''qituvchining kafedra ishlaridagi faolligi uchun har oyda bir marta ustama beradi.',
               3,
               TRUE
        FROM indicator_categories c
        WHERE c.code = 'W3'
          AND NOT EXISTS (SELECT 1 FROM indicators WHERE code = 'W3_USTAMASI')
    """))


def downgrade() -> None:
    # Indikator va unga bog'liq yozuvlarni o'chirish
    op.execute(sa.text("""
        DELETE FROM indicator_records
        WHERE indicator_id IN (SELECT id FROM indicators WHERE code = 'W3_USTAMASI')
    """))
    op.execute(sa.text("DELETE FROM indicators WHERE code = 'W3_USTAMASI'"))
