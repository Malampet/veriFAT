"""Verifikasi paritas terbitan web terhadap grid Reporting Google Sheets."""

from __future__ import annotations

import argparse
import json
import os
import re
import sqlite3
import sys
from contextlib import closing
from decimal import ROUND_HALF_UP, InvalidOperation
from getpass import getpass
from pathlib import Path
from typing import Any

import duckdb

from engine import FAT_REPORT_SCOPE, MONEY_QUANT
from engine.group_sheet_layout import GroupLayout
from engine.opsi1_analyst_builder import DERET_START_ROW, METRICS_BY_TAB
from engine.period_comparison import NR_ACCOUNT_ORDER
from engine.reporting_release import (
    Workbook,
    numeric,
    require_delivery_receipt,
    spreadsheet_id,
)
from engine.unit_financial_sources import TAX_TYPES
from web.backend.db import open_connection
from web.backend.services.auth import Operator, resolve_operator
from web.backend.services.common import (
    digest,
    load_group_rules,
    pack,
    reporting_data,
    utc_now_iso,
)
from web.backend.services.duckdb_snapshot import adjusted_book
from web.backend.services.financial_reports import calculate

SECTIONS = tuple(name.replace(" ", "_") for name in FAT_REPORT_SCOPE)
MIRROR = "Data_5_FAT!"
LAYOUT = "verifat-web-parity/2"
REGISTER_ID = 1447440468


def require(condition: Any, message: str) -> None:
    if not condition:
        raise ValueError(message)


def by_key(rows: list[dict[str, Any]], expected: Any) -> dict[str, dict[str, Any]]:
    result = {row["key"]: row for row in rows}
    require(
        len(rows) == len(result) and result.keys() == set(expected),
        "Daftar bagian atau akun pada terbitan berbeda dari kontrak 5 FAT.",
    )
    return result


class Comparison:
    def __init__(self, book: Workbook) -> None:
        self.book = book
        self.count = 0
        self.differences: list[dict[str, str]] = []

    def cell(
        self,
        address: str,
        name: str,
        value: Any,
        *,
        number: bool = False,
        factor: int = 1,
        precise: bool = False,
    ) -> None:
        self.count += 1
        raw = self.book.cells.get(address, {}).get("effectiveValue", {})
        actual = self.book.value(address)
        if number and value not in ("n.a.", None):
            wanted = numeric(value)
            found = numeric(raw.get("numberValue"))
            if found is not None:
                found *= factor
                if not precise:
                    found = found.quantize(MONEY_QUANT, rounding=ROUND_HALF_UP)
            equal = wanted is not None and found == wanted
        elif number:
            equal = raw.get("stringValue") == "n.a."
        else:
            equal = type(actual) is type(value) and actual == value and value is not None
        if not equal:
            self.differences.append({"cell": address, "field": name})


def check_findings(
    comparison: Comparison,
    findings: dict[str, list[dict[str, Any]]],
    keys: tuple[str, ...],
    member_count: int,
) -> None:
    require(set(findings) == set(keys), "Bagian temuan pada terbitan tidak lengkap.")
    for index, key in enumerate(keys):
        candidates = findings[key]
        selected = [candidate for candidate in candidates if candidate["selected"] is True]
        require(
            1 <= len(selected) <= 3 and (len(candidates) == 4 or len(candidates) == len(selected)),
            f"Pemilihan temuan web {key} tidak berlaku.",
        )
        start = 69 + 4 * index
        flags = [comparison.book.value(f"{MIRROR}O{r}") for r in range(start, start + 4)]
        for i, flag in enumerate(flags):
            require(type(flag) is bool, f"Kotak pilihan Sheets tidak terbaca di {MIRROR}O{start + i}.")
            comparison.cell(f"{MIRROR}K{start + i}", f"bagian temuan/{key}", key.replace("_", " "))
        if len(candidates) == 4:
            slots = list(enumerate(candidates))
        else:
            indices = [i for i, flag in enumerate(flags) if flag]
            comparison.count += 1
            if len(indices) != len(selected):
                comparison.differences.append(
                    {"cell": f"{MIRROR}O{start}:O{start + 3}", "field": f"jumlah pilihan/{key}"}
                )
            slots = list(zip(indices, selected, strict=False))
        displayed: dict[str, list[str]] = {"Q": [], "R": []}
        for slot, candidate in slots:
            row = start + slot
            fields = {
                "M": candidate["topic"],
                "O": candidate["selected"],
                "P": candidate["priority"],
                "Q": "• " + candidate["finding"],
                "R": "• " + candidate["recommendation"] + " (PIC: " + candidate["pic_target"] + ")",
            }
            for col, value in fields.items():
                comparison.cell(f"{MIRROR}{col}{row}", f"temuan/{key}/{slot + 1}/{col}", value)
        for candidate in selected:
            displayed["Q"].append("• " + candidate["finding"])
            displayed["R"].append(
                "• " + candidate["recommendation"] + " (PIC: " + candidate["pic_target"] + ")"
            )
        body = {
            "Laba_Rugi": 42,
            "Arus_Kas": 37,
            "Proyeksi_Kas": 36,
            "Neraca": 37,
            "Pajak": 36,
            "Ringkasan_Grup": 22 + member_count,
        }[key]
        for source, target in (("Q", "B"), ("R", "S")):
            comparison.cell(
                f"{key.replace('_', ' ')}!{target}{body}",
                f"pilihan/{key}/{target}",
                "\n".join(displayed[source]),
            )


def check_history(c: Comparison, history: dict[str, Any], group: bool, cycle: str) -> None:
    shift = 13 if group else 0
    balances = history["neraca_3p"]["rows"]
    require(set(balances) == set(NR_ACCOUNT_ORDER), "Daftar akun neraca tiga periode tidak lengkap.")
    for i, account in enumerate(NR_ACCOUNT_ORDER, 112 + shift):
        values = balances[account]
        require(len(values) == 3, "Neraca tiga periode tidak lengkap.")
        for col, value in zip("LMN", values, strict=False):
            c.cell(f"{MIRROR}{col}{i}", account, value, number=True)
    trend = history["trend_series"]
    expected = 6 if cycle == "monthly" else 4
    for col, key in zip("KLMNOP", ("labels", "rev_jt", "ni_jt", "ebitda_margin", "cfo_jt", "conv_pct"), strict=False):
        values = trend[key]
        require(len(values) == expected, f"Deret {key} tidak mencakup siklus.")
        for i, value in enumerate(values, 127 + shift):
            c.cell(
                f"{MIRROR}{col}{i}",
                key,
                value,
                number=key != "labels",
                factor=100 if key in ("ebitda_margin", "conv_pct") else 1,
                precise=True,
            )


def check_sections(c: Comparison, sections: dict[str, dict[str, Any]], group: bool, cycle: str) -> None:
    for key in SECTIONS:
        specs = METRICS_BY_TAB[key]
        codes = [s[0] for s in specs]
        if key == "Pajak":
            codes.extend("PAID-" + tax for tax in TAX_TYPES)
        rows = by_key(sections[key]["rows"], codes)
        for index, (code, _, unit, _, _) in enumerate(specs):
            row = rows[code]
            sheet_row = DERET_START_ROW[key] + index
            factor = 100 if unit == "%" else 1
            require(row["unit"] == {"Rp": "IDR", "x": "hari"}.get(unit, unit), f"Satuan {code} berbeda.")
            for field, col in (("value", "K"), ("budget", "L"), ("delta", "M")):
                c.cell(
                    f"{MIRROR}{col}{sheet_row}",
                    f"{key}/{code}/{field}",
                    row[field],
                    number=True,
                    factor=factor,
                )
            if "forecast" in row:
                pct_factor = 1 if code == "CF-RUN" and cycle == "monthly" else 100
                for field, col, scale in (
                    ("forecast", "O", factor),
                    ("fva", "P", factor),
                    ("bva_pct", "N", pct_factor),
                    ("fva_pct", "Q", pct_factor),
                ):
                    c.cell(
                        f"{MIRROR}{col}{sheet_row}",
                        f"{code}/{field}",
                        row[field],
                        number=True,
                        factor=scale,
                    )
            if key != "Proyeksi_Kas":
                ytd_pct = 1 if code == "CF-RUN" else 100
                for field, col, scale in (
                    ("ytd_actual", "R", factor),
                    ("ytd_budget", "S", factor),
                    ("ytd_bva", "T", factor),
                    ("ytd_bva_pct", "U", ytd_pct),
                    ("ytd_py", "V", factor),
                    ("ytd_yoy_pct", "W", ytd_pct),
                ):
                    c.cell(
                        f"{MIRROR}{col}{sheet_row}",
                        f"{code}/{field}",
                        row[field],
                        number=True,
                        factor=scale,
                    )
            if key == "Laba_Rugi":
                prior_row = (110 if group else 97) + index
                c.cell(f"{MIRROR}L{prior_row}", f"{code}/prior", row["prior"], number=True, factor=factor)
                if "prior_year" in row:
                    for field, col, scale in (
                        ("prior_year", "M", factor),
                        ("yoy", "N", factor),
                        ("yoy_pct", "O", 100),
                    ):
                        c.cell(
                            f"{MIRROR}{col}{prior_row}",
                            f"{code}/{field}",
                            row[field],
                            number=True,
                            factor=scale,
                        )
            if key == "Neraca":
                c.cell(
                    f"{MIRROR}M{(125 if group else 112) + index}",
                    f"{code}/prior",
                    row["prior"],
                    number=True,
                )
            if key == "Proyeksi_Kas":
                require(len(row["series"]) == 6, f"Proyeksi {code} harus berisi enam bulan.")
                for col, value in zip(("X", "Y", "Z", "AA", "AB", "AC"), row["series"], strict=False):
                    c.cell(f"{MIRROR}{col}{sheet_row}", f"{code}/proyeksi/{col}", value, number=True)
        if key == "Proyeksi_Kas":
            horizon = sections[key]["period_ids"]
            require(len(horizon) == 6, "Label enam bulan proyeksi belum lengkap.")
            for i, period in enumerate(horizon, 21):
                c.cell(f"{MIRROR}A{i}", "bulan proyeksi", period)
        if key == "Pajak":
            for tax, sheet_row in zip(TAX_TYPES, (19, 20, 23, 24, 25), strict=False):
                code = "PAID-" + tax
                c.cell(f"Pajak!R{sheet_row}", code, rows[code]["value"], number=True)
                filed = rows[code]["filing_status"]
                c.cell(f"Pajak!T{sheet_row}", f"{code}/filing_status", "n.a." if filed is None else filed)


def check_group(c: Comparison, section: dict[str, Any], company: str) -> set[str]:
    rows = section["rows"]
    members = {r["key"].split("/")[0] for r in rows if "/" in r["key"]}
    require(members and company not in members, "Daftar anggota grup tidak sah.")
    member_cols = {"GRP-4100": "R", "GRP-NI": "S", "CF-END": "T"}
    n = len(members)
    start = GroupLayout(n).mirror_row
    totals = {
        "consolidated_revenue": (f"{MIRROR}R{start + n}", 1),
        "total_eliminated_revenue": (f"{MIRROR}X{start + n}", 1),
        "sum_entities_revenue": (f"Ringkasan Grup!H{n + 18}", 1000000),
    }
    by_code = by_key(rows, [*totals, *(f"{m}/{key}" for m in members for key in member_cols)])
    ids = [c.book.value(f"{MIRROR}L{i}") for i in range(start, start + n)]
    require(
        set(ids) == members
        and c.book.value(f"{MIRROR}L{start + n}") == company
        and c.book.value(f"{MIRROR}K{start + n}") == "KONS",
        "Keanggotaan grup pada kedua terbitan berbeda.",
    )
    for i, member in enumerate(ids, start):
        for code, col in member_cols.items():
            key = f"{member}/{code}"
            c.cell(f"{MIRROR}{col}{i}", key, by_code[key]["value"], number=True)
    for key, (cell, factor) in totals.items():
        c.cell(cell, key, by_code[key]["value"], number=True, factor=factor)
    return members


def compare(publication: dict[str, Any], grid: dict[str, Any], receipt: dict[str, Any]) -> dict[str, Any]:
    proof = publication["receipt"]
    company, entity, cycle, period = proof["scope"].split("/")
    version = publication["version"]
    require(
        type(version) is int
        and version > 0
        and publication["id"]
        and proof["schema_version"] == "verifat-web-readback/1"
        and proof["status"] == "MATCHED"
        and re.fullmatch("[a-f0-9]{64}", proof["source_sha256"]),
        "Bukti terbitan web tidak sah.",
    )
    report = publication["report"]
    content = {
        "report": report,
        "draft": publication["draft"],
        "revision": proof["revision"],
        "pdf": publication["pdf"],
    }
    require(digest(content) == proof["content_sha256"], "Sidik jari terbitan web berbeda dari isinya.")
    require(
        report["ready"] is True
        and report["status"] == "ready"
        and proof["checks"] == report["checks"]
        and report["checks"]
        and all(r["passed"] is True and numeric(r["diff_idr"]) == 0 for r in report["checks"]),
        "Pemeriksaan rekonsiliasi web belum cocok.",
    )
    require(
        cycle in ("monthly", "quarterly", "annual") and re.fullmatch(r"[1-9]\d{3}-(0[1-9]|1[0-2])", period),
        "Siklus atau periode terbitan tidak sah.",
    )
    last = int(period[-2:])
    length = {"monthly": 1, "quarterly": 3, "annual": 12}[cycle]
    group = company == entity
    require(
        last % length == 0 and not (group and cycle == "monthly"),
        "Periode penutup tidak sesuai siklus.",
    )
    target = grid["spreadsheetId"]
    require_delivery_receipt(
        receipt,
        company_id=company,
        entity_id=entity,
        period_id=period,
        cadence=cycle,
        spreadsheet_id=target,
    )
    book = Workbook(grid, target)
    sections = (("Ringkasan_Grup",) if group else ()) + SECTIONS
    require(
        set(book.tabs) == {key.replace("_", " ") for key in sections} | {"Data_5_FAT", "Jejak_Audit"}
        and book.tabs["Data_5_FAT"].get("hidden") is True,
        "Susunan tab hasil readback tidak sesuai.",
    )
    require(book.nonempty == set(book.tabs), "Grid Sheets belum mencakup seluruh tab.")
    for address, cell in book.cells.items():
        value = cell.get("effectiveValue", {})
        require(
            "errorValue" not in value
            and value.get("stringValue")
            not in {"#REF!", "#DIV/0!", "#VALUE!", "#NUM!", "#NAME?", "#N/A", "#NULL!", "#ERROR!"}
            and (value or not cell.get("userEnteredValue", {}).get("formulaValue")),
            f"Galat formula di {address}.",
        )

    c = Comparison(book)
    c.cell("Data_5_FAT!B1", "workbook Analyst", receipt["analyst_spreadsheet_id"])
    c.cell("Jejak_Audit!D13", "versi Sheets", receipt["plan_sha256"])
    c.cell("Jejak_Audit!B13", "status readback", "MATCHED")
    for addr, value in {**receipt["checked_amounts"], **receipt["zero_cells"]}.items():
        c.cell(addr, "angka dari bukti readback", value, number=True, precise=True)
    for addr, value in receipt.get("checked_comparisons", {}).items():
        c.cell(
            addr, "pembanding dari bukti readback", value, number=numeric(value) is not None, precise=True
        )
    if group:
        statuses = {**{f"Jejak_Audit!D{i}": "COCOK" for i in range(3, 9)}, "Jejak_Audit!C8": "MATCHED"}
    else:
        statuses = {f"Jejak_Audit!C{i}": "COCOK" for i in range(14, 20)}
    for addr, value in statuses.items():
        c.cell(addr, "status rekonsiliasi Sheets", value)

    rows = by_key(report["sections"], sections)
    check_sections(c, rows, group, cycle)
    members = check_group(c, rows["Ringkasan_Grup"], company) if group else {entity}
    check_findings(c, publication["draft"]["findings"], sections, len(members))
    check_history(c, report["comparison"], group, cycle)
    months = {f"{period[:4]}-{m:02d}" for m in range(last - length + 1, last + 1)}
    covered = {(r["entity_id"], r["period_id"], r.get("code")) for r in report["checks"]}
    require(
        all((m, p, f"TO-{i}") in covered for m in members for p in months for i in range(1, 7)),
        "Enam pemeriksaan setiap unit dan bulan harus tersedia pada terbitan web.",
    )
    if group:
        require(
            all(
                any(r["entity_id"] == company and r["period_id"] == p for r in report["checks"])
                for p in months
            ),
            "Pemeriksaan konsolidasi bulanan belum lengkap.",
        )

    result = {
        "schema_version": LAYOUT,
        "scope": proof["scope"],
        "version": version,
        "publication_id": publication["id"],
        "publication_sha256": digest(publication),
        "sheets_id": target,
        "sheets_plan_sha256": receipt["plan_sha256"],
        "grid_sha256": digest(grid),
        "receipt_sha256": digest(receipt),
        "members": sorted(members),
        "checked_cells": c.count,
        "web_checks": len(report["checks"]),
        "differences": c.differences,
        "status": "MISMATCH" if c.differences else "MATCHED",
    }
    return {**result, "comparison_sha256": digest(result)}


def current_evidence(pg_conn: Any, result: dict[str, Any], root: Path, db_path: Path) -> dict[str, Any]:
    company, entity, cycle, period = result["scope"].split("/")
    row = pg_conn.execute(
        """
        SELECT id, version, payload, fingerprint
        FROM publications
        WHERE scope_key = %s
        ORDER BY version DESC
        LIMIT 1
        """,
        (result["scope"],),
    ).fetchone()
    require(
        row and (row["id"], row["version"]) == (result["publication_id"], result["version"]),
        "Terbitan berbeda dari versi terbaru di arsip PostgreSQL.",
    )
    item = row["payload"] if isinstance(row["payload"], dict) else json.loads(row["payload"])
    require(digest(item) == result["publication_sha256"], "Isi terbitan berbeda dari hasil perbandingan.")
    proof = item["receipt"]
    fingerprint = digest([proof["content_sha256"], proof["source_sha256"], proof["correction_watermark"]])
    require(fingerprint == row["fingerprint"], "Sidik jari terbitan berbeda dari bukti arsip.")

    members = result["members"]
    if company == entity:
        rules = load_group_rules(root)
        require(
            rules.get("company_id") == company and set(rules["group_scope_entity_ids"]) == set(members),
            "Keanggotaan konsolidasi telah berubah.",
        )

    changes = pg_conn.execute(
        """
        SELECT id, company_id, entity_id, period_id, local_account_code, counterparty_entity_id,
               source_amount, effective_amount, corrected_amount
        FROM approved_corrections
        WHERE company_id = %s AND period_id <= %s AND entity_id = ANY(%s)
        ORDER BY id ASC
        """,
        (company, period, list(members)),
    ).fetchall()
    mark = changes[-1]["id"] if changes else 0
    require(
        mark == proof["correction_watermark"],
        "Ada koreksi resmi lebih baru. Periksa dan terbitkan ulang.",
    )

    with adjusted_book(db_path, company, changes) as (snapshot, raw_hash, _):
        report = calculate(root, snapshot, company, entity, cycle, period, item["pdf"])
    live_hash = digest(reporting_data(report))
    published_hash = digest(item["report"])
    require(
        proof.get("report_sha256", published_hash) == published_hash == live_hash,
        "Isi laporan berubah setelah penerbitan. Periksa sumber dan terbitkan ulang.",
    )
    return {
        "journal_fingerprint": fingerprint,
        "current_source_sha256": raw_hash,
        "current_report_sha256": live_hash,
        "correction_watermark": mark,
    }


def save_decision(
    register: Path,
    result: dict[str, Any],
    expected_hash: str,
    actor: str,
    evidence: dict[str, Any],
) -> dict[str, Any]:
    with closing(sqlite3.connect(register, isolation_level=None)) as conn:
        conn.execute("BEGIN IMMEDIATE")
        app_id = conn.execute("PRAGMA application_id").fetchone()[0]
        tables = conn.execute("SELECT name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'").fetchall()
        require(app_id == REGISTER_ID or (app_id == 0 and not tables), "Berkas ini bukan register cutover.")
        conn.execute(f"PRAGMA application_id = {REGISTER_ID}")
        conn.execute(
            "CREATE TABLE IF NOT EXISTS decisions(scope TEXT, version INTEGER, proof TEXT, "
            "receipt TEXT NOT NULL, PRIMARY KEY(scope,version))"
        )
        key = (result["scope"], result["version"])
        existing = conn.execute(
            "SELECT proof, receipt FROM decisions WHERE scope = ? AND version = ?", key
        ).fetchone()
        if existing:
            require(
                existing[0] == expected_hash, "Versi ini sudah memiliki keputusan dengan bukti berbeda."
            )
            return json.loads(existing[1])
        approval = {
            "schema_version": "verifat-cutover-decision/2",
            "scope": key[0],
            "version": key[1],
            "approved_by": actor,
            "approved_at_utc": utc_now_iso(),
            "comparison": result,
            "evidence": evidence,
        }
        conn.execute("INSERT INTO decisions VALUES(?,?,?,?)", (*key, expected_hash, pack(approval)))
        conn.commit()
        return approval


def record(
    result: dict[str, Any],
    expected_hash: str,
    operator: Operator | None,
    pg_dsn: str,
    register: Path,
    root: Path,
    db_path: Path,
) -> dict[str, Any]:
    require(
        result["status"] == "MATCHED"
        and not result["differences"]
        and digest({k: v for k, v in result.items() if k != "comparison_sha256"})
        == result["comparison_sha256"]
        == expected_hash,
        "Persetujuan memerlukan hash hasil MATCHED yang ditinjau operator.",
    )
    company, entity, _, _ = result["scope"].split("/")
    authorized = (
        operator is not None
        and operator.company_id == company
        and all(operator.has_permission(company, member, "approve") for member in result["members"])
        and (company != entity or operator.has_permission(company, company, "approve"))
    )
    require(authorized, "Operator tidak berwenang atas cakupan ini.")
    require(register.resolve() != db_path.resolve(), "Gunakan register cutover tersendiri.")
    assert operator is not None

    with open_connection(pg_dsn) as pg_conn, duckdb.connect(str(db_path), read_only=True):
        evidence = current_evidence(pg_conn, result, root, db_path)
        return save_decision(register, result, expected_hash, operator.username, evidence)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_subparsers(dest="mode", required=True)
    capture = modes.add_parser("capture", help="Baca grid Reporting aktual melalui satu permintaan GET.")
    capture.add_argument("--reporting-id", required=True)
    capture.add_argument("--output", required=True, type=Path)
    for mode in ("compare", "approve"):
        sub = modes.add_parser(mode)
        for name in ("publication", "grid", "sheets-receipt"):
            sub.add_argument("--" + name, type=Path, required=True)
        if mode == "approve":
            sub.add_argument("--comparison-sha256", required=True)
            sub.add_argument("--dsn", default=os.getenv("VERIFAT_PG_DSN", ""))
            sub.add_argument(
                "--root",
                type=Path,
                default=Path(os.getenv("VERIFAT_ROOT", str(Path(__file__).resolve().parents[3]))),
            )
            sub.add_argument("--register", type=Path, required=True)
            sub.add_argument("--db", type=Path, required=True)

    args = parser.parse_args(argv)
    try:
        if args.mode == "capture":
            from tools.verify_phase6_readback import SheetsClient

            target = spreadsheet_id(args.reporting_id, "Reporting")
            grid = SheetsClient(os.environ["GOOGLE_OAUTH_ACCESS_TOKEN"]).read(target)
            require(
                grid["spreadsheetId"] == target and grid["sheets"],
                "Pembacaan grid Reporting tidak lengkap.",
            )
            with args.output.open("x", encoding="utf-8") as out:
                json.dump(grid, out, ensure_ascii=False, allow_nan=False)
            print(digest(grid))
            return 0
        inputs = (args.publication, args.grid, args.sheets_receipt)
        result = compare(*(json.loads(path.read_text(encoding="utf-8-sig")) for path in inputs))
        if args.mode == "approve":
            require(
                args.register.resolve() not in {p.resolve() for p in inputs},
                "Register harus terpisah dari berkas sumber.",
            )
            token = os.getenv("VERIFAT_PARITY_TOKEN") or getpass("Token sesi operator yang menyetujui: ")
            with open_connection(args.dsn) as pg_conn:
                operator = resolve_operator(pg_conn, token)
            result = record(
                result,
                args.comparison_sha256,
                operator,
                args.dsn,
                args.register,
                args.root,
                args.db,
            )
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return int(result.get("status") == "MISMATCH")
    except (
        ValueError,
        KeyError,
        IndexError,
        TypeError,
        AttributeError,
        InvalidOperation,
        OSError,
        sqlite3.Error,
        duckdb.Error,
    ) as exc:
        print(f"Ditahan: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
