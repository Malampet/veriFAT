"""Paket mesin analitik dan konsolidasi deterministik veriFAT_1.

Menyediakan utilitas pembulatan keuangan berbasis Decimal, penghitungan hash
SHA-256 kanonik, loader DuckDB idempoten, mesin analitik FP&A per unit bisnis,
serta mesin konsolidasi lintas unit bisnis.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path
from typing import Any, Mapping

_SAFE_ID_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$")

FAT_REPORT_SCOPE: tuple[str, ...] = (
    "Laba Rugi",
    "Arus Kas",
    "Proyeksi Kas",
    "Neraca",
    "Pajak",
)

MONEY_QUANT = Decimal("0.01")
PCT_QUANT = Decimal("0.01")
RATE_QUANT = Decimal("0.000001")
ZERO_DECIMAL = Decimal("0.00")


def format_workbook_filename(
    brand_name: str,
    role: str,
    period_id: str,
    cycle: str = "Bulanan",
) -> str:
    """Menyusun nama file resmi ringkas: <Nama Merek>_<analyst|reporting>_<MM/YY|Qn/YY|FY/YY>."""
    role_norm = role.strip().lower()
    if role_norm not in ("analyst", "reporting"):
        raise ValueError(f"Peran workbook tidak sah: {role!r} (harus 'analyst' atau 'reporting').")
    brand = brand_name.strip()
    if not brand:
        raise ValueError("Nama merek tidak boleh kosong.")
    parts = period_id.strip().split("-")
    if len(parts) != 2 or len(parts[0]) != 4 or len(parts[1]) != 2:
        raise ValueError(f"Format period_id harus YYYY-MM: {period_id!r}")
    yy = parts[0][2:]
    mm_int = int(parts[1])
    cyc = cycle.strip().lower()
    if cyc in ("tahunan", "annual", "yearly", "fy"):
        suffix = f"FY/{yy}"
    elif cyc in ("triwulanan", "kuartalan", "quarterly", "q"):
        q_num = (mm_int - 1) // 3 + 1
        suffix = f"Q{q_num}/{yy}"
    else:
        suffix = f"{mm_int:02d}/{yy}"
    return f"{brand}_{role_norm}_{suffix}"


def resolve_cycle_subpath(
    period_id: str,
    cycle: str = "Bulanan",
) -> tuple[str, ...]:
    """Menentukan struktur jalur siklus arsip laporan (Bulanan, Triwulanan, atau Tahunan)."""
    parts = period_id.strip().split("-")
    if len(parts) != 2 or len(parts[0]) != 4 or len(parts[1]) != 2:
        raise ValueError(f"Format period_id harus YYYY-MM: {period_id!r}")
    yyyy = parts[0]
    cyc = cycle.strip().lower()
    if cyc in ("tahunan", "annual", "yearly", "fy"):
        return ("Tahunan",)
    if cyc in ("triwulanan", "kuartalan", "quarterly", "q"):
        return ("Triwulanan", yyyy)
    return ("Bulanan", yyyy)


def plan_cycle_production_sequence(
    brand_name: str,
    role: str,
    period_id: str,
    cycle: str = "Bulanan",
    *,
    existing_titles: set[str] | list[str] | tuple[str, ...] | None = None,
    skip_components: bool = False,
    force_rebuild_target: bool = False,
    operational_start_period: str = "2026-10",
    is_historical: bool | None = None,
    include_historical_months: bool = False,
) -> dict[str, Any]:
    """Menyusun urutan produksi siklus idempoten (cek keberadaan sebelum bangun).

    Kebijakan resmi (`cycle_dependency_policy` Pendekatan A):
    - Periode historis (`period_id < operational_start_period` atau `is_historical=True`):
      cukup memproduksi tingkat Triwulanan (atau Q1..Q4 lalu FY) tanpa membuat berkas Bulanan
      terpisah, kecuali pengguna secara eksplisit meminta `include_historical_months=True`.
    - Periode berjalan maju (`period_id >= operational_start_period` dan `is_historical=False`):
      memproduksi Bulanan lalu Triwulanan/Tahunan secara kronologis sambil melewati berkas
      komponen yang sudah ada (*idempotent skip*).
    - Pengecualian eksplisit pengguna (`skip_components=True`): hanya memproduksi target utama.
    """
    parts = period_id.strip().split("-")
    if len(parts) != 2 or len(parts[0]) != 4 or len(parts[1]) != 2:
        raise ValueError(f"Format period_id harus YYYY-MM: {period_id!r}")
    yyyy = parts[0]
    mm_int = int(parts[1])
    if not (1 <= mm_int <= 12):
        raise ValueError(f"Bulan pada period_id tidak sah: {period_id!r}")

    cyc_raw = cycle.strip().lower()
    if cyc_raw in ("tahunan", "annual", "yearly", "fy"):
        norm_cycle = "Tahunan"
        target_period = f"{yyyy}-12"
    elif cyc_raw in ("triwulanan", "kuartalan", "quarterly", "q"):
        norm_cycle = "Triwulanan"
        q_num = (mm_int - 1) // 3 + 1
        target_period = f"{yyyy}-{q_num * 3:02d}"
    else:
        norm_cycle = "Bulanan"
        target_period = f"{yyyy}-{mm_int:02d}"

    existing = {str(t).strip() for t in (existing_titles or ())}

    def _item(pid: str, cyc_label: str) -> dict[str, Any]:
        return {
            "period_id": pid,
            "cycle": cyc_label,
            "title": format_workbook_filename(brand_name, role, pid, cycle=cyc_label),
            "subpath": resolve_cycle_subpath(pid, cycle=cyc_label),
        }

    def _month_is_historical(m_pid: str) -> bool:
        if is_historical is not None:
            return bool(is_historical)
        return m_pid < operational_start_period

    component_items: list[dict[str, Any]] = []
    skipped_historical_months: list[str] = []
    seen_hist_flags: set[bool] = set()

    if norm_cycle == "Triwulanan":
        q_num = (mm_int - 1) // 3 + 1
        start_m = (q_num - 1) * 3 + 1
        for m in range(start_m, start_m + 3):
            m_pid = f"{yyyy}-{m:02d}"
            m_hist = _month_is_historical(m_pid)
            seen_hist_flags.add(m_hist)
            item_m = _item(m_pid, "Bulanan")
            if m_hist and not include_historical_months:
                skipped_historical_months.append(item_m["title"])
            else:
                component_items.append(item_m)
    elif norm_cycle == "Tahunan":
        for q in range(1, 5):
            start_m = (q - 1) * 3 + 1
            for m in range(start_m, start_m + 3):
                m_pid = f"{yyyy}-{m:02d}"
                m_hist = _month_is_historical(m_pid)
                seen_hist_flags.add(m_hist)
                item_m = _item(m_pid, "Bulanan")
                if m_hist and not include_historical_months:
                    skipped_historical_months.append(item_m["title"])
                else:
                    component_items.append(item_m)
            component_items.append(_item(f"{yyyy}-{q * 3:02d}", "Triwulanan"))
    else:
        seen_hist_flags.add(_month_is_historical(target_period))

    if seen_hist_flags == {True}:
        period_regime = "historical"
    elif seen_hist_flags == {False}:
        period_regime = "forward"
    else:
        period_regime = "mixed"

    target_item = _item(target_period, norm_cycle)

    to_produce: list[dict[str, Any]] = []
    skipped_existing: list[str] = []
    override_skipped_components: list[str] = []

    for comp in component_items:
        if skip_components:
            override_skipped_components.append(comp["title"])
        elif comp["title"] in existing:
            skipped_existing.append(comp["title"])
        else:
            to_produce.append(comp)

    if target_item["title"] in existing and not force_rebuild_target:
        skipped_existing.append(target_item["title"])
    else:
        to_produce.append(target_item)

    return {
        "requested_cycle": norm_cycle,
        "requested_period_id": target_period,
        "requested_title": target_item["title"],
        "requested_subpath": target_item["subpath"],
        "operational_start_period": operational_start_period,
        "period_regime": period_regime,
        "to_produce": to_produce,
        "skipped_existing": skipped_existing,
        "skipped_historical_months": skipped_historical_months,
        "override_skipped_components": override_skipped_components,
    }


def to_decimal(value: Any, field_name: str = "nilai") -> Decimal:
    """Mengonversi masukan numerik atau string menjadi Decimal tanpa float mentah."""
    if isinstance(value, bool) or value is None:
        raise ValueError(f"Nilai tidak valid untuk {field_name}: {value!r}")
    if isinstance(value, Decimal):
        result = value
    elif isinstance(value, int):
        result = Decimal(value)
    elif isinstance(value, str):
        cleaned = value.strip()
        if not cleaned:
            raise ValueError(f"String kosong tidak valid untuk {field_name}.")
        try:
            result = Decimal(cleaned)
        except InvalidOperation as exc:
            raise ValueError(f"Format desimal tidak valid untuk {field_name}: {value!r}") from exc
    elif isinstance(value, float):
        try:
            result = Decimal(str(value))
        except InvalidOperation as exc:
            raise ValueError(f"Angka float tidak valid untuk {field_name}: {value!r}") from exc
    else:
        raise TypeError(f"Tipe data tidak didukung untuk {field_name}: {type(value).__name__}")

    if not result.is_finite():
        raise ValueError(f"Nilai non-finit tidak diizinkan untuk {field_name}: {value!r}")
    return result


def quantize_money(value: Any) -> Decimal:
    """Membulatkan nilai keuangan ke 2 desimal dengan aturan ROUND_HALF_UP."""
    dec = to_decimal(value, field_name="nominal_keuangan")
    quantized = dec.quantize(MONEY_QUANT, rounding=ROUND_HALF_UP)
    if quantized == Decimal("-0.00"):
        return ZERO_DECIMAL
    return quantized


def format_money(value: Any) -> str:
    """Mengembalikan representasi string nominal keuangan dengan 2 angka desimal."""
    return f"{quantize_money(value):.2f}"


def quantize_pct(value: Any) -> float:
    """Membulatkan persentase ke 2 desimal via Decimal ROUND_HALF_UP untuk keluaran JSON."""
    dec = to_decimal(value, field_name="persentase")
    quantized = dec.quantize(PCT_QUANT, rounding=ROUND_HALF_UP)
    if quantized == Decimal("-0.00"):
        return 0.0
    return float(quantized)


def _normalize_for_canonical_json(obj: Any) -> Any:
    """Menormalisasi struktur data sebelum serialisasi JSON kanonik."""
    if isinstance(obj, Mapping):
        return {str(k): _normalize_for_canonical_json(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_normalize_for_canonical_json(item) for item in obj]
    if isinstance(obj, Decimal):
        return format(obj, "f")
    if isinstance(obj, (datetime, date)):
        return obj.isoformat()
    if isinstance(obj, Path):
        return str(obj)
    return obj


def canonical_json_bytes(
    payload: Mapping[str, Any] | list[Any],
    exclude_key: str | None = "bundle_sha256",
) -> bytes:
    """Menserialisasi objek ke JSON kanonik deterministik UTF-8."""
    if isinstance(payload, Mapping) and exclude_key is not None:
        filtered: Any = {k: v for k, v in payload.items() if k != exclude_key}
    else:
        filtered = payload
    normalized = _normalize_for_canonical_json(filtered)
    serialized = json.dumps(
        normalized,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    return serialized.encode("utf-8")


def canonical_sha256(
    payload: Mapping[str, Any] | list[Any],
    exclude_key: str | None = "bundle_sha256",
) -> str:
    """Menghitung hash SHA-256 deterministik 64 karakter hex huruf kecil."""
    return hashlib.sha256(canonical_json_bytes(payload, exclude_key=exclude_key)).hexdigest()


def compute_file_sha256(file_path: str | Path) -> str:
    """Menghitung SHA-256 berkas lokal secara bertahap."""
    path = Path(file_path)
    hasher = hashlib.sha256()
    with path.open("rb") as handle:
        while True:
            chunk = handle.read(65536)
            if not chunk:
                break
            hasher.update(chunk)
    return hasher.hexdigest()


def is_demo_mode_enabled() -> bool:
    """Memeriksa apakah mode demo eksplisit diaktifkan melalui variabel lingkungan VERIFAT_DEMO_MODE."""
    return os.getenv("VERIFAT_DEMO_MODE", "").strip().lower() in ("1", "true", "yes", "on")


def is_demo_config_active(root: Path | str) -> bool:
    """Menentukan apakah konfigurasi demo aktif (selalu False apabila konfigurasi produksi sudah terpasang)."""
    base = Path(root)
    if (base / "config" / "group" / "intercompany_rules.json").is_file():
        return False
    profile_env = os.getenv("VERIFAT_CONFIG_PROFILE", "").strip().lower()
    if profile_env == "production":
        return False
    return is_demo_mode_enabled() or profile_env == "demo"


def resolve_config_root(root: Path | str) -> Path:
    """Mengembalikan akar konfigurasi aktif: fixtures/demo/config untuk demo atau config untuk produksi."""
    base = Path(root)
    demo_cfg = base / "fixtures" / "demo" / "config"
    if is_demo_config_active(base) and demo_cfg.is_dir():
        return demo_cfg
    return base / "config"


def resolve_group_dir(root: Path | str) -> Path:
    """Mengembalikan direktori konfigurasi grup aktif."""
    return resolve_config_root(root) / "group"


def resolve_entities_dir(root: Path | str) -> Path:
    """Mengembalikan direktori entitas aktif."""
    return resolve_config_root(root) / "entities"


def resolve_entity_dir(root: Path | str, entity_id: str) -> Path:
    """Menyelesaikan direktori konfigurasi untuk satu entity_id."""
    base = Path(root)
    primary = resolve_entities_dir(base) / entity_id
    if primary.is_dir():
        return primary
    prod_candidate = base / "config" / "entities" / entity_id
    if is_demo_config_active(base) and prod_candidate.is_dir():
        return prod_candidate
    return primary


def load_group_rules(root: Path | str) -> dict[str, Any]:
    """Memuat intercompany_rules.json dari direktori konfigurasi grup aktif."""
    path = resolve_group_dir(root) / "intercompany_rules.json"
    if not path.is_file():
        return {}
    return json.loads(path.read_text(encoding="utf-8-sig"))


def load_entity_profiles(root: Path | str, company_id: str | None = None) -> dict[str, dict[str, Any]]:
    """Memuat seluruh profil entitas aktif (unit dan cabang) pada akar konfigurasi."""
    base = Path(root)
    dirs: list[Path] = []
    primary = resolve_entities_dir(base)
    if primary.is_dir():
        dirs.append(primary)
    prod_entities = base / "config" / "entities"
    if is_demo_config_active(base) and prod_entities.is_dir() and prod_entities.resolve() != primary.resolve():
        dirs.append(prod_entities)

    profiles: dict[str, dict[str, Any]] = {}
    for entities_dir in dirs:
        for path in sorted(entities_dir.glob("*/unit_driver_profile.json")):
            profile = json.loads(path.read_text(encoding="utf-8-sig"))
            entity_id = str(profile.get("entity_id", "")).strip()
            prof_company = str(profile.get("company_id", "")).strip()
            if company_id is not None and prof_company != company_id:
                continue
            if not _SAFE_ID_RE.fullmatch(entity_id) or entity_id != path.parent.name or (company_id and entity_id == company_id):
                raise ValueError("Identitas unit pada konfigurasi tidak sah.")
            profiles[entity_id] = profile
    return profiles


def resolve_active_company_id(conn: Any | None, root: Path | str) -> str | None:
    """Mencari company_id aktif dari DB atau konfigurasi aktif tanpa fallback hardcoded demo."""
    if conn is not None:
        try:
            row = conn.execute(
                """
                SELECT company_id
                FROM company_profiles
                ORDER BY onboarding_completed DESC, created_at ASC
                LIMIT 1
                """
            ).fetchone()
            if row:
                val = row["company_id"] if isinstance(row, Mapping) else row[0]
                if val:
                    return str(val)
        except Exception:
            pass
        try:
            row = conn.execute(
                """
                SELECT company_id
                FROM app_users
                WHERE is_active = TRUE AND is_demo = FALSE
                ORDER BY created_at ASC
                LIMIT 1
                """
            ).fetchone()
            if row:
                val = row["company_id"] if isinstance(row, Mapping) else row[0]
                if val:
                    return str(val)
        except Exception:
            pass
    rules = load_group_rules(root)
    if rules.get("company_id"):
        return str(rules["company_id"])
    profiles = load_entity_profiles(root, None)
    if profiles:
        first = next(iter(profiles.values()))
        if first.get("company_id"):
            return str(first["company_id"])
    return None


def get_entity_level(profile: Mapping[str, Any] | None) -> str:
    if not profile:
        return "unit"
    val = str(profile.get("entity_level") or "unit").strip().lower()
    return val if val in ("group", "unit", "branch") else "unit"


def get_parent_entity_id(profile: Mapping[str, Any] | None) -> str | None:
    if not profile:
        return None
    raw = profile.get("parent_entity_id")
    cleaned = str(raw).strip() if raw else ""
    return cleaned or None


def get_reporting_scope(profile: Mapping[str, Any] | None) -> str:
    if not profile:
        return "full_5_fat"
    val = str(profile.get("reporting_scope") or "full_5_fat").strip().lower()
    return val if val in ("full_5_fat", "pnl_cash_only") else "full_5_fat"


def list_child_entities(profiles: Mapping[str, Mapping[str, Any]], parent_entity_id: str) -> list[str]:
    return sorted(
        eid
        for eid, prof in profiles.items()
        if get_entity_level(prof) == "branch" and get_parent_entity_id(prof) == parent_entity_id
    )


def list_top_level_units(profiles: Mapping[str, Mapping[str, Any]]) -> list[str]:
    return sorted(eid for eid, prof in profiles.items() if get_entity_level(prof) == "unit")


from .duckdb_loader import (  # noqa: E402
    build_fact_cash_weekly_schema,
    build_fact_ledger_schema,
    build_fact_spend_monthly_schema,
    ensure_duckdb_hierarchy_columns,
    fetch_entity_cash_runway,
    fetch_entity_mom_yoy,
    fetch_entity_monthly_series,
    ingest_ledger_records,
    ingest_spend_segment_pack,
    ingest_treasury_period_feed,
    init_verifat_history_db,
    open_readonly_connection,
    upsert_dim_coa_map,
    upsert_dim_entity,
)
from .fpa_analytics_engine import run_entity_analytics  # noqa: E402
from .group_consolidation_engine import (  # noqa: E402
    map_local_accounts_to_group,
    run_group_consolidation,
)

__all__ = [
    "FAT_REPORT_SCOPE",
    "MONEY_QUANT",
    "PCT_QUANT",
    "RATE_QUANT",
    "ZERO_DECIMAL",
    "is_demo_mode_enabled",
    "is_demo_config_active",
    "resolve_config_root",
    "resolve_group_dir",
    "resolve_entities_dir",
    "resolve_entity_dir",
    "load_group_rules",
    "load_entity_profiles",
    "resolve_active_company_id",
    "get_entity_level",
    "get_parent_entity_id",
    "get_reporting_scope",
    "list_child_entities",
    "list_top_level_units",
    "format_workbook_filename",
    "resolve_cycle_subpath",
    "plan_cycle_production_sequence",
    "to_decimal",
    "quantize_money",
    "format_money",
    "quantize_pct",
    "canonical_json_bytes",
    "canonical_sha256",
    "compute_file_sha256",
    "build_fact_ledger_schema",
    "build_fact_cash_weekly_schema",
    "build_fact_spend_monthly_schema",
    "ensure_duckdb_hierarchy_columns",
    "init_verifat_history_db",
    "upsert_dim_entity",
    "upsert_dim_coa_map",
    "ingest_ledger_records",
    "ingest_treasury_period_feed",
    "ingest_spend_segment_pack",
    "open_readonly_connection",
    "fetch_entity_monthly_series",
    "fetch_entity_mom_yoy",
    "fetch_entity_cash_runway",
    "run_entity_analytics",
    "map_local_accounts_to_group",
    "run_group_consolidation",
]
