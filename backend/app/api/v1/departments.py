"""Departments API"""
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.db.session import get_db
from app.models.models import Department, Teacher
from app.schemas.schemas import DeptCreate, DeptUpdate
from app.core.dependencies import require_admin, get_current_active_user

router = APIRouter(tags=["Departments"])


@router.get("/departments")
async def list_depts(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    depts = (await db.execute(select(Department).order_by(Department.name))).scalars().all()
    result = []
    for d in depts:
        count = (await db.execute(
            select(func.count()).select_from(Teacher).where(Teacher.department_id == d.id)
        )).scalar() or 0
        result.append({
            "id": d.id, "name": d.name, "code": d.code,
            "head_teacher_id": str(d.head_teacher_id) if d.head_teacher_id else None,
            "teacher_count": count,
        })
    return {"success": True, "data": result}


@router.post("/departments")
async def create_dept(
    body: DeptCreate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_admin),
):
    dept = Department(name=body.name, code=body.code, head_teacher_id=body.head_teacher_id)
    db.add(dept)
    await db.commit()
    await db.refresh(dept)
    return {"success": True, "data": {"id": dept.id, "name": dept.name, "code": dept.code}}


@router.put("/departments/{dept_id}")
async def update_dept(
    dept_id: int,
    body: DeptUpdate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_admin),
):
    dept = await db.get(Department, dept_id)
    if not dept:
        raise HTTPException(404, "Topilmadi")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(dept, k, v)
    await db.commit()
    return {"success": True, "message": "Yangilandi"}


@router.delete("/departments/{dept_id}")
async def delete_dept(
    dept_id: int,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_admin),
):
    dept = await db.get(Department, dept_id)
    if not dept:
        raise HTTPException(404, "Topilmadi")
    await db.delete(dept)
    await db.commit()
    return {"success": True, "message": "O'chirildi"}
