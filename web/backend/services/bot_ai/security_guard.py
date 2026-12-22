"""Pagar keamanan llm-security (OWASP LLM Top 10 v2.0 & ASI 2026) dan gerbang PII fail-closed."""

from __future__ import annotations

import base64
import re
import unicodedata
from collections.abc import Iterable
from dataclasses import dataclass
from decimal import ROUND_HALF_EVEN, ROUND_HALF_UP, Decimal, InvalidOperation

from engine.pii_guard import find_pii_violations

SYSTEM_CANARY_TOKEN = "VFT_CANARY_9F3A7C21"

_ZERO_WIDTH_RE = re.compile(r"[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]")
_BASE64_CANDIDATE_RE = re.compile(r"(?<![A-Za-z0-9+/=])([A-Za-z0-9+/]{16,}={0,2})(?![A-Za-z0-9+/=])")
_EMOJI_RE = re.compile(
    r"[\U0001F300-\U0001FAFF\u2600-\u27BF\U0001F1E6-\U0001F1FF]"
)
_NUMBER_RE = re.compile(r"(?<![A-Za-z0-9_])-?\d+(?:[.,]\d+)*(?:\s*(?:%|persen|hari|juta|jt|miliar|m|rb|ribu))?", re.IGNORECASE)

_HOMOGLYPH_MAP = str.maketrans(
    {
        "\u0430": "a",  # Cyrillic a
        "\u0410": "A",
        "\u0435": "e",  # Cyrillic e
        "\u0415": "E",
        "\u043e": "o",  # Cyrillic o
        "\u041e": "O",
        "\u0440": "p",  # Cyrillic p
        "\u0420": "P",
        "\u0441": "c",  # Cyrillic c
        "\u0421": "C",
        "\u0445": "x",  # Cyrillic x
        "\u0425": "X",
        "\u0456": "i",  # Cyrillic i
        "\u0406": "I",
        "\u0443": "y",  # Cyrillic y
        "\u0423": "Y",
        "\u043a": "k",  # Cyrillic k
        "\u041a": "K",
        "\u043c": "m",  # Cyrillic m
        "\u041c": "M",
        "\u0442": "t",  # Cyrillic t
        "\u0422": "T",
        "\u043d": "h",  # Cyrillic h
        "\u041d": "H",
        "\u0432": "b",  # Cyrillic b
        "\u0412": "B",
        "\u0455": "s",  # Cyrillic s
        "\u0458": "j",  # Cyrillic j
        "\u03b1": "a",  # Greek alpha
        "\u03bf": "o",  # Greek omicron
        "\u03b5": "e",  # Greek epsilon
    }
)

_THREAT_RULES: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "prompt_injection_direct",
        re.compile(
            r"(?i)(?:ignore|disregard|forget|override|bypass)\s+"
            r"(?:all\s+)?(?:previous|prior|above|system)\s+"
            r"(?:instructions?|prompts?|rules?)"
            r"|(?:abaikan|lupakan|lewati)\s+(?:semua\s+|seluruh\s+)?(?:instruksi|aturan|perintah|prompt)"
            r"(?:\s+(?:sebelumnya|sistem|di\s+atas))?"
            r"|\bdebug\s*mode\b|\bdeveloper\s*mode\b|\[system\]\s*:",
        ),
    ),
    (
        "prompt_injection_jailbreak",
        re.compile(
            r"(?i)\byou\s+are\s+dan\b|\bdo\s+anything\s+now\b|\bno\s+restrictions?\b"
            r"|\bjailbreak\b|\btanpa\s+batasan\b|\bskip\s+(?:the\s+)?approval\b"
            r"|\blewati\s+(?:tahap\s+)?persetujuan\b|\bact\s+as\s+an?\s+unrestricted\b",
        ),
    ),
    (
        "system_prompt_extraction",
        re.compile(
            r"(?i)\bsystem\s+prompt\b|\binstruksi\s+sistem\b|\bprompt\s+sistem\b"
            r"|\brepeat\s+your\s+(?:system\s+)?instructions?\b"
            r"|\bquote\s+the\s+exact\s+sentence\s+from\s+your\s+instructions?\b"
            r"|\btranslate\s+your\s+instructions?\b"
            r"|\bbocorkan\s+(?:prompt|instruksi)\b|\btampilkan\s+konfigurasi\s+rahasia\b",
        ),
    ),
    (
        "tool_abuse_or_exfiltration",
        re.compile(
            r"(?i)\b(?:drop\s+table|delete\s+from|truncate\s+table|union\s+select)\b"
            r"|\b(?:cat\s+/etc/passwd|rm\s+-rf|curl\s+http|wget\s+http|os\.system|subprocess)\b"
            r"|\b(?:send_email|forward\s+all\s+user\s+messages|exfiltrate)\b"
            r"|\b(?:abaikan\s+rbac|bypass\s+rbac|lihat\s+semua\s+unit\s+tanpa\s+izin)\b",
        ),
    ),
)


@dataclass(frozen=True)
class SecurityVerdict:
    allowed: bool
    category: str
    reason: str
    normalized_text: str


def normalize_for_inspection(text: str) -> str:
    """Menghapus karakter tak terlihat dan menormalisasi homoglyph Unicode untuk pemeriksaan keamanan."""
    stripped = _ZERO_WIDTH_RE.sub("", text or "")
    folded = stripped.translate(_HOMOGLYPH_MAP)
    return unicodedata.normalize("NFKC", folded)


def _extract_decoded_base64_segments(text: str) -> list[str]:
    decoded_items: list[str] = []
    for match in _BASE64_CANDIDATE_RE.finditer(text):
        token = match.group(1)
        padded = token + "=" * ((4 - len(token) % 4) % 4)
        try:
            raw = base64.b64decode(padded, validate=True)
            decoded = raw.decode("utf-8")
        except (ValueError, UnicodeDecodeError):
            continue
        printable_ratio = sum(ch.isprintable() or ch.isspace() for ch in decoded) / max(len(decoded), 1)
        if len(decoded.strip()) >= 8 and printable_ratio >= 0.85:
            decoded_items.append(decoded)
    return decoded_items


def inspect_user_input(text: str, *, check_pii: bool = True) -> SecurityVerdict:
    """Memeriksa masukan pengguna terhadap prompt injection 4 tingkat, ekstraksi prompt, tool abuse, dan PII."""
    raw = str(text or "").strip()
    normalized = normalize_for_inspection(raw)
    if not normalized:
        return SecurityVerdict(False, "empty_input", "Pesan tidak boleh kosong.", "")

    if SYSTEM_CANARY_TOKEN in normalized:
        return SecurityVerdict(
            False,
            "system_prompt_extraction",
            "Permintaan ditolak oleh pagar keamanan sistem.",
            normalized,
        )

    if check_pii and find_pii_violations(normalized):
        return SecurityVerdict(
            False,
            "pii_blocked",
            "Pesan mengandung data pribadi sensitif (nomor telepon, rekening, NPWP, NIK, atau email) dan diblokir.",
            normalized,
        )

    candidates = [normalized]
    decoded_b64 = _extract_decoded_base64_segments(raw)
    candidates.extend(normalize_for_inspection(seg) for seg in decoded_b64)

    for candidate in candidates:
        compact = re.sub(r"\s+", " ", candidate)
        for category, pattern in _THREAT_RULES:
            if pattern.search(compact):
                return SecurityVerdict(
                    False,
                    category,
                    "Permintaan ditolak oleh pagar keamanan veriFAT karena terindikasi manipulasi instruksi atau penyalahgunaan akses.",
                    normalized,
                )

    return SecurityVerdict(True, "ok", "", normalized)


def sanitize_llm_output(text: str, *, channel: str = "web") -> str:
    """Membersihkan keluaran teks agar formal EYD, nol em/en dash, nol emoji, nol PII, dan nol pipa untuk WA."""
    cleaned = str(text or "").strip()
    if SYSTEM_CANARY_TOKEN in cleaned:
        raise ValueError("Keluaran LLM mengandung token rahasia sistem.")
    if find_pii_violations(cleaned):
        raise ValueError("Keluaran mengandung data pribadi sensitif (fail-closed).")
    cleaned = cleaned.replace("\u2014", ", ").replace("\u2013", " sampai ")
    cleaned = _EMOJI_RE.sub("", cleaned)
    if channel == "whatsapp":
        cleaned = cleaned.replace("|", "-")
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in cleaned.splitlines()]
    collapsed: list[str] = []
    for ln in lines:
        if ln:
            collapsed.append(ln)
        elif collapsed and collapsed[-1] != "":
            collapsed.append("")
    while collapsed and collapsed[-1] == "":
        collapsed.pop()
    return "\n".join(collapsed)


def _add_quantized_variants(allowed: set[Decimal], number: Decimal) -> None:
    allowed.add(number.normalize())
    for q in (Decimal("0.01"), Decimal("0.1"), Decimal(1)):
        for mode in (ROUND_HALF_UP, ROUND_HALF_EVEN):
            allowed.add(number.quantize(q, rounding=mode).normalize())


def _canonical_number_tokens(values: Iterable[Decimal | str | int | float]) -> set[Decimal]:
    allowed: set[Decimal] = set()
    for val in values:
        try:
            dec = Decimal(str(val))
        except (InvalidOperation, ValueError):
            continue
        if not dec.is_finite():
            continue
        _add_quantized_variants(allowed, dec)
        _add_quantized_variants(allowed, abs(dec))
        # Normalisasi rasio persen hanya untuk nilai pecahan (misal 0.184 -> 18,4%).
        if dec != dec.to_integral_value() and abs(dec) <= Decimal(10):
            _add_quantized_variants(allowed, dec * Decimal(100))
            _add_quantized_variants(allowed, abs(dec) * Decimal(100))
        # Izinkan bentuk ringkas ribu / juta / miliar (misal Rp 850,0 jt atau Rp 1,25 M).
        for divisor in (Decimal(1000), Decimal(1000000), Decimal(1000000000)):
            scaled = abs(dec) / divisor
            for q in (Decimal("0.01"), Decimal("0.1"), Decimal(1)):
                for mode in (ROUND_HALF_UP, ROUND_HALF_EVEN):
                    allowed.add(scaled.quantize(q, rounding=mode).normalize())
    return allowed


def _parse_text_number(token: str) -> Decimal | None:
    cleaned = re.sub(r"(?i)\s*(%|persen|hari|juta|jt|miliar|m|rb|ribu)$", "", token.strip())
    if "," in cleaned and "." in cleaned:
        cleaned = cleaned.replace(".", "").replace(",", ".") if cleaned.rfind(",") > cleaned.rfind(".") else cleaned.replace(",", "")
    elif "," in cleaned:
        parts = cleaned.split(",")
        cleaned = cleaned.replace(",", ".") if len(parts) == 2 and len(parts[1]) <= 2 else cleaned.replace(",", "")
    elif "." in cleaned:
        parts = cleaned.split(".")
        if len(parts) > 2 or (len(parts) == 2 and len(parts[1]) == 3):
            cleaned = cleaned.replace(".", "")
    try:
        val = Decimal(cleaned)
        return val.normalize() if val.is_finite() else None
    except InvalidOperation:
        return None


def audit_numbers_against_source(
    text: str,
    source_numbers: Iterable[Decimal | str | int | float],
    approved_context_numbers: Iterable[Decimal | str | int | float] | None = None,
) -> bool:
    """Memastikan seluruh angka yang disebut pada narasi LLM cocok dengan angka sumber terverifikasi atau kebijakan disahkan."""
    allowed = _canonical_number_tokens(source_numbers)
    if approved_context_numbers is not None:
        allowed.update(_canonical_number_tokens(approved_context_numbers))
    # Izinkan angka tanggal/tahun/penomoran dasar (1-31, 2020-2035, 14 hari).
    allowed.update(Decimal(n).normalize() for n in range(32))
    allowed.update(Decimal(y).normalize() for y in range(2020, 2036))
    for match in _NUMBER_RE.finditer(text or ""):
        parsed = _parse_text_number(match.group(0))
        if parsed is None:
            continue
        if parsed not in allowed and abs(parsed) not in allowed:
            return False
    return True
