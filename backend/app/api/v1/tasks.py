"""Tasks API — Vazifalar (kafedra mudiri yaratadi, teacher bajaradi, mudir tasdiqlaydi)"""
import uuid
from datetime import datetime, date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, extract

from app.db.session import get_db
from app.models.models import Task, Teacher, User, TaskStatus, TaskPriority, Role
from app.schemas.schemas import TaskCreate, TaskComplete, TaskReview
from app.core.dependencies import (
    get_current_active_user, require_rahbar, _has_role,
)

router = APIRouter(tags=["Tasks"])


# ─── Yordamchilar ─────────────────────────────────────────────────────

async def _is_admin(db: AsyncSession, user: User) -> bool:
    role = (await db.execute(select(Role).where(Role.id == user.role_id))).scalar_one_or_none()
    return _has_role(user, role, "admin")


async def _get_mudir_dept_id(db: AsyncSession, user: User) -> Optional[int]:
    """kafedra_mudiri department_id ni qaytaradi. Admin uchun None."""
    if await _is_admin(db, user):
        return None
    # Kafedra mudirining kafedrasi User.department_id da saqlanadi
    if user.department_id:
        return user.department_id
    # Fallback: agar mudir Teacher sifatida ham yozilgan bo'lsa
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == user.id)
    )).scalar_one_or_none()
    return teacher.department_id if teacher else None


async def _ensure_can_manage_teacher(db: AsyncSession, user: User, teacher_id: uuid.UUID):
    """Mudir faqat o'z kafedrasidagi teacher uchun vazifa yarata/o'chira oladi."""
    if await _is_admin(db, user):
        return
    dept_id = await _get_mudir_dept_id(db, user)
    target = await db.get(Teacher, teacher_id)
    if not target:
        raise HTTPException(404, "O'qituvchi topilmadi")
    if target.department_id != dept_id:
        raise HTTPException(403, "Faqat o'z kafedrangiz o'qituvchilariga vazifa berishingiz mumkin")


def _parse_priority(value: Optional[str]) -> TaskPriority:
    if not value:
        return TaskPriority.medium
    v = str(value).strip().lower()
    if v == "high":   return TaskPriority.high
    if v == "low":    return TaskPriority.low
    return TaskPriority.medium


def _status_value(task: Task) -> str:
    return task.status.value if hasattr(task.status, "value") else str(task.status).split(".")[-1]


def _priority_value(task: Task) -> str:
    p = task.priority
    if p is None:
        return "medium"
    return p.value if hasattr(p, "value") else str(p).split(".")[-1]


async def _out(task: Task, db: AsyncSession) -> dict:
    teacher = await db.get(Teacher, task.teacher_id)
    user = await db.get(User, teacher.user_id) if teacher else None
    creator = await db.get(User, task.created_by) if task.created_by else None
    return {
        "id":             str(task.id),
        "teacher_id":     str(task.teacher_id),
        "teacher_name":   user.full_name if user else None,
        "created_by":     str(task.created_by),
        "created_by_name": creator.full_name if creator else None,
        "title":          task.title,
        "description":    task.description,
        "due_date":       str(task.due_date) if task.due_date else None,
        "priority":       _priority_value(task),
        "bonus_points":   task.bonus_points or 0,
        "status":         _status_value(task),
        "completed_at":   str(task.completed_at) if task.completed_at else None,
        "completion_note": task.completion_note,
        "reviewed_at":    str(task.reviewed_at) if task.reviewed_at else None,
        "reviewed_by":    str(task.reviewed_by) if task.reviewed_by else None,
        "review_note":    task.review_note,
        "created_at":     str(task.created_at) if task.created_at else None,
    }


# ─── Endpoints ────────────────────────────────────────────────────────

@router.get("/tasks")
async def list_tasks(
    department_id: Optional[int] = Query(None),
    teacher_id: Optional[uuid.UUID] = Query(None),
    status: Optional[str] = Query(None),
    year: Optional[int] = Query(None),
    month: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    q = select(Task)
    if teacher_id:
        q = q.where(Task.teacher_id == teacher_id)
    if status:
        q = q.where(Task.status == status)
    if year is not None:
        q = q.where(extract("year", Task.created_at) == year)
    if month is not None:
        q = q.where(extract("month", Task.created_at) == month)

    # Mudir bo'lsa — faqat o'z kafedrasi vazifalari
    mudir_dept = await _get_mudir_dept_id(db, current_user)
    effective_dept = department_id if department_id is not None else mudir_dept

    tasks = (await db.execute(q.order_by(Task.created_at.desc()))).scalars().all()
    result = []
    for t in tasks:
        if effective_dept is not None:
            teacher = await db.get(Teacher, t.teacher_id)
            if not teacher or teacher.department_id != effective_dept:
                continue
        result.append(await _out(t, db))
    return {"success": True, "data": result}


@router.get("/tasks/my")
async def my_tasks(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher:
        return {"success": True, "data": []}

    tasks = (await db.execute(
        select(Task).where(Task.teacher_id == teacher.id)
        .order_by(Task.created_at.desc())
    )).scalars().all()

    today = date.today()
    result = []
    for t in tasks:
        if t.status == TaskStatus.pending and t.due_date and t.due_date < today:
            t.status = TaskStatus.overdue
            await db.flush()
        result.append(await _out(t, db))

    await db.commit()
    return {"success": True, "data": result}


@router.post("/tasks")
async def create_task(
    body: TaskCreate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    await _ensure_can_manage_teacher(db, current_user, body.teacher_id)

    if not body.title or not body.title.strip():
        raise HTTPException(400, "Sarlavha majburiy")

    task = Task(
        id=uuid.uuid4(),
        teacher_id=body.teacher_id,
        created_by=current_user.id,
        title=body.title.strip(),
        description=(body.description or "").strip() or None,
        due_date=body.due_date,
        priority=_parse_priority(body.priority),
        bonus_points=0,
        status=TaskStatus.pending,
    )
    db.add(task)
    await db.commit()
    return {"success": True, "data": await _out(task, db)}


@router.post("/tasks/{task_id}/complete")
async def complete_task(
    task_id: uuid.UUID,
    body: TaskComplete,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    task = await db.get(Task, task_id)
    if not task:
        raise HTTPException(404, "Vazifa topilmadi")

    teacher = (await db.execute(
        select(Teacher).where(Teacher.user_id == current_user.id)
    )).scalar_one_or_none()
    if not teacher or task.teacher_id != teacher.id:
        raise HTTPException(403, "Bu vazifa sizga tegishli emas")

    if task.status == TaskStatus.approved:
        raise HTTPException(400, "Bu vazifa allaqachon tasdiqlangan")

    task.status          = TaskStatus.done
    task.completed_at    = datetime.utcnow()
    task.completion_note = (body.completion_note or "").strip() or None
    # Qayta yuborishda eski review tarixini tozalash
    task.reviewed_at  = None
    task.reviewed_by  = None
    task.review_note  = None
    await db.commit()
    return {"success": True, "message": "Vazifa bajarildi deb belgilandi — mudir tasdig'ini kuting"}


@router.post("/tasks/{task_id}/review")
async def review_task(
    task_id: uuid.UUID,
    body: TaskReview,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    """Mudir bajarilgan vazifani tasdiqlaydi yoki rad etadi."""
    task = await db.get(Task, task_id)
    if not task:
        raise HTTPException(404, "Vazifa topilmadi")

    # Mudir faqat o'z kafedrasi vazifalarini ko'rib chiqishi mumkin
    await _ensure_can_manage_teacher(db, current_user, task.teacher_id)

    action = (body.action or "").strip().lower()
    if action not in ("approve", "reject"):
        raise HTTPException(400, "action 'approve' yoki 'reject' bo'lishi kerak")

    if task.status not in (TaskStatus.done, TaskStatus.approved, TaskStatus.rejected):
        raise HTTPException(400, "Faqat bajarilgan vazifani ko'rib chiqish mumkin (avval teacher bajarib chiqsin)")

    if action == "reject" and (not body.review_note or not body.review_note.strip()):
        raise HTTPException(400, "Rad etish uchun sabab majburiy")

    task.status      = TaskStatus.approved if action == "approve" else TaskStatus.rejected
    task.reviewed_at = datetime.utcnow()
    task.reviewed_by = current_user.id
    task.review_note = (body.review_note or "").strip() or None
    await db.commit()
    return {
        "success": True,
        "message": "Vazifa tasdiqlandi" if action == "approve" else "Vazifa rad etildi",
        "data": await _out(task, db),
    }


@router.delete("/tasks/{task_id}")
async def delete_task(
    task_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    task = await db.get(Task, task_id)
    if not task:
        raise HTTPException(404, "Topilmadi")
    await _ensure_can_manage_teacher(db, current_user, task.teacher_id)
    await db.delete(task)
    await db.commit()
    return {"success": True}
