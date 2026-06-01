"""Quiz tables yaratish + proctoring ustunlari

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
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = inspector.get_table_names()

    # ── 1. Quiz jadvallar mavjud bo'lmasa — hammasini yaratamiz ──────────────
    if "quizzes" not in existing_tables:
        op.create_table(
            "quizzes",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("teacher_id", postgresql.UUID(as_uuid=True),
                      sa.ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False),
            sa.Column("subject", sa.String(255), nullable=False),
            sa.Column("title", sa.String(500), nullable=False),
            sa.Column("file_path", sa.Text, nullable=True),
            sa.Column("question_count", sa.Integer, server_default="0"),
            sa.Column("status", sa.String(20), nullable=False, server_default="pending"),
            sa.Column("ai_quality", postgresql.JSONB, nullable=True),
            sa.Column("review_note", sa.Text, nullable=True),
            sa.Column("reviewed_by", postgresql.UUID(as_uuid=True),
                      sa.ForeignKey("users.id"), nullable=True),
            sa.Column("reviewed_at", sa.DateTime, nullable=True),
            sa.Column("year", sa.SmallInteger, nullable=True),
            sa.Column("month", sa.SmallInteger, nullable=True),
            sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        )

    if "quiz_questions" not in existing_tables:
        op.create_table(
            "quiz_questions",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("quiz_id", postgresql.UUID(as_uuid=True),
                      sa.ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False),
            sa.Column("order_num", sa.Integer, nullable=False),
            sa.Column("question", sa.Text, nullable=False),
            sa.Column("option_a", sa.Text, nullable=False),
            sa.Column("option_b", sa.Text, nullable=False),
            sa.Column("option_c", sa.Text, nullable=True),
            sa.Column("option_d", sa.Text, nullable=True),
            sa.Column("correct", sa.String(1), nullable=False),
        )

    if "quiz_submissions" not in existing_tables:
        # Jadval yangi — proctoring ustunlarini ham birga yaratamiz
        op.create_table(
            "quiz_submissions",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("quiz_id", postgresql.UUID(as_uuid=True),
                      sa.ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False),
            sa.Column("teacher_id", postgresql.UUID(as_uuid=True),
                      sa.ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False),
            sa.Column("answers", postgresql.JSONB, nullable=False),
            sa.Column("score_pct", sa.Numeric(5, 2), nullable=False),
            sa.Column("passed", sa.Boolean, nullable=False),
            sa.Column("indicator_applied", sa.Boolean, server_default="false"),
            sa.Column("violations_count", sa.Integer, server_default="0", nullable=True),
            sa.Column("violation_log", postgresql.JSONB,
                      server_default=sa.text("'[]'::jsonb"), nullable=True),
            sa.Column("auto_submitted", sa.Boolean, server_default="false", nullable=True),
            sa.Column("submitted_at", sa.DateTime, server_default=sa.func.now()),
        )
    else:
        # ── 2. quiz_submissions bor, lekin proctoring ustunlari yo'q bo'lishi mumkin ─
        existing_cols = {c["name"] for c in inspector.get_columns("quiz_submissions")}

        if "violations_count" not in existing_cols:
            op.add_column(
                "quiz_submissions",
                sa.Column("violations_count", sa.Integer(), nullable=True, server_default="0"),
            )
        if "violation_log" not in existing_cols:
            op.add_column(
                "quiz_submissions",
                sa.Column("violation_log", postgresql.JSONB(), nullable=True,
                          server_default=sa.text("'[]'::jsonb")),
            )
        if "auto_submitted" not in existing_cols:
            op.add_column(
                "quiz_submissions",
                sa.Column("auto_submitted", sa.Boolean(), nullable=True, server_default="false"),
            )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = inspector.get_table_names()

    if "quiz_submissions" in existing_tables:
        cols = {c["name"] for c in inspector.get_columns("quiz_submissions")}
        for col in ("auto_submitted", "violation_log", "violations_count"):
            if col in cols:
                op.drop_column("quiz_submissions", col)

