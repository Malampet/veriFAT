"""Pengunduhan dan validasi media on-demand GoWA di memori tanpa sisa berkas di disk."""
import base64
import binascii
from dataclasses import dataclass
import io
import logging
import os
import threading
from typing import Any, Literal, Protocol
from urllib.parse import quote, unquote

try:
    import httpx
except ImportError:  # pragma: no cover
    httpx = None  # type: ignore[assignment]

try:
    from PIL import Image, ImageOps, UnidentifiedImageError
except ImportError:  # pragma: no cover
    Image = None  # type: ignore[assignment]
    ImageOps = None  # type: ignore[assignment]
    UnidentifiedImageError = OSError  # type: ignore[assignment,misc]

LOG = logging.getLogger(__name__)
MAX_AUDIO_BYTES = 2 * 1024 * 1024
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_IMAGE_DIMENSION = 1600

ALLOWED_AUDIO_MIMES = frozenset(
    {
        "audio/ogg",
        "audio/mpeg",
        "audio/mp4",
        "audio/wav",
        "audio/x-wav",
        "audio/webm",
        "audio/aac",
        "audio/opus",
    }
)
ALLOWED_IMAGE_MIMES = frozenset({"image/jpeg", "image/jpg", "image/png", "image/webp"})


class MediaError(RuntimeError):
    """Galat aman yang dapat disampaikan langsung ke pengguna."""


@dataclass(frozen=True)
class DownloadedMedia:
    kind: Literal["audio", "image"]
    mime_type: str
    data: bytes
    filename: str = ""


class MediaFetcher(Protocol):
    def fetch(self, message_id: str, *, phone: str, expected_kind: Literal["audio", "image"]) -> DownloadedMedia:
        """Unduh media secara on-demand di memori."""


def _clean_mime(raw: str) -> str:
    return (raw or "").split(";", 1)[0].strip().lower()


def _mime_from_path(path: str) -> str:
    low = (path or "").lower()
    for ext, mime in (
        (".oga", "audio/ogg"),
        (".ogg", "audio/ogg"),
        (".opus", "audio/opus"),
        (".mp3", "audio/mpeg"),
        (".m4a", "audio/mp4"),
        (".wav", "audio/wav"),
        (".webm", "audio/webm"),
        (".aac", "audio/aac"),
        (".jpg", "image/jpeg"),
        (".jpeg", "image/jpeg"),
        (".png", "image/png"),
        (".webp", "image/webp"),
    ):
        if low.endswith(ext):
            return mime
    return ""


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
        raise MediaError("Jalur media dari gateway tidak sah.")
    cleaned = decoded.lstrip("/")
    segments = cleaned.split("/")
    if not cleaned or any(seg in ("", ".", "..") for seg in segments):
        raise MediaError("Jalur media dari gateway tidak sah.")
    return cleaned


def _parse_int_size(raw_size: Any) -> int | None:
    if isinstance(raw_size, bool) or raw_size is None:
        return None
    if isinstance(raw_size, int):
        return raw_size
    if isinstance(raw_size, str) and raw_size.strip().isdigit():
        return int(raw_size.strip())
    return None


def _stream_limited_bytes(client: Any, url: str, headers: dict[str, str], *, timeout_sec: float, max_bytes: int) -> tuple[int, str, bytes]:
    """Unduh respons HTTP secara streaming dengan batas byte ketat sebelum habis RAM."""
    limit_mb = max(1, max_bytes // (1024 * 1024))
    try:
        with client.stream("GET", url, headers=headers, timeout=timeout_sec) as resp:
            status = int(resp.status_code)
            ct = _clean_mime(resp.headers.get("content-type", ""))
            cl = _parse_int_size(resp.headers.get("content-length"))
            if cl is not None and cl > max_bytes:
                raise MediaError(f"Ukuran berkas melebihi batas {limit_mb} MB.")
            buf = bytearray()
            for chunk in resp.iter_bytes():
                if not chunk:
                    continue
                buf.extend(chunk)
                if len(buf) > max_bytes:
                    raise MediaError(f"Ukuran berkas melebihi batas {limit_mb} MB.")
            return status, ct, bytes(buf)
    except MediaError:
        raise
    except Exception as exc:
        LOG.warning("Unduhan media HTTP gagal (%s).", type(exc).__name__)
        raise MediaError("Media belum dapat diunduh dari gateway WhatsApp. Silakan kirim ulang.") from exc


def normalize_image_bytes(raw: bytes, *, max_dim: int = MAX_IMAGE_DIMENSION) -> tuple[bytes, str]:
    """Validasi EXIF orientation dan kompresi gambar di memori menjadi JPEG."""
    if not raw or len(raw) > MAX_IMAGE_BYTES:
        raise MediaError("Ukuran foto melebihi batas 5 MB atau berkas kosong.")
    if Image is None:
        raise MediaError("Pustaka pemroses gambar belum tersedia.")
    try:
        with Image.open(io.BytesIO(raw)) as probe:
            probe.verify()
        with Image.open(io.BytesIO(raw)) as img:
            oriented = ImageOps.exif_transpose(img) if ImageOps is not None else img
            rgb = oriented.convert("RGB")
            rgb.thumbnail((max_dim, max_dim))
            with io.BytesIO() as out:
                rgb.save(out, format="JPEG", quality=85, optimize=True)
                return out.getvalue(), "image/jpeg"
    except (OSError, ValueError, UnidentifiedImageError) as exc:
        raise MediaError("Berkas gambar rusak atau format tidak didukung. Gunakan foto JPG, PNG, atau WebP.") from exc


class GoWAMediaFetcher:
    """Mengunduh audio/gambar secara on-demand dari GoWA GET /message/{id}/download di memori."""

    def __init__(
        self,
        base_url: str,
        username: str,
        password: str,
        *,
        device_id: str = "",
        timeout_sec: float = 15.0,
        http_client: Any = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.username = username
        self.password = password
        self.device_id = device_id
        self.timeout_sec = timeout_sec
        self._injected_client = http_client is not None
        self._http_client = http_client
        self._lock = threading.Lock()

    def __enter__(self) -> "GoWAMediaFetcher":
        return self

    def __exit__(self, *_exc: object) -> None:
        self.close()

    def close(self) -> None:
        with self._lock:
            if not self._injected_client and self._http_client is not None:
                self._http_client.close()
                self._http_client = None

    def _client(self) -> Any:
        with self._lock:
            if self._http_client is None:
                if httpx is None:
                    raise MediaError("Pustaka httpx tidak tersedia untuk mengunduh media.")
                self._http_client = httpx.Client(timeout=self.timeout_sec)
            return self._http_client

    def _headers(self) -> dict[str, str]:
        token = base64.b64encode(f"{self.username}:{self.password}".encode("utf-8")).decode("ascii")
        headers = {"Authorization": f"Basic {token}"}
        if self.device_id:
            headers["X-Device-Id"] = self.device_id
        return headers

    def fetch(self, message_id: str, *, phone: str, expected_kind: Literal["audio", "image"]) -> DownloadedMedia:
        if not message_id or not phone:
            raise MediaError("Identitas media tidak lengkap.")
        max_bytes = MAX_AUDIO_BYTES if expected_kind == "audio" else MAX_IMAGE_BYTES
        allowed_mimes = ALLOWED_AUDIO_MIMES if expected_kind == "audio" else ALLOWED_IMAGE_MIMES
        url = f"{self.base_url}/message/{quote(message_id, safe='')}/download?phone={quote(phone, safe='')}"
        client = self._client()
        status, content_type, resp_bytes = _stream_limited_bytes(
            client,
            url,
            self._headers(),
            timeout_sec=self.timeout_sec,
            max_bytes=max_bytes * 2,
        )
        if status >= 400:
            raise MediaError("Media tidak ditemukan atau sudah kedaluwarsa di gateway WhatsApp.")

        raw_bytes: bytes
        filename = ""
        if content_type == "application/json":
            try:
                import json as _json

                body = _json.loads(resp_bytes.decode("utf-8"))
            except (ValueError, UnicodeDecodeError) as exc:
                raise MediaError("Respons unduhan media tidak valid.") from exc
            results = body.get("results") if isinstance(body, dict) else None
            if not isinstance(results, dict):
                raise MediaError("Respons media dari gateway kosong.")
            raw_mime = str(results.get("mime_type") or results.get("mimetype") or "")
            content_type = _clean_mime(raw_mime) if "/" in raw_mime else ""
            filename = str(results.get("filename") or "")
            parsed_size = _parse_int_size(results.get("file_size"))
            if parsed_size is not None and parsed_size > max_bytes:
                limit_mb = max_bytes // (1024 * 1024)
                raise MediaError(f"Ukuran berkas melebihi batas {limit_mb} MB.")

            b64_data = results.get("data") or results.get("base64")
            file_path = results.get("file_path")
            if isinstance(b64_data, str) and b64_data:
                if "," in b64_data and b64_data.startswith("data:"):
                    b64_data = b64_data.split(",", 1)[1]
                if len(b64_data) > (max_bytes * 4) // 3 + 1024:
                    limit_mb = max_bytes // (1024 * 1024)
                    raise MediaError(f"Ukuran berkas melebihi batas {limit_mb} MB.")
                try:
                    raw_bytes = base64.b64decode(b64_data, validate=True)
                except (binascii.Error, ValueError) as exc:
                    raise MediaError("Data biner media base64 rusak.") from exc
            elif isinstance(file_path, str) and file_path.strip():
                rel_path = _safe_gowa_relative_path(file_path)
                media_url = f"{self.base_url}/{rel_path}"
                bin_status, bin_ct, raw_bytes = _stream_limited_bytes(
                    client,
                    media_url,
                    self._headers(),
                    timeout_sec=self.timeout_sec,
                    max_bytes=max_bytes,
                )
                if bin_status >= 400:
                    raise MediaError("Berkas media tidak ditemukan pada gateway WhatsApp.")
                if not content_type:
                    content_type = (
                        bin_ct
                        if bin_ct and bin_ct != "application/octet-stream"
                        else (_mime_from_path(rel_path) or _mime_from_path(filename))
                    )
                if not filename:
                    filename = rel_path.rsplit("/", 1)[-1]
            else:
                raise MediaError("Gateway tidak mengembalikan data biner media.")
        else:
            raw_bytes = resp_bytes

        if not raw_bytes:
            raise MediaError("Berkas media kosong.")
        if len(raw_bytes) > max_bytes:
            limit_mb = max_bytes // (1024 * 1024)
            raise MediaError(f"Ukuran berkas melebihi batas {limit_mb} MB.")

        if content_type and content_type != "application/octet-stream" and content_type not in allowed_mimes:
            raise MediaError(f"Format media tidak didukung ({content_type}).")

        if expected_kind == "image":
            norm_bytes, norm_mime = normalize_image_bytes(raw_bytes)
            return DownloadedMedia(kind="image", mime_type=norm_mime, data=norm_bytes, filename=filename)

        final_mime = content_type if content_type in ALLOWED_AUDIO_MIMES else "audio/ogg"
        return DownloadedMedia(kind="audio", mime_type=final_mime, data=raw_bytes, filename=filename)


def media_feature_enabled(env_name: str, *, default: bool = False) -> bool:
    raw = os.environ.get(env_name, "").strip().lower()
    if not raw:
        return default
    return raw in ("1", "true", "yes", "on")
