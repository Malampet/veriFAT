"""Rute pintu masuk WhatsApp verifat-bot yang terikat RBAC akun PostgreSQL dan agent-orchestra."""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import os
import re
import time
from collections import deque
from threading import Lock
from typing import Annotated, Any

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Request

from web.backend.api.deps import AppContext, get_context, require_operator
from web.backend.api.schemas import BotCommandRequest, WhatsappIncomingRequest
from web.backend.services.auth import Operator, resolve_operator
from web.backend.services.bot_ai.orchestra import (
    handle_incoming_message,
    resolve_operator_by_whatsapp,
)
from web.backend.services.bot_ai.voice_queue import resolve_voice_transcript
from web.backend.services.bot_bridge import verify_bot_bridge_token
from web.backend.services.wa_transport import GowaTransport

LOG = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/bot", tags=["Bot"])

_SEEN_GOWA_EVENT_LIMIT = 1000
_SEEN_GOWA_EVENT_TTL_SEC = 600.0
_SEEN_GOWA_LOCK = Lock()
_SEEN_GOWA_ORDER: deque[tuple[str, float]] = deque()
_SEEN_GOWA_KEYS: set[str] = set()


def _mark_gowa_event_seen(event_key: str) -> bool:
    """Mengembalikan True jika event_key sudah pernah diproses dalam jendela TTL."""
    if not event_key:
        return False
    now = time.monotonic()
    with _SEEN_GOWA_LOCK:
        while _SEEN_GOWA_ORDER and (
            now - _SEEN_GOWA_ORDER[0][1] > _SEEN_GOWA_EVENT_TTL_SEC
            or len(_SEEN_GOWA_ORDER) >= _SEEN_GOWA_EVENT_LIMIT
        ):
            old_key, _ = _SEEN_GOWA_ORDER.popleft()
            _SEEN_GOWA_KEYS.discard(old_key)
        if event_key in _SEEN_GOWA_KEYS:
            return True
        _SEEN_GOWA_KEYS.add(event_key)
        _SEEN_GOWA_ORDER.append((event_key, now))
        return False


def _extract_gowa_message_text(payload: dict[str, Any]) -> str:
    direct = str(payload.get("body") or payload.get("message") or "").strip()
    if direct:
        return direct
    for key in ("buttons_response", "list_response", "interactive_reply"):
        block = payload.get(key)
        if isinstance(block, dict):
            val = str(
                block.get("selected_id")
                or block.get("selected_row_id")
                or block.get("id")
                or block.get("selected_display_text")
                or block.get("title")
                or ""
            ).strip()
            if val:
                return val
        elif isinstance(block, str) and block.strip():
            return block.strip()
    return ""


@router.post("/command")
def bot_command(
    body: BotCommandRequest,
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    """Pintu komando Web terpandu melalui agent-orchestra -> agent-finance -> layanan deterministik."""
    with ctx.pool.transaction() as conn:
        return handle_incoming_message(
            conn,
            ctx.root,
            ctx.db_path,
            operator=operator,
            message=body.message,
            channel="web",
            entity_hint=body.entity_id,
            period_hint=body.period_id,
        )


@router.post("/whatsapp/incoming")
def whatsapp_incoming(
    body: WhatsappIncomingRequest,
    ctx: Annotated[AppContext, Depends(get_context)],
    authorization: Annotated[str, Header()] = "",
    x_verifat_bot_token: Annotated[str, Header(alias="X-Verifat-Bot-Token")] = "",
) -> dict[str, Any]:
    bridge_ok = bool(x_verifat_bot_token) and verify_bot_bridge_token(x_verifat_bot_token)
    caller_operator = None
    if not bridge_ok:
        kind, _, token = authorization.partition(" ")
        if kind.lower() == "bearer" and token.strip():
            with ctx.pool.transaction() as conn:
                caller_operator = resolve_operator(conn, token.strip())
    if not bridge_ok and caller_operator is None:
        raise HTTPException(401, "Sertakan token jembatan WhatsApp atau token sesi operator yang sah.")

    with ctx.pool.transaction() as conn:
        bound_operator = resolve_operator_by_whatsapp(conn, body.sender_phone, root=ctx.root)
        if bound_operator is None:
            raise HTTPException(403, "Nomor WhatsApp pengirim belum ditautkan ke akun operator aktif.")
        if caller_operator is not None and not caller_operator.is_admin and caller_operator.user_id != bound_operator.user_id:
            raise HTTPException(403, "Operator hanya dapat menguji nomor WhatsApp yang ditautkan pada akunnya sendiri.")
        resolved_message, voice_meta = resolve_voice_transcript(
            message=body.message,
            audio_base64=body.audio_base64,
            audio_transcript_stub=body.audio_transcript_stub,
        )
        res = handle_incoming_message(
            conn,
            ctx.root,
            ctx.db_path,
            operator=bound_operator,
            message=resolved_message,
            channel="whatsapp",
            entity_hint=body.entity_id,
            period_hint=body.period_id,
        )
        if voice_meta is not None:
            res["voice_transcription"] = voice_meta
        return res


def _extract_gowa_sender_phone(payload: dict[str, Any]) -> str:
    raw = str(payload.get("from") or payload.get("chat_id") or "").strip()
    local_part = raw.split("@", 1)[0].split(":", 1)[0]
    digits = re.sub(r"\D", "", local_part)
    if digits.startswith("0"):
        digits = "62" + digits[1:]
    return f"+{digits}" if digits else ""


@router.post("/whatsapp/gowa-webhook")
async def gowa_whatsapp_webhook(
    request: Request,
    ctx: Annotated[AppContext, Depends(get_context)],
    x_hub_signature_256: Annotated[str, Header(alias="X-Hub-Signature-256")] = "",
) -> dict[str, Any]:
    raw_body = await request.body()
    secret = os.getenv("GOWA_WEBHOOK_SECRET", "").strip()
    if not secret:
        raise HTTPException(503, "GOWA_WEBHOOK_SECRET belum dikonfigurasi pada server.")
    expected = "sha256=" + hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    if not x_hub_signature_256 or not hmac.compare_digest(expected, x_hub_signature_256.strip()):
        raise HTTPException(401, "Tanda tangan webhook GoWA tidak sah.")

    try:
        event_doc = json.loads(raw_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return {"ok": True, "ignored": True, "reason": "invalid_json"}

    if not isinstance(event_doc, dict) or event_doc.get("event") != "message":
        return {"ok": True, "ignored": True, "reason": "non_message_event"}

    payload = event_doc.get("payload")
    if not isinstance(payload, dict):
        return {"ok": True, "ignored": True, "reason": "missing_payload"}

    if payload.get("is_from_me") is True:
        return {"ok": True, "ignored": True, "reason": "from_me"}

    chat_id = str(payload.get("chat_id") or payload.get("from") or "").strip()
    if chat_id.endswith("@g.us"):
        return {"ok": True, "ignored": True, "reason": "group_chat_ignored"}

    message_text = _extract_gowa_message_text(payload)
    if not message_text:
        return {"ok": True, "ignored": True, "reason": "empty_body"}

    event_id = str(payload.get("id") or event_doc.get("id") or "").strip()
    if _mark_gowa_event_seen(event_id):
        return {"ok": True, "ignored": True, "reason": "duplicate_event"}

    sender_phone = _extract_gowa_sender_phone(payload)
    if not sender_phone:
        return {"ok": True, "ignored": True, "reason": "missing_sender"}

    with ctx.pool.transaction() as conn:
        bound_operator = resolve_operator_by_whatsapp(conn, sender_phone, root=ctx.root)
        if bound_operator is None:
            return {"ok": True, "ignored": True, "reason": "unbound_sender"}
        res = handle_incoming_message(
            conn,
            ctx.root,
            ctx.db_path,
            operator=bound_operator,
            message=message_text,
            channel="whatsapp",
        )

    reply_text = str(res.get("reply_text") or "").strip()
    if not reply_text:
        return {"ok": True, "ignored": True, "reason": "empty_reply"}

    device_id = str(event_doc.get("device_id") or os.getenv("GOWA_DEVICE_ID") or "").strip() or None
    transport = GowaTransport(device_id=device_id)
    try:
        delivery = transport.send_text(sender_phone, reply_text, dry_run=False)
    except (httpx.HTTPError, ValueError, OSError) as exc:
        LOG.error("Gagal mengirim balasan WhatsApp via GoWA (%s): %s", transport.base_url, exc)
        return {"ok": False, "error": "gowa_delivery_failed", "llm_mode": res.get("llm_mode")}

    return {
        "ok": True,
        "replied": True,
        "llm_mode": res.get("llm_mode"),
        "delivery_status": delivery.get("status_code"),
    }
