"""
OXU KPI Platform — SQLAlchemy Modellari
Oylik +/- foiz tizimi asosida KPI hisoblash (weight/normalizatsiya yo'q)
"""
import uuid
from datetime import datetime
from enum import Enum as PyEnum

from sqlalchemy import (
    Column, String, Boolean, Integer, ForeignKey,
    DateTime, Text, Numeric, Date, SmallInteger,
    UniqueConstraint, CheckConstraint
)
from sqlalchemy import Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID, JSONB, ARRAY
from sqlalchemy.orm import relationship

from app.db.session import Base


# ═══════════════════════════════════════════════════════
# ENUM TURLAR
# ═══════════════════════════════════════════════════════

class RoleType(str, PyEnum):
    admin          = "admin"
    kafedra_mudiri = "kafedra_mudiri"
    teacher        = "teacher"


class TeacherType(str, PyEnum):
    shtat    = "shtat"
    soatbay  = "soatbay"


class AppType(str, PyEnum):
    ochiq_dars    = "ochiq_dars"
    sayyor_dars   = "sayyor_dars"
    oquv_qollanma = "oquv_qollanma"   # W1_OQUV_QOLLANMA → +10%
    ilmiy_daraja  = "ilmiy_daraja"    # W2_PHD_DSC       → +25%
    iqtidorli     = "iqtidorli"       # W3_IQTIDORLI     → +10%
    ttj_tadbir    = "ttj_tadbir"      # W3_TADBIR        → +5%


class AppStatus(str, PyEnum):
    pending       = "pending"
    approved      = "approved"
    rejected      = "rejected"
    missed        = "missed"       # bajarilmagan


class ArticleStatus(str, PyEnum):
    reviewing = "reviewing"
    accepted  = "accepted"
    rejected  = "rejected"


class ArticleLevel(str, PyEnum):
    scopus   = "Scopus/WoS"
    vak      = "OAK"  # oldin VAK edi
    mahalliy = "Mahalliy"
    unknown  = "Aniqlanmagan"


class TaskStatus(str, PyEnum):
    pending  = "pending"     # mudir yaratdi, teacher hali bajarmagan
    done     = "done"        # teacher bajarildi deb belgiladi, mudir tasdig'ini kutmoqda
    approved = "approved"    # mudir tasdiqladi (ustama uchun hisoblanadi)
    rejected = "rejected"    # mudir rad etdi
    overdue  = "overdue"     # muddati o'tdi (avtomatik)


class TaskPriority(str, PyEnum):
    high   = "high"     # muhim (qizil)
    medium = "medium"   # o'rtacha (sariq)
    low    = "low"      # past (yashil)


class IndicatorSign(str, PyEnum):
    plus  = "+"
    minus = "-"


# ═══════════════════════════════════════════════════════
# ASOSIY MODELLAR
# ═══════════════════════════════════════════════════════

class Role(Base):
    __tablename__ = "roles"

    id          = Column(Integer, primary_key=True, autoincrement=True)
    name        = Column(SAEnum(RoleType), unique=True, nullable=False)
    description = Column(Text, nullable=True)
    created_at  = Column(DateTime, default=datetime.utcnow)

    users = relationship("User", back_populates="role")


class User(Base):
    __tablename__ = "users"

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email           = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    full_name       = Column(String(255), nullable=False)
    phone           = Column(String(20), nullable=True)
    role_id         = Column(Integer, ForeignKey("roles.id"), nullable=False)
    department_id   = Column(Integer, ForeignKey("departments.id"), nullable=True)  # kafedra mudiri/teacher uchun
    extra_roles     = Column(ARRAY(String), nullable=True, default=[])              # qo'shimcha rollar ['admin','teacher']
    is_active       = Column(Boolean, default=True)
    created_at      = Column(DateTime, default=datetime.utcnow)
    updated_at      = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    role       = relationship("Role", back_populates="users")
    department = relationship("Department", foreign_keys=[department_id])
    teacher    = relationship("Teacher", back_populates="user", uselist=False)
    audit_logs = relationship("AuditLog", back_populates="user",
                              foreign_keys="AuditLog.user_id")


class Department(Base):
    __tablename__ = "departments"

    id              = Column(Integer, primary_key=True, autoincrement=True)
    name            = Column(String(255), nullable=False)
    code            = Column(String(50), unique=True, nullable=False)
    head_teacher_id = Column(UUID(as_uuid=True), nullable=True)  # FK qo'shilmaydi (circular)
    created_at      = Column(DateTime, default=datetime.utcnow)

    teachers = relationship("Teacher", back_populates="department")


class Teacher(Base):
    __tablename__ = "teachers"

    id             = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id        = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
                            unique=True, nullable=False)
    department_id  = Column(Integer, ForeignKey("departments.id"), nullable=True)
    employee_id    = Column(String(100), unique=True, nullable=False)
    academic_degree= Column(String(100), nullable=True)   # PhD, DSc
    academic_title = Column(String(100), nullable=True)   # Dotsent, Professor
    position       = Column(String(150), nullable=True)
    teacher_type   = Column(SAEnum(TeacherType), default=TeacherType.shtat, nullable=False)
    hire_date      = Column(Date, nullable=True)
    avatar_url     = Column(Text, nullable=True)
    created_at     = Column(DateTime, default=datetime.utcnow)
    updated_at     = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user            = relationship("User", back_populates="teacher")
    department      = relationship("Department", back_populates="teachers")
    indicator_records = relationship("IndicatorRecord", back_populates="teacher")
    kpi_results     = relationship("KpiResult", back_populates="teacher")
    applications    = relationship("Application", back_populates="teacher")
    articles        = relationship("Article", back_populates="teacher")
    tasks           = relationship("Task", back_populates="teacher")


# ═══════════════════════════════════════════════════════
# KPI INDIKATORLAR
# ═══════════════════════════════════════════════════════

class IndicatorCategory(Base):
    """KPI Kategoriya (3 ta): O'quv-uslubiy (W1), Ilmiy-tadqiqot (W2), Ustoz-shogird (W3)"""
    __tablename__ = "indicator_categories"

    id         = Column(Integer, primary_key=True, autoincrement=True)
    name       = Column(String(255), nullable=False)
    code       = Column(String(50), unique=True, nullable=False)
    weight     = Column(Numeric(5, 4), nullable=True, default=0)  # deprecated — ishlatilmaydi
    sort_order = Column(Integer, default=0)
    is_active  = Column(Boolean, default=True)

    indicators = relationship("Indicator", back_populates="category")


class Indicator(Base):
    """KPI Indikator — har biri +/- ball beradi"""
    __tablename__ = "indicators"

    id              = Column(Integer, primary_key=True, autoincrement=True)
    category_id     = Column(Integer, ForeignKey("indicator_categories.id"), nullable=False)
    name            = Column(String(500), nullable=False)
    code            = Column(String(100), unique=True, nullable=False)
    sign            = Column(String(1), nullable=False)  # '+' yoki '-'  (plain varchar, enum yoq)
    base_score      = Column(Integer, nullable=False)                # 5 yoki 10
    description     = Column(Text, nullable=True)
    is_active       = Column(Boolean, default=True)
    sort_order      = Column(Integer, default=0)

    category = relationship("IndicatorCategory", back_populates="indicators")
    records  = relationship("IndicatorRecord", back_populates="indicator")


class IndicatorRecord(Base):
    """Har bir o'qituvchi, har oy, har indikator uchun yozuv"""
    __tablename__ = "indicator_records"
    __table_args__ = (
        UniqueConstraint("teacher_id", "indicator_id", "year", "month",
                         name="uq_teacher_indicator_month"),
    )

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id   = Column(UUID(as_uuid=True), ForeignKey("teachers.id", ondelete="CASCADE"),
                          nullable=False)
    indicator_id = Column(Integer, ForeignKey("indicators.id"), nullable=False)
    year         = Column(SmallInteger, nullable=False)    # 2025
    month        = Column(SmallInteger, nullable=False)    # 1-12
    is_done      = Column(Boolean, nullable=False)         # True=bajarildi, False=bajarilmadi
    score        = Column(Integer, nullable=False)         # +5 yoki -5 (sign × base_score)
    note         = Column(Text, nullable=True)
    created_by   = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    created_at   = Column(DateTime, default=datetime.utcnow)
    updated_at   = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    teacher   = relationship("Teacher", back_populates="indicator_records")
    indicator = relationship("Indicator", back_populates="records")


class KpiResult(Base):
    """Har oy natija — hisoblangan foiz yig'indisi"""
    __tablename__ = "kpi_results"
    __table_args__ = (
        UniqueConstraint("teacher_id", "year", "month", name="uq_kpi_result_month"),
    )

    id               = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id       = Column(UUID(as_uuid=True), ForeignKey("teachers.id", ondelete="CASCADE"),
                              nullable=False)
    year             = Column(SmallInteger, nullable=False)
    month            = Column(SmallInteger, nullable=False)
    w1_score         = Column(Numeric(8, 2), default=0)   # O'quv-uslubiy foiz (W1)
    w2_score         = Column(Numeric(8, 2), default=0)   # Ilmiy-tadqiqot foiz (W2)
    w3_score         = Column(Numeric(8, 2), default=0)   # Ustoz-shogird foiz (W3)
    w4_score         = Column(Numeric(8, 2), default=0)   # Rezerv (ishlatilmaydi)
    total_score      = Column(Numeric(8, 2), default=0)   # Jami foiz (cheksiz, manfiy bo'lishi mumkin)
    grade            = Column(String(20), nullable=True)   # Ustama / Neytral / Jarima
    details          = Column(JSONB, nullable=True)         # {categories, max_possible, min_possible}
    calculated_at    = Column(DateTime, default=datetime.utcnow)

    teacher = relationship("Teacher", back_populates="kpi_results")


# ═══════════════════════════════════════════════════════
# ARIZALAR, MAQOLALAR, VAZIFALAR, XABARLAR
# ═══════════════════════════════════════════════════════

class Application(Base):
    __tablename__ = "applications"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id   = Column(UUID(as_uuid=True), ForeignKey("teachers.id", ondelete="CASCADE"),
                          nullable=False)
    app_type     = Column(SAEnum(AppType), nullable=False)
    subject      = Column(String(500), nullable=True)
    course_name  = Column(String(255), nullable=True)
    group_number = Column(String(50),  nullable=True)
    group_name   = Column(String(255), nullable=True)
    lesson_date  = Column(Date,        nullable=True)
    lesson_time  = Column(String(10),  nullable=True)
    lesson_pair  = Column(SmallInteger,nullable=True)
    location     = Column(String(500), nullable=True)
    description  = Column(Text, nullable=True)
    status       = Column(SAEnum(AppStatus), default=AppStatus.pending, nullable=False)
    reviewed_by  = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    reviewed_at  = Column(DateTime, nullable=True)
    review_note  = Column(Text, nullable=True)
    report_files = Column(JSONB, nullable=True)          # [{name, url, type}] hisobot fayllari
    created_at   = Column(DateTime, default=datetime.utcnow)
    updated_at   = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    teacher = relationship("Teacher", back_populates="applications")


class Article(Base):
    __tablename__ = "articles"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id   = Column(UUID(as_uuid=True), ForeignKey("teachers.id", ondelete="CASCADE"),
                          nullable=False)
    title        = Column(String(1000), nullable=False)
    article_url  = Column(Text, nullable=True)
    pdf_path     = Column(Text, nullable=True)
    content      = Column(Text, nullable=True)
    ai_level     = Column(SAEnum(ArticleLevel, native_enum=False, values_callable=lambda obj: [e.value for e in obj]), nullable=True)
    ai_analysis  = Column(JSONB, nullable=True)
    status       = Column(SAEnum(ArticleStatus), default=ArticleStatus.reviewing)
    reviewed_by  = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    reviewed_at  = Column(DateTime, nullable=True)
    review_note  = Column(Text, nullable=True)
    created_at   = Column(DateTime, default=datetime.utcnow)
    updated_at   = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    teacher = relationship("Teacher", back_populates="articles")


class Task(Base):
    __tablename__ = "tasks"

    id              = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id      = Column(UUID(as_uuid=True), ForeignKey("teachers.id", ondelete="CASCADE"),
                             nullable=False)
    created_by      = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    title           = Column(String(500), nullable=False)
    description     = Column(Text, nullable=True)
    due_date        = Column(Date, nullable=True)
    bonus_points    = Column(Integer, default=0)  # deprecated — endi priority ishlatamiz, ammo backward compat
    priority        = Column(SAEnum(TaskPriority), default=TaskPriority.medium, nullable=False)
    status          = Column(SAEnum(TaskStatus), default=TaskStatus.pending)
    completed_at    = Column(DateTime, nullable=True)
    completion_note = Column(Text, nullable=True)
    reviewed_at     = Column(DateTime, nullable=True)
    reviewed_by     = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    review_note     = Column(Text, nullable=True)
    created_at      = Column(DateTime, default=datetime.utcnow)
    updated_at      = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    teacher = relationship("Teacher", back_populates="tasks")


class Message(Base):
    __tablename__ = "messages"

    id           = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    sender_id    = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    recipient_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)  # null = broadcast
    subject      = Column(String(500), nullable=True)
    body         = Column(Text, nullable=False)
    is_read      = Column(Boolean, default=False)
    created_at   = Column(DateTime, default=datetime.utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id          = Column(Integer, primary_key=True, autoincrement=True)
    user_id     = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    action      = Column(String(100), nullable=False)
    entity_type = Column(String(100), nullable=True)
    entity_id   = Column(String(255), nullable=True)
    old_values  = Column(JSONB, nullable=True)
    new_values  = Column(JSONB, nullable=True)
    ip_address  = Column(String(45), nullable=True)
    created_at  = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="audit_logs",
                        foreign_keys=[user_id])


# ═══════════════════════════════════════════════════════
# SO'ROVNOMA
# ═══════════════════════════════════════════════════════

class SurveyStatus(str, PyEnum):
    active = "active"
    closed = "closed"


class Survey(Base):
    __tablename__ = "surveys"
    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id  = Column(UUID(as_uuid=True), ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False)
    title       = Column(String(500), nullable=False)
    description = Column(Text, nullable=True)
    token       = Column(String(64), unique=True, nullable=False)
    year        = Column(SmallInteger, nullable=False)
    month       = Column(SmallInteger, nullable=False)
    status      = Column(SAEnum(SurveyStatus, native_enum=False), default=SurveyStatus.active, nullable=False)
    ai_result   = Column(JSONB, nullable=True)
    created_by  = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    created_at  = Column(DateTime, default=datetime.utcnow)
    closed_at   = Column(DateTime, nullable=True)
    teacher     = relationship("Teacher")
    responses   = relationship("SurveyResponse", back_populates="survey", cascade="all, delete-orphan")


class SurveyResponse(Base):
    __tablename__ = "survey_responses"
    id                = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    survey_id         = Column(UUID(as_uuid=True), ForeignKey("surveys.id", ondelete="CASCADE"), nullable=False)
    rating            = Column(SmallInteger, nullable=False)
    comment           = Column(Text, nullable=True)
    sentiment         = Column(String(20), nullable=True)
    voter_fingerprint = Column(String(64), nullable=True)   # IP+UserAgent hash
    created_at        = Column(DateTime, default=datetime.utcnow)
    survey            = relationship("Survey", back_populates="responses")


# ═══════════════════════════════════════════════════════
# TEST (QUIZ) OQIMI
# ═══════════════════════════════════════════════════════

class QuizStatus(str, PyEnum):
    pending  = "pending"
    approved = "approved"
    rejected = "rejected"
    solved   = "solved"


class Quiz(Base):
    __tablename__ = "quizzes"
    id             = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id     = Column(UUID(as_uuid=True), ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False)
    subject        = Column(String(255), nullable=False)
    title          = Column(String(500), nullable=False)
    file_path      = Column(Text, nullable=True)
    question_count = Column(Integer, default=0)
    status         = Column(SAEnum(QuizStatus, native_enum=False), default=QuizStatus.pending, nullable=False)
    ai_quality     = Column(JSONB, nullable=True)
    review_note    = Column(Text, nullable=True)
    reviewed_by    = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    reviewed_at    = Column(DateTime, nullable=True)
    year           = Column(SmallInteger, nullable=True)
    month          = Column(SmallInteger, nullable=True)
    created_at     = Column(DateTime, default=datetime.utcnow)
    teacher        = relationship("Teacher")
    questions      = relationship("QuizQuestion", back_populates="quiz", cascade="all, delete-orphan")
    submissions    = relationship("QuizSubmission", back_populates="quiz", cascade="all, delete-orphan")


class QuizQuestion(Base):
    __tablename__ = "quiz_questions"
    id        = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    quiz_id   = Column(UUID(as_uuid=True), ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False)
    order_num = Column(Integer, nullable=False)
    question  = Column(Text, nullable=False)
    option_a  = Column(Text, nullable=False)
    option_b  = Column(Text, nullable=False)
    option_c  = Column(Text, nullable=True)
    option_d  = Column(Text, nullable=True)
    correct   = Column(String(1), nullable=False)
    quiz      = relationship("Quiz", back_populates="questions")


class QuizSubmission(Base):
    __tablename__ = "quiz_submissions"
    id                = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    quiz_id           = Column(UUID(as_uuid=True), ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False)
    teacher_id        = Column(UUID(as_uuid=True), ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False)
    answers           = Column(JSONB, nullable=False)
    score_pct         = Column(Numeric(5, 2), nullable=False)
    passed            = Column(Boolean, nullable=False)
    indicator_applied = Column(Boolean, default=False)
    violations_count  = Column(Integer, default=0, nullable=True)
    violation_log     = Column(JSONB, default=list, nullable=True)
    auto_submitted    = Column(Boolean, default=False, nullable=True)
    submitted_at      = Column(DateTime, default=datetime.utcnow)
    quiz              = relationship("Quiz", back_populates="submissions")
    teacher           = relationship("Teacher")
