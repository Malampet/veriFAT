"""Rute pintu masuk WhatsApp verifat-bot yang terikat RBAC akun PostgreSQL dan agent-orchestra."""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import logging
import os
import re
from typing import Annotated, Any

import httpx
from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Request

from web.backend.api.deps import AppContext, get_context
from web.backend.api.routes_assistant import (
    acquire_inflight_slot,
    release_inflight_slot,
)
from web.backend.api.schemas import WhatsappIncomingRequest
from web.backend.services.auth import resolve_operator
from web.backend.services.bot_ai.orchestra import (
    handle_incoming_message,
    resolve_operator_by_whatsapp,
)
from web.backend.services.bot_ai.voice_queue import resolve_voice_transcript
from web.backend.services.bot_bridge import verify_bot_bridge_token
from web.backend.services.wa_transport import GowaTransport

LOG = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/bot", tags=["Bot"])
_WA_BUSY_REPLY = "Pertanyaan sebelumnya masih diproses. Mohon tunggu hingga jawaban selesai."


def _is_gowa_async_enabled() -> bool:
    raw = os.getenv("VERIFAT_GOWA_ASYNC_WEBHOOK", "").strip().lower()
    if raw in ("true", "1", "yes"):
        return True
    if raw in ("false", "0", "no"):
        return False
    # Default async saat runtime server, sinkron saat pytest kecuali disetel eksplisit.
    return not bool(os.getenv("PYTEST_CURRENT_TEST"))


def _mark_gowa_event_seen(conn: Any, event_id: str, *, company_id: str | None = None) -> bool:
    """Mencatat event_id secara persisten di PostgreSQL dan mengembalikan True bila duplikat."""
    clean_id = str(event_id or "").strip()
    if not clean_id:
        return False
    conn.execute("DELETE FROM wa_webhook_dedup_events WHERE received_at < NOW() - INTERVAL '24 hours'")
    row = conn.execute(
        """
        INSERT INTO wa_webhook_dedup_events (event_id, company_id, received_at)
        VALUES (%s, %s, NOW())
        ON CONFLICT (event_id) DO NOTHING
        RETURNING event_id
        """,
        (clean_id, company_id),
    ).fetchone()
    return row is None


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


def _is_gowa_audio_payload(payload: dict[str, Any]) -> bool:
    media_type = str(payload.get("media_type") or "").strip().lower()
    if media_type in ("audio", "ptt", "voice"):
        return True
    for key in ("audio", "voice", "ptt"):
        val = payload.get(key)
        if val is True:
            return True
        if isinstance(val, dict) and bool(val):
            return True
        if isinstance(val, str) and val.strip():
            return True
    media_info = payload.get("media_info")
    if isinstance(media_info, dict):
        mime = str(media_info.get("mime_type") or media_info.get("mimetype") or "").strip().lower()
        if mime.startswith("audio/"):
            return True
    return False


def _friendly_voice_error_reply(exc: Exception) -> str:
    default_msg = (
        "Maaf, pesan suara belum dapat diproses saat ini. "
        "Mohon ulangi rekaman dengan suara jelas maksimal 60 detik, atau kirim pertanyaan dalam bentuk teks."
    )
    if isinstance(exc, (ValueError, RuntimeError)):
        raw = str(exc).strip()
        if raw and "|" not in raw and "\u2014" not in raw and "\u2013" not in raw:
            return raw
    return default_msg


def _extract_gowa_sender_phone(payload: dict[str, Any]) -> str:
    raw = str(payload.get("from") or payload.get("chat_id") or "").strip()
    local_part = raw.split("@", 1)[0].split(":", 1)[0]
    digits = re.sub(r"\D", "", local_part)
    if digits.startswith("0"):
        digits = "62" + digits[1:]
    return f"+{digits}" if digits else ""


def _process_gowa_delivery(
    *,
    ctx: AppContext,
    transport: GowaTransport,
    slot_key: str,
    sender_phone: str,
    chat_id: str,
    event_id: str,
    message_text: str,
    is_audio: bool,
) -> dict[str, Any]:
    try:
        resolved_text = message_text
        voice_transcribed = False
        if is_audio:
            try:
                audio_bytes = transport.download_audio(event_id, phone=chat_id or sender_phone)
                resolved_text, _ = resolve_voice_transcript(audio_bytes=audio_bytes)
                voice_transcribed = True
            except (ValueError, RuntimeError, httpx.HTTPError, TimeoutError, OSError) as exc:
                LOG.warning("Gagal memproses catatan suara WhatsApp (%s): %s", type(exc).__name__, str(exc)[:160])
                friendly_msg = _friendly_voice_error_reply(exc)
                try:
                    delivery = transport.send_text(sender_phone, friendly_msg, dry_run=False)
                    return {
                        "ok": True,
                        "replied": True,
                        "voice_error": True,
                        "delivery_status": delivery.get("status_code"),
                    }
                except (httpx.HTTPError, ValueError, OSError) as send_exc:
                    LOG.error("Gagal mengirim balasan ramah voice note via GoWA: %s", send_exc)
                    return {"ok": False, "error": "gowa_delivery_failed", "voice_error": True}

        with ctx.pool.transaction() as conn:
            bound_operator = resolve_operator_by_whatsapp(conn, sender_phone, root=ctx.root)
            if bound_operator is None:
                return {"ok": True, "ignored": True, "reason": "unbound_sender"}
            res = handle_incoming_message(
                conn,
                ctx.root,
                ctx.db_path,
                operator=bound_operator,
                message=resolved_text,
                channel="whatsapp",
            )

        reply_text = str(res.get("reply_text") or "").strip()
        if not reply_text:
            return {"ok": True, "ignored": True, "reason": "empty_reply"}
        if voice_transcribed:
            reply_text = f"Pertanyaan terbaca: {resolved_text}\n\n{reply_text}"

        try:
            delivery = transport.send_text(sender_phone, reply_text, dry_run=False)
        except (httpx.HTTPError, ValueError, OSError) as exc:
            LOG.error("Gagal mengirim balasan WhatsApp via GoWA (%s): %s", transport.base_url, exc)
            return {"ok": False, "error": "gowa_delivery_failed", "llm_mode": res.get("llm_mode")}

        out: dict[str, Any] = {
            "ok": True,
            "replied": True,
            "llm_mode": res.get("llm_mode"),
            "delivery_status": delivery.get("status_code"),
        }
        if voice_transcribed:
            out["voice_transcribed"] = True
        return out
    finally:
        release_inflight_slot(slot_key)


@router.post("/whatsapp/gowa-webhook")
async def gowa_whatsapp_webhook(
    request: Request,
    background_tasks: BackgroundTasks,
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
    is_audio = (not message_text) and _is_gowa_audio_payload(payload)
    if not message_text and not is_audio:
        return {"ok": True, "ignored": True, "reason": "empty_body"}

    event_id = str(payload.get("id") or event_doc.get("id") or "").strip()
    sender_phone = _extract_gowa_sender_phone(payload)
    if not sender_phone:
        return {"ok": True, "ignored": True, "reason": "missing_sender"}

    with ctx.pool.transaction() as conn:
        if _mark_gowa_event_seen(conn, event_id):
            return {"ok": True, "ignored": True, "reason": "duplicate_event"}
        bound_operator = resolve_operator_by_whatsapp(conn, sender_phone, root=ctx.root)
        if bound_operator is None:
            return {"ok": True, "ignored": True, "reason": "unbound_sender"}

    device_id = str(event_doc.get("device_id") or os.getenv("GOWA_DEVICE_ID") or "").strip() or None
    transport = GowaTransport(device_id=device_id)
    slot_key = f"wa:{bound_operator.company_id}:{bound_operator.user_id}"

    if not acquire_inflight_slot(slot_key):
        try:
            delivery = transport.send_text(sender_phone, _WA_BUSY_REPLY, dry_run=False)
            return {
                "ok": True,
                "replied": True,
                "reason": "inflight_busy",
                "delivery_status": delivery.get("status_code"),
            }
        except (httpx.HTTPError, ValueError, OSError) as send_exc:
            LOG.error("Gagal mengirim balasan sibuk via GoWA: %s", send_exc)
            return {"ok": False, "error": "gowa_delivery_failed", "reason": "inflight_busy"}

    if _is_gowa_async_enabled():
        try:
            background_tasks.add_task(
                _process_gowa_delivery,
                ctx=ctx,
                transport=transport,
                slot_key=slot_key,
                sender_phone=sender_phone,
                chat_id=chat_id,
                event_id=event_id,
                message_text=message_text,
                is_audio=is_audio,
            )
        except Exception:
            release_inflight_slot(slot_key)
            raise
        return {"ok": True, "queued": True, "event_id": event_id}

    return await asyncio.to_thread(
        _process_gowa_delivery,
        ctx=ctx,
        transport=transport,
        slot_key=slot_key,
        sender_phone=sender_phone,
        chat_id=chat_id,
        event_id=event_id,
        message_text=message_text,
        is_audio=is_audio,
    )
