"""Quiz tables yaratish + proctoring ustunlari

Revision ID: 0008_quiz_proctoring
Revises: 0007_task_priority_review
Create Date: 2026-06-01
"""
from alembic import op
import sqlalchemy as sa

revision = "0008_quiz_proctoring"
down_revision = "0007_task_priority_review"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # PostgreSQL native IF NOT EXISTS — sa.inspect() ishlatilmaydi (async kontekstda ishonchsiz)

    op.execute(sa.text("""
        CREATE TABLE IF NOT EXISTS quizzes (
            id          UUID PRIMARY KEY,
            teacher_id  UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
            subject     VARCHAR(255) NOT NULL,
            title       VARCHAR(500) NOT NULL,
            file_path   TEXT,
            question_count INTEGER DEFAULT 0,
            status      VARCHAR(20) NOT NULL DEFAULT 'pending',
            ai_quality  JSONB,
            review_note TEXT,
            reviewed_by UUID REFERENCES users(id),
            reviewed_at TIMESTAMP,
            year        SMALLINT,
            month       SMALLINT,
            created_at  TIMESTAMP DEFAULT NOW()
        )
    """))

    op.execute(sa.text("""
        CREATE TABLE IF NOT EXISTS quiz_questions (
            id          UUID PRIMARY KEY,
            quiz_id     UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
            order_num   INTEGER NOT NULL,
            question    TEXT NOT NULL,
            option_a    TEXT NOT NULL,
            option_b    TEXT NOT NULL,
            option_c    TEXT,
            option_d    TEXT,
            correct     VARCHAR(1) NOT NULL
        )
    """))

    op.execute(sa.text("""
        CREATE TABLE IF NOT EXISTS quiz_submissions (
            id                  UUID PRIMARY KEY,
            quiz_id             UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
            teacher_id          UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
            answers             JSONB NOT NULL,
            score_pct           NUMERIC(5,2) NOT NULL,
            passed              BOOLEAN NOT NULL,
            indicator_applied   BOOLEAN DEFAULT false,
            violations_count    INTEGER DEFAULT 0,
            violation_log       JSONB DEFAULT '[]'::jsonb,
            auto_submitted      BOOLEAN DEFAULT false,
            submitted_at        TIMESTAMP DEFAULT NOW()
        )
    """))

    # Eski quiz_submissions mavjud bo'lsa lekin proctoring ustunlari yo'q bo'lsa — qo'shish
    # ADD COLUMN IF NOT EXISTS — ustun allaqachon bo'lsa xato bermaydi
    op.execute(sa.text(
        "ALTER TABLE quiz_submissions ADD COLUMN IF NOT EXISTS "
        "violations_count INTEGER DEFAULT 0"
    ))
    op.execute(sa.text(
        "ALTER TABLE quiz_submissions ADD COLUMN IF NOT EXISTS "
        "violation_log JSONB DEFAULT '[]'::jsonb"
    ))
    op.execute(sa.text(
        "ALTER TABLE quiz_submissions ADD COLUMN IF NOT EXISTS "
        "auto_submitted BOOLEAN DEFAULT false"
    ))


def downgrade() -> None:
    op.execute(sa.text("ALTER TABLE quiz_submissions DROP COLUMN IF EXISTS auto_submitted"))
    op.execute(sa.text("ALTER TABLE quiz_submissions DROP COLUMN IF EXISTS violation_log"))
    op.execute(sa.text("ALTER TABLE quiz_submissions DROP COLUMN IF EXISTS violations_count"))
    op.execute(sa.text("DROP TABLE IF EXISTS quiz_submissions"))
    op.execute(sa.text("DROP TABLE IF EXISTS quiz_questions"))
    op.execute(sa.text("DROP TABLE IF EXISTS quizzes"))
