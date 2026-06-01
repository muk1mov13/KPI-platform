"""Indicators + Categories API — Raw SQL (ORM enum conflict fix)"""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text

from app.db.session import get_db
from app.core.dependencies import require_admin, get_current_active_user

router = APIRouter(tags=["Indicators"])


# ─── KATEGORIYALAR ────────────────────────────────────────────────────────────

@router.get("/categories")
async def list_cats(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    rows = (await db.execute(text(
        "SELECT id, name, code, weight::float, sort_order, is_active "
        "FROM indicator_categories ORDER BY sort_order"
    ))).all()
    return {"success": True, "data": [
        {"id": r[0], "name": r[1], "code": r[2],
         "weight": r[3], "sort_order": r[4], "is_active": r[5]}
        for r in rows
    ]}


# ─── INDIKATORLAR ─────────────────────────────────────────────────────────────

@router.get("/indicators")
async def list_indicators(
    category_id: Optional[int] = None,
    active_only: bool = True,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    filters = []
    params: dict = {}

    if active_only:
        filters.append("i.is_active = true")
    if category_id:
        filters.append("i.category_id = :cat_id")
        params["cat_id"] = category_id

    where = ("WHERE " + " AND ".join(filters)) if filters else ""

    sql = text(f"""
        SELECT
            i.id, i.category_id,
            ic.name   AS category_name,
            ic.code   AS category_code,
            i.name, i.code,
            i.sign::text,
            i.base_score, i.description,
            i.is_active, i.sort_order
        FROM indicators i
        JOIN indicator_categories ic ON i.category_id = ic.id
        {where}
        ORDER BY ic.sort_order, i.sort_order
    """)

    rows = (await db.execute(sql, params)).all()
    return {"success": True, "data": [
        {
            "id":            r[0],
            "category_id":   r[1],
            "category_name": r[2],
            "category_code": r[3],
            "name":          r[4],
            "code":          r[5],
            "sign":          r[6],   # '+' yoki '-' — plain string
            "base_score":    r[7],
            "description":   r[8],
            "is_active":     r[9],
            "sort_order":    r[10],
        }
        for r in rows
    ]}


@router.post("/indicators")
async def create_indicator(
    body: dict,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_admin),
):
    # Duplicate tekshirish
    exists = (await db.execute(
        text("SELECT id FROM indicators WHERE code = :c"), {"c": body["code"]}
    )).scalar_one_or_none()
    if exists:
        raise HTTPException(400, "Bu kod allaqachon mavjud")

    await db.execute(text(
        "INSERT INTO indicators "
        "(category_id, name, code, sign, base_score, description, sort_order, is_active) "
        "VALUES (:cid, :name, :code, :sign, :bs, :desc, :so, :active)"
    ), {
        "cid":    body["category_id"],
        "name":   body["name"],
        "code":   body["code"],
        "sign":   body["sign"],          # '+' yoki '-'
        "bs":     body.get("base_score", 5),
        "desc":   body.get("description", ""),
        "so":     body.get("sort_order", 0),
        "active": body.get("is_active", True),
    })
    await db.commit()
    r = (await db.execute(
        text("SELECT id FROM indicators WHERE code = :c"), {"c": body["code"]}
    )).scalar()
    return {"success": True, "data": {"id": r}}


@router.put("/indicators/{ind_id}")
async def update_indicator(
    ind_id: int,
    body: dict,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_admin),
):
    exists = (await db.execute(
        text("SELECT id FROM indicators WHERE id = :id"), {"id": ind_id}
    )).scalar_one_or_none()
    if not exists:
        raise HTTPException(404, "Topilmadi")

    allowed = {"name", "code", "sign", "base_score", "description",
               "sort_order", "is_active", "category_id"}
    updates = {k: v for k, v in body.items() if k in allowed}
    if not updates:
        return {"success": True}

    set_clause = ", ".join(f"{k} = :{k}" for k in updates)
    updates["id"] = ind_id
    await db.execute(
        text(f"UPDATE indicators SET {set_clause} WHERE id = :id"), updates
    )
    await db.commit()
    return {"success": True}


@router.delete("/indicators/{ind_id}")
async def delete_indicator(
    ind_id: int,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(require_admin),
):
    exists = (await db.execute(
        text("SELECT id FROM indicators WHERE id = :id"), {"id": ind_id}
    )).scalar_one_or_none()
    if not exists:
        raise HTTPException(404, "Topilmadi")

    await db.execute(
        text("UPDATE indicators SET is_active = false WHERE id = :id"), {"id": ind_id}
    )
    await db.commit()
    return {"success": True}
