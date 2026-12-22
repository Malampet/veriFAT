"""Adaptor transport WhatsApp seragam: GoWA (1-20 pengguna) dan Meta WhatsApp Cloud API (>20 pengguna)."""

from __future__ import annotations

import base64
import binascii
import os
import re
import time
from abc import ABC, abstractmethod
from datetime import UTC, datetime
from typing import Any
from urllib.parse import quote, unquote, urlsplit

import httpx

from engine.pii_guard import assert_pii_safe

MAX_GOWA_AUDIO_BYTES = 2 * 1024 * 1024


def _safe_gowa_relative_path(raw_path: str) -> str:
    decoded = unquote((raw_path or "").strip())
    if (
        not decoded
        or "://" in decoded
        or "\\" in decoded
        or "?" in decoded
        or "#" in decoded
        or any(ord(ch) < 32 for ch in decoded)
    ):
        raise ValueError("Jalur media catatan suara dari gateway WhatsApp tidak sah.")
    cleaned = decoded.lstrip("/")
    segments = cleaned.split("/")
    if not cleaned or any(seg in ("", ".", "..") for seg in segments):
        raise ValueError("Jalur media catatan suara dari gateway WhatsApp tidak sah.")
    return cleaned


def _parse_media_size(raw_size: Any) -> int | None:
    if isinstance(raw_size, bool) or raw_size is None:
        return None
    if isinstance(raw_size, int):
        return raw_size
    if isinstance(raw_size, str) and raw_size.strip().isdigit():
        return int(raw_size.strip())
    return None

_EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\U0001F1E6-\U0001F1FF]")


def normalize_wa_digits(raw_phone: str) -> str:
    digits = re.sub(r"\D", "", str(raw_phone or "").strip())
    if digits.startswith("0"):
        digits = "62" + digits[1:]
    if not (9 <= len(digits) <= 15):
        raise ValueError("Nomor tujuan WhatsApp tidak sah (harus 9 sampai 15 digit).")
    return digits


def validate_wa_message(text: str) -> str:
    """Menegakkan tata letak vertikal bersih (nol pipa, nol em/en dash, nol emoji) dan PII fail-closed."""
    cleaned = str(text or "").strip()
    if not cleaned:
        raise ValueError("Isi pesan WhatsApp tidak boleh kosong.")
    if "|" in cleaned:
        raise ValueError("Pesan WhatsApp dilarang menggunakan karakter pipa (|).")
    if "\u2014" in cleaned or "\u2013" in cleaned:
        raise ValueError("Pesan WhatsApp dilarang menggunakan tanda pisah em-dash atau en-dash.")
    if _EMOJI_RE.search(cleaned):
        raise ValueError("Pesan WhatsApp dilarang menggunakan emoji.")
    assert_pii_safe(cleaned, context="whatsapp_outbound")
    return cleaned


class WhatsAppTransport(ABC):
    transport_name: str

    def __init__(self, *, http_client: httpx.Client | None = None, timeout_sec: float = 15.0) -> None:
        self._http_client = http_client
        self._timeout_sec = timeout_sec

    @abstractmethod
    def build_payload(
        self,
        recipient_phone: str,
        message: str,
        *,
        buttons: list[dict[str, str]] | None = None,
    ) -> tuple[str, dict[str, str], dict[str, Any]]:
        """Menyusun (url, headers, json_body) sesuai protokol transport."""

    def send_text(
        self,
        recipient_phone: str,
        message: str,
        *,
        buttons: list[dict[str, str]] | None = None,
        dry_run: bool = False,
    ) -> dict[str, Any]:
        """Memvalidasi pesan fail-closed lalu mengirim via transport atau mengembalikan pratinjau dry_run."""
        safe_text = validate_wa_message(message)
        url, headers, body = self.build_payload(recipient_phone, safe_text, buttons=buttons)
        if dry_run:
            return {
                "ok": True,
                "transport": self.transport_name,
                "dry_run": True,
                "endpoint": url,
                "payload": body,
                "status_code": None,
                "message": "Pratinjau pengiriman WhatsApp lolos pemeriksaan tata letak dan PII.",
            }

        auth = self._basic_auth()
        if self._http_client is not None:
            resp = self._http_client.post(url, headers=headers, json=body, auth=auth, timeout=self._timeout_sec)
        else:
            with httpx.Client(timeout=self._timeout_sec) as client:
                resp = client.post(url, headers=headers, json=body, auth=auth)
        resp.raise_for_status()
        try:
            resp_data = resp.json()
        except ValueError:
            resp_data = {"raw": resp.text[:200]}
        return {
            "ok": True,
            "transport": self.transport_name,
            "dry_run": False,
            "endpoint": url,
            "status_code": resp.status_code,
            "provider_response": resp_data,
            "message": f"Pesan WhatsApp berhasil dikirim melalui {self.transport_name}.",
        }

    def _basic_auth(self) -> tuple[str, str] | None:
        return None


class GowaTransport(WhatsAppTransport):
    """Adaptor transport GoWA lokal untuk skala 1 sampai 20 pengguna internal."""

    transport_name = "gowa"

    def __init__(
        self,
        *,
        base_url: str | None = None,
        basic_user: str | None = None,
        basic_password: str | None = None,
        device_id: str | None = None,
        http_client: httpx.Client | None = None,
        timeout_sec: float = 15.0,
    ) -> None:
        super().__init__(http_client=http_client, timeout_sec=timeout_sec)
        self._base_url = (base_url or os.getenv("GOWA_BASE_URL") or "http://127.0.0.1:3000").rstrip("/")
        self.base_url = self._base_url
        self._user = (basic_user if basic_user is not None else os.getenv("GOWA_BASIC_AUTH_USER", "")).strip()
        self._password = (
            basic_password
            if basic_password is not None
            else (os.getenv("GOWA_BASIC_AUTH_PASSWORD") or os.getenv("GOWA_BASIC_AUTH_PASS", ""))
        ).strip()
        self._device_id = (device_id if device_id is not None else os.getenv("GOWA_DEVICE_ID", "")).strip()

    def _basic_auth(self) -> tuple[str, str] | None:
        if self._user and self._password:
            return (self._user, self._password)
        return None

    def build_payload(
        self,
        recipient_phone: str,
        message: str,
        *,
        buttons: list[dict[str, str]] | None = None,
    ) -> tuple[str, dict[str, str], dict[str, Any]]:
        digits = normalize_wa_digits(recipient_phone)
        url = f"{self._base_url}/send/message"
        headers = {"Content-Type": "application/json", "Accept": "application/json"}
        if self._device_id:
            headers["X-Device-Id"] = self._device_id
        body: dict[str, Any] = {
            "phone": f"{digits}@s.whatsapp.net",
            "message": message,
        }
        if buttons:
            body["buttons"] = [
                {"id": str(b.get("id", f"btn_{idx}")), "text": str(b.get("title", "")).strip()}
                for idx, b in enumerate(buttons[:3], start=1)
                if str(b.get("title", "")).strip()
            ]
        return url, headers, body

    def _stream_limited(
        self,
        client: httpx.Client,
        url: str,
        *,
        headers: dict[str, str],
        max_bytes: int,
    ) -> tuple[int, str, bytes]:
        try:
            with client.stream(
                "GET",
                url,
                headers=headers,
                auth=self._basic_auth(),
                timeout=self._timeout_sec,
            ) as resp:
                status = int(resp.status_code)
                ct = (resp.headers.get("content-type", "") or "").split(";", 1)[0].strip().lower()
                cl = _parse_media_size(resp.headers.get("content-length"))
                if cl is not None and cl > max_bytes:
                    raise ValueError("Ukuran catatan suara melebihi batas 2 MB. Mohon kirim rekaman lebih singkat.")
                buf = bytearray()
                for chunk in resp.iter_bytes():
                    if not chunk:
                        continue
                    buf.extend(chunk)
                    if len(buf) > max_bytes:
                        raise ValueError("Ukuran catatan suara melebihi batas 2 MB. Mohon kirim rekaman lebih singkat.")
                return status, ct, bytes(buf)
        except ValueError:
            raise
        except (httpx.HTTPError, OSError) as exc:
            raise ValueError("Catatan suara belum dapat diunduh dari gateway WhatsApp. Silakan kirim ulang.") from exc

    def download_audio(
        self,
        message_id: str,
        *,
        phone: str,
        max_bytes: int = MAX_GOWA_AUDIO_BYTES,
    ) -> bytes:
        clean_id = str(message_id or "").strip()
        raw_phone = str(phone or "").strip()
        if not clean_id or not raw_phone:
            raise ValueError("Identitas pesan suara tidak lengkap.")
        phone_jid = raw_phone if "@" in raw_phone else f"{normalize_wa_digits(raw_phone)}@s.whatsapp.net"
        headers: dict[str, str] = {"Accept": "application/json, audio/*, application/octet-stream"}
        if self._device_id:
            headers["X-Device-Id"] = self._device_id
        url = f"{self._base_url}/message/{quote(clean_id, safe='')}/download?phone={quote(phone_jid, safe='')}"

        def _fetch_with(client: httpx.Client) -> bytes:
            status, ct, payload_bytes = self._stream_limited(
                client,
                url,
                headers=headers,
                max_bytes=max_bytes * 2,
            )
            if status >= 400:
                raise ValueError("Catatan suara tidak ditemukan atau sudah kedaluwarsa di gateway WhatsApp.")
            if ct != "application/json":
                if not payload_bytes:
                    raise ValueError("Berkas catatan suara kosong.")
                if len(payload_bytes) > max_bytes:
                    raise ValueError("Ukuran catatan suara melebihi batas 2 MB. Mohon kirim rekaman lebih singkat.")
                return payload_bytes

            import json as _json

            try:
                body = _json.loads(payload_bytes.decode("utf-8"))
            except (UnicodeDecodeError, ValueError) as exc:
                raise ValueError("Respons unduhan catatan suara dari gateway tidak valid.") from exc
            results = body.get("results") if isinstance(body, dict) else None
            if not results or not isinstance(results, dict):
                raise ValueError("Data catatan suara dari gateway kosong.")
            parsed_size = _parse_media_size(results.get("file_size"))
            if parsed_size is not None and parsed_size > max_bytes:
                raise ValueError("Ukuran catatan suara melebihi batas 2 MB. Mohon kirim rekaman lebih singkat.")

            b64_data = results.get("data") or results.get("base64")
            if isinstance(b64_data, str) and b64_data.strip():
                raw_b64 = b64_data.strip()
                if "," in raw_b64 and raw_b64.startswith("data:"):
                    raw_b64 = raw_b64.split(",", 1)[1]
                if len(raw_b64) > (max_bytes * 4) // 3 + 1024:
                    raise ValueError("Ukuran catatan suara melebihi batas 2 MB. Mohon kirim rekaman lebih singkat.")
                try:
                    decoded = base64.b64decode(raw_b64, validate=True)
                except (binascii.Error, ValueError) as exc:
                    raise ValueError("Isi audio dari gateway tidak dapat dibaca.") from exc
                if not decoded:
                    raise ValueError("Berkas catatan suara kosong.")
                if len(decoded) > max_bytes:
                    raise ValueError("Ukuran catatan suara melebihi batas 2 MB. Mohon kirim rekaman lebih singkat.")
                return decoded

            file_path = results.get("file_path")
            if isinstance(file_path, str) and file_path.strip():
                safe_rel = _safe_gowa_relative_path(file_path)
                media_url = f"{self._base_url}/{safe_rel}"
                st2, _, audio_bytes = self._stream_limited(
                    client,
                    media_url,
                    headers=headers,
                    max_bytes=max_bytes,
                )
                if st2 >= 400 or not audio_bytes:
                    raise ValueError("Berkas catatan suara belum dapat diambil dari gateway WhatsApp.")
                return audio_bytes

            raise ValueError("Gateway WhatsApp tidak mengembalikan berkas catatan suara.")

        if self._http_client is not None:
            return _fetch_with(self._http_client)
        with httpx.Client(timeout=self._timeout_sec) as client:
            return _fetch_with(client)


class MetaCloudApiTransport(WhatsAppTransport):
    """Adaptor resmi Meta WhatsApp Cloud API untuk skala >20 pengguna."""

    transport_name = "meta_cloud"

    def __init__(
        self,
        *,
        phone_number_id: str | None = None,
        access_token: str | None = None,
        api_version: str | None = None,
        http_client: httpx.Client | None = None,
        timeout_sec: float = 15.0,
    ) -> None:
        super().__init__(http_client=http_client, timeout_sec=timeout_sec)
        self._phone_number_id = (
            phone_number_id if phone_number_id is not None else os.getenv("VERIFAT_META_WA_PHONE_NUMBER_ID", "")
        ).strip()
        self._access_token = (
            access_token if access_token is not None else os.getenv("VERIFAT_META_WA_TOKEN", "")
        ).strip()
        self._api_version = (api_version or os.getenv("VERIFAT_META_WA_API_VERSION") or "v21.0").strip()

    def build_payload(
        self,
        recipient_phone: str,
        message: str,
        *,
        buttons: list[dict[str, str]] | None = None,
    ) -> tuple[str, dict[str, str], dict[str, Any]]:
        if not self._phone_number_id or not self._access_token:
            raise ValueError(
                "VERIFAT_META_WA_PHONE_NUMBER_ID dan VERIFAT_META_WA_TOKEN wajib diatur untuk Meta Cloud API."
            )
        digits = normalize_wa_digits(recipient_phone)
        url = f"https://graph.facebook.com/{self._api_version}/{self._phone_number_id}/messages"
        headers = {
            "Authorization": f"Bearer {self._access_token}",
            "Content-Type": "application/json",
        }
        if buttons:
            body: dict[str, Any] = {
                "messaging_product": "whatsapp",
                "recipient_type": "individual",
                "to": digits,
                "type": "interactive",
                "interactive": {
                    "type": "button",
                    "body": {"text": message},
                    "action": {
                        "buttons": [
                            {
                                "type": "reply",
                                "reply": {
                                    "id": str(b.get("id", f"btn_{idx}")),
                                    "title": str(b.get("title", ""))[:20],
                                },
                            }
                            for idx, b in enumerate(buttons[:3], start=1)
                            if str(b.get("title", "")).strip()
                        ]
                    },
                },
            }
        else:
            body = {
                "messaging_product": "whatsapp",
                "recipient_type": "individual",
                "to": digits,
                "type": "text",
                "text": {"preview_url": False, "body": message},
            }
        return url, headers, body


def get_wa_transport(
    transport_name: str | None = None,
    *,
    http_client: httpx.Client | None = None,
) -> WhatsAppTransport:
    """Memilih transport WhatsApp (gowa atau meta_cloud) dari argumen atau env VERIFAT_WA_TRANSPORT."""
    selected = (transport_name or os.getenv("VERIFAT_WA_TRANSPORT") or "gowa").strip().lower()
    if selected == "meta_cloud":
        return MetaCloudApiTransport(http_client=http_client)
    if selected == "gowa":
        return GowaTransport(http_client=http_client)
    raise ValueError("VERIFAT_WA_TRANSPORT harus bernilai gowa atau meta_cloud.")


def _mask_wa_jid(raw_jid: str) -> str:
    local_part = str(raw_jid or "").strip().split("@", 1)[0].split(":", 1)[0]
    digits = re.sub(r"\D", "", local_part)
    if digits.startswith("0"):
        digits = "62" + digits[1:]
    if len(digits) < 6:
        return "terkonfigurasi" if digits else ""
    return f"+{digits[:3]}***{digits[-3:]}"


def _safe_endpoint_host(raw_url: str) -> str | None:
    cleaned = str(raw_url or "").strip()
    if not cleaned:
        return None
    parsed = urlsplit(cleaned)
    if not parsed.scheme or not parsed.hostname:
        return None
    port = f":{parsed.port}" if parsed.port else ""
    return f"{parsed.scheme}://{parsed.hostname}{port}"


def _now_utc_iso() -> str:
    return datetime.now(UTC).isoformat()


def probe_gowa_status(
    *,
    base_url: str | None = None,
    basic_user: str | None = None,
    basic_password: str | None = None,
    device_id: str | None = None,
    webhook_secret: str | None = None,
    http_client: httpx.Client | None = None,
    timeout_sec: float = 2.5,
) -> dict[str, Any]:
    """Memeriksa kesehatan koneksi gateway WhatsApp tanpa membocorkan kredensial atau nomor mentah."""
    transport = (os.getenv("VERIFAT_WA_TRANSPORT") or "gowa").strip().lower()
    resolved_device = (device_id if device_id is not None else os.getenv("GOWA_DEVICE_ID", "")).strip()
    resolved_secret = (webhook_secret if webhook_secret is not None else os.getenv("GOWA_WEBHOOK_SECRET", "")).strip()
    checked_at = _now_utc_iso()

    if transport == "meta_cloud":
        phone_id = os.getenv("VERIFAT_META_WA_PHONE_NUMBER_ID", "").strip()
        token = os.getenv("VERIFAT_META_WA_TOKEN", "").strip()
        configured = bool(phone_id and token)
        return {
            "transport": "meta_cloud",
            "status": "active" if configured else "misconfigured",
            "configured": configured,
            "reachable": configured,
            "authenticated": configured,
            "device_connected": configured,
            "endpoint_host": "https://graph.facebook.com" if configured else None,
            "device_id": None,
            "device_name": "Meta Cloud API" if configured else None,
            "masked_bot_phone": None,
            "webhook_secret_configured": bool(resolved_secret),
            "latency_ms": 0,
            "checked_at": checked_at,
            "message": (
                "Kredensial Meta WhatsApp Cloud API terkonfigurasi."
                if configured
                else "VERIFAT_META_WA_PHONE_NUMBER_ID dan VERIFAT_META_WA_TOKEN belum lengkap."
            ),
        }

    resolved_base = (base_url if base_url is not None else os.getenv("GOWA_BASE_URL", "")).strip().rstrip("/")
    resolved_user = (basic_user if basic_user is not None else os.getenv("GOWA_BASIC_AUTH_USER", "")).strip()
    resolved_pass = (
        basic_password
        if basic_password is not None
        else (os.getenv("GOWA_BASIC_AUTH_PASSWORD") or os.getenv("GOWA_BASIC_AUTH_PASS", ""))
    ).strip()

    if not resolved_base:
        return {
            "transport": "gowa",
            "status": "misconfigured",
            "configured": False,
            "reachable": False,
            "authenticated": False,
            "device_connected": False,
            "endpoint_host": None,
            "device_id": resolved_device or None,
            "device_name": None,
            "masked_bot_phone": None,
            "webhook_secret_configured": bool(resolved_secret),
            "latency_ms": 0,
            "checked_at": checked_at,
            "message": "GOWA_BASE_URL belum dikonfigurasi pada lingkungan server.",
        }

    endpoint_host = _safe_endpoint_host(resolved_base)
    auth = (resolved_user, resolved_pass) if (resolved_user and resolved_pass) else None
    probe_url = f"{resolved_base}/app/devices"
    t0 = time.monotonic()
    try:
        if http_client is not None:
            resp = http_client.get(probe_url, auth=auth, timeout=timeout_sec)
        else:
            with httpx.Client(timeout=timeout_sec) as client:
                resp = client.get(probe_url, auth=auth)
    except (httpx.HTTPError, OSError):
        latency_ms = int((time.monotonic() - t0) * 1000)
        return {
            "transport": "gowa",
            "status": "unreachable",
            "configured": True,
            "reachable": False,
            "authenticated": False,
            "device_connected": False,
            "endpoint_host": endpoint_host,
            "device_id": resolved_device or None,
            "device_name": None,
            "masked_bot_phone": None,
            "webhook_secret_configured": bool(resolved_secret),
            "latency_ms": latency_ms,
            "checked_at": checked_at,
            "message": "Gateway WhatsApp GoWA tidak terjangkau. Pastikan layanan GoWA sedang berjalan.",
        }

    latency_ms = int((time.monotonic() - t0) * 1000)
    if resp.status_code in (401, 403):
        return {
            "transport": "gowa",
            "status": "auth_error",
            "configured": True,
            "reachable": True,
            "authenticated": False,
            "device_connected": False,
            "endpoint_host": endpoint_host,
            "device_id": resolved_device or None,
            "device_name": None,
            "masked_bot_phone": None,
            "webhook_secret_configured": bool(resolved_secret),
            "latency_ms": latency_ms,
            "checked_at": checked_at,
            "message": "Autentikasi GoWA ditolak. Periksa GOWA_BASIC_AUTH_USER dan GOWA_BASIC_AUTH_PASSWORD.",
        }

    data: Any = None
    if resp.status_code == 200:
        try:
            data = resp.json()
        except ValueError:
            data = None

    if (
        resp.status_code != 200
        or not isinstance(data, dict)
        or ("results" not in data and data.get("code") != "SUCCESS")
    ):
        return {
            "transport": "gowa",
            "status": "unreachable",
            "configured": True,
            "reachable": False,
            "authenticated": False,
            "device_connected": False,
            "endpoint_host": endpoint_host,
            "device_id": resolved_device or None,
            "device_name": None,
            "masked_bot_phone": None,
            "webhook_secret_configured": bool(resolved_secret),
            "latency_ms": latency_ms,
            "checked_at": checked_at,
            "message": "Endpoint /app/devices GoWA tidak merespons sesuai protokol (periksa alamat atau bentrok port).",
        }

    results = data.get("results")
    entries = [item for item in results if isinstance(item, dict)] if isinstance(results, list) else []
    selected_entry: dict[str, Any] | None = None
    if resolved_device:
        for item in entries:
            if str(item.get("device") or item.get("id") or "").strip() == resolved_device:
                selected_entry = item
                break
    if selected_entry is None:
        for item in entries:
            if str(item.get("jid") or "").strip() or str(item.get("device") or item.get("id") or "").strip():
                selected_entry = item
                break

    raw_jid = str(selected_entry.get("jid") or "").strip() if selected_entry else ""
    if selected_entry and raw_jid:
        masked = _mask_wa_jid(raw_jid) or None
        dev_id = str(selected_entry.get("device") or selected_entry.get("id") or resolved_device or "").strip() or None
        dev_name = str(selected_entry.get("name") or "").strip() or None
        return {
            "transport": "gowa",
            "status": "active",
            "configured": True,
            "reachable": True,
            "authenticated": True,
            "device_connected": True,
            "endpoint_host": endpoint_host,
            "device_id": dev_id,
            "device_name": dev_name,
            "masked_bot_phone": masked,
            "webhook_secret_configured": bool(resolved_secret),
            "latency_ms": latency_ms,
            "checked_at": checked_at,
            "message": "Gateway WhatsApp GoWA aktif dan perangkat terhubung.",
        }

    return {
        "transport": "gowa",
        "status": "disconnected",
        "configured": True,
        "reachable": True,
        "authenticated": True,
        "device_connected": False,
        "endpoint_host": endpoint_host,
        "device_id": resolved_device or None,
        "device_name": None,
        "masked_bot_phone": None,
        "webhook_secret_configured": bool(resolved_secret),
        "latency_ms": latency_ms,
        "checked_at": checked_at,
        "message": "Gateway GoWA aktif tetapi belum ada perangkat WhatsApp yang terhubung.",
    }
