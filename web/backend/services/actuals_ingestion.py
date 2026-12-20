"""Layanan sumber data aktual, parser CSV/XLSX, pemetaan COA, dan kerangka konektor ERP."""

from __future__ import annotations

import base64
import calendar
import csv
import hashlib
import io
import json
import os
import re
import uuid
import xml.etree.ElementTree as ET
import zipfile
from abc import ABC, abstractmethod
from datetime import date
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from pathlib import Path
from typing import Any

import duckdb
import httpx

from engine import format_money
from web.backend.services.common import (
    PERIOD_RE,
    load_entity_profiles,
    load_group_rules,
    pack,
    resolve_entity_dir,
)
from web.backend.services.duckdb_snapshot import invalidate_file_sha256_cache
from web.backend.services.live_connectors import (
    GoogleSheetsLiveConnector,
    LocalFolderSyncConnector,
    extract_google_spreadsheet_id,
    get_live_source_credential_status,
    save_live_source_credential,
    validate_local_sync_path,
)

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_XLSX_XML_BYTES = 12 * 1024 * 1024
MAX_UPLOAD_ROWS = 25_000

SECRET_KEY_FRAGMENTS = ("token", "secret", "password", "passwd", "api_key", "apikey", "authorization", "credential")

ALLOWED_GROUP_CODES: dict[str, tuple[str, str, str]] = {
    "GRP-1100": ("Kas dan Setara Kas", "neraca", "debit"),
    "GRP-1120": ("Piutang Usaha Pihak Ketiga", "neraca", "debit"),
    "GRP-1130": ("Persediaan dan Aset Lancar Lainnya", "neraca", "debit"),
    "GRP-1200": ("Aset Tetap Neto", "neraca", "debit"),
    "GRP-1290": ("Piutang Antar-Unit", "neraca", "debit"),
    "GRP-2110": ("Utang Usaha Pihak Ketiga", "neraca", "credit"),
    "GRP-2120": ("Utang Pajak", "neraca", "credit"),
    "GRP-2190": ("Utang Antar-Unit", "neraca", "credit"),
    "GRP-2200": ("Liabilitas Jangka Panjang", "neraca", "credit"),
    "GRP-3100": ("Modal Disetor", "neraca", "credit"),
    "GRP-3200": ("Saldo Laba Ditahan", "neraca", "credit"),
    "GRP-3300": ("Laba Periode Berjalan", "neraca", "credit"),
    "GRP-4100": ("Pendapatan Usaha Pihak Ketiga", "laba_rugi", "credit"),
    "GRP-4900": ("Pendapatan Antar-Unit", "laba_rugi", "credit"),
    "GRP-5100": ("Beban Pokok Pendapatan", "laba_rugi", "debit"),
    "GRP-5900": ("Beban Pokok Antar-Unit", "laba_rugi", "debit"),
    "GRP-6100": ("Beban Operasional Gaji dan Umum", "laba_rugi", "debit"),
    "GRP-6200": ("Beban Sewa dan Utilitas", "laba_rugi", "debit"),
    "GRP-6300": ("Beban Penyusutan dan Amortisasi", "laba_rugi", "debit"),
    "GRP-6400": ("Beban Operasional Lainnya", "laba_rugi", "debit"),
    "GRP-6900": ("Beban Operasional Antar-Unit", "laba_rugi", "debit"),
    "GRP-7100": ("Estimasi PPh Badan", "pajak", "debit"),
}

HEADER_ALIASES: dict[str, tuple[str, ...]] = {
    "period_id": ("period_id", "periode", "period", "bulan", "month", "tanggal", "date"),
    "local_account_code": (
        "local_account_code",
        "kode_akun",
        "no_akun",
        "no._akun",
        "nomor_akun",
        "account_code",
        "account_no",
        "account_number",
        "kode",
    ),
    "local_account_name": ("local_account_name", "nama_akun", "account_name", "akun", "deskripsi", "description"),
    "amount": ("amount", "amount_decimal", "nilai", "saldo", "saldo_akhir", "ending_balance", "balance", "jumlah"),
    "debit": ("debit", "debet"),
    "credit": ("credit", "kredit"),
    "counterparty_entity_id": ("counterparty_entity_id", "counterparty", "lawan_transaksi"),
    "branch_code": ("branch_code", "kode_cabang", "cabang", "outlet", "department", "dept"),
}


def _sanitize_metadata(raw: dict[str, Any] | None) -> dict[str, Any]:
    if not isinstance(raw, dict):
        return {}
    clean: dict[str, Any] = {}
    for key, val in raw.items():
        k = str(key).strip()
        if not k or any(frag in k.lower() for frag in SECRET_KEY_FRAGMENTS):
            continue
        if isinstance(val, (str, int, float, bool)) or val is None:
            clean[k] = val
        elif isinstance(val, list):
            clean[k] = [item for item in val[:50] if isinstance(item, (str, int, float, bool))]
    return clean


def _normalize_header(raw: str) -> str:
    cleaned = re.sub(r"\s+", "_", raw.strip().lower())
    return cleaned.strip("_")


def _detect_column_map(headers: list[str]) -> dict[str, int]:
    norm = [_normalize_header(h) for h in headers]
    mapping: dict[str, int] = {}
    for canonical, aliases in HEADER_ALIASES.items():
        for idx, name in enumerate(norm):
            if name in aliases and canonical not in mapping:
                mapping[canonical] = idx
                break
    return mapping


def _parse_period(raw: str | None, default_period: str | None) -> str | None:
    text = (raw or "").strip()
    if not text:
        return default_period
    if PERIOD_RE.fullmatch(text):
        return text
    iso_date = re.fullmatch(r"([1-9]\d{3})[-/](0[1-9]|1[0-2])[-/](0[1-9]|[12]\d|3[01])", text)
    if iso_date:
        return f"{iso_date.group(1)}-{iso_date.group(2)}"
    dmy = re.fullmatch(r"(0?[1-9]|[12]\d|3[01])[-/](0?[1-9]|1[0-2])[-/]([1-9]\d{3})", text)
    if dmy:
        return f"{dmy.group(3)}-{int(dmy.group(2)):02d}"
    ym_slash = re.fullmatch(r"([1-9]\d{3})/(0?[1-9]|1[0-2])", text)
    if ym_slash:
        return f"{ym_slash.group(1)}-{int(ym_slash.group(2)):02d}"
    return None


def _parse_decimal(raw: Any) -> Decimal | None:
    if raw is None:
        return None
    if isinstance(raw, Decimal):
        return raw.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) if raw.is_finite() else None
    text = str(raw).strip()
    if not text or text in ("-", "n.a.", "N/A"):
        return None
    negative = False
    if text.startswith("(") and text.endswith(")"):
        negative = True
        text = text[1:-1].strip()
    text = re.sub(r"(?i)^rp\.?\s*", "", text).replace(" ", "")
    if "," in text and "." in text:
        if text.rfind(",") > text.rfind("."):
            text = text.replace(".", "").replace(",", ".")
        else:
            text = text.replace(",", "")
    elif "," in text:
        parts = text.split(",")
        if len(parts) == 2 and len(parts[1]) <= 2:
            text = text.replace(",", ".")
        else:
            text = text.replace(",", "")
    elif "." in text:
        parts = text.split(".")
        if len(parts) > 2 or (len(parts) == 2 and len(parts[1]) == 3 and len(parts[0].lstrip("-")) >= 1):
            text = text.replace(".", "")
    try:
        val = Decimal(text)
    except InvalidOperation:
        return None
    if not val.is_finite():
        return None
    if negative:
        val = -abs(val)
    return val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _suggest_group_code(local_code: str, local_name: str) -> str:
    code = local_code.strip().upper()
    name = local_name.strip().lower()
    if code in ALLOWED_GROUP_CODES:
        return code
    if any(k in name for k in ("kas", "bank", "cash")) or code.startswith(("1-10", "110", "111")):
        return "GRP-1100"
    if any(k in name for k in ("piutang", "receivable")) or code.startswith(("1-12", "112")):
        return "GRP-1120"
    if any(k in name for k in ("persediaan", "inventory")) or code.startswith(("1-13", "113")):
        return "GRP-1130"
    if any(k in name for k in ("aset tetap", "fixed asset", "peralatan")) or code.startswith(("1-2", "12")):
        return "GRP-1200"
    if any(k in name for k in ("utang pajak", "tax payable")) or code.startswith(("2-12", "212")):
        return "GRP-2120"
    if any(k in name for k in ("utang usaha", "payable")) or code.startswith(("2-1", "21")):
        return "GRP-2110"
    if any(k in name for k in ("jangka panjang", "long term")) or code.startswith(("2-2", "22")):
        return "GRP-2200"
    if any(k in name for k in ("modal", "ekuitas", "equity")) or code.startswith(("3-", "31")):
        return "GRP-3100"
    if any(k in name for k in ("pendapatan", "penjualan", "revenue", "sales")) or code.startswith(("4-", "40", "41")):
        return "GRP-4100"
    if any(k in name for k in ("hpp", "beban pokok", "cogs", "cost of")) or code.startswith(("5-", "50", "51")):
        return "GRP-5100"
    if any(k in name for k in ("pajak", "pph", "tax")) or code.startswith(("7-", "71")):
        return "GRP-7100"
    if any(k in name for k in ("sewa", "listrik", "utilitas")) or code.startswith(("6-2", "62")):
        return "GRP-6200"
    if any(k in name for k in ("penyusutan", "amortisasi", "depreciation")) or code.startswith(("6-3", "63")):
        return "GRP-6300"
    return "GRP-6100"


def _parse_csv_bytes(raw_bytes: bytes) -> list[list[str]]:
    text = raw_bytes.decode("utf-8-sig", errors="replace")
    lines = [line for line in text.splitlines() if line.strip()]
    if not lines:
        return []
    sample = "\n".join(lines[:10])
    delimiter = ";" if sample.count(";") > sample.count(",") else ","
    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    rows: list[list[str]] = []
    for row in reader:
        if any(cell.strip() for cell in row):
            rows.append([cell.strip() for cell in row])
        if len(rows) > MAX_UPLOAD_ROWS + 1:
            raise ValueError(f"Jumlah baris berkas melebihi batas maksimum {MAX_UPLOAD_ROWS} baris.")
    return rows


def _parse_xlsx_bytes(raw_bytes: bytes) -> list[list[str]]:
    try:
        import openpyxl  # type: ignore[import-untyped]
    except ImportError:
        openpyxl = None

    if openpyxl is not None:
        try:
            wb = openpyxl.load_workbook(io.BytesIO(raw_bytes), read_only=True, data_only=True)
        except (KeyError, zipfile.BadZipFile):
            wb = None
        if wb is not None:
            try:
                sheet = wb.active
                rows: list[list[str]] = []
                for r in sheet.iter_rows(values_only=True):
                    vals = ["" if c is None else str(c).strip() for c in r]
                    if any(vals):
                        rows.append(vals)
                    if len(rows) > MAX_UPLOAD_ROWS + 1:
                        raise ValueError(f"Jumlah baris berkas melebihi batas maksimum {MAX_UPLOAD_ROWS} baris.")
                return rows
            finally:
                wb.close()

    # Fallback ringan berbasis pustaka standar Python (zipfile + ElementTree) dengan batas keamanan XML.
    ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
        total_uncompressed = sum(info.file_size for info in zf.infolist())
        if total_uncompressed > MAX_XLSX_XML_BYTES:
            raise ValueError("Ukuran isi berkas XLSX melebihi batas keamanan.")
        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in zf.namelist():
            root_ss = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in root_ss.findall(f"{ns}si"):
                parts = [t.text or "" for t in si.iter(f"{ns}t")]
                shared_strings.append("".join(parts))

        sheet_name = next((n for n in sorted(zf.namelist()) if n.startswith("xl/worksheets/sheet") and n.endswith(".xml")), None)
        if not sheet_name:
            raise ValueError("Lembar kerja tidak ditemukan di dalam berkas XLSX.")

        root_sheet = ET.fromstring(zf.read(sheet_name))
        parsed_rows: list[list[str]] = []
        for row_el in root_sheet.iter(f"{ns}row"):
            cells: list[str] = []
            for cell_el in row_el.findall(f"{ns}c"):
                ctype = cell_el.attrib.get("t", "")
                val_el = cell_el.find(f"{ns}v")
                inline_el = cell_el.find(f"{ns}is")
                if ctype == "s" and val_el is not None and val_el.text is not None:
                    idx = int(val_el.text)
                    cells.append(shared_strings[idx].strip() if 0 <= idx < len(shared_strings) else "")
                elif ctype == "inlineStr" and inline_el is not None:
                    cells.append("".join(t.text or "" for t in inline_el.iter(f"{ns}t")).strip())
                elif val_el is not None and val_el.text is not None:
                    cells.append(val_el.text.strip())
                else:
                    cells.append("")
            if any(cells):
                parsed_rows.append(cells)
            if len(parsed_rows) > MAX_UPLOAD_ROWS + 1:
                raise ValueError(f"Jumlah baris berkas melebihi batas maksimum {MAX_UPLOAD_ROWS} baris.")
        return parsed_rows


def _load_coa_lookup(conn: Any, root: Path, company_id: str, entity_id: str) -> dict[str, dict[str, Any]]:
    lookup: dict[str, dict[str, Any]] = {}
    coa_path = resolve_entity_dir(root, entity_id) / "group_coa_map.json"
    if coa_path.is_file():
        doc = json.loads(coa_path.read_text(encoding="utf-8-sig"))
        for item in doc.get("mappings", []):
            code = str(item["local_account_code"]).strip()
            lookup[code.upper()] = {
                "local_account_code": code,
                "local_account_name": item.get("local_account_name", ""),
                "group_account_code": item["group_account_code"],
                "group_account_name": item.get("group_account_name", item["group_account_code"]),
                "statement_category": item["statement_category"],
                "normal_sign": item["normal_sign"],
                "source": "base_config",
            }
    rows = conn.execute(
        """
        SELECT local_account_code, local_account_name, group_account_code, statement_category, normal_sign
        FROM coa_mapping_overrides
        WHERE company_id = %s AND entity_id = %s
        ORDER BY local_account_code
        """,
        (company_id, entity_id),
    ).fetchall()
    for row in rows:
        code = str(row["local_account_code"]).strip()
        gcode = str(row["group_account_code"]).strip()
        gname = ALLOWED_GROUP_CODES.get(gcode, (gcode, row["statement_category"], row["normal_sign"]))[0]
        lookup[code.upper()] = {
            "local_account_code": code,
            "local_account_name": row["local_account_name"] or code,
            "group_account_code": gcode,
            "group_account_name": gname,
            "statement_category": row["statement_category"],
            "normal_sign": row["normal_sign"],
            "source": "override",
        }
    return lookup


def resolve_branch_entity_map(conn: Any | None, root: Path, company_id: str) -> dict[str, str]:
    """Memetakan kode cabang ERP (dan entity_id) ke entity_id kanonik perusahaan."""
    mapping: dict[str, str] = {}
    profiles = load_entity_profiles(root, company_id)
    for eid, prof in profiles.items():
        mapping[eid.upper()] = eid
        bcode = str(prof.get("erp_branch_code") or "").strip().upper()
        if bcode:
            mapping[bcode] = eid
    if conn is not None:
        rows = conn.execute(
            """
            SELECT entity_id, erp_branch_code
            FROM entity_registry
            WHERE company_id = %s AND is_active = TRUE
            """,
            (company_id,),
        ).fetchall()
        for r in rows:
            eid = str(r["entity_id"]).strip()
            mapping[eid.upper()] = eid
            bcode = str(r.get("erp_branch_code") or "").strip().upper()
            if bcode:
                mapping[bcode] = eid
    return mapping


def _evaluate_normalized_rows(
    raw_records: list[dict[str, Any]],
    coa_lookup: dict[str, dict[str, Any]],
    default_period: str | None,
    *,
    default_entity_id: str | None = None,
    branch_map: dict[str, str] | None = None,
    allowed_entity_ids: set[str] | None = None,
) -> dict[str, Any]:
    valid_rows: list[dict[str, Any]] = []
    unmapped_rows: list[dict[str, Any]] = []
    error_rows: list[dict[str, Any]] = []
    unmapped_accounts: dict[str, dict[str, Any]] = {}
    periods_seen: set[str] = set()
    target_entities_seen: set[str] = set()

    for idx, rec in enumerate(raw_records, start=1):
        code = str(rec.get("local_account_code", "")).strip()
        name = str(rec.get("local_account_name", "")).strip()
        period_id = _parse_period(rec.get("period_id"), default_period)
        counterparty = str(rec.get("counterparty_entity_id") or "EXTERNAL").strip() or "EXTERNAL"
        raw_branch = str(rec.get("branch_code") or "").strip()
        target_eid = default_entity_id
        if raw_branch:
            resolved = (branch_map or {}).get(raw_branch.upper())
            if not resolved:
                error_rows.append(
                    {
                        "row_no": idx,
                        "local_account_code": code,
                        "reason": f"Kode cabang '{raw_branch}' tidak terdaftar pada perusahaan ini.",
                    }
                )
                continue
            target_eid = resolved
        if allowed_entity_ids is not None and target_eid and target_eid not in allowed_entity_ids:
            error_rows.append(
                {
                    "row_no": idx,
                    "local_account_code": code,
                    "reason": f"Operator tidak memiliki izin untuk menulis data cabang '{target_eid}'.",
                }
            )
            continue

        amount = _parse_decimal(rec.get("amount"))
        if amount is None and (rec.get("debit") is not None or rec.get("credit") is not None):
            debit = _parse_decimal(rec.get("debit")) or Decimal("0.00")
            credit = _parse_decimal(rec.get("credit")) or Decimal("0.00")
            mapped_hint = coa_lookup.get(code.upper())
            sign = mapped_hint["normal_sign"] if mapped_hint else "debit"
            amount = (credit - debit) if sign == "credit" else (debit - credit)
            amount = amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        if not code:
            error_rows.append({"row_no": idx, "reason": "Kode akun lokal kosong.", "raw": rec})
            continue
        if not period_id:
            error_rows.append(
                {
                    "row_no": idx,
                    "local_account_code": code,
                    "reason": "Format periode harus YYYY-MM atau tanggal yang sah.",
                }
            )
            continue
        if amount is None:
            error_rows.append(
                {
                    "row_no": idx,
                    "local_account_code": code,
                    "period_id": period_id,
                    "reason": "Nilai saldo bukan angka desimal yang sah.",
                }
            )
            continue

        periods_seen.add(period_id)
        if target_eid:
            target_entities_seen.add(target_eid)
        mapped = coa_lookup.get(code.upper())
        if mapped is None and code.upper() in ALLOWED_GROUP_CODES:
            gname, cat, sign = ALLOWED_GROUP_CODES[code.upper()]
            mapped = {
                "local_account_code": code.upper(),
                "local_account_name": name or gname,
                "group_account_code": code.upper(),
                "group_account_name": gname,
                "statement_category": cat,
                "normal_sign": sign,
                "source": "group_direct",
            }

        if mapped is None:
            suggested = _suggest_group_code(code, name)
            gname, cat, sign = ALLOWED_GROUP_CODES.get(suggested, (suggested, "laba_rugi", "debit"))
            unmapped_rows.append(
                {
                    "row_no": idx,
                    "period_id": period_id,
                    "local_account_code": code,
                    "local_account_name": name,
                    "amount_decimal": format_money(amount),
                    "counterparty_entity_id": counterparty,
                    "target_entity_id": target_eid,
                    "branch_code": raw_branch or None,
                    "suggested_group_account_code": suggested,
                }
            )
            unmapped_accounts[code] = {
                "local_account_code": code,
                "local_account_name": name,
                "suggested_group_account_code": suggested,
                "suggested_group_account_name": gname,
                "suggested_statement_category": cat,
                "suggested_normal_sign": sign,
                "occurrences": int(unmapped_accounts.get(code, {}).get("occurrences", 0)) + 1,
            }
            continue

        valid_rows.append(
            {
                "row_no": idx,
                "period_id": period_id,
                "local_account_code": mapped["local_account_code"],
                "local_account_name": name or mapped["local_account_name"],
                "group_account_code": mapped["group_account_code"],
                "group_account_name": mapped["group_account_name"],
                "statement_category": mapped["statement_category"],
                "normal_sign": mapped["normal_sign"],
                "amount_decimal": format_money(amount),
                "counterparty_entity_id": counterparty,
                "target_entity_id": target_eid,
                "branch_code": raw_branch or None,
            }
        )

    return {
        "valid_rows": valid_rows,
        "unmapped_rows": unmapped_rows,
        "error_rows": error_rows,
        "unmapped_accounts": sorted(unmapped_accounts.values(), key=lambda x: x["local_account_code"]),
        "periods": sorted(periods_seen),
        "target_entities": sorted(target_entities_seen),
    }


class ActualsConnector(ABC):
    source_type: str

    @abstractmethod
    def check_connection(self) -> dict[str, Any]:
        """Memeriksa kesiapan koneksi sumber data aktual tanpa membocorkan rahasia."""

    @abstractmethod
    def fetch_coa(self) -> dict[str, Any]:
        """Menarik daftar bagan akun dari sumber data."""

    @abstractmethod
    def fetch_trial_balance(self, period_id: str) -> dict[str, Any]:
        """Menarik neraca saldo untuk satu periode YYYY-MM."""


class DummySeededConnector(ActualsConnector):
    source_type = "dummy_seeded"

    def __init__(self, db_path: Path, entity_id: str, member_ids: list[str] | None = None) -> None:
        self._db_path = db_path
        self._entity_id = entity_id
        self._members = member_ids or [entity_id]

    def check_connection(self) -> dict[str, Any]:
        with duckdb.connect(str(self._db_path), read_only=True) as conn:
            row = conn.execute(
                """
                SELECT COUNT(*), MIN(period_id), MAX(period_id), COUNT(DISTINCT local_account_code)
                FROM fact_ledger_monthly
                WHERE entity_id = ANY(?) AND basis_type = 'actual'
                """,
                [self._members],
            ).fetchone()
        return {
            "source_type": self.source_type,
            "connection_status": "active",
            "message": "Sumber data simulasi 2026 pada DuckDB lokal siap digunakan.",
            "actual_row_count": int(row[0] or 0),
            "min_period": row[1],
            "max_period": row[2],
            "mapped_accounts_count": int(row[3] or 0),
        }

    def fetch_coa(self) -> dict[str, Any]:
        with duckdb.connect(str(self._db_path), read_only=True) as conn:
            rows = conn.execute(
                """
                SELECT DISTINCT local_account_code, local_account_name, group_account_code, statement_category
                FROM dim_coa_map
                WHERE entity_id = ANY(?)
                ORDER BY 1
                """,
                [self._members],
            ).fetchall()
        return {
            "source_type": self.source_type,
            "connection_status": "active",
            "accounts": [
                {
                    "local_account_code": r[0],
                    "local_account_name": r[1],
                    "group_account_code": r[2],
                    "statement_category": r[3],
                }
                for r in rows
            ],
        }

    def fetch_trial_balance(self, period_id: str) -> dict[str, Any]:
        with duckdb.connect(str(self._db_path), read_only=True) as conn:
            rows = conn.execute(
                """
                SELECT local_account_code, group_account_code, SUM(amount_decimal)
                FROM fact_ledger_monthly
                WHERE entity_id = ANY(?) AND period_id = ? AND basis_type = 'actual'
                GROUP BY 1, 2
                ORDER BY 1
                """,
                [self._members, period_id],
            ).fetchall()
        return {
            "source_type": self.source_type,
            "connection_status": "active",
            "period_id": period_id,
            "rows": [
                {"period_id": period_id, "local_account_code": r[0], "group_account_code": r[1], "amount": format_money(r[2])}
                for r in rows
            ],
        }


class SpreadsheetUploadConnector(ActualsConnector):
    source_type = "spreadsheet_upload"

    def check_connection(self) -> dict[str, Any]:
        return {
            "source_type": self.source_type,
            "connection_status": "configured",
            "message": "Mode unggah berkas CSV/XLSX aktif. Mendukung format Spreadsheet, ekspor Accurate, dan Mekari Jurnal.",
            "supported_formats": ["spreadsheet", "accurate", "jurnal"],
        }

    def fetch_coa(self) -> dict[str, Any]:
        return {
            "source_type": self.source_type,
            "connection_status": "configured",
            "message": "Daftar akun diambil dari berkas unggahan dan peta COA entitas.",
            "accounts": [],
        }

    def fetch_trial_balance(self, period_id: str) -> dict[str, Any]:
        return {
            "source_type": self.source_type,
            "connection_status": "configured",
            "period_id": period_id,
            "message": "Gunakan endpoint upload-preview untuk mengunggah neraca saldo CSV/XLSX.",
            "rows": [],
        }

    def parse_file(
        self,
        *,
        filename: str,
        content_text: str | None,
        content_base64: str | None,
        source_format: str = "auto",
    ) -> tuple[str, list[dict[str, Any]], str]:
        if content_base64:
            try:
                raw_bytes = base64.b64decode(content_base64, validate=True)
            except ValueError as exc:
                raise ValueError("Isi content_base64 tidak sah.") from exc
        else:
            raw_bytes = (content_text or "").encode("utf-8")

        if not raw_bytes:
            raise ValueError("Berkas unggahan kosong.")
        if len(raw_bytes) > MAX_UPLOAD_BYTES:
            raise ValueError("Ukuran berkas melebihi batas maksimum 5 MB.")

        file_sha = hashlib.sha256(raw_bytes).hexdigest()
        lower_name = filename.lower()
        is_xlsx = lower_name.endswith(".xlsx") or raw_bytes[:2] == b"PK"
        matrix = _parse_xlsx_bytes(raw_bytes) if is_xlsx else _parse_csv_bytes(raw_bytes)
        if len(matrix) < 2:
            raise ValueError("Berkas harus memuat baris tajuk kolom dan minimal satu baris data.")

        col_map = _detect_column_map(matrix[0])
        if "local_account_code" not in col_map:
            raise ValueError("Kolom kode akun (kode_akun / local_account_code / No. Akun / Account Code) tidak ditemukan.")
        if "amount" not in col_map and not ("debit" in col_map or "credit" in col_map):
            raise ValueError("Kolom saldo (amount / saldo_akhir / ending_balance atau debit/kredit) tidak ditemukan.")

        detected_format = source_format
        if detected_format == "auto":
            hdr_join = " ".join(_normalize_header(h) for h in matrix[0])
            if "no._akun" in hdr_join or "saldo_akhir" in hdr_join:
                detected_format = "accurate"
            elif "ending_balance" in hdr_join or "account_code" in hdr_join:
                detected_format = "jurnal"
            else:
                detected_format = "spreadsheet"

        records: list[dict[str, Any]] = []
        for row in matrix[1:]:
            def cell(key: str, _row: list[str] = row) -> str | None:
                idx = col_map.get(key)
                if idx is None or idx >= len(_row):
                    return None
                return _row[idx]

            records.append(
                {
                    "period_id": cell("period_id"),
                    "local_account_code": cell("local_account_code") or "",
                    "local_account_name": cell("local_account_name") or "",
                    "amount": cell("amount"),
                    "debit": cell("debit"),
                    "credit": cell("credit"),
                    "counterparty_entity_id": cell("counterparty_entity_id") or "EXTERNAL",
                    "branch_code": (cell("branch_code") or "").strip() or None,
                }
            )
        return file_sha, records, detected_format


class _OAuthErpConnector(ActualsConnector):
    env_prefix: str
    required_vars: tuple[str, ...]
    default_api_base: str
    provider_label: str

    def __init__(
        self,
        http_client: httpx.Client | None = None,
        *,
        token_override: dict[str, Any] | None = None,
    ) -> None:
        self._http_client = http_client
        self._token_override = token_override

    def _resolved_access_token(self) -> str:
        if self._token_override:
            tok = str(self._token_override.get("access_token") or "").strip()
            if tok:
                return tok
        return os.getenv(f"{self.env_prefix}_ACCESS_TOKEN", "").strip()

    def _resolved_session_id(self) -> str:
        if self._token_override:
            sid = str(self._token_override.get("session_id") or "").strip()
            if sid:
                return sid
        return os.getenv(f"{self.env_prefix}_SESSION_ID", "").strip()

    def _missing_env(self) -> list[str]:
        if self._token_override and str(self._token_override.get("access_token") or "").strip():
            return []
        return [var for var in self.required_vars if not os.getenv(var, "").strip()]

    def _api_base(self) -> str:
        if self._token_override:
            override_base = str(self._token_override.get("api_base_url") or "").strip().rstrip("/")
            if override_base and not override_base.startswith("sandbox://"):
                return override_base
        return os.getenv(f"{self.env_prefix}_API_BASE", self.default_api_base).rstrip("/")

    def _headers(self) -> dict[str, str]:
        token = self._resolved_access_token()
        headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
        session_id = self._resolved_session_id()
        if session_id:
            headers["X-Session-ID"] = session_id
        return headers

    def _request_json(self, path: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        url = f"{self._api_base()}/{path.lstrip('/')}"
        if self._http_client is not None:
            resp = self._http_client.get(url, headers=self._headers(), params=params, timeout=15.0)
        else:
            with httpx.Client(timeout=15.0) as client:
                resp = client.get(url, headers=self._headers(), params=params)
        resp.raise_for_status()
        data = resp.json()
        return data if isinstance(data, dict) else {"data": data}

    def check_connection(self) -> dict[str, Any]:
        missing = self._missing_env()
        if missing:
            return {
                "source_type": self.source_type,
                "connection_status": "pending_oauth",
                "synced": False,
                "provider": self.provider_label,
                "required_env_vars": list(self.required_vars),
                "missing_env_vars": missing,
                "message": (
                    f"Kredensial OAuth {self.provider_label} belum dikonfigurasi pada variabel lingkungan server. "
                    "Atur kredensial OAuth terlebih dahulu atau gunakan unggah berkas CSV/XLSX."
                ),
            }
        try:
            self._request_json(self._health_endpoint())
        except httpx.HTTPError as exc:
            return {
                "source_type": self.source_type,
                "connection_status": "error",
                "synced": False,
                "provider": self.provider_label,
                "message": f"Koneksi ke API {self.provider_label} gagal: {type(exc).__name__}.",
            }
        return {
            "source_type": self.source_type,
            "connection_status": "active",
            "synced": True,
            "provider": self.provider_label,
            "message": f"Koneksi OAuth {self.provider_label} berhasil diverifikasi.",
        }

    @abstractmethod
    def _health_endpoint(self) -> str:
        """Path uji koneksi ringan API ERP."""

    @abstractmethod
    def _coa_endpoint(self) -> str:
        """Path pengambilan bagan akun API ERP."""

    @abstractmethod
    def _trial_balance_endpoint(self) -> str:
        """Path pengambilan neraca saldo API ERP."""

    @abstractmethod
    def _normalize_erp_rows(self, payload: dict[str, Any], period_id: str) -> list[dict[str, Any]]:
        """Menormalisasi respons JSON neraca saldo ERP ke format baris standar."""

    def fetch_coa(self) -> dict[str, Any]:
        missing = self._missing_env()
        if missing:
            return {
                "source_type": self.source_type,
                "connection_status": "pending_oauth",
                "synced": False,
                "required_env_vars": list(self.required_vars),
                "missing_env_vars": missing,
                "accounts": [],
                "message": f"OAuth {self.provider_label} belum aktif. Bagan akun belum dapat ditarik.",
            }
        try:
            payload = self._request_json(self._coa_endpoint())
        except httpx.HTTPError as exc:
            return {
                "source_type": self.source_type,
                "connection_status": "error",
                "synced": False,
                "accounts": [],
                "message": f"Gagal menarik bagan akun {self.provider_label}: {type(exc).__name__}.",
            }
        raw_items = payload.get("d") or payload.get("accounts") or payload.get("data") or []
        accounts = [
            {
                "local_account_code": str(item.get("no") or item.get("number") or item.get("code") or "").strip(),
                "local_account_name": str(item.get("name") or item.get("account_name") or "").strip(),
            }
            for item in raw_items
            if isinstance(item, dict)
        ]
        return {
            "source_type": self.source_type,
            "connection_status": "active",
            "synced": True,
            "accounts": [a for a in accounts if a["local_account_code"]],
            "message": f"Berhasil menarik {len(accounts)} akun dari {self.provider_label}.",
        }

    def fetch_trial_balance(self, period_id: str) -> dict[str, Any]:
        missing = self._missing_env()
        if missing:
            return {
                "source_type": self.source_type,
                "connection_status": "pending_oauth",
                "synced": False,
                "period_id": period_id,
                "required_env_vars": list(self.required_vars),
                "missing_env_vars": missing,
                "rows": [],
                "message": (
                    f"OAuth {self.provider_label} belum dikonfigurasi. "
                    "Tidak ada data palsu yang dihasilkan; atur variabel lingkungan OAuth untuk menarik neraca saldo."
                ),
            }
        year, month = int(period_id[:4]), int(period_id[5:7])
        last_day = calendar.monthrange(year, month)[1]
        params = {
            "fromDate": f"01/{month:02d}/{year}",
            "toDate": f"{last_day:02d}/{month:02d}/{year}",
            "start_date": f"{year}-{month:02d}-01",
            "end_date": f"{year}-{month:02d}-{last_day:02d}",
        }
        try:
            payload = self._request_json(self._trial_balance_endpoint(), params=params)
        except httpx.HTTPError as exc:
            return {
                "source_type": self.source_type,
                "connection_status": "error",
                "synced": False,
                "period_id": period_id,
                "rows": [],
                "message": f"Penarikan neraca saldo {self.provider_label} gagal: {type(exc).__name__}.",
            }
        rows = self._normalize_erp_rows(payload, period_id)
        return {
            "source_type": self.source_type,
            "connection_status": "active",
            "synced": True,
            "period_id": period_id,
            "rows": rows,
            "message": f"Berhasil menarik {len(rows)} baris neraca saldo periode {period_id} dari {self.provider_label}.",
        }


class AccurateOnlineConnector(_OAuthErpConnector):
    source_type = "accurate_online"
    env_prefix = "VERIFAT_ACCURATE"
    required_vars = ("VERIFAT_ACCURATE_CLIENT_ID", "VERIFAT_ACCURATE_CLIENT_SECRET", "VERIFAT_ACCURATE_ACCESS_TOKEN")
    default_api_base = "https://zeus.accurate.id/accurate/api"
    provider_label = "Accurate Online"

    def _health_endpoint(self) -> str:
        return "db-info.do"

    def _coa_endpoint(self) -> str:
        return "glaccount/list.do"

    def _trial_balance_endpoint(self) -> str:
        return "glaccount/trial-balance.do"

    def _normalize_erp_rows(self, payload: dict[str, Any], period_id: str) -> list[dict[str, Any]]:
        items = payload.get("d") or payload.get("rows") or payload.get("data") or []
        out: list[dict[str, Any]] = []
        for item in items:
            if not isinstance(item, dict):
                continue
            out.append(
                {
                    "period_id": period_id,
                    "local_account_code": str(item.get("no") or item.get("accountNo") or item.get("code") or "").strip(),
                    "local_account_name": str(item.get("name") or item.get("accountName") or "").strip(),
                    "amount": item.get("balance") if item.get("balance") is not None else item.get("endingBalance"),
                    "debit": item.get("debit"),
                    "credit": item.get("credit"),
                    "counterparty_entity_id": "EXTERNAL",
                }
            )
        return out


class MekariJurnalConnector(_OAuthErpConnector):
    source_type = "mekari_jurnal"
    env_prefix = "VERIFAT_JURNAL"
    required_vars = ("VERIFAT_JURNAL_CLIENT_ID", "VERIFAT_JURNAL_CLIENT_SECRET", "VERIFAT_JURNAL_ACCESS_TOKEN")
    default_api_base = "https://api.jurnal.id/core/api/v1"
    provider_label = "Mekari Jurnal"

    def _health_endpoint(self) -> str:
        return "company"

    def _coa_endpoint(self) -> str:
        return "accounts"

    def _trial_balance_endpoint(self) -> str:
        return "reports/trial_balance"

    def _normalize_erp_rows(self, payload: dict[str, Any], period_id: str) -> list[dict[str, Any]]:
        items = payload.get("accounts") or payload.get("trial_balance") or payload.get("data") or []
        out: list[dict[str, Any]] = []
        for item in items:
            if not isinstance(item, dict):
                continue
            out.append(
                {
                    "period_id": period_id,
                    "local_account_code": str(item.get("number") or item.get("account_code") or item.get("code") or "").strip(),
                    "local_account_name": str(item.get("name") or item.get("account_name") or "").strip(),
                    "amount": item.get("ending_balance") if item.get("ending_balance") is not None else item.get("balance"),
                    "debit": item.get("debit"),
                    "credit": item.get("credit"),
                    "counterparty_entity_id": "EXTERNAL",
                }
            )
        return out


def get_source_status(
    conn: Any,
    root: Path,
    db_path: Path,
    company_id: str,
    entity_id: str,
) -> dict[str, Any]:
    is_group = entity_id == company_id
    members = (
        list(load_group_rules(root).get("group_scope_entity_ids", []))
        if is_group
        else [entity_id]
    )
    if is_group and not members:
        members = sorted(load_entity_profiles(root, company_id))

    row = conn.execute(
        """
        SELECT id, source_type, connection_status, profile_name, metadata_json, last_sync_at, updated_by, updated_at
        FROM actuals_data_sources
        WHERE company_id = %s AND entity_id = %s
        """,
        (company_id, entity_id),
    ).fetchone()

    active_type = row["source_type"] if row else "dummy_seeded"
    profile_name = row["profile_name"] if row else "Data Simulasi 2026"
    metadata = (
        (row["metadata_json"] if isinstance(row["metadata_json"], dict) else json.loads(row["metadata_json"]))
        if row
        else {}
    )
    last_sync_at = (
        row["last_sync_at"].isoformat() if (row and row["last_sync_at"] and hasattr(row["last_sync_at"], "isoformat")) else None
    )

    from web.backend.services.erp_oauth import get_decrypted_oauth_token

    dummy_info = DummySeededConnector(db_path, entity_id, members).check_connection()
    acc_tok = None if is_group else get_decrypted_oauth_token(conn, company_id=company_id, entity_id=entity_id, provider="accurate_online")
    jur_tok = None if is_group else get_decrypted_oauth_token(conn, company_id=company_id, entity_id=entity_id, provider="mekari_jurnal")
    if acc_tok and acc_tok.get("mode") == "live" and acc_tok.get("access_token"):
        accurate_info = {
            "source_type": "accurate_online",
            "connection_status": "active",
            "synced": True,
            "provider": "Accurate Online",
            "mode": "live",
            "message": "Koneksi OAuth 2.0 produksi Accurate Online aktif dari penyimpanan terenkripsi.",
        }
    else:
        accurate_info = AccurateOnlineConnector().check_connection()
    if jur_tok and jur_tok.get("mode") == "live" and jur_tok.get("access_token"):
        jurnal_info = {
            "source_type": "mekari_jurnal",
            "connection_status": "active",
            "synced": True,
            "provider": "Mekari Jurnal",
            "mode": "live",
            "message": "Koneksi OAuth 2.0 produksi Mekari Jurnal aktif dari penyimpanan terenkripsi.",
        }
    else:
        jurnal_info = MekariJurnalConnector().check_connection()
    gsheets_info = GoogleSheetsLiveConnector().check_connection(
        conn,
        company_id=company_id,
        entity_id=entity_id,
        metadata=metadata if active_type == "google_sheets_live" else {},
    )
    local_folder_info = LocalFolderSyncConnector().check_connection(
        root,
        metadata=metadata if active_type == "local_folder_sync" else {},
    )
    live_cred_status = (
        {"has_credentials": False, "client_email": None, "source": "none"}
        if is_group
        else get_live_source_credential_status(conn, company_id=company_id, entity_id=entity_id)
    )

    if row:
        conn_status = row["connection_status"]
        if (
            active_type == "accurate_online"
            and accurate_info["connection_status"] == "pending_oauth"
            or active_type == "mekari_jurnal"
            and jurnal_info["connection_status"] == "pending_oauth"
            or active_type == "google_sheets_live"
            and gsheets_info["connection_status"] == "pending_oauth"
        ):
            conn_status = "pending_oauth"
    else:
        conn_status = "active"

    coa_lookup = {} if is_group else _load_coa_lookup(conn, root, company_id, entity_id)
    coa_mappings = sorted(coa_lookup.values(), key=lambda x: x["local_account_code"])

    batches = conn.execute(
        """
        SELECT id, source_type, source_format, filename, source_sha256,
               valid_row_count, unmapped_row_count, error_row_count,
               status, duckdb_ingestion_run_id, created_by, created_at, committed_by, committed_at
        FROM actuals_import_batches
        WHERE company_id = %s AND entity_id = %s
        ORDER BY created_at DESC
        LIMIT 15
        """,
        (company_id, entity_id),
    ).fetchall()

    recent_batches = [
        {
            "id": b["id"],
            "source_type": b["source_type"],
            "source_format": b["source_format"],
            "filename": b["filename"],
            "source_sha256": b["source_sha256"],
            "valid_row_count": int(b["valid_row_count"]),
            "unmapped_row_count": int(b["unmapped_row_count"]),
            "error_row_count": int(b["error_row_count"]),
            "status": b["status"],
            "duckdb_ingestion_run_id": b["duckdb_ingestion_run_id"],
            "created_by": b["created_by"],
            "created_at": b["created_at"].isoformat() if hasattr(b["created_at"], "isoformat") else str(b["created_at"]),
            "committed_by": b["committed_by"],
            "committed_at": b["committed_at"].isoformat()
            if b["committed_at"] and hasattr(b["committed_at"], "isoformat")
            else None,
        }
        for b in batches
    ]

    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "is_group": is_group,
        "active_source": {
            "source_type": active_type,
            "connection_status": conn_status,
            "profile_name": profile_name,
            "metadata": _sanitize_metadata(metadata),
            "last_sync_at": last_sync_at,
            "mapped_accounts_count": len(coa_mappings) if not is_group else dummy_info["mapped_accounts_count"],
            "live_credentials": live_cred_status,
        },
        "available_connectors": [
            dummy_info,
            SpreadsheetUploadConnector().check_connection(),
            gsheets_info,
            local_folder_info,
            accurate_info,
            jurnal_info,
        ],
        "coa_mappings": coa_mappings,
        "allowed_group_accounts": [
            {"code": code, "name": meta[0], "statement_category": meta[1], "normal_sign": meta[2]}
            for code, meta in sorted(ALLOWED_GROUP_CODES.items())
        ],
        "recent_batches": recent_batches,
    }


def update_source_mode(
    conn: Any,
    root: Path,
    db_path: Path,
    company_id: str,
    entity_id: str,
    payload: dict[str, Any],
    actor: str,
) -> dict[str, Any]:
    if entity_id == company_id:
        raise ValueError("Pengaturan sumber data aktual dan pemetaan COA dilakukan pada tingkat unit bisnis.")

    source_type = str(payload["source_type"])
    default_names = {
        "dummy_seeded": "Data Simulasi 2026",
        "spreadsheet_upload": "Unggah Spreadsheet / Ekspor ERP",
        "google_sheets_live": "Google Sheets Privat (Opsi 1)",
        "local_folder_sync": "Sinkronisasi Folder Lokal (Opsi 4)",
        "accurate_online": "Accurate Online (OAuth 2.0)",
        "mekari_jurnal": "Mekari Jurnal (OAuth 2.0)",
    }
    profile_name = str(payload.get("profile_name") or default_names[source_type]).strip()
    clean_meta = _sanitize_metadata(payload.get("metadata"))

    raw_sa_json = payload.get("service_account_json")
    if raw_sa_json and str(raw_sa_json).strip():
        save_live_source_credential(
            conn,
            company_id=company_id,
            entity_id=entity_id,
            source_type="google_sheets_live",
            service_account_json=str(raw_sa_json),
            actor=actor,
        )

    if source_type == "dummy_seeded":
        status = "active"
    elif source_type == "spreadsheet_upload":
        status = "configured"
    elif source_type == "google_sheets_live":
        raw_sheet = str(clean_meta.get("spreadsheet_url") or clean_meta.get("spreadsheet_id") or "").strip()
        if raw_sheet:
            clean_meta["spreadsheet_id"] = extract_google_spreadsheet_id(raw_sheet)
        clean_meta["sheet_range"] = str(clean_meta.get("sheet_range") or "KasHarian!A1:F500").strip() or "KasHarian!A1:F500"
        data_kind = str(clean_meta.get("data_kind") or "daily_cash").strip().lower()
        if data_kind not in ("daily_cash", "trial_balance"):
            raise ValueError("data_kind harus daily_cash atau trial_balance.")
        clean_meta["data_kind"] = data_kind
        status = GoogleSheetsLiveConnector().check_connection(
            conn, company_id=company_id, entity_id=entity_id, metadata=clean_meta
        )["connection_status"]
    elif source_type == "local_folder_sync":
        raw_folder = str(clean_meta.get("folder_path") or "").strip()
        if raw_folder:
            validated = validate_local_sync_path(raw_folder, root)
            clean_meta["folder_path"] = str(validated)
        data_kind = str(clean_meta.get("data_kind") or "daily_cash").strip().lower()
        if data_kind not in ("daily_cash", "trial_balance"):
            raise ValueError("data_kind harus daily_cash atau trial_balance.")
        clean_meta["data_kind"] = data_kind
        status = LocalFolderSyncConnector().check_connection(root, metadata=clean_meta)["connection_status"]
    elif source_type == "accurate_online":
        status = AccurateOnlineConnector().check_connection()["connection_status"]
    else:
        status = MekariJurnalConnector().check_connection()["connection_status"]

    for item in payload.get("coa_overrides") or []:
        conn.execute(
            """
            INSERT INTO coa_mapping_overrides (
                company_id, entity_id, local_account_code, local_account_name,
                group_account_code, statement_category, normal_sign, updated_by, updated_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, NOW())
            ON CONFLICT (company_id, entity_id, local_account_code)
            DO UPDATE SET
                local_account_name = EXCLUDED.local_account_name,
                group_account_code = EXCLUDED.group_account_code,
                statement_category = EXCLUDED.statement_category,
                normal_sign = EXCLUDED.normal_sign,
                updated_by = EXCLUDED.updated_by,
                updated_at = NOW()
            """,
            (
                company_id,
                entity_id,
                item["local_account_code"],
                item.get("local_account_name", ""),
                item["group_account_code"],
                item["statement_category"],
                item["normal_sign"],
                actor,
            ),
        )

    coa_count = len(_load_coa_lookup(conn, root, company_id, entity_id))
    clean_meta["mapped_accounts_count"] = coa_count

    conn.execute(
        """
        INSERT INTO actuals_data_sources (
            id, company_id, entity_id, source_type, connection_status,
            profile_name, metadata_json, updated_by, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, %s, NOW())
        ON CONFLICT (company_id, entity_id)
        DO UPDATE SET
            source_type = EXCLUDED.source_type,
            connection_status = EXCLUDED.connection_status,
            profile_name = EXCLUDED.profile_name,
            metadata_json = EXCLUDED.metadata_json,
            updated_by = EXCLUDED.updated_by,
            updated_at = NOW()
        """,
        (uuid.uuid4().hex, company_id, entity_id, source_type, status, profile_name, pack(clean_meta), actor),
    )
    return get_source_status(conn, root, db_path, company_id, entity_id)


def create_upload_preview(
    conn: Any,
    root: Path,
    company_id: str,
    entity_id: str,
    payload: dict[str, Any],
    actor: str,
    *,
    source_type: str = "spreadsheet_upload",
    allowed_entity_ids: set[str] | None = None,
) -> dict[str, Any]:
    if entity_id == company_id:
        raise ValueError("Unggah neraca saldo dilakukan pada tingkat unit bisnis.")

    connector = SpreadsheetUploadConnector()
    file_sha, records, detected_format = connector.parse_file(
        filename=payload["filename"],
        content_text=payload.get("content_text"),
        content_base64=payload.get("content_base64"),
        source_format=payload.get("source_format", "auto"),
    )
    coa_lookup = _load_coa_lookup(conn, root, company_id, entity_id)
    branch_map = resolve_branch_entity_map(conn, root, company_id)
    evaluated = _evaluate_normalized_rows(
        records,
        coa_lookup,
        payload.get("default_period_id"),
        default_entity_id=entity_id,
        branch_map=branch_map,
        allowed_entity_ids=allowed_entity_ids,
    )

    batch_id = uuid.uuid4().hex
    preview_payload = {
        "default_period_id": payload.get("default_period_id"),
        "raw_records": records,
        "periods": evaluated["periods"],
        "valid_rows": evaluated["valid_rows"],
        "unmapped_rows": evaluated["unmapped_rows"],
        "error_rows": evaluated["error_rows"],
        "unmapped_accounts": evaluated["unmapped_accounts"],
    }

    conn.execute(
        """
        INSERT INTO actuals_import_batches (
            id, company_id, entity_id, source_type, source_format, filename, source_sha256,
            valid_row_count, unmapped_row_count, error_row_count, status, preview_json, created_by
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'preview', %s::jsonb, %s)
        """,
        (
            batch_id,
            company_id,
            entity_id,
            source_type,
            detected_format,
            payload["filename"],
            file_sha,
            len(evaluated["valid_rows"]),
            len(evaluated["unmapped_rows"]),
            len(evaluated["error_rows"]),
            pack(preview_payload),
            actor,
        ),
    )

    return {
        "batch_id": batch_id,
        "status": "preview",
        "source_type": source_type,
        "source_format": detected_format,
        "filename": payload["filename"],
        "source_sha256": file_sha,
        "periods": evaluated["periods"],
        "valid_row_count": len(evaluated["valid_rows"]),
        "unmapped_row_count": len(evaluated["unmapped_rows"]),
        "error_row_count": len(evaluated["error_rows"]),
        "ready_to_commit": len(evaluated["valid_rows"]) > 0 and len(evaluated["unmapped_rows"]) == 0,
        "valid_preview": evaluated["valid_rows"][:50],
        "unmapped_accounts": evaluated["unmapped_accounts"],
        "error_rows": evaluated["error_rows"][:50],
    }


def _last_day_of_period(period_id: str) -> date:
    year, month = int(period_id[:4]), int(period_id[5:7])
    return date(year, month, calendar.monthrange(year, month)[1])


def commit_upload_batch(
    conn: Any,
    root: Path,
    db_path: Path,
    company_id: str,
    entity_id: str,
    batch_id: str,
    *,
    allow_partial: bool,
    actor: str,
    allowed_entity_ids: set[str] | None = None,
) -> dict[str, Any]:
    if entity_id == company_id:
        raise ValueError("Komitmen unggahan aktual dilakukan pada tingkat unit bisnis.")

    row = conn.execute(
        """
        SELECT id, source_type, source_format, filename, source_sha256, status, preview_json,
               duckdb_ingestion_run_id, committed_by, committed_at
        FROM actuals_import_batches
        WHERE id = %s AND company_id = %s AND entity_id = %s
        FOR UPDATE
        """,
        (batch_id, company_id, entity_id),
    ).fetchone()
    if row is None:
        raise LookupError("Batch unggahan tidak ditemukan.")

    if row["status"] == "committed":
        return {
            "batch_id": row["id"],
            "status": "committed",
            "duckdb_ingestion_run_id": row["duckdb_ingestion_run_id"],
            "committed_by": row["committed_by"],
            "committed_at": row["committed_at"].isoformat()
            if row["committed_at"] and hasattr(row["committed_at"], "isoformat")
            else None,
            "already_committed": True,
        }

    preview_doc = row["preview_json"] if isinstance(row["preview_json"], dict) else json.loads(row["preview_json"])
    coa_lookup = _load_coa_lookup(conn, root, company_id, entity_id)
    branch_map = resolve_branch_entity_map(conn, root, company_id)
    evaluated = _evaluate_normalized_rows(
        preview_doc.get("raw_records", []),
        coa_lookup,
        preview_doc.get("default_period_id"),
        default_entity_id=entity_id,
        branch_map=branch_map,
        allowed_entity_ids=allowed_entity_ids,
    )

    valid_rows = evaluated["valid_rows"]
    unmapped_rows = evaluated["unmapped_rows"]
    error_rows = evaluated["error_rows"]

    if unmapped_rows and not allow_partial:
        raise ValueError(
            f"Masih terdapat {len(unmapped_rows)} baris dengan akun belum terpetakan. "
            "Lengkapi pemetaan COA terlebih dahulu sebelum menyimpan ke buku aktual."
        )
    if error_rows and not allow_partial:
        raise ValueError(
            f"Terdapat {len(error_rows)} baris galat pada unggahan ({error_rows[0].get('reason', 'format tidak sah')})."
        )
    if not valid_rows:
        raise ValueError("Tidak ada baris valid untuk disimpan ke buku aktual.")

    # Gabungkan baris yang memiliki kunci primer sama (target_entity, period, local_account, counterparty).
    aggregated: dict[tuple[str, str, str, str], dict[str, Any]] = {}
    for item in valid_rows:
        target_eid = str(item.get("target_entity_id") or entity_id)
        key = (target_eid, item["period_id"], item["local_account_code"], item["counterparty_entity_id"])
        amt = Decimal(item["amount_decimal"])
        if key not in aggregated:
            aggregated[key] = {**item, "target_entity_id": target_eid, "amount_sum": amt, "count": 1}
        else:
            aggregated[key]["amount_sum"] += amt
            aggregated[key]["count"] += 1

    ingestion_run_id = f"actuals_{entity_id}_{batch_id[:12]}"
    duckdb_idem_key = f"actuals:{company_id}:{entity_id}:{batch_id}:{row['source_sha256'][:12]}"
    periods = sorted({k[1] for k in aggregated})
    latest_period = periods[-1]

    rows_to_write = [
        (
            item["target_entity_id"],
            item["period_id"],
            _last_day_of_period(item["period_id"]),
            item["local_account_code"],
            item["group_account_code"],
            item["statement_category"],
            "actual",
            "present",
            item["amount_sum"].quantize(Decimal("0.01"), rounding=ROUND_HALF_UP),
            "IDR",
            item["counterparty_entity_id"],
            False,
            item["count"],
            ingestion_run_id,
        )
        for item in aggregated.values()
    ]

    with duckdb.connect(str(db_path)) as dconn:
        dconn.execute("BEGIN TRANSACTION")
        try:
            dconn.execute(
                """
                INSERT INTO meta_ingestion_runs (
                    ingestion_run_id, idempotency_key, company_id, entity_id,
                    source_domain, period_id, source_uri, source_sha256,
                    pandera_status, row_count_loaded, row_count_quarantined, provisional_flag
                )
                VALUES (?, ?, ?, ?, 'source_book', ?, ?, ?, 'passed', ?, ?, FALSE)
                """,
                [
                    ingestion_run_id,
                    duckdb_idem_key,
                    company_id,
                    entity_id,
                    latest_period,
                    f"{row['source_type']}://{row['filename'] or batch_id}",
                    row["source_sha256"],
                    len(rows_to_write),
                    len(unmapped_rows) + len(error_rows),
                ],
            )
            for item in aggregated.values():
                target_eid = item["target_entity_id"]
                dconn.execute(
                    """
                    INSERT INTO dim_coa_map (
                        entity_id, local_account_code, local_account_name, group_account_code,
                        group_account_name, statement_category, normal_sign, aggregation_rule,
                        is_intercompany_eligible, effective_from, effective_to, config_sha256
                    )
                    SELECT ?, ?, ?, ?, ?, ?, ?, ?, FALSE, DATE '2026-01-01', NULL, ?
                    WHERE NOT EXISTS (
                        SELECT 1 FROM dim_coa_map
                        WHERE entity_id = ? AND local_account_code = ? AND effective_from = DATE '2026-01-01'
                    )
                    """,
                    [
                        target_eid,
                        item["local_account_code"],
                        item["local_account_name"],
                        item["group_account_code"],
                        item["group_account_name"],
                        item["statement_category"],
                        item["normal_sign"],
                        "ending_balance" if item["statement_category"] == "neraca" else "sum",
                        row["source_sha256"],
                        target_eid,
                        item["local_account_code"],
                    ],
                )
            for item in aggregated.values():
                target_eid = item["target_entity_id"]
                dconn.execute(
                    """
                    DELETE FROM fact_ledger_monthly
                    WHERE entity_id = ?
                      AND period_id = ?
                      AND local_account_code = ?
                      AND basis_type = 'actual'
                      AND counterparty_entity_id = ?
                    """,
                    [target_eid, item["period_id"], item["local_account_code"], item["counterparty_entity_id"]],
                )
            dconn.executemany(
                """
                INSERT INTO fact_ledger_monthly (
                    entity_id, period_id, period_date, local_account_code, group_account_code,
                    statement_category, basis_type, comparator_status, amount_decimal,
                    currency_code, counterparty_entity_id, is_provisional, source_row_count,
                    ingestion_run_id
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                rows_to_write,
            )
            dconn.execute("COMMIT")
            dconn.execute("CHECKPOINT")
        except Exception:
            dconn.execute("ROLLBACK")
            raise

    invalidate_file_sha256_cache(db_path)

    updated = conn.execute(
        """
        UPDATE actuals_import_batches
        SET status = 'committed',
            valid_row_count = %s,
            unmapped_row_count = %s,
            error_row_count = %s,
            duckdb_ingestion_run_id = %s,
            committed_by = %s,
            committed_at = NOW()
        WHERE id = %s
        RETURNING committed_at
        """,
        (len(valid_rows), len(unmapped_rows), len(error_rows), ingestion_run_id, actor, batch_id),
    ).fetchone()

    conn.execute(
        """
        INSERT INTO actuals_data_sources (
            id, company_id, entity_id, source_type, connection_status,
            profile_name, metadata_json, last_sync_at, updated_by, updated_at
        )
        VALUES (%s, %s, %s, %s, 'active', 'Unggah Spreadsheet / Ekspor ERP', %s::jsonb, NOW(), %s, NOW())
        ON CONFLICT (company_id, entity_id)
        DO UPDATE SET
            connection_status = 'active',
            last_sync_at = NOW(),
            updated_by = EXCLUDED.updated_by,
            updated_at = NOW()
        """,
        (
            uuid.uuid4().hex,
            company_id,
            entity_id,
            row["source_type"],
            pack({"last_batch_id": batch_id, "periods": periods}),
            actor,
        ),
    )

    committed_at = (
        updated["committed_at"].isoformat()
        if hasattr(updated["committed_at"], "isoformat")
        else str(updated["committed_at"])
    )
    return {
        "batch_id": batch_id,
        "status": "committed",
        "periods": periods,
        "rows_written": len(rows_to_write),
        "valid_row_count": len(valid_rows),
        "unmapped_row_count": len(unmapped_rows),
        "error_row_count": len(error_rows),
        "duckdb_ingestion_run_id": ingestion_run_id,
        "committed_by": actor,
        "committed_at": committed_at,
        "already_committed": False,
    }


def run_erp_sync(
    conn: Any,
    root: Path,
    company_id: str,
    entity_id: str,
    payload: dict[str, Any],
    actor: str,
    *,
    http_client: httpx.Client | None = None,
) -> dict[str, Any]:
    if entity_id == company_id:
        raise ValueError("Sinkronisasi ERP dilakukan pada tingkat unit bisnis.")

    source_type = payload.get("source_type")
    if not source_type:
        row = conn.execute(
            "SELECT source_type FROM actuals_data_sources WHERE company_id = %s AND entity_id = %s",
            (company_id, entity_id),
        ).fetchone()
        source_type = row["source_type"] if row else "accurate_online"
    if source_type not in ("accurate_online", "mekari_jurnal"):
        raise ValueError("Pilih konektor accurate_online atau mekari_jurnal untuk sinkronisasi ERP.")

    from web.backend.services.erp_oauth import (
        ERP_OAUTH_PROVIDERS,
        get_decrypted_oauth_token,
        sandbox_erp_coa,
        sandbox_erp_trial_balance,
    )

    stored_tok = get_decrypted_oauth_token(conn, company_id=company_id, entity_id=entity_id, provider=source_type)
    live_override = (
        stored_tok
        if (stored_tok is not None and stored_tok["mode"] == "live" and stored_tok.get("access_token"))
        else None
    )
    connector: _OAuthErpConnector = (
        AccurateOnlineConnector(http_client=http_client, token_override=live_override)
        if source_type == "accurate_online"
        else MekariJurnalConnector(http_client=http_client, token_override=live_override)
    )
    action = str(payload.get("action", "check_connection"))
    period_id = str(payload.get("period_id", "2026-09"))
    if stored_tok is not None and stored_tok["mode"] == "sandbox":
        label = ERP_OAUTH_PROVIDERS[source_type]["label"]
        if action == "check_connection":
            result = {
                "source_type": source_type,
                "connection_status": "active",
                "synced": True,
                "provider": label,
                "mode": "sandbox",
                "message": f"Mode Sandbox {label} aktif dan siap menarik data uji.",
            }
        elif action == "fetch_coa":
            accts = sandbox_erp_coa(source_type)
            result = {
                "source_type": source_type,
                "connection_status": "active",
                "synced": True,
                "provider": label,
                "mode": "sandbox",
                "accounts": accts,
                "message": f"Berhasil menarik {len(accts)} akun contoh dari Sandbox {label}.",
            }
        else:
            sbx_rows = sandbox_erp_trial_balance(source_type, period_id)
            result = {
                "source_type": source_type,
                "connection_status": "active",
                "synced": True,
                "provider": label,
                "mode": "sandbox",
                "period_id": period_id,
                "rows": sbx_rows,
                "message": f"Berhasil menarik {len(sbx_rows)} baris neraca saldo Sandbox {label} periode {period_id}.",
            }
    elif action == "check_connection":
        result = connector.check_connection()
    elif action == "fetch_coa":
        result = connector.fetch_coa()
    else:
        result = connector.fetch_trial_balance(period_id)

    if action == "fetch_trial_balance" and result.get("synced") and result.get("rows"):
            coa_lookup = _load_coa_lookup(conn, root, company_id, entity_id)
            evaluated = _evaluate_normalized_rows(result["rows"], coa_lookup, period_id)
            raw_sha = hashlib.sha256(pack(result["rows"]).encode("utf-8")).hexdigest()
            batch_id = uuid.uuid4().hex
            conn.execute(
                """
                INSERT INTO actuals_import_batches (
                    id, company_id, entity_id, source_type, source_format, filename, source_sha256,
                    valid_row_count, unmapped_row_count, error_row_count, status, preview_json, created_by
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'preview', %s::jsonb, %s)
                """,
                (
                    batch_id,
                    company_id,
                    entity_id,
                    source_type,
                    source_type,
                    f"{source_type}_{period_id}.json",
                    raw_sha,
                    len(evaluated["valid_rows"]),
                    len(evaluated["unmapped_rows"]),
                    len(evaluated["error_rows"]),
                    pack(
                        {
                            "default_period_id": period_id,
                            "raw_records": result["rows"],
                            "periods": evaluated["periods"],
                            "valid_rows": evaluated["valid_rows"],
                            "unmapped_rows": evaluated["unmapped_rows"],
                            "error_rows": evaluated["error_rows"],
                            "unmapped_accounts": evaluated["unmapped_accounts"],
                        }
                    ),
                    actor,
                ),
            )
            result["batch_id"] = batch_id
            result["valid_row_count"] = len(evaluated["valid_rows"])
            result["unmapped_row_count"] = len(evaluated["unmapped_rows"])
            result["error_row_count"] = len(evaluated["error_rows"])
            result["unmapped_accounts"] = evaluated["unmapped_accounts"]

    conn.execute(
        """
        INSERT INTO actuals_data_sources (
            id, company_id, entity_id, source_type, connection_status,
            profile_name, metadata_json, last_sync_at, updated_by, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, CASE WHEN %s THEN NOW() ELSE NULL END, %s, NOW())
        ON CONFLICT (company_id, entity_id)
        DO UPDATE SET
            connection_status = EXCLUDED.connection_status,
            last_sync_at = CASE WHEN %s THEN NOW() ELSE actuals_data_sources.last_sync_at END,
            updated_by = EXCLUDED.updated_by,
            updated_at = NOW()
        """,
        (
            uuid.uuid4().hex,
            company_id,
            entity_id,
            source_type,
            result["connection_status"],
            connector.provider_label,
            pack({"last_action": action}),
            bool(result.get("synced")),
            actor,
            bool(result.get("synced")),
        ),
    )
    return result
