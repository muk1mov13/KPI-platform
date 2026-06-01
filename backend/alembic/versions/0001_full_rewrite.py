"""
OXU KPI Platform — To'liq Migration
DROP → CREATE barcha jadvallar
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '0001_full_rewrite'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ── 1. Eski jadvallarni o'chirish (agar mavjud bo'lsa) ───────────────────
    for tbl in [
        "indicator_records", "kpi_results", "applications", "articles",
        "tasks", "messages", "audit_logs", "indicators", "indicator_categories",
        "teachers", "departments", "users", "roles",
        # eski nomlar
        "kpi_records", "kpi_categories", "professors", "score_rules", "reports"
    ]:
        op.execute(f'DROP TABLE IF EXISTS "{tbl}" CASCADE')

    # ── 2. Enum turlar ────────────────────────────────────────────────────────
    op.execute("DROP TYPE IF EXISTS roletype CASCADE")
    op.execute("DROP TYPE IF EXISTS teachertype CASCADE")
    op.execute("DROP TYPE IF EXISTS apptype CASCADE")
    op.execute("DROP TYPE IF EXISTS appstatus CASCADE")
    op.execute("DROP TYPE IF EXISTS articlestatus CASCADE")
    op.execute("DROP TYPE IF EXISTS articlelevel CASCADE")
    op.execute("DROP TYPE IF EXISTS taskstatus CASCADE")
    op.execute("DROP TYPE IF EXISTS indicatorsign CASCADE")

    op.execute("CREATE TYPE roletype AS ENUM ('admin', 'kafedra_mudiri', 'teacher')")
    op.execute("CREATE TYPE teachertype AS ENUM ('shtat', 'soatbay')")
    op.execute("CREATE TYPE apptype AS ENUM ('ochiq_dars', 'sayyor_dars')")
    op.execute("CREATE TYPE appstatus AS ENUM ('pending', 'approved', 'rejected', 'missed')")
    op.execute("CREATE TYPE articlestatus AS ENUM ('reviewing', 'accepted', 'rejected')")
    op.execute("CREATE TYPE articlelevel AS ENUM ('Scopus/WoS', 'VAK', 'Mahalliy', 'Aniqlanmagan')")
    op.execute("CREATE TYPE taskstatus AS ENUM ('pending', 'done', 'overdue')")
    op.execute("CREATE TYPE indicatorsign AS ENUM ('+', '-')")

    # ── 3. roles ──────────────────────────────────────────────────────────────
    op.create_table('roles',
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('name', postgresql.ENUM(name='roletype', create_type=False), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('name'),
    )

    # ── 4. users ──────────────────────────────────────────────────────────────
    op.create_table('users',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('email', sa.String(255), nullable=False),
        sa.Column('hashed_password', sa.String(255), nullable=False),
        sa.Column('full_name', sa.String(255), nullable=False),
        sa.Column('phone', sa.String(20), nullable=True),
        sa.Column('role_id', sa.Integer(), sa.ForeignKey('roles.id'), nullable=False),
        sa.Column('is_active', sa.Boolean(), default=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('email'),
    )
    op.create_index('ix_users_email', 'users', ['email'])

    # ── 5. departments ────────────────────────────────────────────────────────
    op.create_table('departments',
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('code', sa.String(50), nullable=False),
        sa.Column('head_teacher_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('code'),
    )

    # ── 6. teachers ───────────────────────────────────────────────────────────
    op.create_table('teachers',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('department_id', sa.Integer(), sa.ForeignKey('departments.id'), nullable=True),
        sa.Column('employee_id', sa.String(100), nullable=False),
        sa.Column('academic_degree', sa.String(100), nullable=True),
        sa.Column('academic_title', sa.String(100), nullable=True),
        sa.Column('position', sa.String(150), nullable=True),
        sa.Column('teacher_type', postgresql.ENUM(name='teachertype', create_type=False),
                  nullable=False, server_default='shtat'),
        sa.Column('hire_date', sa.Date(), nullable=True),
        sa.Column('avatar_url', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('user_id'),
        sa.UniqueConstraint('employee_id'),
    )

    # ── 7. indicator_categories ───────────────────────────────────────────────
    op.create_table('indicator_categories',
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('code', sa.String(50), nullable=False),
        sa.Column('weight', sa.Numeric(5, 4), nullable=False),
        sa.Column('sort_order', sa.Integer(), default=0),
        sa.Column('is_active', sa.Boolean(), default=True),
        sa.UniqueConstraint('code'),
    )

    # ── 8. indicators ─────────────────────────────────────────────────────────
    op.create_table('indicators',
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('category_id', sa.Integer(), sa.ForeignKey('indicator_categories.id'),
                  nullable=False),
        sa.Column('name', sa.String(500), nullable=False),
        sa.Column('code', sa.String(100), nullable=False),
        sa.Column('sign', postgresql.ENUM(name='indicatorsign', create_type=False), nullable=False),
        sa.Column('base_score', sa.Integer(), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('is_active', sa.Boolean(), default=True),
        sa.Column('sort_order', sa.Integer(), default=0),
        sa.UniqueConstraint('code'),
    )

    # ── 9. indicator_records ──────────────────────────────────────────────────
    op.create_table('indicator_records',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('teacher_id', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('teachers.id', ondelete='CASCADE'), nullable=False),
        sa.Column('indicator_id', sa.Integer(), sa.ForeignKey('indicators.id'), nullable=False),
        sa.Column('year', sa.SmallInteger(), nullable=False),
        sa.Column('month', sa.SmallInteger(), nullable=False),
        sa.Column('is_done', sa.Boolean(), nullable=False),
        sa.Column('score', sa.Integer(), nullable=False),
        sa.Column('note', sa.Text(), nullable=True),
        sa.Column('created_by', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('users.id'), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('teacher_id', 'indicator_id', 'year', 'month',
                            name='uq_teacher_indicator_month'),
    )
    op.create_index('ix_indicator_records_teacher', 'indicator_records', ['teacher_id'])
    op.create_index('ix_indicator_records_month', 'indicator_records', ['year', 'month'])

    # ── 10. kpi_results ──────────────────────────────────────────────────────
    op.create_table('kpi_results',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('teacher_id', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('teachers.id', ondelete='CASCADE'), nullable=False),
        sa.Column('year', sa.SmallInteger(), nullable=False),
        sa.Column('month', sa.SmallInteger(), nullable=False),
        sa.Column('w1_score', sa.Numeric(8, 2), default=0),
        sa.Column('w2_score', sa.Numeric(8, 2), default=0),
        sa.Column('w3_score', sa.Numeric(8, 2), default=0),
        sa.Column('w4_score', sa.Numeric(8, 2), default=0),
        sa.Column('total_score', sa.Numeric(8, 2), default=0),
        sa.Column('grade', sa.String(20), nullable=True),
        sa.Column('details', postgresql.JSONB(), nullable=True),
        sa.Column('calculated_at', sa.DateTime(), nullable=True),
        sa.UniqueConstraint('teacher_id', 'year', 'month', name='uq_kpi_result_month'),
    )

    # ── 11. applications ─────────────────────────────────────────────────────
    op.create_table('applications',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('teacher_id', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('teachers.id', ondelete='CASCADE'), nullable=False),
        sa.Column('app_type', postgresql.ENUM(name='apptype', create_type=False), nullable=False),
        sa.Column('subject', sa.String(500), nullable=False),
        sa.Column('course_name', sa.String(255), nullable=False),
        sa.Column('group_number', sa.String(50), nullable=False),
        sa.Column('group_name', sa.String(255), nullable=False),
        sa.Column('lesson_date', sa.Date(), nullable=False),
        sa.Column('lesson_time', sa.String(10), nullable=False),
        sa.Column('lesson_pair', sa.SmallInteger(), nullable=False),
        sa.Column('location', sa.String(500), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('status', postgresql.ENUM(name='appstatus', create_type=False),
                  nullable=False, server_default='pending'),
        sa.Column('reviewed_by', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('users.id'), nullable=True),
        sa.Column('reviewed_at', sa.DateTime(), nullable=True),
        sa.Column('review_note', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
    )

    # ── 12. articles ──────────────────────────────────────────────────────────
    op.create_table('articles',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('teacher_id', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('teachers.id', ondelete='CASCADE'), nullable=False),
        sa.Column('title', sa.String(1000), nullable=False),
        sa.Column('article_url', sa.Text(), nullable=True),
        sa.Column('pdf_path', sa.Text(), nullable=True),
        sa.Column('content', sa.Text(), nullable=True),
        sa.Column('ai_level', postgresql.ENUM(name='articlelevel', create_type=False),
                  nullable=True),
        sa.Column('ai_analysis', postgresql.JSONB(), nullable=True),
        sa.Column('status', postgresql.ENUM(name='articlestatus', create_type=False),
                  nullable=False, server_default='reviewing'),
        sa.Column('reviewed_by', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('users.id'), nullable=True),
        sa.Column('reviewed_at', sa.DateTime(), nullable=True),
        sa.Column('review_note', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
    )

    # ── 13. tasks ─────────────────────────────────────────────────────────────
    op.create_table('tasks',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('teacher_id', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('teachers.id', ondelete='CASCADE'), nullable=False),
        sa.Column('created_by', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('users.id'), nullable=False),
        sa.Column('title', sa.String(500), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('due_date', sa.Date(), nullable=True),
        sa.Column('bonus_points', sa.Integer(), default=0),
        sa.Column('status', postgresql.ENUM(name='taskstatus', create_type=False),
                  nullable=False, server_default='pending'),
        sa.Column('completed_at', sa.DateTime(), nullable=True),
        sa.Column('completion_note', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
    )

    # ── 14. messages ──────────────────────────────────────────────────────────
    op.create_table('messages',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('sender_id', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('users.id'), nullable=False),
        sa.Column('recipient_id', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('users.id'), nullable=True),
        sa.Column('subject', sa.String(500), nullable=True),
        sa.Column('body', sa.Text(), nullable=False),
        sa.Column('send_sms', sa.Boolean(), default=False),
        sa.Column('sms_status', sa.String(30), nullable=True),
        sa.Column('sms_phone', sa.String(20), nullable=True),
        sa.Column('is_read', sa.Boolean(), default=False),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )

    # ── 15. audit_logs ────────────────────────────────────────────────────────
    op.create_table('audit_logs',
        sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True),
                  sa.ForeignKey('users.id'), nullable=True),
        sa.Column('action', sa.String(100), nullable=False),
        sa.Column('entity_type', sa.String(100), nullable=True),
        sa.Column('entity_id', sa.String(255), nullable=True),
        sa.Column('old_values', postgresql.JSONB(), nullable=True),
        sa.Column('new_values', postgresql.JSONB(), nullable=True),
        sa.Column('ip_address', sa.String(45), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
    )


def downgrade() -> None:
    for tbl in [
        "audit_logs", "messages", "tasks", "articles", "applications",
        "kpi_results", "indicator_records", "indicators",
        "indicator_categories", "teachers", "departments", "users", "roles"
    ]:
        op.execute(f'DROP TABLE IF EXISTS "{tbl}" CASCADE')

    for etype in ["roletype", "teachertype", "apptype", "appstatus",
                  "articlestatus", "articlelevel", "taskstatus", "indicatorsign"]:
        op.execute(f"DROP TYPE IF EXISTS {etype} CASCADE")
