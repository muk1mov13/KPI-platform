"""
OXU KPI Platform — Pydantic Schemas (v2)
"""
from __future__ import annotations
import uuid
from datetime import date, datetime
from typing import Any, Optional, List
from pydantic import BaseModel, EmailStr, field_validator

# ═══════════════════════════════════════════════════════
# BASE RESPONSE
# ═══════════════════════════════════════════════════════

class Resp(BaseModel):
    success: bool = True
    message: str = "OK"
    data: Any = None


# ═══════════════════════════════════════════════════════
# AUTH
# ═══════════════════════════════════════════════════════

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class TokenOut(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"

class RefreshIn(BaseModel):
    refresh_token: str


# ═══════════════════════════════════════════════════════
# USER
# ═══════════════════════════════════════════════════════

class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    phone: Optional[str] = None
    role_id: int
    role_name: Optional[str] = None
    department_id: Optional[int] = None
    department_name: Optional[str] = None
    extra_roles: Optional[List[str]] = []
    is_active: bool
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    phone: Optional[str] = None
    role_id: int
    department_id: Optional[int] = None   # kafedra_mudiri / teacher uchun
    extra_roles: Optional[List[str]] = [] # qo'shimcha rollar
    teacher_type: Optional[str] = "shtat" # faqat teacher uchun: shtat | soatbay

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    role_id: Optional[int] = None
    department_id: Optional[int] = None
    extra_roles: Optional[List[str]] = None
    is_active: Optional[bool] = None

class PasswordChange(BaseModel):
    old_password: str
    new_password: str


# ═══════════════════════════════════════════════════════
# DEPARTMENT
# ═══════════════════════════════════════════════════════

class DeptOut(BaseModel):
    id: int
    name: str
    code: str
    head_teacher_id: Optional[uuid.UUID] = None
    teacher_count: Optional[int] = 0
    model_config = {"from_attributes": True}

class DeptCreate(BaseModel):
    name: str
    code: str
    head_teacher_id: Optional[uuid.UUID] = None

class DeptUpdate(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    head_teacher_id: Optional[uuid.UUID] = None


# ═══════════════════════════════════════════════════════
# TEACHER
# ═══════════════════════════════════════════════════════

class TeacherOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    department_id: Optional[int] = None
    department_name: Optional[str] = None
    employee_id: str
    academic_degree: Optional[str] = None
    academic_title: Optional[str] = None
    position: Optional[str] = None
    teacher_type: str
    hire_date: Optional[date] = None
    avatar_url: Optional[str] = None
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    latest_score: Optional[float] = None
    model_config = {"from_attributes": True}

class TeacherUpdate(BaseModel):
    academic_degree: Optional[str] = None
    academic_title: Optional[str] = None
    position: Optional[str] = None
    teacher_type: Optional[str] = None
    hire_date: Optional[date] = None
    department_id: Optional[int] = None


# ═══════════════════════════════════════════════════════
# INDICATORS
# ═══════════════════════════════════════════════════════

class CategoryOut(BaseModel):
    id: int
    name: str
    code: str
    weight: float
    sort_order: int
    model_config = {"from_attributes": True}

class IndicatorOut(BaseModel):
    id: int
    category_id: int
    category_name: Optional[str] = None
    name: str
    code: str
    sign: str           # '+' or '-'
    base_score: int
    description: Optional[str] = None
    is_active: bool
    sort_order: int
    model_config = {"from_attributes": True}

class IndicatorCreate(BaseModel):
    category_id: int
    name: str
    code: str
    sign: str
    base_score: int
    description: Optional[str] = None

class IndicatorUpdate(BaseModel):
    name: Optional[str] = None
    base_score: Optional[int] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


# ═══════════════════════════════════════════════════════
# INDICATOR RECORDS (KPI ma'lumotlar)
# ═══════════════════════════════════════════════════════

class RecordBulkItem(BaseModel):
    teacher_id: uuid.UUID
    indicator_id: int
    is_done: bool
    note: Optional[str] = None

class RecordBulkIn(BaseModel):
    year: int
    month: int
    records: List[RecordBulkItem]

class RecordOut(BaseModel):
    id: uuid.UUID
    teacher_id: uuid.UUID
    indicator_id: int
    year: int
    month: int
    is_done: bool
    score: int
    note: Optional[str] = None
    model_config = {"from_attributes": True}


# ═══════════════════════════════════════════════════════
# KPI RESULT
# ═══════════════════════════════════════════════════════

class KpiResultOut(BaseModel):
    id: uuid.UUID
    teacher_id: uuid.UUID
    year: int
    month: int
    w1_score: float
    w2_score: float
    w3_score: float
    w4_score: float
    total_score: float
    grade: Optional[str] = None
    details: Optional[Any] = None
    calculated_at: Optional[datetime] = None
    teacher_name: Optional[str] = None
    department_name: Optional[str] = None
    model_config = {"from_attributes": True}

class KpiCalcIn(BaseModel):
    teacher_id: uuid.UUID
    year: int
    month: int


# ═══════════════════════════════════════════════════════
# APPLICATIONS
# ═══════════════════════════════════════════════════════

class AppOut(BaseModel):
    id: uuid.UUID
    teacher_id: uuid.UUID
    teacher_name: Optional[str] = None
    app_type: str
    subject: Optional[str] = None
    course_name: Optional[str] = None
    group_number: Optional[str] = None
    group_name: Optional[str] = None
    lesson_date: Optional[date] = None
    lesson_time: Optional[str] = None
    lesson_pair: Optional[int] = None
    location: Optional[str] = None
    description: Optional[str] = None
    status: str
    review_note: Optional[str] = None
    report_files: Optional[list] = None
    created_at: Optional[datetime] = None
    model_config = {"from_attributes": True}

class AppCreate(BaseModel):
    app_type: str
    subject: Optional[str] = None
    course_name: Optional[str] = None
    group_number: Optional[str] = None
    group_name: Optional[str] = None
    lesson_date: Optional[date] = None
    lesson_time: Optional[str] = None
    lesson_pair: Optional[int] = None
    location: Optional[str] = None
    description: Optional[str] = None

class AppReview(BaseModel):
    status: str   # approved | rejected | missed
    review_note: Optional[str] = None


# ═══════════════════════════════════════════════════════
# ARTICLES
# ═══════════════════════════════════════════════════════

class ArticleOut(BaseModel):
    id: uuid.UUID
    teacher_id: uuid.UUID
    teacher_name: Optional[str] = None
    title: str
    article_url: Optional[str] = None
    pdf_path: Optional[str] = None
    ai_level: Optional[str] = None
    ai_analysis: Optional[Any] = None
    status: str
    review_note: Optional[str] = None
    created_at: Optional[datetime] = None
    model_config = {"from_attributes": True}

class ArticleReview(BaseModel):
    status: str
    review_note: Optional[str] = None
    level: Optional[str] = None  # Admin tanlagan daraja: "Mahalliy" | "OAK" | "Scopus/WoS"

    @field_validator("review_note")
    @classmethod
    def _require_reason_on_reject(cls, v, info):
        status = (info.data or {}).get("status")
        if status == "rejected" and (not v or not str(v).strip()):
            raise ValueError("Rad etish uchun sabab majburiy")
        return v


# ═══════════════════════════════════════════════════════
# TASKS
# ═══════════════════════════════════════════════════════

class TaskOut(BaseModel):
    id: uuid.UUID
    teacher_id: uuid.UUID
    teacher_name: Optional[str] = None
    created_by: uuid.UUID
    created_by_name: Optional[str] = None
    title: str
    description: Optional[str] = None
    due_date: Optional[date] = None
    priority: str = "medium"            # high | medium | low
    bonus_points: int = 0               # deprecated, backward compat
    status: str
    completed_at: Optional[datetime] = None
    completion_note: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    reviewed_by: Optional[uuid.UUID] = None
    review_note: Optional[str] = None
    created_at: Optional[datetime] = None
    model_config = {"from_attributes": True}

class TaskCreate(BaseModel):
    teacher_id: uuid.UUID
    title: str
    description: Optional[str] = None
    due_date: Optional[date] = None
    priority: str = "medium"            # high | medium | low

class TaskComplete(BaseModel):
    completion_note: Optional[str] = None

class TaskReview(BaseModel):
    action: str                          # "approve" | "reject"
    review_note: Optional[str] = None    # rad etishda majburiy


# ═══════════════════════════════════════════════════════
# MESSAGES
# ═══════════════════════════════════════════════════════

class MsgOut(BaseModel):
    id: uuid.UUID
    sender_id: uuid.UUID
    sender_name: Optional[str] = None
    recipient_id: Optional[uuid.UUID] = None
    recipient_name: Optional[str] = None
    subject: Optional[str] = None
    body: str
    is_read: bool
    created_at: Optional[datetime] = None
    is_mine: bool = False
    model_config = {"from_attributes": True}

class MsgCreate(BaseModel):
    recipient_id: Optional[uuid.UUID] = None
    subject: Optional[str] = None
    body: str
