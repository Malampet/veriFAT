"""Utilitas deterministik bersama untuk serialisasi, sidik jari, dan konfigurasi grup."""

from __future__ import annotations

import hashlib
import json
import re
from datetime import UTC, datetime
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


from engine import (
    get_entity_level,
    get_parent_entity_id,
    get_reporting_scope,
    is_demo_config_active,
    is_demo_mode_enabled,
    list_child_entities,
    list_top_level_units,
    load_entity_profiles,
    load_group_rules,
    resolve_active_company_id,
    resolve_config_root,
    resolve_entities_dir,
    resolve_entity_dir,
    resolve_group_dir,
)

__all__ = [
    "ALL_PERMISSIONS",
    "CYCLES",
    "IDENTIFIER_RE",
    "PERIOD_RE",
    "digest",
    "get_entity_level",
    "get_parent_entity_id",
    "get_reporting_scope",
    "is_demo_config_active",
    "is_demo_mode_enabled",
    "list_child_entities",
    "list_top_level_units",
    "load_entity_profiles",
    "load_group_rules",
    "pack",
    "reporting_data",
    "resolve_active_company_id",
    "resolve_config_root",
    "resolve_entities_dir",
    "resolve_entity_dir",
    "resolve_group_dir",
    "utc_now_iso",
]
