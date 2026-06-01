"""
SMS yuborish xizmati — Eskiz.uz API integratsiyasi.
Hujjat: https://notify.eskiz.uz/api
"""
import httpx
from app.core.config import settings

ESKIZ_BASE = "https://notify.eskiz.uz/api"

# Memory cache — dastur ishga tushganda .env dagi tokenni seed sifatida ishlatamiz
_cached_token: str | None = settings.ESKIZ_TOKEN or None


def _normalize_phone(phone: str) -> str:
    phone = phone.strip().replace(" ", "").replace("-", "")
    if phone.startswith("+"):
        phone = phone[1:]
    if phone.startswith("998") and len(phone) == 12:
        return phone
    if len(phone) == 9:
        return "998" + phone
    return phone


async def _login() -> str | None:
    """Email + parol bilan yangi token olish (POST /auth/login)."""
    global _cached_token
    if not settings.ESKIZ_EMAIL or not settings.ESKIZ_PASSWORD:
        print("[SMS] ESKIZ_EMAIL yoki ESKIZ_PASSWORD sozlanmagan")
        return None
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                f"{ESKIZ_BASE}/auth/login",
                data={"email": settings.ESKIZ_EMAIL, "password": settings.ESKIZ_PASSWORD},
            )
            data = resp.json()
            token = data.get("data", {}).get("token")
            if token:
                _cached_token = token
                print("[SMS] Yangi token olindi (login)")
                return token
            print(f"[SMS] Login muvaffaqiyatsiz: {data}")
            return None
    except Exception as e:
        print(f"[SMS] Login xatosi: {e}")
        return None


async def _refresh_token() -> str | None:
    """Mavjud tokenni yangilash (PATCH /auth/refresh). Ishlamasa login qiladi."""
    global _cached_token
    if not _cached_token:
        return await _login()
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.patch(
                f"{ESKIZ_BASE}/auth/refresh",
                headers={"Authorization": f"Bearer {_cached_token}"},
            )
            if resp.status_code == 401:
                print("[SMS] Refresh 401 — qayta login qilinmoqda")
                return await _login()
            data = resp.json()
            token = data.get("data", {}).get("token")
            if token:
                _cached_token = token
                print("[SMS] Token yangilandi (refresh)")
                return token
            return await _login()
    except Exception as e:
        print(f"[SMS] Refresh xatosi: {e}")
        return await _login()


async def _get_token() -> str | None:
    """Joriy tokenni qaytaradi; yo'q bo'lsa login orqali oladi."""
    global _cached_token
    if _cached_token:
        return _cached_token
    return await _login()


async def send_sms(phone: str, message: str) -> bool:
    """
    Bitta telefon raqamiga SMS yuborish.
    phone: "+998901234567" | "998901234567" | "901234567"
    Returns: True — muvaffaqiyatli, False — xato
    """
    if not phone:
        return False

    phone = _normalize_phone(phone)
    token = await _get_token()
    if not token:
        print("[SMS] Token yo'q — SMS yuborilmadi")
        return False

    async def _do_send(tok: str) -> tuple[bool, bool]:
        """(ok, token_expired)"""
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    f"{ESKIZ_BASE}/message/sms/send",
                    headers={"Authorization": f"Bearer {tok}"},
                    json={
                        "mobile_phone": phone,
                        "message": message,
                        "from": settings.ESKIZ_FROM or "4546",
                        "callback_url": settings.ESKIZ_CALLBACK_URL or "",
                    },
                )
                if resp.status_code == 401:
                    return False, True
                data = resp.json()
                status = str(data.get("status", "")).lower()
                if resp.status_code == 200 and status in ("waiting", "success", "ok"):
                    print(f"[SMS] Yuborildi: {phone}")
                    return True, False
                print(f"[SMS] Xato javobi: {data}")
                return False, False
        except Exception as e:
            print(f"[SMS] Yuborishda istisno: {e}")
            return False, False

    ok, expired = await _do_send(token)
    if expired:
        new_token = await _refresh_token()
        if new_token:
            ok, _ = await _do_send(new_token)
    return ok


async def send_bulk_sms(phones: list[str], message: str) -> dict:
    """
    Bir necha raqamga SMS yuborish (batch API — POST /message/sms/send-batch).
    Returns: {"sent": int, "failed": int}
    """
    if not phones:
        return {"sent": 0, "failed": 0}

    token = await _get_token()
    if not token:
        print("[SMS] Token yo'q — batch SMS yuborilmadi")
        return {"sent": 0, "failed": len(phones)}

    messages = [
        {
            "user_sms_id": f"kpi_{i}",
            "to": int(_normalize_phone(p)),
            "text": message,
        }
        for i, p in enumerate(phones)
    ]

    async def _do_batch(tok: str) -> tuple[dict | None, bool]:
        """(response_data, token_expired)"""
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    f"{ESKIZ_BASE}/message/sms/send-batch",
                    headers={"Authorization": f"Bearer {tok}"},
                    json={
                        "messages": messages,
                        "from": settings.ESKIZ_FROM or "4546",
                        "dispatch_id": 1,
                        "callback_url": settings.ESKIZ_CALLBACK_URL or "",
                    },
                )
                if resp.status_code == 401:
                    return None, True
                return resp.json(), False
        except Exception as e:
            print(f"[SMS] Batch istisno: {e}")
            return None, False

    data, expired = await _do_batch(token)
    if expired:
        new_token = await _refresh_token()
        if new_token:
            data, _ = await _do_batch(new_token)

    if not data:
        return {"sent": 0, "failed": len(phones)}

    # Eskiz batch javobi: {"status": "success", "data": {"result": [{"status": "waiting", ...}]}}
    result_list = data.get("data", {}).get("result", [])
    if result_list:
        sent = sum(1 for r in result_list if str(r.get("status", "")).lower() in ("waiting", "success", "ok"))
        return {"sent": sent, "failed": len(phones) - sent}

    # result yo'q bo'lsa umumiy statusga qaraymiz
    if str(data.get("status", "")).lower() in ("success", "ok", "waiting"):
        print(f"[SMS] Batch yuborildi: {len(phones)} ta")
        return {"sent": len(phones), "failed": 0}

    print(f"[SMS] Batch xato: {data}")
    return {"sent": 0, "failed": len(phones)}
