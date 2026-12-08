"""Pemuat dan validator konfigurasi aturan peringatan proaktif (fail-closed)."""
from __future__ import annotations

from collections.abc import Collection, Mapping
from dataclasses import dataclass, field
import json
import os
from pathlib import Path
import re
from types import MappingProxyType
from typing import Any

import jsonschema

BOT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_ALERT_RULES_PATH = BOT_ROOT / "config" / "alert_rules.json"
ALERT_RULES_SCHEMA_PATH = BOT_ROOT / "contracts" / "alert-rules.schema.json"
_HHMM_RE = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")
_POSITIVE_INT_PARAMS = frozenset({"floor_days", "max_items", "urgent_window_days"})
_POSITIVE_NUM_PARAMS = frozenset({"spike_pct", "threshold_pct"})


class AlertConfigError(ValueError):
    """Galat konfigurasi aturan peringatan proaktif yang tidak sah."""


def _freeze_mapping(data: Mapping[str, Any] | None) -> Mapping[str, Any]:
    return MappingProxyType(dict(data or {}))


def _validate_params(params: Mapping[str, Any], *, context: str) -> None:
    for key, val in params.items():
        if isinstance(val, bool):
            if key in _POSITIVE_INT_PARAMS or key in _POSITIVE_NUM_PARAMS:
                raise AlertConfigError(f"Parameter '{key}' pada {context} harus berupa angka positif.")
            continue
        if isinstance(val, (int, float)):
            if val < 0:
                raise AlertConfigError(f"Parameter '{key}' pada {context} tidak boleh negatif.")
            if key in _POSITIVE_INT_PARAMS and (not isinstance(val, int) or val <= 0):
                raise AlertConfigError(f"Parameter '{key}' pada {context} harus berupa bilangan bulat positif.")
            if key in _POSITIVE_NUM_PARAMS and val <= 0:
                raise AlertConfigError(f"Parameter '{key}' pada {context} harus lebih besar dari nol.")


@dataclass(frozen=True)
class EntityRuleOverride:
    """Penimpaan konfigurasi aturan peringatan untuk satu unit bisnis."""

    enabled: bool | None = None
    params: Mapping[str, Any] = field(default_factory=lambda: MappingProxyType({}))

    def __post_init__(self) -> None:
        object.__setattr__(self, "params", _freeze_mapping(self.params))


@dataclass(frozen=True)
class RuleSettings:
    """Konfigurasi satu jenis peringatan pada tingkat perusahaan dan penimpaan per unit."""

    enabled: bool
    schedule_wib: str
    params: Mapping[str, Any] = field(default_factory=lambda: MappingProxyType({}))
    entity_overrides: Mapping[str, EntityRuleOverride] = field(default_factory=lambda: MappingProxyType({}))

    def __post_init__(self) -> None:
        if not _HHMM_RE.fullmatch(self.schedule_wib):
            raise AlertConfigError(f"Format jam WIB tidak sah: '{self.schedule_wib}' (harus HH:MM).")
        object.__setattr__(self, "params", _freeze_mapping(self.params))
        object.__setattr__(self, "entity_overrides", MappingProxyType(dict(self.entity_overrides)))


@dataclass(frozen=True)
class AlertRuleset:
    """Kumpulan konfigurasi aturan peringatan aktif dan bendera tampilan global."""

    schema_version: str = "alert-rules/1"
    include_reply_hint: bool = False
    rules: Mapping[str, RuleSettings] = field(default_factory=lambda: MappingProxyType({}))

    def __post_init__(self) -> None:
        object.__setattr__(self, "rules", MappingProxyType(dict(self.rules)))

    def effective_rule(
        self,
        alert_type: str,
        entity_id: str,
        *,
        default_schedule: str,
        default_params: Mapping[str, Any],
        default_enabled: bool = True,
    ) -> tuple[bool, str, dict[str, Any]]:
        """Hitung status aktif, jadwal WIB, dan parameter gabungan untuk satu unit."""
        rule = self.rules.get(alert_type)
        if rule is None:
            return default_enabled, default_schedule, dict(default_params)
        enabled = rule.enabled
        merged: dict[str, Any] = dict(default_params)
        merged.update(rule.params)
        override = rule.entity_overrides.get(entity_id)
        if override is not None:
            if override.enabled is not None:
                enabled = override.enabled
            merged.update(override.params)
        return enabled, rule.schedule_wib, merged

    def schedule_map(
        self,
        specs: Mapping[str, Any],
        *,
        env_overrides: Mapping[str, str] | None = None,
    ) -> dict[str, str]:
        """Bangun peta jadwal WIB hanya untuk jenis peringatan yang aktif."""
        overrides = env_overrides or {}
        result: dict[str, str] = {}
        for alert_type, spec in specs.items():
            rule = self.rules.get(alert_type)
            enabled = rule.enabled if rule is not None else bool(getattr(spec, "default_enabled", True))
            if not enabled:
                continue
            schedule = overrides.get(alert_type) or (
                rule.schedule_wib if rule is not None else str(getattr(spec, "default_schedule_wib", "08:00"))
            )
            if not _HHMM_RE.fullmatch(schedule):
                raise AlertConfigError(f"Jadwal WIB tidak sah untuk '{alert_type}': '{schedule}'.")
            result[alert_type] = schedule
        return result


def _load_schema() -> dict[str, Any]:
    try:
        return json.loads(ALERT_RULES_SCHEMA_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise AlertConfigError(f"Skema konfigurasi peringatan tidak dapat dibaca: {exc}") from exc


def load_alert_rules(
    path: Path | str | None = None,
    *,
    known_types: Collection[str] | None = None,
) -> AlertRuleset:
    """Muat dan validasi berkas konfigurasi aturan peringatan secara fail-closed."""
    env_path = os.environ.get("VERIFAT_BOT_ALERT_RULES_PATH", "").strip()
    explicit = path is not None or bool(env_path)
    resolved = Path(path) if path is not None else (Path(env_path) if env_path else DEFAULT_ALERT_RULES_PATH)

    if not resolved.exists():
        if explicit:
            raise AlertConfigError(f"Berkas konfigurasi peringatan tidak ditemukan: {resolved}")
        return AlertRuleset()

    try:
        raw = json.loads(resolved.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError) as exc:
        raise AlertConfigError(f"Berkas konfigurasi peringatan tidak valid: {exc}") from exc

    schema = _load_schema()
    try:
        jsonschema.validate(instance=raw, schema=schema)
    except jsonschema.ValidationError as exc:
        raise AlertConfigError(f"Validasi skema konfigurasi peringatan gagal: {exc.message}") from exc

    known_set = set(known_types) if known_types is not None else None
    parsed_rules: dict[str, RuleSettings] = {}
    for alert_type, entry in raw["rules"].items():
        if known_set is not None and alert_type not in known_set:
            raise AlertConfigError(f"Jenis peringatan tidak dikenal pada konfigurasi: '{alert_type}'.")
        params = dict(entry.get("params") or {})
        _validate_params(params, context=f"aturan '{alert_type}'")
        overrides: dict[str, EntityRuleOverride] = {}
        for entity_id, ov in (entry.get("entity_overrides") or {}).items():
            ov_params = dict(ov.get("params") or {})
            _validate_params(ov_params, context=f"penimpaan '{alert_type}.{entity_id}'")
            overrides[entity_id] = EntityRuleOverride(
                enabled=ov.get("enabled"),
                params=ov_params,
            )
        parsed_rules[alert_type] = RuleSettings(
            enabled=bool(entry["enabled"]),
            schedule_wib=str(entry["schedule_wib"]),
            params=params,
            entity_overrides=overrides,
        )

    return AlertRuleset(
        schema_version=str(raw["schema_version"]),
        include_reply_hint=bool(raw["include_reply_hint"]),
        rules=parsed_rules,
    )
