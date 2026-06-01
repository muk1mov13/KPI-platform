"""users jadvaliga department_id va extra_roles ustunlarini qo'shish

Revision ID: 0003_users_add_columns
Revises: 0002_weight_nullable
Create Date: 2026-05-20
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ARRAY

revision = '0003_users_add_columns'
down_revision = '0002_weight_nullable'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('users',
        sa.Column('department_id', sa.Integer(),
                  sa.ForeignKey('departments.id', ondelete='SET NULL'),
                  nullable=True)
    )
    op.add_column('users',
        sa.Column('extra_roles', ARRAY(sa.String()), nullable=True)
    )


def downgrade() -> None:
    op.drop_column('users', 'extra_roles')
    op.drop_column('users', 'department_id')
