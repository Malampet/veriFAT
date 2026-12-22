"""Antrean transkripsi suara CPU terpisah (ThreadPoolExecutor) untuk catatan suara WhatsApp."""

from __future__ import annotations

import base64
import io
import os
import re
import threading
import time
from collections.abc import Callable
from concurrent.futures import Future, ThreadPoolExecutor
from pathlib import Path
from typing import Any

from engine.pii_guard import find_pii_violations

MAX_AUDIO_BYTES = 10 * 1024 * 1024
MAX_AUDIO_DURATION_SEC = 60.0
_SHORT_CLIP_RETRY_SEC = 15.0
VOICE_WORKER_MAX_CONCURRENCY = 2
_EMOJI_SYMBOL_RE = re.compile(r"[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u20E3]")
VERIFAT_VOICE_PROMPT = (
    "Laporan keuangan veriFAT: berikan laporan kas hari ini, kas masuk, kas keluar, "
    "saldo akhir, tagihan jatuh tempo, piutang, utang, laba rugi, neraca, arus kas, "
    "konsolidasi grup, mingguan, bulanan, tahunan."
)

TranscriberFn = Callable[[bytes, str], str]

_WHISPER_MODEL_LOCK = threading.Lock()
_WHISPER_MODEL: Any = None


def _sanitize_transcript_text(text: str) -> str:
    cleaned = (text or "").replace("|", " ").replace("\u2014", "-").replace("\u2013", "-")
    cleaned = _EMOJI_SYMBOL_RE.sub("", cleaned)
    return " ".join(cleaned.split()).strip()


def _get_whisper_model() -> Any:
    global _WHISPER_MODEL
    if _WHISPER_MODEL is not None:
        return _WHISPER_MODEL
    try:
        from faster_whisper import WhisperModel  # type: ignore[import-not-found]
    except ImportError as exc:
        raise RuntimeError(
            "Mesin transkripsi suara lokal (faster-whisper) belum terpasang. Mohon kirim pesan teks langsung."
        ) from exc
    model_size = os.getenv("VERIFAT_BOT_WHISPER_MODEL", "small").strip() or "small"
    _WHISPER_MODEL = WhisperModel(model_size, device="cpu", compute_type="int8")
    return _WHISPER_MODEL


def _run_whisper_bytes(model: Any, audio_bytes: bytes, *, language: str, vad_filter: bool) -> tuple[str, float]:
    with io.BytesIO(audio_bytes) as buffer:
        segments, info = model.transcribe(
            buffer,
            language=language,
            initial_prompt=VERIFAT_VOICE_PROMPT,
            vad_filter=vad_filter,
            beam_size=3,
        )
        duration = float(getattr(info, "duration", 0.0) or 0.0)
        if duration > MAX_AUDIO_DURATION_SEC:
            raise ValueError("Pesan suara melebihi batas 60 detik. Mohon kirim rekaman lebih singkat.")
        text = " ".join(str(getattr(seg, "text", "") or "").strip() for seg in segments).strip()
        return text, duration


def _default_faster_whisper_transcriber(audio_bytes: bytes, language: str) -> str:
    """Transkripsi CPU in-memory memakai cache singleton faster-whisper tanpa berkas sementara."""
    with _WHISPER_MODEL_LOCK:
        model = _get_whisper_model()
        try:
            text, duration = _run_whisper_bytes(model, audio_bytes, language=language, vad_filter=True)
        except ValueError:
            raise
        except Exception as exc:
            raise RuntimeError("Audio tidak dapat dibaca. Mohon kirim ulang pesan suara atau gunakan teks.") from exc

        if not text and duration <= _SHORT_CLIP_RETRY_SEC:
            try:
                text, duration = _run_whisper_bytes(model, audio_bytes, language=language, vad_filter=False)
            except ValueError:
                raise
            except Exception as exc:
                raise RuntimeError("Audio tidak dapat dibaca. Mohon kirim ulang pesan suara atau gunakan teks.") from exc

    cleaned = _sanitize_transcript_text(text)
    if not cleaned:
        raise ValueError("Suara belum terdengar jelas. Mohon ulangi lebih dekat ke mikrofon atau kirim pesan teks.")
    if "@" in cleaned or find_pii_violations(cleaned):
        raise ValueError("Mohon ulangi pesan suara tanpa menyebut data pribadi sensitif.")
    return cleaned


class VoiceTranscriptionQueue:
    """Antrean pekerja CPU terbatas (max_workers=2) agar transkripsi audio tidak memblokir event loop FastAPI."""

    def __init__(
        self,
        *,
        max_workers: int = VOICE_WORKER_MAX_CONCURRENCY,
        transcriber: TranscriberFn | None = None,
    ) -> None:
        self._max_workers = max(1, min(max_workers, 4))
        self._transcriber = transcriber or _default_faster_whisper_transcriber
        self._executor = ThreadPoolExecutor(
            max_workers=self._max_workers,
            thread_name_prefix="verifat-voice",
        )

    @property
    def max_workers(self) -> int:
        return self._max_workers

    def submit_bytes(self, audio_bytes: bytes, *, language: str = "id") -> Future[dict[str, Any]]:
        if not audio_bytes:
            raise ValueError("Berkas audio kosong.")
        if len(audio_bytes) > MAX_AUDIO_BYTES:
            raise ValueError("Ukuran catatan suara melebihi batas maksimum 10 MB.")

        def _job() -> dict[str, Any]:
            started = time.perf_counter()
            transcript = str(self._transcriber(audio_bytes, language)).strip()
            if not transcript:
                raise ValueError("Hasil transkripsi suara kosong.")
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            return {
                "transcript": transcript,
                "duration_ms": elapsed_ms,
                "language": language,
                "worker_pool_size": self._max_workers,
            }

        return self._executor.submit(_job)

    def transcribe_base64(
        self,
        audio_base64: str,
        *,
        language: str = "id",
        timeout_sec: float = 30.0,
    ) -> dict[str, Any]:
        try:
            raw = base64.b64decode(audio_base64, validate=True)
        except ValueError as exc:
            raise ValueError("Format audio_base64 tidak sah.") from exc
        return self.submit_bytes(raw, language=language).result(timeout=timeout_sec)

    def submit_stub(self, transcript_text: str, *, language: str = "id") -> Future[dict[str, Any]]:
        """Menjalankan jalur antrean pekerja CPU dengan transkrip terlampir untuk pengujian terisolasi."""
        cleaned = str(transcript_text or "").strip()
        if not cleaned:
            raise ValueError("Isi audio_transcript_stub tidak boleh kosong.")

        def _stub_job() -> dict[str, Any]:
            started = time.perf_counter()
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            return {
                "transcript": cleaned,
                "duration_ms": elapsed_ms,
                "language": language,
                "worker_pool_size": self._max_workers,
            }

        return self._executor.submit(_stub_job)

    def shutdown(self, *, wait: bool = True) -> None:
        self._executor.shutdown(wait=wait)


_DEFAULT_VOICE_QUEUE: VoiceTranscriptionQueue | None = None


def get_voice_queue() -> VoiceTranscriptionQueue:
    global _DEFAULT_VOICE_QUEUE
    if _DEFAULT_VOICE_QUEUE is None:
        _DEFAULT_VOICE_QUEUE = VoiceTranscriptionQueue()
    return _DEFAULT_VOICE_QUEUE


def resolve_voice_transcript(
    *,
    message: str | None = None,
    audio_bytes: bytes | None = None,
    audio_base64: str | None = None,
    audio_transcript_stub: str | None = None,
    voice_queue: VoiceTranscriptionQueue | None = None,
    language: str = "id",
) -> tuple[str, dict[str, Any] | None]:
    """Mengubah masukan teks atau catatan suara menjadi teks kanonik sebelum masuk ke agent-orchestra."""
    if message and message.strip():
        return message.strip(), None
    queue = voice_queue or get_voice_queue()
    if audio_transcript_stub and audio_transcript_stub.strip():
        meta = queue.submit_stub(audio_transcript_stub, language=language).result(timeout=15.0)
        return meta["transcript"], meta
    if audio_bytes is not None:
        meta = queue.submit_bytes(audio_bytes, language=language).result(timeout=45.0)
        return meta["transcript"], meta
    if audio_base64 and audio_base64.strip():
        meta = queue.transcribe_base64(audio_base64, language=language)
        return meta["transcript"], meta
    raise ValueError("Sertakan message, audio_bytes, audio_base64, atau audio_transcript_stub.")


__all__ = [
    "MAX_AUDIO_BYTES",
    "VOICE_WORKER_MAX_CONCURRENCY",
    "Path",
    "VoiceTranscriptionQueue",
    "get_voice_queue",
    "resolve_voice_transcript",
]
