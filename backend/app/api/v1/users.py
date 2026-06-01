"""Users API — CRUD"""
import uuid
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from passlib.context import CryptContext

from app.db.session import get_db
from app.models.models import User, Role, Teacher, Department
from app.schemas.schemas import UserOut, UserCreate, UserUpdate, PasswordChange
from app.core.dependencies import get_current_active_user, require_admin, require_rahbar

router = APIRouter(tags=["Users"])
pwd_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")


async def _out(user: User, db: AsyncSession) -> dict:
    role = await db.get(Role, user.role_id)
    dept = await db.get(Department, user.department_id) if user.department_id else None
    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role_id": user.role_id,
        "role_name": role.name.value if role else None,
        "department_id": user.department_id,
        "department_name": dept.name if dept else None,
        "extra_roles": user.extra_roles or [],
        "is_active": user.is_active,
        "created_at": user.created_at,
    }


@router.get("/users")
async def list_users(
    role_name: Optional[str] = Query(None),
    department_id: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_rahbar),
):
    q = select(User)
    current_role = await db.get(Role, current_user.role_id)
    current_role_name = current_role.name.value if current_role else None

    # Kafedra mudiri faqat o'z bo'limidagi foydalanuvchilarni ko'radi
    if current_role_name == "kafedra_mudiri":
        if current_user.department_id is None:
            return {"success": True, "data": []}
        q = q.where(User.department_id == current_user.department_id)
    elif department_id:
        q = q.where(User.department_id == department_id)

    if role_name:
        role = (await db.execute(select(Role).where(Role.name == role_name))).scalar_one_or_none()
        if role:
            q = q.where(User.role_id == role.id)
    users = (await db.execute(q.order_by(User.full_name))).scalars().all()
    return {"success": True, "data": [await _out(u, db) for u in users]}


@router.post("/users")
async def create_user(
    body: UserCreate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_admin),
):
    existing = (await db.execute(select(User).where(User.email == body.email))).scalar_one_or_none()
    if existing:
        raise HTTPException(400, "Bu email allaqachon ro'yxatdan o'tgan")

    user = User(
        id=uuid.uuid4(),
        email=body.email,
        hashed_password=pwd_ctx.hash(body.password),
        full_name=body.full_name,
        phone=body.phone,
        role_id=body.role_id,
        department_id=body.department_id,       # ← YANGI
        extra_roles=body.extra_roles or [],     # ← YANGI
    )
    db.add(user)
    await db.flush()

    # Faqat teacher roli bo'lsa — Teacher profili yaratish
    # kafedra_mudiri uchun Teacher profili yaratilmaydi!
    role = await db.get(Role, body.role_id)
    if role and role.name.value == "teacher":
        from app.models.models import TeacherType
        try:
            ttype = TeacherType(body.teacher_type or "shtat")
        except ValueError:
            ttype = TeacherType.shtat
        teacher = Teacher(
            id=uuid.uuid4(),
            user_id=user.id,
            employee_id=f"EMP{str(user.id)[:8].upper()}",
            department_id=body.department_id,
            teacher_type=ttype,
        )
        db.add(teacher)

    await db.commit()
    return {"success": True, "data": await _out(user, db)}


@router.put("/users/{user_id}")
async def update_user(
    user_id: uuid.UUID,
    body: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_admin),
):
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(404, "Topilmadi")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(user, k, v)
    # Teacher profili faqat userda teacher roli bo'lsa (asosiy yoki extra) saqlanadi.
    # Teacher roli olib tashlansa, teachers jadvalidan ham o'chiriladi.
    role = await db.get(Role, user.role_id)
    primary_role = role.name.value if role else None
    extra_roles = user.extra_roles or []
    has_teacher_role = primary_role == "teacher" or "teacher" in extra_roles

    teacher_rec = (await db.execute(
        select(Teacher).where(Teacher.user_id == user_id)
    )).scalar_one_or_none()

    if has_teacher_role and not teacher_rec:
        db.add(Teacher(
            id=uuid.uuid4(),
            user_id=user_id,
            employee_id=f"EMP{str(user_id)[:8].upper()}",
            department_id=user.department_id,
        ))
    elif not has_teacher_role and teacher_rec:
        await db.delete(teacher_rec)
    await db.commit()
    return {"success": True, "message": "Yangilandi"}


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_admin),
):
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(404, "Topilmadi")
    user.is_active = False
    await db.commit()
    return {"success": True, "message": "Nofaol qilindi"}


@router.post("/users/change-password")
async def change_password(
    body: PasswordChange,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    from app.core.security import verify_password
    if not verify_password(body.old_password, current_user.hashed_password):
        raise HTTPException(400, "Eski parol noto'g'ri")
    current_user.hashed_password = pwd_ctx.hash(body.new_password)
    await db.commit()
    return {"success": True, "message": "Parol yangilandi"}
