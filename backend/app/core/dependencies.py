"""Dependencies — Auth & Role checkers"""
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.core.security import decode_token
from app.models.models import User, Role, Department

security = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User:
    token = credentials.credentials
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Noto'g'ri yoki muddati o'tgan token")
    user_id = payload.get("sub")
    user = (await db.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=401, detail="Foydalanuvchi topilmadi")
    return user


async def get_current_active_user(user: User = Depends(get_current_user)) -> User:
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Foydalanuvchi bloklangan")
    return user


def _get_role_name(user: User, role: Role | None) -> str:
    """User ning asosiy rolini qaytaradi"""
    return role.name.value if role else ""


def _has_role(user: User, role: Role | None, *roles: str) -> bool:
    """
    Foydalanuvchining asosiy roli yoki extra_roles ichida
    ko'rsatilgan rollardan biri borligini tekshiradi.
    """
    primary = _get_role_name(user, role)
    extras = user.extra_roles or []
    return primary in roles or any(r in roles for r in extras)


def require_roles(*roles: str):
    async def checker(
        user: User = Depends(get_current_active_user),
        db: AsyncSession = Depends(get_db),
    ) -> User:
        role = (await db.execute(select(Role).where(Role.id == user.role_id))).scalar_one_or_none()
        if not _has_role(user, role, *roles):
            raise HTTPException(
                status_code=403,
                detail=f"Bu amal uchun ruxsat yo'q. Kerakli rol: {', '.join(roles)}",
            )
        return user
    return checker


require_admin  = require_roles("admin")
require_rahbar = require_roles("admin", "kafedra_mudiri")
require_any    = require_roles("admin", "kafedra_mudiri", "teacher")
