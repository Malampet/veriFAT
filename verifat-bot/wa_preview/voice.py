"""Transkripsi pesan suara lokal menggunakan faster-whisper tanpa menyimpan berkas ke disk."""
from dataclasses import dataclass
import io
import logging
import os
import re
import threading
from typing import Any, Protocol

from .media import DownloadedMedia
from .verifat import find_pii_violations

LOG = logging.getLogger(__name__)
MAX_AUDIO_DURATION_SEC = 60.0
_SHORT_CLIP_RETRY_SEC = 15.0
_EMOJI_SYMBOL_RE = re.compile(r"[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u20E3]")
VERIFAT_VOICE_PROMPT = (
    "Laporan keuangan veriFAT: kas masuk, kas keluar, saldo akhir, "
    "tagihan jatuh tempo, faktur pembelian tempo, pemasok, unit kuliner, "
    "unit ritel, unit jasa, bulanan, mingguan, harian."
)


class VoiceError(RuntimeError):
    """Galat aman pemrosesan pesan suara."""


@dataclass(frozen=True)
class TranscriptResult:
    text: str
    language: str = "id"
    duration_sec: float = 0.0


class VoiceTranscriber(Protocol):
    def transcribe(self, media: DownloadedMedia) -> TranscriptResult:
        """Transkrip audio di memori menjadi teks bersih bebas PII."""


def sanitize_wa_text(text: str) -> str:
    """Bersihkan karakter terlarang WhatsApp (pipa, em/en dash, emoji) dari teks input."""
    cleaned = (text or "").replace("|", " ").replace("\u2014", "-").replace("\u2013", "-")
    cleaned = _EMOJI_SYMBOL_RE.sub("", cleaned)
    return " ".join(cleaned.split()).strip()


def _validate_transcript(text: str, duration_sec: float) -> str:
    if duration_sec > MAX_AUDIO_DURATION_SEC:
        raise VoiceError("Pesan suara melebihi batas 60 detik. Mohon kirim rekaman lebih singkat.")
    cleaned = sanitize_wa_text(text)
    if not cleaned:
        raise VoiceError("Suara belum terdengar jelas. Mohon ulangi lebih dekat ke mikrofon.")
    if "@" in cleaned or find_pii_violations(cleaned):
        raise VoiceError("Mohon ulangi pertanyaan suara tanpa menyebut data pribadi.")
    return cleaned


def _is_cuda_runtime_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return any(tok in msg for tok in ("cublas", "cudnn", "cuda", "libcuda", "nvrtc"))


class FasterWhisperTranscriber:
    """Transkripsi lokal berbasis faster-whisper dengan default CPU INT8, thread-safe, dan fallback aman."""

    def __init__(
        self,
        *,
        model_size: str | None = None,
        device: str | None = None,
        compute_type: str | None = None,
        language: str = "id",
        model: Any = None,
    ) -> None:
        self.model_size = (model_size or os.environ.get("VERIFAT_BOT_WHISPER_MODEL", "small")).strip()
        self.device = (device or os.environ.get("VERIFAT_BOT_WHISPER_DEVICE", "cpu")).strip()
        self.compute_type = (compute_type or os.environ.get("VERIFAT_BOT_WHISPER_COMPUTE", "int8")).strip()
        self.language = language
        self._model = model
        self._lock = threading.Lock()

    def _import_whisper(self) -> Any:
        try:
            from faster_whisper import WhisperModel
        except ImportError as exc:
            raise VoiceError("Mesin transkripsi suara lokal (faster-whisper) belum terpasang.") from exc
        return WhisperModel

    def _load_cpu_model(self) -> Any:
        whisper_cls = self._import_whisper()
        return whisper_cls(self.model_size, device="cpu", compute_type="int8")

    def _get_model(self) -> Any:
        if self._model is None:
            if self.device.lower() == "cpu":
                self._model = self._load_cpu_model()
            else:
                whisper_cls = self._import_whisper()
                try:
                    self._model = whisper_cls(
                        self.model_size,
                        device=self.device,
                        compute_type=self.compute_type,
                    )
                except Exception as exc:
                    LOG.warning("Inisialisasi Whisper pada %s gagal (%s); beralih ke CPU INT8.", self.device, type(exc).__name__)
                    self._model = self._load_cpu_model()
        return self._model

    def _run_model(self, model: Any, data: bytes, *, vad_filter: bool) -> tuple[str, float, str]:
        with io.BytesIO(data) as buffer:
            segments, info = model.transcribe(
                buffer,
                language=self.language,
                initial_prompt=VERIFAT_VOICE_PROMPT,
                vad_filter=vad_filter,
                beam_size=1,
            )
            duration = float(getattr(info, "duration", 0.0) or 0.0)
            if duration > MAX_AUDIO_DURATION_SEC:
                raise VoiceError("Pesan suara melebihi batas 60 detik. Mohon kirim rekaman lebih singkat.")
            text = " ".join(str(getattr(seg, "text", "")).strip() for seg in segments).strip()
            detected_lang = str(getattr(info, "language", self.language) or self.language)
            return text, duration, detected_lang

    def transcribe(self, media: DownloadedMedia) -> TranscriptResult:
        if media.kind != "audio" or not media.data:
            raise VoiceError("Berkas audio tidak valid.")
        with self._lock:
            model = self._get_model()
            try:
                text, duration, detected_lang = self._run_model(model, media.data, vad_filter=True)
            except VoiceError:
                raise
            except RuntimeError as exc:
                if _is_cuda_runtime_error(exc):
                    LOG.warning("CUDA tidak tersedia saat transkripsi; beralih otomatis ke CPU INT8.")
                    self._model = self._load_cpu_model()
                    try:
                        text, duration, detected_lang = self._run_model(self._model, media.data, vad_filter=True)
                    except VoiceError:
                        raise
                    except Exception as retry_exc:
                        LOG.warning("Transkripsi ulang CPU gagal (%s).", type(retry_exc).__name__)
                        raise VoiceError("Audio tidak dapat dibaca. Mohon kirim ulang pesan suara.") from retry_exc
                else:
                    LOG.warning("Transkripsi suara gagal (%s).", type(exc).__name__)
                    raise VoiceError("Audio tidak dapat dibaca. Mohon kirim ulang pesan suara.") from exc
            except Exception as exc:
                LOG.warning("Transkripsi suara gagal (%s).", type(exc).__name__)
                raise VoiceError("Audio tidak dapat dibaca. Mohon kirim ulang pesan suara.") from exc

            if not text and duration <= _SHORT_CLIP_RETRY_SEC:
                try:
                    text, duration, detected_lang = self._run_model(self._get_model(), media.data, vad_filter=False)
                except VoiceError:
                    raise
                except Exception as exc:
                    LOG.warning("Transkripsi ulang tanpa VAD gagal (%s).", type(exc).__name__)
                    raise VoiceError("Audio tidak dapat dibaca. Mohon kirim ulang pesan suara.") from exc

        cleaned = _validate_transcript(text, duration)
        LOG.info("Transkripsi suara selesai durasi=%.1fs bahasa=%s", duration, detected_lang)
        return TranscriptResult(text=cleaned, language=detected_lang, duration_sec=duration)
