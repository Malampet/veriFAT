"""Pemuat kamus semantik metrik keuangan dan resolusi sinonim bahasa Indonesia."""

from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

DEFAULT_SEMANTIC_PATH = Path(__file__).resolve().parents[4] / "config" / "semantic_metrics.yaml"


@lru_cache(maxsize=4)
def _load_semantic_metrics_cached(resolved_path: str) -> dict[str, Any]:
    path = Path(resolved_path)
    if not path.is_file():
        return {"version": "1.0.0", "metrics": []}
    raw = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    version = str(raw.get("version") or "1.0.0")
    metrics_out: list[dict[str, Any]] = []
    for item in raw.get("metrics") or []:
        if not isinstance(item, dict) or not item.get("key"):
            continue
        metrics_out.append(
            {
                "key": str(item["key"]),
                "label": str(item.get("label") or item["key"]),
                "group_account_codes": [str(c) for c in (item.get("group_account_codes") or [])],
                "formula": str(item.get("formula") or ""),
                "unit": str(item.get("unit") or "IDR"),
                "higher_is_better": bool(item.get("higher_is_better", True)),
                "synonyms": [str(s).strip() for s in (item.get("synonyms") or []) if str(s).strip()],
            }
        )
    return {"version": version, "metrics": metrics_out}


def load_semantic_metrics(path: Path | None = None) -> dict[str, Any]:
    """Memuat kamus metrik semantik resmi dari config/semantic_metrics.yaml."""
    target = (path or DEFAULT_SEMANTIC_PATH).resolve()
    cached = _load_semantic_metrics_cached(str(target))
    return {
        "version": cached["version"],
        "metrics": [dict(item) for item in cached["metrics"]],
    }


def resolve_metric_synonyms(query: str, *, path: Path | None = None) -> list[dict[str, Any]]:
    """Mencocokkan sinonim bahasa Indonesia pada pertanyaan ke entri metrik resmi."""
    lowered = re.sub(r"\s+", " ", str(query or "").strip().lower())
    if not lowered:
        return []
    catalog = load_semantic_metrics(path)["metrics"]
    matched: list[dict[str, Any]] = []
    for metric in catalog:
        candidates = [metric["key"], metric["label"], *metric["synonyms"]]
        for cand in candidates:
            term = str(cand).strip().lower()
            if not term:
                continue
            if re.search(rf"(?<![a-z0-9]){re.escape(term)}(?![a-z0-9])", lowered):
                matched.append(metric)
                break
    return matched


def render_semantic_glossary_prompt(
    query: str = "",
    *,
    max_items: int = 8,
    path: Path | None = None,
) -> str:
    """Menyusun glosarium ringkas metrik resmi untuk disuntikkan ke prompt agen analitik."""
    matched = resolve_metric_synonyms(query, path=path) if query else []
    selected = matched[:max_items]
    if not selected:
        selected = load_semantic_metrics(path)["metrics"][:max_items]
    if not selected:
        return ""
    lines = ["Kamus metrik resmi veriFAT:"]
    for item in selected:
        direction = "makin tinggi makin baik" if item["higher_is_better"] else "makin rendah makin baik"
        lines.append(
            f"- {item['key']} ({item['label']}): {item['formula']} Satuan: {item['unit']}; arah: {direction}."
        )
    return "\n".join(lines)
