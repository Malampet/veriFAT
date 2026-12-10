"""Utilitas deterministik bersama untuk serialisasi, sidik jari, dan konfigurasi grup."""

from __future__ import annotations

import hashlib
import json
import re
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

IDENTIFIER_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$")
PERIOD_RE = re.compile(r"^[1-9]\d{3}-(0[1-9]|1[0-2])$")
CYCLES: dict[str, str] = {"monthly": "Bulanan", "quarterly": "Triwulanan", "annual": "Tahunan"}
ALL_PERMISSIONS: tuple[str, ...] = ("read", "edit", "approve", "run", "publish")


def pack(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, allow_nan=False, sort_keys=True, separators=(",", ":"))


def digest(value: Any) -> str:
    return hashlib.sha256(pack(value).encode("utf-8")).hexdigest()


def utc_now_iso() -> str:
    return datetime.now(UTC).isoformat()


def reporting_data(report: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in report.items() if k not in {"simulation_inputs", "analyst_tables"}}


def load_group_rules(root: Path) -> dict[str, Any]:
    path = Path(root) / "config" / "group" / "intercompany_rules.json"
    if not path.is_file():
        return {}
    return json.loads(path.read_text(encoding="utf-8-sig"))


def load_entity_profiles(root: Path, company_id: str) -> dict[str, dict[str, Any]]:
    profiles: dict[str, dict[str, Any]] = {}
    entities_dir = Path(root) / "config" / "entities"
    if not entities_dir.is_dir():
        return profiles
    for path in sorted(entities_dir.glob("*/unit_driver_profile.json")):
        profile = json.loads(path.read_text(encoding="utf-8-sig"))
        entity_id = profile["entity_id"]
        if profile["company_id"] != company_id:
            continue
        if not IDENTIFIER_RE.fullmatch(entity_id) or entity_id != path.parent.name or entity_id == company_id:
            raise ValueError("Identitas unit pada konfigurasi tidak sah.")
        profiles[entity_id] = profile
    return profiles
