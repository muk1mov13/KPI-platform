"""Messages API — Xabarlar"""
import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_

from app.db.session import get_db
from app.models.models import Message, User
from app.schemas.schemas import MsgCreate
from app.core.dependencies import get_current_active_user

router = APIRouter(tags=["Messages"])


async def _out(msg: Message, db: AsyncSession, current_id: uuid.UUID) -> dict:
    sender = await db.get(User, msg.sender_id)
    recipient = await db.get(User, msg.recipient_id) if msg.recipient_id else None
    return {
        "id": str(msg.id),
        "sender_id": str(msg.sender_id),
        "sender_name": sender.full_name if sender else None,
        "recipient_id": str(msg.recipient_id) if msg.recipient_id else None,
        "recipient_name": recipient.full_name if recipient else None,
        "subject": msg.subject,
        "body": msg.body,
        "is_read": msg.is_read,
        "created_at": str(msg.created_at) if msg.created_at else None,
        "is_mine": msg.sender_id == current_id,
    }


@router.get("/messages/inbox")
async def inbox(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    msgs = (await db.execute(
        select(Message).where(
            or_(
                Message.recipient_id == current_user.id,
                Message.recipient_id == None,
            )
        ).order_by(Message.created_at.desc())
    )).scalars().all()
    return {"success": True, "data": [await _out(m, db, current_user.id) for m in msgs]}


@router.get("/messages/sent")
async def sent(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    msgs = (await db.execute(
        select(Message)
        .where(Message.sender_id == current_user.id)
        .order_by(Message.created_at.desc())
    )).scalars().all()
    return {"success": True, "data": [await _out(m, db, current_user.id) for m in msgs]}


@router.post("/messages")
async def send_message(
    body: MsgCreate,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    msg = Message(
        id=uuid.uuid4(),
        sender_id=current_user.id,
        recipient_id=body.recipient_id,
        subject=body.subject,
        body=body.body,
    )
    db.add(msg)
    await db.commit()
    return {"success": True, "data": await _out(msg, db, current_user.id)}


@router.post("/messages/{msg_id}/read")
async def mark_read(
    msg_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    msg = await db.get(Message, msg_id)
    if msg:
        msg.is_read = True
        await db.commit()
    return {"success": True}


@router.get("/messages/unread-count")
async def unread_count(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    from sqlalchemy import func
    count = (await db.execute(
        select(func.count()).select_from(Message).where(
            or_(
                Message.recipient_id == current_user.id,
                Message.recipient_id == None,
            ),
            Message.is_read == False,
            Message.sender_id != current_user.id,
        )
    )).scalar() or 0
    return {"success": True, "data": {"count": count}}
