"""
OXU KPI Platform — Auth API
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.db.session import get_db
from app.models.models import User, Role
from app.schemas.schemas import LoginIn, TokenOut, RefreshIn, UserOut
from app.core.security import verify_password, create_access_token, create_refresh_token, decode_token
from app.core.dependencies import get_current_active_user

router = APIRouter(tags=["Auth"])


@router.post("/auth/login", response_model=TokenOut)
async def login(body: LoginIn, db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(User).where(User.email == body.email))
    user = res.scalar_one_or_none()
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Login yoki parol noto'g'ri")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Foydalanuvchi bloklangan")

    role_res = await db.execute(select(Role).where(Role.id == user.role_id))
    role = role_res.scalar_one_or_none()
    role_name = role.name.value if role else "teacher"

    user_id = str(user.id)
    extra = {
        "role": role_name,
        "email": user.email,
        "department_id": user.department_id,
        "extra_roles": user.extra_roles or [],
    }
    return TokenOut(
        access_token=create_access_token(user_id, extra=extra),
        refresh_token=create_refresh_token(user_id, extra=extra),
    )


@router.post("/auth/refresh", response_model=TokenOut)
async def refresh(body: RefreshIn):
    payload = decode_token(body.refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Muddati o'tgan token")
    user_id = payload.get("sub")
    extra = {
        "role": payload.get("role"),
        "email": payload.get("email"),
        "department_id": payload.get("department_id"),
        "extra_roles": payload.get("extra_roles", []),
    }
    return TokenOut(
        access_token=create_access_token(user_id, extra=extra),
        refresh_token=create_refresh_token(user_id, extra=extra),
    )


@router.get("/auth/me")
async def me(current_user: User = Depends(get_current_active_user), db: AsyncSession = Depends(get_db)):
    from app.models.models import Department
    role_res = await db.execute(select(Role).where(Role.id == current_user.role_id))
    role = role_res.scalar_one_or_none()
    dept = await db.get(Department, current_user.department_id) if current_user.department_id else None
    return {
        "id": str(current_user.id),
        "email": current_user.email,
        "full_name": current_user.full_name,
        "phone": current_user.phone,
        "role_id": current_user.role_id,
        "role_name": role.name.value if role else None,
        "department_id": current_user.department_id,
        "department_name": dept.name if dept else None,
        "extra_roles": current_user.extra_roles or [],
        "is_active": current_user.is_active,
        "created_at": current_user.created_at,
    }
