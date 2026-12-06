"""Auditor angka, tata letak WhatsApp, dan PII untuk narasi LLM Fase 2B."""
import re
from typing import Iterable

from ..verifat import _assert_clean_wa_layout, find_pii_violations


_RUPIAH_RE = re.compile(r"([+-])?\s*Rp\s?([0-9][0-9.,]*)")
_PCT_RE = re.compile(r"([+-]?\d+(?:[.,]\d+)?)\s*%")
_INVOICE_COUNT_RE = re.compile(r"\b(\d+)\s+faktur\b", re.IGNORECASE)


def _norm_rupiah(sign: str, digits: str) -> str:
    clean = digits.rstrip(".,")
    prefix = f"{sign}Rp " if sign else "Rp "
    return prefix + clean


def _collect_allowed_counts(obj, out: set[int]):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in ("count", "invoice_count") and isinstance(v, int):
                out.add(v)
            else:
                _collect_allowed_counts(v, out)
    elif isinstance(obj, (list, tuple)):
        for item in obj:
            _collect_allowed_counts(item, out)


def audit_llm_reply(text: str, *, tool_results: Iterable[dict]) -> tuple[bool, list[str]]:
    """Verifikasi bahwa seluruh angka rupiah, persen, jumlah faktur, tata letak, dan PII aman."""
    issues: list[str] = []
    if not isinstance(text, str) or not text.strip():
        return False, ["Teks narasi kosong."]

    if "@" in text or find_pii_violations(text):
        issues.append("Teks narasi mengandung data pribadi (PII).")

    try:
        _assert_clean_wa_layout(text, "narasi llm")
    except ValueError as exc:
        issues.append(f"Tata letak WhatsApp tidak memenuhi standar: {exc}")

    results = list(tool_results)
    allowed_numbers: set[str] = set()
    allowed_counts: set[int] = set()
    for res in results:
        for num in res.get("allowed_numbers", ()):
            allowed_numbers.add(str(num).strip())
        _collect_allowed_counts(res, allowed_counts)

    for sign, digits in _RUPIAH_RE.findall(text):
        canonical = _norm_rupiah(sign, digits)
        unsigned = _norm_rupiah("", digits)
        if canonical not in allowed_numbers and unsigned not in allowed_numbers:
            issues.append(f"Angka rupiah tidak ditemukan pada hasil tool: {canonical}")

    for raw_pct in _PCT_RE.findall(text):
        variants = {
            f"{raw_pct}%",
            f"{raw_pct.lstrip('+')}%",
            f"{raw_pct.replace(',', '.')}%",
            f"{raw_pct.replace('.', ',')}%",
        }
        if not (variants & allowed_numbers):
            issues.append(f"Persentase tidak ditemukan pada hasil tool: {raw_pct}%")

    for count_str in _INVOICE_COUNT_RE.findall(text):
        if int(count_str) not in allowed_counts:
            issues.append(f"Jumlah faktur tidak ditemukan pada hasil tool: {count_str} faktur")

    return len(issues) == 0, issues
