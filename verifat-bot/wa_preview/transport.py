"""Abstraksi transport WhatsApp (GoWA interaktif/poll/teks dan WhatsApp Cloud API resmi)."""
import logging
import os
from typing import Any, Protocol

try:
    import httpx
except ImportError:  # pragma: no cover
    httpx = None  # type: ignore[assignment]

from .contracts_runtime import OutboundMessage, text_message
from .verifat import _assert_clean_wa_layout

LOG = logging.getLogger(__name__)


class WhatsAppTransport(Protocol):
    def send_message(self, recipient: str, message: OutboundMessage) -> dict[str, Any]:
        """Kirim pesan terstruktur (teks, tombol, atau pop-up daftar)."""

    def send_typing(self, recipient: str) -> None:
        """Tampilkan indikator sedang mengetik secara best-effort."""


def build_gowa_interactive_payload(recipient: str, message: OutboundMessage) -> dict[str, Any]:
    """Bangun payload JSON sesuai skema aktual GoWA POST /send/interactive."""
    if message.kind == "buttons":
        buttons: list[dict[str, Any]] = [
            {
                "name": "quick_reply",
                "params": {"display_text": action.label, "id": action.id},
            }
            for action in message.actions
        ]
    elif message.kind == "list":
        rows = []
        for action in message.actions:
            row: dict[str, Any] = {"id": action.id, "title": action.label}
            if action.description:
                row["description"] = action.description
            rows.append(row)
        buttons = [
            {
                "name": "single_select",
                "params": {
                    "title": message.list_button_label,
                    "sections": [{"title": message.section_title, "rows": rows}],
                },
            }
        ]
    else:
        raise ValueError("Hanya pesan buttons atau list yang memakai /send/interactive.")

    payload: dict[str, Any] = {
        "phone": recipient,
        "body": message.text,
        "buttons": buttons,
    }
    if message.footer:
        payload["footer"] = message.footer
    return payload


def build_gowa_poll_payload(recipient: str, message: OutboundMessage) -> dict[str, Any]:
    """Bangun payload JSON sesuai skema aktual GoWA POST /send/poll."""
    return {
        "phone": recipient,
        "question": message.text,
        "options": [action.label for action in message.actions],
        "max_answer": 1,
    }


def build_cloud_api_payload(recipient: str, message: OutboundMessage) -> dict[str, Any]:
    """Bangun payload JSON resmi Meta WhatsApp Cloud API (text / reply buttons / list pop-up)."""
    to_number = recipient.split("@", 1)[0]
    if message.kind == "text" or not message.actions:
        return {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": to_number,
            "type": "text",
            "text": {"body": message.fallback_text},
        }
    if message.kind == "buttons":
        interactive: dict[str, Any] = {
            "type": "button",
            "body": {"text": message.text},
            "action": {
                "buttons": [
                    {"type": "reply", "reply": {"id": a.id, "title": a.label}}
                    for a in message.actions
                ]
            },
        }
    else:
        rows = []
        for a in message.actions:
            row: dict[str, Any] = {"id": a.id, "title": a.label}
            if a.description:
                row["description"] = a.description
            rows.append(row)
        interactive = {
            "type": "list",
            "body": {"text": message.text},
            "action": {
                "button": message.list_button_label,
                "sections": [{"title": message.section_title, "rows": rows}],
            },
        }
    if message.footer:
        interactive["footer"] = {"text": message.footer}
    return {
        "messaging_product": "whatsapp",
        "recipient_type": "individual",
        "to": to_number,
        "type": "interactive",
        "interactive": interactive,
    }


class GoWATransport:
    """Adapter GoWA mendukung mode interactive (default + fallback teks), poll, dan text."""

    def __init__(self, gowa_client: Any, *, mode: str | None = None, metrics: Any = None) -> None:
        self.client = gowa_client
        raw_mode = (mode if mode is not None else os.environ.get("VERIFAT_BOT_INTERACTIVE_MODE", "text")).strip().lower()
        self.mode = raw_mode if raw_mode in ("interactive", "poll", "text") else "text"
        self.metrics = metrics

    def _send_text(self, recipient: str, text: str) -> dict[str, Any]:
        _assert_clean_wa_layout(text, "GoWATransport send_text")
        return self.client.send_text_message(recipient, text)

    def send_message(self, recipient: str, message: OutboundMessage) -> dict[str, Any]:
        message.validate_layout("GoWATransport send_message")
        if self.mode == "text" or message.kind == "text" or not message.actions:
            return self._send_text(recipient, message.fallback_text)

        if not hasattr(self.client, "_request"):
            return self._send_text(recipient, message.fallback_text)

        try:
            if self.mode == "poll":
                payload = build_gowa_poll_payload(recipient, message)
                result = self.client._request("POST", "/send/poll", payload, max_retries=1)
            else:
                payload = build_gowa_interactive_payload(recipient, message)
                result = self.client._request("POST", "/send/interactive", payload, max_retries=1)
            if self.metrics is not None:
                self.metrics.increment("interactive_sent")
            return result
        except Exception as exc:
            LOG.warning("Kirim pesan %s GoWA gagal (%s); beralih ke teks bernomor.", self.mode, type(exc).__name__)
            if self.metrics is not None:
                self.metrics.increment("interactive_fallback_text")
            return self._send_text(recipient, message.fallback_text)

    def send_typing(self, recipient: str) -> None:
        if not hasattr(self.client, "_request"):
            return
        try:
            self.client._request(
                "POST",
                "/send/chat-presence",
                {"phone": recipient, "action": "start"},
                max_retries=1,
            )
        except Exception:
            return


class CloudAPITransport:
    """Adapter resmi Meta WhatsApp Cloud API berbasis httpx (siap produksi Tahap 3)."""

    def __init__(
        self,
        *,
        phone_number_id: str,
        access_token: str,
        api_version: str = "v22.0",
        timeout_sec: float = 10.0,
        http_client: Any = None,
    ) -> None:
        if not phone_number_id or not access_token:
            raise ValueError("phone_number_id dan access_token Cloud API wajib diisi.")
        self.phone_number_id = phone_number_id
        self.access_token = access_token
        self.base_url = f"https://graph.facebook.com/{api_version}/{phone_number_id}/messages"
        self.timeout_sec = timeout_sec
        self._http_client = http_client

    def send_message(self, recipient: str, message: OutboundMessage) -> dict[str, Any]:
        message.validate_layout("CloudAPITransport send_message")
        if httpx is None and self._http_client is None:
            raise RuntimeError("Paket httpx diperlukan untuk CloudAPITransport.")
        payload = build_cloud_api_payload(recipient, message)
        headers = {
            "Authorization": f"Bearer {self.access_token}",
            "Content-Type": "application/json",
        }
        owns = self._http_client is None
        client = self._http_client or httpx.Client(timeout=self.timeout_sec)
        try:
            resp = client.post(self.base_url, headers=headers, json=payload, timeout=self.timeout_sec)
            resp.raise_for_status()
            body = resp.json()
        finally:
            if owns:
                client.close()
        messages = body.get("messages") or []
        msg_id = messages[0].get("id", "") if messages and isinstance(messages[0], dict) else ""
        return {"code": "SUCCESS", "results": {"message_id": msg_id}}

    def send_typing(self, recipient: str) -> None:
        return


def ensure_outbound(value: OutboundMessage | str) -> OutboundMessage:
    if isinstance(value, OutboundMessage):
        return value
    return text_message(str(value))
