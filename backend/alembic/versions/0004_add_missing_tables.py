"""applications.report_files ustunini qo'shish

Revision ID: 0004_add_missing_tables
Revises: 0003_users_add_columns
Create Date: 2026-05-20
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision = '0004_add_missing_tables'
down_revision = '0003_users_add_columns'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('applications',
        sa.Column('report_files', JSONB(), nullable=True)
    )


def downgrade() -> None:
    op.drop_column('applications', 'report_files')
