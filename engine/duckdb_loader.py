"""Loader idempoten DuckDB dan validator skema Pandera untuk veriFAT_1.

Mengelola inisialisasi basis data historis lokal DuckDB, validasi masukan
dengan karantina baris cacat, pencatatan idempotensi pada meta_ingestion_runs,
serta kueri baca saja untuk mesin analitik dan konsolidasi grup.
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any, Mapping, Sequence

try:
    import duckdb  # type: ignore[import-not-found]
except ImportError:  # pragma: no cover - runtime tanpa duckdb
    duckdb = None  # type: ignore[assignment]

try:
    import pandas as pd  # type: ignore[import-not-found]
except ImportError:  # pragma: no cover - runtime tanpa pandas
    pd = None  # type: ignore[assignment]

try:
    import pandera.pandas as pa  # type: ignore[import-not-found]
    from pandera.pandas import Check, Column, DataFrameSchema  # type: ignore[import-not-found]
except ImportError:  # pragma: no cover - fallback versi pandera lama atau tanpa pandera
    try:
        import pandera as pa  # type: ignore[import-not-found]
        from pandera import Check, Column, DataFrameSchema  # type: ignore[import-not-found]
    except ImportError:
        pa = None  # type: ignore[assignment]
        Check = None  # type: ignore[assignment]
        Column = None  # type: ignore[assignment]
        DataFrameSchema = None  # type: ignore[assignment]

from . import (
    RATE_QUANT,
    ZERO_DECIMAL,
    canonical_sha256,
    compute_file_sha256,
    quantize_money,
    to_decimal,
)

DEFAULT_DDL_PATH = Path(__file__).resolve().parent.parent / "db" / "schema_verifat_history.sql"

VALID_STATEMENT_CATEGORIES = ("laba_rugi", "arus_kas", "proyeksi_kas", "neraca", "pajak")
VALID_BASIS_TYPES = ("actual", "budget", "forecast")
VALID_COMPARATOR_STATUSES = ("present", "unavailable", "not_applicable", "deferred")
VALID_CASH_DATA_STATUSES = ("actual", "forecast")
VALID_SOURCE_DOMAINS = ("treasury", "spend_ap", "fpa_reporting", "source_book")
VALID_NORMAL_SIGNS = ("debit", "credit", "positive", "negative")
VALID_AGGREGATION_RULES = ("sum", "ending_balance", "derived")

ENTITY_ID_PATTERN = re.compile(r"^[a-z][a-z0-9_]{2,63}$")
PERIOD_ID_PATTERN = re.compile(r"^[0-9]{4}-(0[1-9]|1[0-2]|Q[1-4]|FY)$")
ACCOUNT_CODE_PATTERN = re.compile(r"^[A-Z0-9][A-Z0-9._-]{1,31}$")
CURRENCY_CODE_PATTERN = re.compile(r"^[A-Z]{3}$")

REQUIRED_TABLES = (
    "fact_ledger_plan_versions",
    "fact_tax_evidence",
    "dim_entity",
    "dim_coa_map",
    "meta_ingestion_runs",
    "fact_ledger_monthly",
    "fact_cash_weekly",
    "fact_spend_monthly",
    "fact_intercompany_elim",
)
REQUIRED_VIEWS = (
    "vw_entity_monthly_mom_yoy",
    "vw_group_consolidated_summary",
    "vw_intercompany_mismatch_queue",
)


@dataclass(frozen=True)
class FallbackTableSchema:
    """Representasi skema validasi deterministik saat pustaka Pandera belum terpasang."""

    table_name: str
    required_columns: tuple[str, ...]
    engine_mode: str = "deterministic_fallback"


def _require_duckdb() -> Any:
    """Memastikan modul duckdb tersedia sebelum menjalankan operasi basis data."""
    if duckdb is None:
        raise RuntimeError(
            "Pustaka duckdb belum terpasang pada lingkungan Python ini. "
            "Pasang dependensi dari requirements.txt sebelum menjalankan operasi DuckDB."
        )
    return duckdb


def _parse_iso_date(value: Any, field_name: str) -> date:
    """Memvalidasi dan mengonversi nilai tanggal menjadi objek date."""
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        cleaned = value.strip()
        try:
            return date.fromisoformat(cleaned[:10])
        except ValueError as exc:
            raise ValueError(f"Format tanggal ISO tidak valid pada {field_name}: {value!r}") from exc
    raise ValueError(f"Tipe tanggal tidak valid pada {field_name}: {value!r}")


def _parse_bool(value: Any, field_name: str) -> bool:
    """Memvalidasi tipe boolean secara ketat."""
    if isinstance(value, bool):
        return value
    raise ValueError(f"Kolom {field_name} harus bertipe boolean, diterima: {value!r}")


def _parse_non_negative_int(value: Any, field_name: str) -> int:
    """Memvalidasi bilangan bulat non-negatif secara ketat."""
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(f"Kolom {field_name} harus bilangan bulat, diterima: {value!r}")
    if value < 0:
        raise ValueError(f"Kolom {field_name} tidak boleh negatif: {value}")
    return value


def _is_valid_decimal_value(series: Any) -> Any:
    """Pemeriksa kolom Pandera untuk memastikan seluruh nilai dapat dikonversi ke Decimal."""
    def _check_single(val: Any) -> bool:
        try:
            to_decimal(val)
            return True
        except (TypeError, ValueError):
            return False

    return series.map(_check_single)


def _is_non_negative_decimal_value(series: Any) -> Any:
    """Pemeriksa kolom Pandera untuk memastikan nilai Decimal >= 0.00."""
    def _check_single(val: Any) -> bool:
        try:
            return to_decimal(val) >= ZERO_DECIMAL
        except (TypeError, ValueError):
            return False

    return series.map(_check_single)


def build_fact_ledger_schema() -> Any:
    """Membangun DataFrameSchema Pandera lengkap untuk tabel fact_ledger_monthly."""
    required_cols = (
        "entity_id",
        "period_id",
        "period_date",
        "local_account_code",
        "group_account_code",
        "statement_category",
        "basis_type",
        "comparator_status",
        "amount_decimal",
        "currency_code",
        "counterparty_entity_id",
        "is_provisional",
        "source_row_count",
    )
    if DataFrameSchema is None:
        return FallbackTableSchema(
            table_name="fact_ledger_monthly",
            required_columns=required_cols,
        )

    return DataFrameSchema(
        {
            "entity_id": Column(
                str,
                checks=Check.str_matches(ENTITY_ID_PATTERN.pattern),
                nullable=False,
            ),
            "period_id": Column(
                str,
                checks=Check.str_matches(PERIOD_ID_PATTERN.pattern),
                nullable=False,
            ),
            "period_date": Column(object, nullable=False),
            "local_account_code": Column(
                str,
                checks=Check.str_matches(ACCOUNT_CODE_PATTERN.pattern),
                nullable=False,
            ),
            "group_account_code": Column(
                str,
                checks=Check.str_matches(ACCOUNT_CODE_PATTERN.pattern),
                nullable=False,
            ),
            "statement_category": Column(
                str,
                checks=Check.isin(VALID_STATEMENT_CATEGORIES),
                nullable=False,
            ),
            "basis_type": Column(
                str,
                checks=Check.isin(VALID_BASIS_TYPES),
                nullable=False,
            ),
            "comparator_status": Column(
                str,
                checks=Check.isin(VALID_COMPARATOR_STATUSES),
                nullable=False,
            ),
            "amount_decimal": Column(
                object,
                checks=Check(_is_valid_decimal_value, name="decimal_finit"),
                nullable=False,
            ),
            "currency_code": Column(
                str,
                checks=Check.str_matches(CURRENCY_CODE_PATTERN.pattern),
                nullable=False,
            ),
            "counterparty_entity_id": Column(
                str,
                checks=Check.str_length(min_value=2, max_value=64),
                nullable=False,
            ),
            "is_provisional": Column(bool, nullable=False),
            "source_row_count": Column(
                int,
                checks=Check.greater_than_or_equal_to(0),
                nullable=False,
            ),
        },
        strict=False,
        coerce=False,
        name="fact_ledger_monthly_schema",
    )


def build_fact_cash_weekly_schema() -> Any:
    """Membangun DataFrameSchema Pandera lengkap untuk tabel fact_cash_weekly."""
    required_cols = (
        "entity_id",
        "week_start_date",
        "period_id",
        "data_status",
        "opening_balance",
        "cash_in",
        "cash_out",
        "net_cash",
        "closing_balance",
        "peak_daily_burn",
        "runway_days",
    )
    if DataFrameSchema is None:
        return FallbackTableSchema(
            table_name="fact_cash_weekly",
            required_columns=required_cols,
        )

    return DataFrameSchema(
        {
            "entity_id": Column(
                str,
                checks=Check.str_matches(ENTITY_ID_PATTERN.pattern),
                nullable=False,
            ),
            "week_start_date": Column(object, nullable=False),
            "period_id": Column(
                str,
                checks=Check.str_matches(PERIOD_ID_PATTERN.pattern),
                nullable=False,
            ),
            "data_status": Column(
                str,
                checks=Check.isin(VALID_CASH_DATA_STATUSES),
                nullable=False,
            ),
            "opening_balance": Column(
                object,
                checks=Check(_is_valid_decimal_value, name="opening_decimal"),
                nullable=False,
            ),
            "cash_in": Column(
                object,
                checks=Check(_is_valid_decimal_value, name="cash_in_decimal"),
                nullable=False,
            ),
            "cash_out": Column(
                object,
                checks=Check(_is_valid_decimal_value, name="cash_out_decimal"),
                nullable=False,
            ),
            "net_cash": Column(
                object,
                checks=Check(_is_valid_decimal_value, name="net_cash_decimal"),
                nullable=False,
            ),
            "closing_balance": Column(
                object,
                checks=Check(_is_valid_decimal_value, name="closing_decimal"),
                nullable=False,
            ),
            "peak_daily_burn": Column(
                object,
                checks=Check(_is_non_negative_decimal_value, name="peak_burn_non_negative"),
                nullable=False,
            ),
            "runway_days": Column(
                object,
                checks=Check(_is_non_negative_decimal_value, name="runway_non_negative"),
                nullable=False,
            ),
        },
        strict=False,
        coerce=False,
        name="fact_cash_weekly_schema",
    )


def build_fact_spend_monthly_schema() -> Any:
    """Membangun DataFrameSchema Pandera lengkap untuk tabel fact_spend_monthly."""
    required_cols = (
        "entity_id",
        "period_id",
        "segment_id",
        "segment_name",
        "vendor_group",
        "total_spend",
        "open_ap_amount",
        "overdue_ap_amount",
        "price_variance_pct",
        "split_tx_flag_count",
    )
    if DataFrameSchema is None:
        return FallbackTableSchema(
            table_name="fact_spend_monthly",
            required_columns=required_cols,
        )

    return DataFrameSchema(
        {
            "entity_id": Column(
                str,
                checks=Check.str_matches(ENTITY_ID_PATTERN.pattern),
                nullable=False,
            ),
            "period_id": Column(
                str,
                checks=Check.str_matches(PERIOD_ID_PATTERN.pattern),
                nullable=False,
            ),
            "segment_id": Column(
                str,
                checks=Check.str_length(min_value=1, max_value=64),
                nullable=False,
            ),
            "segment_name": Column(
                str,
                checks=Check.str_length(min_value=1, max_value=140),
                nullable=False,
            ),
            "vendor_group": Column(
                str,
                checks=Check.str_length(min_value=1, max_value=140),
                nullable=False,
            ),
            "total_spend": Column(
                object,
                checks=Check(_is_non_negative_decimal_value, name="spend_non_negative"),
                nullable=False,
            ),
            "open_ap_amount": Column(
                object,
                checks=Check(_is_non_negative_decimal_value, name="open_ap_non_negative"),
                nullable=False,
            ),
            "overdue_ap_amount": Column(
                object,
                checks=Check(_is_non_negative_decimal_value, name="overdue_ap_non_negative"),
                nullable=False,
            ),
            "price_variance_pct": Column(object, nullable=True),
            "split_tx_flag_count": Column(
                int,
                checks=Check.greater_than_or_equal_to(0),
                nullable=False,
            ),
        },
        strict=False,
        coerce=False,
        name="fact_spend_monthly_schema",
    )


def _validate_ledger_row(
    row: Mapping[str, Any],
    default_entity_id: str,
    default_period_id: str,
    default_is_provisional: bool,
) -> dict[str, Any]:
    """Memvalidasi dan menormalisasi satu baris fact_ledger_monthly secara deterministik."""
    entity_id = str(row.get("entity_id", default_entity_id)).strip()
    if not ENTITY_ID_PATTERN.match(entity_id):
        raise ValueError(f"Format entity_id tidak valid: {entity_id!r}")

    period_id = str(row.get("period_id", default_period_id)).strip()
    if not PERIOD_ID_PATTERN.match(period_id):
        raise ValueError(f"Format period_id tidak valid: {period_id!r}")

    if "period_date" in row and row["period_date"] is not None:
        period_date = _parse_iso_date(row["period_date"], "period_date")
    else:
        if period_id[-2:].isdigit():
            period_date = date.fromisoformat(f"{period_id}-01")
        else:
            raise ValueError("Kolom period_date wajib diisi untuk period_id non-bulanan.")

    local_account_code = str(row.get("local_account_code", "")).strip()
    if not ACCOUNT_CODE_PATTERN.match(local_account_code):
        raise ValueError(f"Format local_account_code tidak valid: {local_account_code!r}")

    group_account_code = str(row.get("group_account_code", "")).strip()
    if not ACCOUNT_CODE_PATTERN.match(group_account_code):
        raise ValueError(f"Format group_account_code tidak valid: {group_account_code!r}")

    statement_category = str(row.get("statement_category", "")).strip()
    if statement_category not in VALID_STATEMENT_CATEGORIES:
        raise ValueError(f"Nilai statement_category tidak valid: {statement_category!r}")

    basis_type = str(row.get("basis_type", "actual")).strip()
    if basis_type not in VALID_BASIS_TYPES:
        raise ValueError(f"Nilai basis_type tidak valid: {basis_type!r}")

    comparator_status = str(row.get("comparator_status", "present")).strip()
    if comparator_status not in VALID_COMPARATOR_STATUSES:
        raise ValueError(f"Nilai comparator_status tidak valid: {comparator_status!r}")

    if "amount_decimal" not in row:
        raise ValueError("Kolom amount_decimal wajib tersedia.")
    amount_decimal = quantize_money(row["amount_decimal"])

    currency_code = str(row.get("currency_code", "IDR")).strip()
    if not CURRENCY_CODE_PATTERN.match(currency_code):
        raise ValueError(f"Format currency_code tidak valid: {currency_code!r}")

    counterparty_entity_id = str(row.get("counterparty_entity_id", "EXTERNAL")).strip()
    if not counterparty_entity_id:
        raise ValueError("Kolom counterparty_entity_id tidak boleh kosong.")

    is_provisional = _parse_bool(
        row.get("is_provisional", default_is_provisional),
        "is_provisional",
    )
    source_row_count = _parse_non_negative_int(
        row.get("source_row_count", 1),
        "source_row_count",
    )

    return {
        "entity_id": entity_id,
        "period_id": period_id,
        "period_date": period_date,
        "local_account_code": local_account_code,
        "group_account_code": group_account_code,
        "statement_category": statement_category,
        "basis_type": basis_type,
        "comparator_status": comparator_status,
        "amount_decimal": amount_decimal,
        "currency_code": currency_code,
        "counterparty_entity_id": counterparty_entity_id,
        "is_provisional": is_provisional,
        "source_row_count": source_row_count,
    }


def _validate_cash_weekly_row(
    row: Mapping[str, Any],
    default_entity_id: str,
    default_period_id: str,
) -> dict[str, Any]:
    """Memvalidasi dan menormalisasi satu baris fact_cash_weekly secara deterministik."""
    entity_id = str(row.get("entity_id", default_entity_id)).strip()
    if not ENTITY_ID_PATTERN.match(entity_id):
        raise ValueError(f"Format entity_id tidak valid: {entity_id!r}")

    week_start_date = _parse_iso_date(row.get("week_start_date"), "week_start_date")
    period_id = str(row.get("period_id", default_period_id)).strip()
    if not PERIOD_ID_PATTERN.match(period_id):
        raise ValueError(f"Format period_id tidak valid: {period_id!r}")

    data_status = str(row.get("data_status", "actual")).strip()
    if data_status not in VALID_CASH_DATA_STATUSES:
        raise ValueError(f"Nilai data_status tidak valid: {data_status!r}")

    opening_balance = quantize_money(row["opening_balance"])
    cash_in = quantize_money(row["cash_in"])
    cash_out = quantize_money(row["cash_out"])
    net_cash = quantize_money(row.get("net_cash", cash_in - cash_out))
    closing_balance = quantize_money(row.get("closing_balance", opening_balance + net_cash))
    peak_daily_burn = quantize_money(row.get("peak_daily_burn", ZERO_DECIMAL))
    runway_days = quantize_money(row.get("runway_days", ZERO_DECIMAL))

    if peak_daily_burn < ZERO_DECIMAL:
        raise ValueError(f"Kolom peak_daily_burn tidak boleh negatif: {peak_daily_burn}")
    if runway_days < ZERO_DECIMAL:
        raise ValueError(f"Kolom runway_days tidak boleh negatif: {runway_days}")

    if net_cash != cash_in - cash_out:
        raise ValueError("Arus kas bersih berbeda dari penerimaan dikurangi pengeluaran.")

    expected_closing = quantize_money(opening_balance + net_cash)
    if closing_balance != expected_closing:
        raise ValueError(
            f"Saldo akhir kas ({closing_balance}) tidak sama dengan saldo awal + arus bersih ({expected_closing})."
        )

    return {
        "entity_id": entity_id,
        "week_start_date": week_start_date,
        "period_id": period_id,
        "data_status": data_status,
        "opening_balance": opening_balance,
        "cash_in": cash_in,
        "cash_out": cash_out,
        "net_cash": net_cash,
        "closing_balance": closing_balance,
        "peak_daily_burn": peak_daily_burn,
        "runway_days": runway_days,
    }


def _validate_spend_monthly_row(
    row: Mapping[str, Any],
    default_entity_id: str,
    default_period_id: str,
) -> dict[str, Any]:
    """Memvalidasi dan menormalisasi satu baris fact_spend_monthly secara deterministik."""
    entity_id = str(row.get("entity_id", default_entity_id)).strip()
    if not ENTITY_ID_PATTERN.match(entity_id):
        raise ValueError(f"Format entity_id tidak valid: {entity_id!r}")

    period_id = str(row.get("period_id", default_period_id)).strip()
    if not PERIOD_ID_PATTERN.match(period_id):
        raise ValueError(f"Format period_id tidak valid: {period_id!r}")

    segment_id = str(row.get("segment_id", "")).strip()
    segment_name = str(row.get("segment_name", "")).strip()
    vendor_group = str(row.get("vendor_group", "")).strip()
    if not segment_id or not segment_name or not vendor_group:
        raise ValueError("Kolom segment_id, segment_name, dan vendor_group wajib diisi.")

    total_spend = quantize_money(row["total_spend"])
    open_ap_amount = quantize_money(row.get("open_ap_amount", ZERO_DECIMAL))
    overdue_ap_amount = quantize_money(row.get("overdue_ap_amount", ZERO_DECIMAL))

    if total_spend < ZERO_DECIMAL:
        raise ValueError(f"Kolom total_spend tidak boleh negatif: {total_spend}")
    if open_ap_amount < ZERO_DECIMAL:
        raise ValueError(f"Kolom open_ap_amount tidak boleh negatif: {open_ap_amount}")
    if overdue_ap_amount < ZERO_DECIMAL:
        raise ValueError(f"Kolom overdue_ap_amount tidak boleh negatif: {overdue_ap_amount}")

    if overdue_ap_amount > open_ap_amount:
        raise ValueError("Utang jatuh tempo melebihi saldo utang terbuka.")

    raw_price_var = row.get("price_variance_pct")
    if raw_price_var is None:
        price_variance_pct: Decimal | None = None
    else:
        price_variance_pct = to_decimal(raw_price_var, "price_variance_pct").quantize(RATE_QUANT)

    split_tx_flag_count = _parse_non_negative_int(
        row.get("split_tx_flag_count", 0),
        "split_tx_flag_count",
    )

    return {
        "entity_id": entity_id,
        "period_id": period_id,
        "segment_id": segment_id,
        "segment_name": segment_name,
        "vendor_group": vendor_group,
        "total_spend": total_spend,
        "open_ap_amount": open_ap_amount,
        "overdue_ap_amount": overdue_ap_amount,
        "price_variance_pct": price_variance_pct,
        "split_tx_flag_count": split_tx_flag_count,
    }


def _run_pandera_check(valid_rows: list[dict[str, Any]], schema_obj: Any) -> None:
    """Menjalankan validasi Pandera pada baris yang lolos verifikasi tingkat baris."""
    if not valid_rows:
        return
    if pd is None or pa is None or isinstance(schema_obj, FallbackTableSchema):
        raise RuntimeError("Pandera diperlukan untuk validasi impor.")
    frame = pd.DataFrame(valid_rows)
    schema_obj.validate(frame, lazy=True)


def validate_records_with_quarantine(
    records: Sequence[Mapping[str, Any]],
    table_name: str,
    default_entity_id: str,
    default_period_id: str,
    default_is_provisional: bool = False,
    default_company_id: str | None = None,
    default_currency_code: str = "IDR",
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], str]:
    """Memvalidasi catatan masukan, mengkarantina baris cacat, dan menentukan status Pandera."""
    valid_rows: list[dict[str, Any]] = []
    quarantined_rows: list[dict[str, Any]] = []
    seen_primary_keys: set[tuple[Any, ...]] = set()

    for idx, raw_row in enumerate(records):
        if not isinstance(raw_row, Mapping):
            quarantined_rows.append(
                {
                    "row_index": idx,
                    "reason": "Baris masukan bukan objek pemetaan yang valid.",
                    "payload": raw_row,
                }
            )
            continue
        try:
            if table_name == "fact_ledger_monthly":
                cleaned = _validate_ledger_row(
                    raw_row,
                    default_entity_id=default_entity_id,
                    default_period_id=default_period_id,
                    default_is_provisional=default_is_provisional,
                )
                pk = (
                    cleaned["entity_id"],
                    cleaned["period_id"],
                    cleaned["local_account_code"],
                    cleaned["basis_type"],
                    cleaned["counterparty_entity_id"],
                )
            elif table_name == "fact_cash_weekly":
                cleaned = _validate_cash_weekly_row(
                    raw_row,
                    default_entity_id=default_entity_id,
                    default_period_id=default_period_id,
                )
                pk = (
                    cleaned["entity_id"],
                    cleaned["week_start_date"],
                    cleaned["data_status"],
                )
            elif table_name == "fact_spend_monthly":
                cleaned = _validate_spend_monthly_row(
                    raw_row,
                    default_entity_id=default_entity_id,
                    default_period_id=default_period_id,
                )
                pk = (
                    cleaned["entity_id"],
                    cleaned["period_id"],
                    cleaned["segment_id"],
                    cleaned["vendor_group"],
                )
            else:
                raise ValueError(f"Tabel target tidak dikenali: {table_name}")

            if cleaned["entity_id"] != default_entity_id or cleaned["period_id"] != default_period_id:
                raise ValueError("Unit atau periode baris berbeda dari header impor.")
            if default_company_id and raw_row.get("company_id", default_company_id) != default_company_id:
                raise ValueError("Perusahaan baris berbeda dari perusahaan impor.")
            if raw_row.get("currency_code", default_currency_code) != default_currency_code:
                raise ValueError("Mata uang berbeda dari mata uang terdaftar.")
            if table_name == "fact_ledger_monthly":
                cleaned["currency_code"] = default_currency_code
                if raw_row.get("effective_from") is not None:
                    _parse_iso_date(raw_row["effective_from"], "effective_from")
            dated = cleaned.get("period_date", cleaned.get("week_start_date"))
            if dated:
                suffix = default_period_id[5:]
                matches = dated.year == int(default_period_id[:4]) and (
                    suffix == "FY" or suffix == f"Q{(dated.month-1)//3+1}" or suffix == f"{dated.month:02d}"
                )
                if not matches:
                    raise ValueError("Tanggal baris di luar periode impor.")

            if pk in seen_primary_keys:
                raise ValueError(f"Kunci primer duplikat terdeteksi dalam satu batch: {pk}")
            seen_primary_keys.add(pk)
            valid_rows.append(cleaned)
        except (KeyError, TypeError, ValueError) as exc:
            quarantined_rows.append(
                {
                    "row_index": idx,
                    "reason": str(exc),
                    "payload": dict(raw_row),
                }
            )

    schema_builders = {
        "fact_ledger_monthly": build_fact_ledger_schema,
        "fact_cash_weekly": build_fact_cash_weekly_schema,
        "fact_spend_monthly": build_fact_spend_monthly_schema,
    }
    schema_obj = schema_builders[table_name]()

    if valid_rows:
        try:
            _run_pandera_check(valid_rows, schema_obj)
        except Exception as exc:  # pragma: no cover - perlindungan lapisan Pandera
            for idx, item in enumerate(valid_rows):
                quarantined_rows.append(
                    {
                        "row_index": idx,
                        "reason": f"Validasi skema Pandera gagal: {exc}",
                        "payload": item,
                    }
                )
            valid_rows = []

    if not valid_rows:
        pandera_status = "failed"
    elif quarantined_rows:
        pandera_status = "quarantined"
    else:
        pandera_status = "passed"

    return valid_rows, quarantined_rows, pandera_status


def build_idempotency_key(
    company_id: str,
    entity_id: str,
    source_domain: str,
    period_id: str,
    source_sha256: str,
) -> str:
    """Membentuk kunci idempotensi deterministik untuk satu paket sumber ingesti."""
    raw = f"{company_id}|{entity_id}|{source_domain}|{period_id}|{source_sha256}"
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]
    return f"idem_{entity_id}_{source_domain}_{period_id}_{digest}".lower()


def ensure_duckdb_hierarchy_columns(dconn: Any) -> None:
    """Menambahkan kolom hierarki 3 tingkat pada dim_entity secara idempoten untuk berkas DuckDB lama."""
    existing = {
        str(r[0]).lower()
        for r in dconn.execute(
            "SELECT column_name FROM information_schema.columns WHERE table_name = 'dim_entity'"
        ).fetchall()
    }
    if not existing:
        return
    if "entity_level" not in existing:
        dconn.execute("ALTER TABLE dim_entity ADD COLUMN entity_level VARCHAR DEFAULT 'unit'")
        dconn.execute("UPDATE dim_entity SET entity_level = 'unit' WHERE entity_level IS NULL")
    if "parent_entity_id" not in existing:
        dconn.execute("ALTER TABLE dim_entity ADD COLUMN parent_entity_id VARCHAR")
    if "reporting_scope" not in existing:
        dconn.execute("ALTER TABLE dim_entity ADD COLUMN reporting_scope VARCHAR DEFAULT 'full_5_fat'")
        dconn.execute("UPDATE dim_entity SET reporting_scope = 'full_5_fat' WHERE reporting_scope IS NULL")


def init_verifat_history_db(
    db_path: str | Path,
    ddl_path: str | Path | None = None,
) -> dict[str, Any]:
    """Menginisialisasi basis data DuckDB dengan menjalankan DDL schema_verifat_history.sql."""
    db_module = _require_duckdb()
    target_db = Path(db_path)
    target_db.parent.mkdir(parents=True, exist_ok=True)

    target_ddl = Path(ddl_path) if ddl_path is not None else DEFAULT_DDL_PATH
    if not target_ddl.exists():
        raise FileNotFoundError(f"Berkas DDL DuckDB tidak ditemukan: {target_ddl}")

    sql_script = target_ddl.read_text(encoding="utf-8")
    ddl_sha256 = compute_file_sha256(target_ddl)

    conn = db_module.connect(str(target_db))
    try:
        conn.execute(sql_script)
        ensure_duckdb_hierarchy_columns(conn)
        tables = {
            row[0]
            for row in conn.execute(
                "SELECT table_name FROM information_schema.tables "
                "WHERE table_schema = 'main' AND table_type = 'BASE TABLE'"
            ).fetchall()
        }
        views = {
            row[0]
            for row in conn.execute(
                "SELECT table_name FROM information_schema.tables "
                "WHERE table_schema = 'main' AND table_type = 'VIEW'"
            ).fetchall()
        }
    finally:
        conn.close()

    missing_tables = [t for t in REQUIRED_TABLES if t not in tables]
    missing_views = [v for v in REQUIRED_VIEWS if v not in views]
    if missing_tables or missing_views:
        raise RuntimeError(
            f"Inisialisasi DDL tidak lengkap. Tabel hilang={missing_tables}, View hilang={missing_views}"
        )

    return {
        "db_path": str(target_db),
        "ddl_path": str(target_ddl),
        "ddl_sha256": ddl_sha256,
        "tables_verified": list(REQUIRED_TABLES),
        "views_verified": list(REQUIRED_VIEWS),
    }


def upsert_dim_entity(conn: Any, entity_record: Mapping[str, Any]) -> None:
    """Menyisipkan atau memperbarui dimensi entitas secara idempoten."""
    entity_id = str(entity_record["entity_id"]).strip()
    if not ENTITY_ID_PATTERN.match(entity_id):
        raise ValueError(f"Format entity_id tidak valid: {entity_id!r}")

    ensure_duckdb_hierarchy_columns(conn)
    company_id = str(entity_record["company_id"]).strip()
    entity_name = str(entity_record.get("entity_name", entity_id)).strip()
    sector = str(entity_record.get("sector", "other_sector")).strip()
    entity_level = str(entity_record.get("entity_level", "unit")).strip().lower() or "unit"
    if entity_level not in ("group", "unit", "branch"):
        raise ValueError(f"Tingkat entitas tidak valid: {entity_level!r}")
    parent_raw = entity_record.get("parent_entity_id")
    parent_entity_id = str(parent_raw).strip() if parent_raw else None
    reporting_scope = str(entity_record.get("reporting_scope", "full_5_fat")).strip().lower() or "full_5_fat"
    if reporting_scope not in ("full_5_fat", "pnl_cash_only"):
        raise ValueError(f"Cakupan laporan entitas tidak valid: {reporting_scope!r}")
    currency_code = str(entity_record.get("currency_code", "IDR")).strip()
    fiscal_year_start_month = int(entity_record.get("fiscal_year_start_month", 1))
    is_active = bool(entity_record.get("is_active", True))
    config_version = str(entity_record.get("config_version", "1.0.0")).strip()
    config_sha256 = str(
        entity_record.get("config_sha256") or canonical_sha256(dict(entity_record), exclude_key=None)
    ).strip()

    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    conn.execute(
        """
        INSERT INTO dim_entity (
            entity_id,
            company_id,
            entity_name,
            sector,
            entity_level,
            parent_entity_id,
            reporting_scope,
            currency_code,
            fiscal_year_start_month,
            is_active,
            config_version,
            config_sha256,
            updated_at_utc
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (entity_id) DO UPDATE SET
            company_id = excluded.company_id,
            entity_name = excluded.entity_name,
            sector = excluded.sector,
            entity_level = excluded.entity_level,
            parent_entity_id = excluded.parent_entity_id,
            reporting_scope = excluded.reporting_scope,
            currency_code = excluded.currency_code,
            fiscal_year_start_month = excluded.fiscal_year_start_month,
            is_active = excluded.is_active,
            config_version = excluded.config_version,
            config_sha256 = excluded.config_sha256,
            updated_at_utc = excluded.updated_at_utc
        """,
        [
            entity_id,
            company_id,
            entity_name,
            sector,
            entity_level,
            parent_entity_id,
            reporting_scope,
            currency_code,
            fiscal_year_start_month,
            is_active,
            config_version,
            config_sha256,
            now_utc,
        ],
    )


def upsert_dim_coa_map(conn: Any, coa_map_payload: Mapping[str, Any]) -> int:
    """Memuat pemetaan bagan akun lokal ke bagan akun grup pada tabel dim_coa_map."""
    entity_id = str(coa_map_payload["entity_id"]).strip()
    company_id = str(coa_map_payload["company_id"]).strip()
    config_sha256 = canonical_sha256(coa_map_payload, exclude_key=None)

    upsert_dim_entity(
        conn,
        {
            "entity_id": entity_id,
            "company_id": company_id,
            "entity_name": entity_id,
            "sector": "other_sector",
            "config_version": str(coa_map_payload.get("group_chart_version", "1.0.0")),
            "config_sha256": config_sha256,
        },
    )

    loaded = 0
    for item in coa_map_payload.get("mappings", []):
        statement_category = str(item["statement_category"]).strip()
        normal_sign = str(item["normal_sign"]).strip()
        aggregation_rule = str(item["aggregation_rule"]).strip()
        if statement_category not in VALID_STATEMENT_CATEGORIES:
            raise ValueError(f"Kategori laporan tidak valid: {statement_category}")
        if normal_sign not in VALID_NORMAL_SIGNS:
            raise ValueError(f"Tanda normal tidak valid: {normal_sign}")
        if aggregation_rule not in VALID_AGGREGATION_RULES:
            raise ValueError(f"Aturan agregasi tidak valid: {aggregation_rule}")

        effective_from = _parse_iso_date(item["effective_from"], "effective_from")
        effective_to = (
            _parse_iso_date(item["effective_to"], "effective_to")
            if item.get("effective_to") is not None
            else None
        )

        conn.execute(
            """
            INSERT INTO dim_coa_map (
                entity_id,
                local_account_code,
                local_account_name,
                group_account_code,
                group_account_name,
                statement_category,
                normal_sign,
                aggregation_rule,
                is_intercompany_eligible,
                effective_from,
                effective_to,
                config_sha256
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (entity_id, local_account_code, effective_from) DO UPDATE SET
                local_account_name = excluded.local_account_name,
                group_account_code = excluded.group_account_code,
                group_account_name = excluded.group_account_name,
                statement_category = excluded.statement_category,
                normal_sign = excluded.normal_sign,
                aggregation_rule = excluded.aggregation_rule,
                is_intercompany_eligible = excluded.is_intercompany_eligible,
                effective_to = excluded.effective_to,
                config_sha256 = excluded.config_sha256
            """,
            [
                entity_id,
                str(item["local_account_code"]).strip(),
                str(item["local_account_name"]).strip(),
                str(item["group_account_code"]).strip(),
                str(item["group_account_name"]).strip(),
                statement_category,
                normal_sign,
                aggregation_rule,
                bool(item["is_intercompany_eligible"]),
                effective_from,
                effective_to,
                config_sha256,
            ],
        )
        loaded += 1
    return loaded


def _ensure_entity_registered(
    conn: Any,
    company_id: str,
    entity_id: str,
    entity_meta: Mapping[str, Any] | None = None,
) -> None:
    """Memastikan entitas sudah terdaftar di dim_entity sebelum menulis fakta."""
    meta = dict(entity_meta or {})
    if meta.get("entity_id", entity_id) != entity_id or meta.get("company_id", company_id) != company_id:
        raise ValueError("Identitas metadata tidak cocok dengan header impor.")
    existing = conn.execute(
        "SELECT company_id,currency_code FROM dim_entity WHERE entity_id=?", [entity_id]
    ).fetchone()
    if existing:
        if existing[0] != company_id or meta.get("currency_code", existing[1]) != existing[1]:
            raise ValueError("Perusahaan atau mata uang berbeda dari registrasi unit.")
        return

    meta.setdefault("entity_id", entity_id)
    meta.setdefault("company_id", company_id)
    meta.setdefault("entity_name", entity_id)
    meta.setdefault("sector", "other_sector")
    meta.setdefault("currency_code", "IDR")
    meta.setdefault("config_version", "1.0.0")
    upsert_dim_entity(conn, meta)


def _check_existing_idempotency(
    conn: Any,
    idempotency_key: str,
) -> dict[str, Any] | None:
    """Memeriksa apakah kunci idempotensi sudah pernah dicatat pada meta_ingestion_runs."""
    row = conn.execute(
        """
        SELECT
            ingestion_run_id,
            idempotency_key,
            pandera_status,
            row_count_loaded,
            row_count_quarantined,
            source_sha256
        FROM meta_ingestion_runs
        WHERE idempotency_key = ?
        """,
        [idempotency_key],
    ).fetchone()
    if row is None:
        return None
    return {
        "ingestion_run_id": row[0],
        "idempotency_key": row[1],
        "skipped_duplicate": True,
        "pandera_status": row[2],
        "row_count_loaded": int(row[3]),
        "row_count_quarantined": int(row[4]),
        "quarantined_rows": [],
        "source_sha256": row[5],
    }


def _build_ingestion_run_id(entity_id: str, source_domain: str, idempotency_key: str) -> str:
    """Membuat pengenal unik deterministik untuk satu proses ingesti."""
    suffix = hashlib.sha256(idempotency_key.encode("utf-8")).hexdigest()[:12]
    return f"ing_{entity_id}_{source_domain}_{suffix}".lower()[:64]


def _store_tax_evidence(conn, records, company_id, entity_id, period_id, run_id):
    for record in records:
        if (record.get("company_id"),record.get("entity_id"),record.get("period_id")) != (company_id,entity_id,period_id):
            raise ValueError("Perusahaan, unit, atau masa pajak pada bukti berbeda dari buku.")
        tax_type = record.get("tax_type")
        if tax_type not in {"pph_badan","pph_25","ppn_keluaran","ppn_masukan","pph_potong"}:
            raise ValueError("Jenis pajak pada bukti tidak dikenal.")
        day = _parse_iso_date(record.get("evidence_date"),"evidence_date")
        if record.get("paid_idr") is None and record.get("filing_status") is None:
            raise ValueError("Bukti harus memuat setoran atau status pelaporan.")
        for kind,ref_key,val_key in (("payment","payment_reference","paid_idr"),("filing","filing_reference","filing_status")):
            reference, value = record.get(ref_key),record.get(val_key)
            if reference is None and value is None:
                continue
            if not isinstance(reference,str) or not reference.strip() or value is None:
                raise ValueError(f"Referensi dan nilai bukti pajak wajib berpasangan: {kind}.")
            amount = quantize_money(value) if kind=="payment" else None
            status = str(value).strip() if kind=="filing" else None
            if (amount is not None and amount < 0) or (kind=="filing" and (not status or not status[0].isalpha())):
                raise ValueError("Nominal atau status bukti pajak tidak valid.")
            key = [company_id,entity_id,period_id,tax_type,kind,reference.strip()]
            old = conn.execute("""
                SELECT evidence_date,paid_idr,filing_status FROM fact_tax_evidence
                WHERE (company_id,entity_id,period_id,tax_type,kind,document_reference)=(?,?,?,?,?,?)
            """,key).fetchone()
            if old is not None and old != (day,amount,status):
                raise ValueError(f"Isi bukti berbeda untuk referensi yang sudah terdaftar: {reference}")
            if old is None:
                conn.execute("INSERT INTO fact_tax_evidence VALUES (?,?,?,?,?,?,?,?,?,?)",[*key,day,amount,status,run_id])


def ingest_ledger_records(
    db_path: str | Path,
    records: Sequence[Mapping[str, Any]],
    company_id: str,
    entity_id: str,
    period_id: str,
    source_uri: str,
    source_domain: str = "source_book",
    is_provisional: bool = False,
    source_sha256: str | None = None,
    entity_meta: Mapping[str, Any] | None = None,
    tax_evidence: Sequence[Mapping[str, Any]] = (),
) -> dict[str, Any]:
    """Mengingesti baris buku besar bulanan secara idempoten dengan karantina baris cacat."""
    if source_domain not in VALID_SOURCE_DOMAINS:
        raise ValueError(f"Domain sumber tidak valid: {source_domain!r}")
    if not ENTITY_ID_PATTERN.match(entity_id):
        raise ValueError(f"Format entity_id tidak valid: {entity_id!r}")
    if not PERIOD_ID_PATTERN.match(period_id):
        raise ValueError(f"Format period_id tidak valid: {period_id!r}")

    db_module = _require_duckdb()
    resolved_sha = source_sha256 or canonical_sha256(list(records), exclude_key=None)
    if tax_evidence:
        resolved_sha = canonical_sha256({"ledger_sha256":resolved_sha,"tax_evidence":list(tax_evidence)},exclude_key=None)
    idempotency_key = build_idempotency_key(
        company_id=company_id,
        entity_id=entity_id,
        source_domain=source_domain,
        period_id=period_id,
        source_sha256=resolved_sha,
    )

    conn = db_module.connect(str(db_path))
    try:
        existing = _check_existing_idempotency(conn, idempotency_key)
        if existing is not None:
            return existing

        registered = conn.execute("SELECT currency_code FROM dim_entity WHERE entity_id=?", [entity_id]).fetchone()
        currency = registered[0] if registered else (entity_meta or {}).get("currency_code", "IDR")
        valid_rows, quarantined_rows, pandera_status = validate_records_with_quarantine(
            default_company_id=company_id, default_currency_code=currency,
            records=records,
            table_name="fact_ledger_monthly",
            default_entity_id=entity_id,
            default_period_id=period_id,
            default_is_provisional=is_provisional,
        )

        ingestion_run_id = _build_ingestion_run_id(entity_id, source_domain, idempotency_key)
        provisional_flag = bool(is_provisional) or any(r["is_provisional"] for r in valid_rows)

        conn.execute("BEGIN TRANSACTION")
        try:
            _ensure_entity_registered(conn, company_id, entity_id, entity_meta)
            conn.execute(
                """
                INSERT INTO meta_ingestion_runs (
                    ingestion_run_id,
                    idempotency_key,
                    company_id,
                    entity_id,
                    source_domain,
                    period_id,
                    source_uri,
                    source_sha256,
                    pandera_status,
                    row_count_loaded,
                    row_count_quarantined,
                    provisional_flag
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    ingestion_run_id,
                    idempotency_key,
                    company_id,
                    entity_id,
                    source_domain,
                    period_id,
                    source_uri,
                    resolved_sha,
                    pandera_status,
                    len(valid_rows),
                    len(quarantined_rows),
                    provisional_flag,
                ],
            )

            rejected = {q["row_index"] for q in quarantined_rows}
            plan_dates = {
                (str(r["local_account_code"]).strip(),str(r.get("basis_type","actual")).strip(),str(r.get("counterparty_entity_id","EXTERNAL")).strip()):
                    r.get("effective_from")
                for i,r in enumerate(records) if i not in rejected and isinstance(r,Mapping) and "local_account_code" in r
            }
            for item in valid_rows:
                conn.execute(
                    """
                    INSERT INTO fact_ledger_monthly (
                        entity_id,
                        period_id,
                        period_date,
                        local_account_code,
                        group_account_code,
                        statement_category,
                        basis_type,
                        comparator_status,
                        amount_decimal,
                        currency_code,
                        counterparty_entity_id,
                        is_provisional,
                        source_row_count,
                        ingestion_run_id
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT (
                        entity_id,
                        period_id,
                        local_account_code,
                        basis_type,
                        counterparty_entity_id
                    ) DO UPDATE SET
                        period_date = excluded.period_date,
                        group_account_code = excluded.group_account_code,
                        statement_category = excluded.statement_category,
                        comparator_status = excluded.comparator_status,
                        amount_decimal = excluded.amount_decimal,
                        currency_code = excluded.currency_code,
                        is_provisional = excluded.is_provisional,
                        source_row_count = excluded.source_row_count,
                        ingestion_run_id = excluded.ingestion_run_id
                    """,
                    [
                        item["entity_id"],
                        item["period_id"],
                        item["period_date"],
                        item["local_account_code"],
                        item["group_account_code"],
                        item["statement_category"],
                        item["basis_type"],
                        item["comparator_status"],
                        item["amount_decimal"],
                        item["currency_code"],
                        item["counterparty_entity_id"],
                        item["is_provisional"],
                        item["source_row_count"],
                        ingestion_run_id,
                    ],
                )
                if item["basis_type"] in {"budget", "forecast"}:
                    key = (item["local_account_code"], item["basis_type"], item["counterparty_entity_id"])
                    effective = plan_dates.get(key)
                    effective = _parse_iso_date(effective,"effective_from") if effective else date.today()
                    previous = conn.execute("""
                        SELECT group_account_code,amount_decimal,comparator_status,currency_code,is_provisional
                        FROM fact_ledger_plan_versions WHERE entity_id=? AND period_id=? AND local_account_code=?
                            AND basis_type=? AND counterparty_entity_id=? AND effective_from=?
                    """,[entity_id,period_id,*key,effective]).fetchone()
                    if previous and previous != tuple(item[field] for field in
                            ("group_account_code","amount_decimal","comparator_status","currency_code","is_provisional")):
                        raise ValueError("Versi pada tanggal berlaku ini sudah ada dengan isi berbeda.")
                    conn.execute("""
                        INSERT INTO fact_ledger_plan_versions
                        SELECT l.*,CAST(? AS DATE) FROM fact_ledger_monthly l
                        WHERE entity_id=? AND period_id=? AND local_account_code=? AND basis_type=? AND counterparty_entity_id=?
                        ON CONFLICT DO NOTHING
                    """, [effective, entity_id, period_id, *key])
            _store_tax_evidence(conn,tax_evidence,company_id,entity_id,period_id,ingestion_run_id)
            conn.execute("COMMIT")
        except Exception:
            conn.execute("ROLLBACK")
            raise
    finally:
        conn.close()

    return {
        "ingestion_run_id": ingestion_run_id,
        "idempotency_key": idempotency_key,
        "skipped_duplicate": False,
        "pandera_status": pandera_status,
        "row_count_loaded": len(valid_rows),
        "row_count_quarantined": len(quarantined_rows),
        "quarantined_rows": quarantined_rows,
        "source_sha256": resolved_sha,
    }


def ingest_treasury_period_feed(
    db_path: str | Path,
    records: Sequence[Mapping[str, Any]],
    company_id: str,
    entity_id: str,
    period_id: str,
    source_uri: str,
    is_provisional: bool = False,
    source_sha256: str | None = None,
    entity_meta: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Mengingesti umpan arus kas mingguan Treasury ke fact_cash_weekly secara idempoten."""
    if not ENTITY_ID_PATTERN.match(entity_id):
        raise ValueError(f"Format entity_id tidak valid: {entity_id!r}")
    if not PERIOD_ID_PATTERN.match(period_id):
        raise ValueError(f"Format period_id tidak valid: {period_id!r}")

    db_module = _require_duckdb()
    resolved_sha = source_sha256 or canonical_sha256(list(records), exclude_key=None)
    idempotency_key = build_idempotency_key(
        company_id=company_id,
        entity_id=entity_id,
        source_domain="treasury",
        period_id=period_id,
        source_sha256=resolved_sha,
    )

    conn = db_module.connect(str(db_path))
    try:
        existing = _check_existing_idempotency(conn, idempotency_key)
        if existing is not None:
            return existing

        registered = conn.execute("SELECT currency_code FROM dim_entity WHERE entity_id=?", [entity_id]).fetchone()
        currency = registered[0] if registered else (entity_meta or {}).get("currency_code", "IDR")
        valid_rows, quarantined_rows, pandera_status = validate_records_with_quarantine(
            default_company_id=company_id, default_currency_code=currency,
            records=records,
            table_name="fact_cash_weekly",
            default_entity_id=entity_id,
            default_period_id=period_id,
            default_is_provisional=is_provisional,
        )

        ingestion_run_id = _build_ingestion_run_id(entity_id, "treasury", idempotency_key)

        conn.execute("BEGIN TRANSACTION")
        try:
            _ensure_entity_registered(conn, company_id, entity_id, entity_meta)
            conn.execute(
                """
                INSERT INTO meta_ingestion_runs (
                    ingestion_run_id,
                    idempotency_key,
                    company_id,
                    entity_id,
                    source_domain,
                    period_id,
                    source_uri,
                    source_sha256,
                    pandera_status,
                    row_count_loaded,
                    row_count_quarantined,
                    provisional_flag
                )
                VALUES (?, ?, ?, ?, 'treasury', ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    ingestion_run_id,
                    idempotency_key,
                    company_id,
                    entity_id,
                    period_id,
                    source_uri,
                    resolved_sha,
                    pandera_status,
                    len(valid_rows),
                    len(quarantined_rows),
                    bool(is_provisional),
                ],
            )

            for item in valid_rows:
                conn.execute(
                    """
                    INSERT INTO fact_cash_weekly (
                        entity_id,
                        week_start_date,
                        period_id,
                        data_status,
                        opening_balance,
                        cash_in,
                        cash_out,
                        net_cash,
                        closing_balance,
                        peak_daily_burn,
                        runway_days,
                        ingestion_run_id
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT (entity_id, week_start_date, data_status) DO UPDATE SET
                        period_id = excluded.period_id,
                        opening_balance = excluded.opening_balance,
                        cash_in = excluded.cash_in,
                        cash_out = excluded.cash_out,
                        net_cash = excluded.net_cash,
                        closing_balance = excluded.closing_balance,
                        peak_daily_burn = excluded.peak_daily_burn,
                        runway_days = excluded.runway_days,
                        ingestion_run_id = excluded.ingestion_run_id
                    """,
                    [
                        item["entity_id"],
                        item["week_start_date"],
                        item["period_id"],
                        item["data_status"],
                        item["opening_balance"],
                        item["cash_in"],
                        item["cash_out"],
                        item["net_cash"],
                        item["closing_balance"],
                        item["peak_daily_burn"],
                        item["runway_days"],
                        ingestion_run_id,
                    ],
                )
            conn.execute("COMMIT")
        except Exception:
            conn.execute("ROLLBACK")
            raise
    finally:
        conn.close()

    return {
        "ingestion_run_id": ingestion_run_id,
        "idempotency_key": idempotency_key,
        "skipped_duplicate": False,
        "pandera_status": pandera_status,
        "row_count_loaded": len(valid_rows),
        "row_count_quarantined": len(quarantined_rows),
        "quarantined_rows": quarantined_rows,
        "source_sha256": resolved_sha,
    }


def ingest_spend_segment_pack(
    db_path: str | Path,
    records: Sequence[Mapping[str, Any]],
    company_id: str,
    entity_id: str,
    period_id: str,
    source_uri: str,
    is_provisional: bool = False,
    source_sha256: str | None = None,
    entity_meta: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Mengingesti paket belanja dan utang usaha ke fact_spend_monthly secara idempoten."""
    if not ENTITY_ID_PATTERN.match(entity_id):
        raise ValueError(f"Format entity_id tidak valid: {entity_id!r}")
    if not PERIOD_ID_PATTERN.match(period_id):
        raise ValueError(f"Format period_id tidak valid: {period_id!r}")

    db_module = _require_duckdb()
    resolved_sha = source_sha256 or canonical_sha256(list(records), exclude_key=None)
    idempotency_key = build_idempotency_key(
        company_id=company_id,
        entity_id=entity_id,
        source_domain="spend_ap",
        period_id=period_id,
        source_sha256=resolved_sha,
    )

    conn = db_module.connect(str(db_path))
    try:
        existing = _check_existing_idempotency(conn, idempotency_key)
        if existing is not None:
            return existing

        registered = conn.execute("SELECT currency_code FROM dim_entity WHERE entity_id=?", [entity_id]).fetchone()
        currency = registered[0] if registered else (entity_meta or {}).get("currency_code", "IDR")
        valid_rows, quarantined_rows, pandera_status = validate_records_with_quarantine(
            default_company_id=company_id, default_currency_code=currency,
            records=records,
            table_name="fact_spend_monthly",
            default_entity_id=entity_id,
            default_period_id=period_id,
            default_is_provisional=is_provisional,
        )

        ingestion_run_id = _build_ingestion_run_id(entity_id, "spend_ap", idempotency_key)

        conn.execute("BEGIN TRANSACTION")
        try:
            _ensure_entity_registered(conn, company_id, entity_id, entity_meta)
            conn.execute(
                """
                INSERT INTO meta_ingestion_runs (
                    ingestion_run_id,
                    idempotency_key,
                    company_id,
                    entity_id,
                    source_domain,
                    period_id,
                    source_uri,
                    source_sha256,
                    pandera_status,
                    row_count_loaded,
                    row_count_quarantined,
                    provisional_flag
                )
                VALUES (?, ?, ?, ?, 'spend_ap', ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    ingestion_run_id,
                    idempotency_key,
                    company_id,
                    entity_id,
                    period_id,
                    source_uri,
                    resolved_sha,
                    pandera_status,
                    len(valid_rows),
                    len(quarantined_rows),
                    bool(is_provisional),
                ],
            )

            for item in valid_rows:
                conn.execute(
                    """
                    INSERT INTO fact_spend_monthly (
                        entity_id,
                        period_id,
                        segment_id,
                        segment_name,
                        vendor_group,
                        total_spend,
                        open_ap_amount,
                        overdue_ap_amount,
                        price_variance_pct,
                        split_tx_flag_count,
                        ingestion_run_id
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT (entity_id, period_id, segment_id, vendor_group) DO UPDATE SET
                        segment_name = excluded.segment_name,
                        total_spend = excluded.total_spend,
                        open_ap_amount = excluded.open_ap_amount,
                        overdue_ap_amount = excluded.overdue_ap_amount,
                        price_variance_pct = excluded.price_variance_pct,
                        split_tx_flag_count = excluded.split_tx_flag_count,
                        ingestion_run_id = excluded.ingestion_run_id
                    """,
                    [
                        item["entity_id"],
                        item["period_id"],
                        item["segment_id"],
                        item["segment_name"],
                        item["vendor_group"],
                        item["total_spend"],
                        item["open_ap_amount"],
                        item["overdue_ap_amount"],
                        item["price_variance_pct"],
                        item["split_tx_flag_count"],
                        ingestion_run_id,
                    ],
                )
            conn.execute("COMMIT")
        except Exception:
            conn.execute("ROLLBACK")
            raise
    finally:
        conn.close()

    return {
        "ingestion_run_id": ingestion_run_id,
        "idempotency_key": idempotency_key,
        "skipped_duplicate": False,
        "pandera_status": pandera_status,
        "row_count_loaded": len(valid_rows),
        "row_count_quarantined": len(quarantined_rows),
        "quarantined_rows": quarantined_rows,
        "source_sha256": resolved_sha,
    }


def open_readonly_connection(db_path: str | Path) -> Any:
    """Membuka koneksi DuckDB secara ketat dalam mode baca saja."""
    db_module = _require_duckdb()
    target = Path(db_path)
    if not target.exists():
        raise FileNotFoundError(f"Berkas basis data DuckDB tidak ditemukan: {target}")
    return db_module.connect(str(target), read_only=True)


def fetch_entity_monthly_series(
    db_path: str | Path,
    entity_id: str,
    basis_type: str = "actual",
    start_period_id: str | None = None,
    end_period_id: str | None = None,
    *,
    conn: Any = None,
) -> list[dict[str, Any]]:
    """Membaca deret buku besar bulanan satu entitas dari DuckDB dalam mode baca saja."""
    if basis_type not in VALID_BASIS_TYPES:
        raise ValueError(f"Nilai basis_type tidak valid: {basis_type!r}")

    clauses = ["entity_id = ?", "basis_type = ?"]
    params: list[Any] = [entity_id, basis_type]
    if start_period_id is not None:
        clauses.append("period_id >= ?")
        params.append(start_period_id)
    if end_period_id is not None:
        clauses.append("period_id <= ?")
        params.append(end_period_id)

    query = f"""
        SELECT
            entity_id,
            period_id,
            period_date,
            local_account_code,
            group_account_code,
            statement_category,
            basis_type,
            comparator_status,
            amount_decimal,
            currency_code,
            counterparty_entity_id,
            is_provisional,
            source_row_count
        FROM fact_ledger_monthly
        WHERE {' AND '.join(clauses)}
        ORDER BY period_date ASC, group_account_code ASC, local_account_code ASC
    """

    owns_conn = conn is None
    active_conn = open_readonly_connection(db_path) if owns_conn else conn
    try:
        rows = active_conn.execute(query, params).fetchall()
    finally:
        if owns_conn:
            active_conn.close()

    return [
        {
            "entity_id": r[0],
            "period_id": r[1],
            "period_date": r[2].isoformat() if hasattr(r[2], "isoformat") else str(r[2]),
            "local_account_code": r[3],
            "group_account_code": r[4],
            "statement_category": r[5],
            "basis_type": r[6],
            "comparator_status": r[7],
            "amount_decimal": quantize_money(r[8]),
            "currency_code": r[9],
            "counterparty_entity_id": r[10],
            "is_provisional": bool(r[11]),
            "source_row_count": int(r[12]),
        }
        for r in rows
    ]


def fetch_entity_mom_yoy(
    db_path: str | Path,
    entity_id: str,
    group_account_codes: Sequence[str] | None = None,
) -> list[dict[str, Any]]:
    """Membaca komparasi MoM, YoY, dan rolling 12 bulan dari view baca saja DuckDB."""
    clauses = ["entity_id = ?"]
    params: list[Any] = [entity_id]
    if group_account_codes:
        placeholders = ", ".join(["?"] * len(group_account_codes))
        clauses.append(f"group_account_code IN ({placeholders})")
        params.extend(group_account_codes)

    query = f"""
        SELECT
            entity_id,
            period_id,
            period_date,
            group_account_code,
            statement_category,
            actual_amount,
            has_provisional,
            prev_month_amount,
            mom_delta,
            mom_pct,
            prev_year_amount,
            yoy_delta,
            yoy_pct,
            rolling_12m_sum,
            rolling_12m_months_count
        FROM vw_entity_monthly_mom_yoy
        WHERE {' AND '.join(clauses)}
        ORDER BY period_date ASC, group_account_code ASC
    """

    conn = open_readonly_connection(db_path)
    try:
        rows = conn.execute(query, params).fetchall()
    finally:
        conn.close()

    results: list[dict[str, Any]] = []
    for r in rows:
        results.append(
            {
                "entity_id": r[0],
                "period_id": r[1],
                "period_date": r[2].isoformat() if hasattr(r[2], "isoformat") else str(r[2]),
                "group_account_code": r[3],
                "statement_category": r[4],
                "actual_amount": quantize_money(r[5]),
                "has_provisional": bool(r[6]),
                "prev_month_amount": quantize_money(r[7]) if r[7] is not None else None,
                "mom_delta": quantize_money(r[8]) if r[8] is not None else None,
                "mom_pct": to_decimal(r[9], "mom_pct") if r[9] is not None else None,
                "prev_year_amount": quantize_money(r[10]) if r[10] is not None else None,
                "yoy_delta": quantize_money(r[11]) if r[11] is not None else None,
                "yoy_pct": to_decimal(r[12], "yoy_pct") if r[12] is not None else None,
                "rolling_12m_sum": quantize_money(r[13]) if r[13] is not None else None,
                "rolling_12m_months_count": int(r[14]),
            }
        )
    return results


def fetch_entity_cash_runway(
    db_path: str | Path,
    entity_id: str,
    period_id: str | None = None,
    *,
    conn: Any = None,
) -> list[dict[str, Any]]:
    """Membaca riwayat kas mingguan dan indikator runway satu entitas secara baca saja."""
    clauses = ["entity_id = ?"]
    params: list[Any] = [entity_id]
    if period_id is not None:
        clauses.append("period_id = ?")
        params.append(period_id)

    query = f"""
        SELECT
            entity_id,
            week_start_date,
            period_id,
            data_status,
            opening_balance,
            cash_in,
            cash_out,
            net_cash,
            closing_balance,
            peak_daily_burn,
            runway_days
        FROM fact_cash_weekly
        WHERE {' AND '.join(clauses)}
        ORDER BY week_start_date ASC, data_status ASC
    """

    owns_conn = conn is None
    active_conn = open_readonly_connection(db_path) if owns_conn else conn
    try:
        rows = active_conn.execute(query, params).fetchall()
    finally:
        if owns_conn:
            active_conn.close()

    return [
        {
            "entity_id": r[0],
            "week_start_date": r[1].isoformat() if hasattr(r[1], "isoformat") else str(r[1]),
            "period_id": r[2],
            "data_status": r[3],
            "opening_balance": quantize_money(r[4]),
            "cash_in": quantize_money(r[5]),
            "cash_out": quantize_money(r[6]),
            "net_cash": quantize_money(r[7]),
            "closing_balance": quantize_money(r[8]),
            "peak_daily_burn": quantize_money(r[9]),
            "runway_days": quantize_money(r[10]),
        }
        for r in rows
    ]
