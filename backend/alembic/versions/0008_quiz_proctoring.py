"""Quiz submissions — proctoring columns

Revision ID: 0008_quiz_proctoring
Revises: 0007_task_priority_review
Create Date: 2026-06-01
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0008_quiz_proctoring"
down_revision = "0007_task_priority_review"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "quiz_submissions",
        sa.Column("violations_count", sa.Integer(), nullable=True, server_default="0"),
    )
    op.add_column(
        "quiz_submissions",
        sa.Column("violation_log", postgresql.JSONB(), nullable=True, server_default=sa.text("'[]'")),
    )
    op.add_column(
        "quiz_submissions",
        sa.Column("auto_submitted", sa.Boolean(), nullable=True, server_default="false"),
    )


def downgrade() -> None:
    op.drop_column("quiz_submissions", "auto_submitted")
    op.drop_column("quiz_submissions", "violation_log")
    op.drop_column("quiz_submissions", "violations_count")
