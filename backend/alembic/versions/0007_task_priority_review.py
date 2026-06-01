"""Task ga priority + review fields, TaskStatus enum kengaytirish

Revision ID: 0007_task_priority_review
Revises: 0006_add_kafedra_ustamasi
Create Date: 2026-05-27
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0007_task_priority_review"
down_revision = "0006_add_kafedra_ustamasi"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ── 1. TaskStatus enum'iga yangi qiymatlar qo'shish ─────────
    op.execute(sa.text("ALTER TYPE taskstatus ADD VALUE IF NOT EXISTS 'approved'"))
    op.execute(sa.text("ALTER TYPE taskstatus ADD VALUE IF NOT EXISTS 'rejected'"))

    # ── 2. TaskPriority enum yaratish ───────────────────────────
    op.execute(sa.text("""
        DO $$ BEGIN
            CREATE TYPE taskpriority AS ENUM ('high', 'medium', 'low');
        EXCEPTION
            WHEN duplicate_object THEN null;
        END $$;
    """))

    # ── 3. tasks jadvaliga yangi ustunlar qo'shish ──────────────
    # priority — default 'medium', nullable=False
    op.add_column(
        "tasks",
        sa.Column(
            "priority",
            postgresql.ENUM("high", "medium", "low", name="taskpriority", create_type=False),
            nullable=False,
            server_default="medium",
        ),
    )
    op.add_column("tasks", sa.Column("reviewed_at", sa.DateTime(), nullable=True))
    op.add_column(
        "tasks",
        sa.Column("reviewed_by", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.add_column("tasks", sa.Column("review_note", sa.Text(), nullable=True))

    # FK reviewed_by -> users.id
    op.create_foreign_key(
        "fk_tasks_reviewed_by_users",
        "tasks", "users",
        ["reviewed_by"], ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint("fk_tasks_reviewed_by_users", "tasks", type_="foreignkey")
    op.drop_column("tasks", "review_note")
    op.drop_column("tasks", "reviewed_by")
    op.drop_column("tasks", "reviewed_at")
    op.drop_column("tasks", "priority")
    op.execute(sa.text("DROP TYPE IF EXISTS taskpriority"))
    # Eslatma: TaskStatus enum'idan qiymatlarni PostgreSQL'da olib bo'lmaydi
