"""Pengujian paritas terbitan web terhadap grid Reporting Google Sheets dengan PostgreSQL."""

from __future__ import annotations

import json
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Any

import duckdb
import pytest

from engine.opsi1_analyst_builder import METRICS_BY_TAB
from engine.period_comparison import NR_ACCOUNT_ORDER
from engine.unit_financial_sources import TAX_TYPES
from web.backend.db import open_connection, transaction
from web.backend.services.auth import Operator, OperatorScope
from web.backend.services.common import digest
from web.backend.services.parity import compare, current_evidence, main, record
from web.backend.tests.conftest import fill_valid_findings
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID


def grid_from_cells(cells: dict[str, Any]) -> dict[str, Any]:
    tabs: dict[str, list[dict[str, Any]]] = {}
    for address, value in cells.items():
        tab, coordinate = address.split("!")
        col = 0
        for letter in coordinate.rstrip("0123456789"):
            col = col * 26 + ord(letter) - 64
        row = int(coordinate.lstrip("ABCDEFGHIJKLMNOPQRSTUVWXYZ"))
        kind = {int: "numberValue", float: "numberValue", str: "stringValue", bool: "boolValue"}[type(value)]
        tabs.setdefault(tab, []).append(
            {
                "startRow": row - 1,
                "startColumn": col - 1,
                "rowData": [{"values": [{"effectiveValue": {kind: value}}]}],
            }
        )
    return {
        "spreadsheetId": "reporting",
        "sheets": [
            {"properties": {"title": name, "sheetId": i, "hidden": name == "Data_5_FAT"}, "data": data}
            for i, (name, data) in enumerate(tabs.items())
        ],
    }


def close_books(group: bool = False) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any]]:
    member = "unit-test"
    entity = "grup-test" if group else member
    cycle = "quarterly" if group else "monthly"
    scope = f"grup-test/{entity}/{cycle}/2025-03"
    sheet_version = "a" * 64
    cells: dict[str, Any] = {
        "Jejak_Audit!B13": "MATCHED",
        "Jejak_Audit!D13": sheet_version,
        "Data_5_FAT!B1": "analyst",
        "Laba Rugi!J30": 10,
    }
    zeros = ["Arus Kas!M32"]
    if group:
        for i in range(3, 9):
            cells[f"Jejak_Audit!D{i}"] = "COCOK"
        cells["Jejak_Audit!C8"] = "MATCHED"
        zeros.extend(f"Jejak_Audit!C{i}" for i in range(3, 8))
    else:
        for i in range(14, 20):
            cells[f"Jejak_Audit!C{i}"] = "COCOK"
        zeros.extend(f"Jejak_Audit!B{i}" for i in (10, 11, 12, *range(14, 20)))
    cells.update(dict.fromkeys(zeros, 0))
    receipt = {
        "schema_version": "verifat-reporting-readback/1",
        "status": "MATCHED",
        "spreadsheet_id": "reporting",
        "analyst_spreadsheet_id": "analyst",
        "company_id": "grup-test",
        "entity_id": entity,
        "period_id": "2025-03",
        "cycle": "Triwulanan" if group else "Bulanan",
        "verified_at_utc": "2025-04-10T12:00:00Z",
        "plan_sha256": sheet_version,
        "checked_amounts": {"Laba Rugi!J30": "10"},
        "checked_comparisons": {},
        "zero_cells": dict.fromkeys(zeros, 0),
    }
    sections: list[dict[str, Any]] = []
    checks: list[dict[str, Any]] = []
    for period in range(1 if group else 3, 4):
        for i in range(1, 7):
            checks.append(
                {
                    "entity_id": member,
                    "period_id": f"2025-{period:02d}",
                    "code": f"TO-{i}",
                    "passed": True,
                    "diff_idr": "0.00",
                    "left_idr": "10.00",
                    "right_idr": "10.00",
                }
            )
        if group:
            checks.append({"entity_id": entity, "period_id": f"2025-{period:02d}", "passed": True, "diff_idr": "0.00"})
    if group:
        rows = [
            {"key": code, "value": val}
            for code, val in {
                member + "/GRP-4100": "10.00",
                member + "/GRP-NI": "2.00",
                member + "/CF-END": "3.00",
                "sum_entities_revenue": "10.00",
                "total_eliminated_revenue": "0.00",
                "consolidated_revenue": "10.00",
            }.items()
        ]
        sections.append({"key": "Ringkasan_Grup", "rows": rows})
        cells.update(
            {
                "Data_5_FAT!L95": member,
                "Data_5_FAT!K96": "KONS",
                "Data_5_FAT!L96": entity,
                "Data_5_FAT!R95": 10,
                "Data_5_FAT!S95": 2,
                "Data_5_FAT!T95": 3,
                "Ringkasan Grup!H19": 0.00001,
                "Data_5_FAT!X96": 0,
                "Data_5_FAT!R96": 10,
            }
        )
    shift = 13 if group else 0
    for key, start in (
        ("Laba_Rugi", 3),
        ("Arus_Kas", 18),
        ("Proyeksi_Kas", 33),
        ("Neraca", 44),
        ("Pajak", 59),
    ):
        section: dict[str, Any] = {"key": key, "rows": []}
        sections.append(section)
        for i, (code, _, native_unit, _, _) in enumerate(METRICS_BY_TAB[key]):
            unit = {"Rp": "IDR", "x": "hari", "%": "%"}[native_unit]
            value = 0.1 if unit == "%" else 10
            line: dict[str, Any] = {"key": code, "value": "10.00", "unit": unit, "prior": None, "budget": None, "delta": None}
            section["rows"].append(line)
            for col, val in zip("KLM", (value, "n.a.", "n.a."), strict=False):
                cells[f"Data_5_FAT!{col}{start + i}"] = val
            if key == "Laba_Rugi":
                cells[f"Data_5_FAT!L{97 + shift + i}"] = "n.a."
            if key != "Proyeksi_Kas":
                line.update(
                    ytd_actual="10.00",
                    ytd_budget=None,
                    ytd_bva=None,
                    ytd_bva_pct=None,
                    ytd_py=None,
                    ytd_yoy_pct=None,
                )
                for col, val in zip("RSTUVW", (value, *["n.a."] * 5), strict=False):
                    cells[f"Data_5_FAT!{col}{start + i}"] = val
            if key == "Proyeksi_Kas":
                line["series"] = ["10.00"] * 6
                section["period_ids"] = [f"2025-{m:02d}" for m in range(4, 10)]
                for h, col in enumerate(("X", "Y", "Z", "AA", "AB", "AC")):
                    cells[f"Data_5_FAT!{col}{start + i}"] = 10
                    cells[f"Data_5_FAT!A{21 + h}"] = section["period_ids"][h]
        if key == "Pajak":
            for tax, row in zip(TAX_TYPES, (19, 20, 23, 24, 25), strict=False):
                section["rows"].append({"key": "PAID-" + tax, "value": None, "unit": "IDR", "filing_status": None})
                cells[f"Pajak!R{row}"] = "n.a."
                cells[f"Pajak!T{row}"] = "n.a."
    findings: dict[str, list[dict[str, Any]]] = {}
    for s, section in enumerate(sections):
        key = section["key"]
        title = key.replace("_", " ")
        findings[key] = []
        values: tuple[Any, ...] = ()
        for i in range(4):
            item = {
                "selected": i == 0,
                "topic": "Kas",
                "priority": "Tinggi",
                "finding": "Periksa bukti.",
                "recommendation": "Cocokkan buku.",
                "pic_target": "Tim FAT",
            }
            findings[key].append(item)
            values = (
                title,
                "Kas",
                item["selected"],
                "Tinggi",
                "• Periksa bukti.",
                "• Cocokkan buku. (PIC: Tim FAT)",
            )
            for col, val in zip("KMOPQR", values, strict=False):
                cells[f"Data_5_FAT!{col}{69 + 4 * s + i}"] = val
        r = {
            "Ringkasan_Grup": 23,
            "Laba_Rugi": 42,
            "Arus_Kas": 37,
            "Proyeksi_Kas": 36,
            "Neraca": 37,
            "Pajak": 36,
        }[key]
        cells[f"{title}!B{r}"], cells[f"{title}!S{r}"] = values[-2:]
    nr = {key: [None, None, "10.00"] for key in NR_ACCOUNT_ORDER}
    for i in range(13):
        for col, val in zip("LMN", ("n.a.", "n.a.", 10), strict=False):
            cells[f"Data_5_FAT!{col}{112 + shift + i}"] = val
    trend: dict[str, list[Any]] = {}
    for key, col in zip(("labels", "rev_jt", "ni_jt", "ebitda_margin", "cfo_jt", "conv_pct"), "KLMNOP", strict=False):
        trend[key] = []
        for i in range(4 if group else 6):
            val = f"P{i}" if key == "labels" else None
            trend[key].append(val)
            cells[f"Data_5_FAT!{col}{127 + shift + i}"] = "n.a." if val is None else val
    report = {
        "ready": True,
        "status": "ready",
        "sections": sections,
        "checks": checks,
        "comparison": {"neraca_3p": {"rows": nr}, "trend_series": trend},
    }
    draft = {"findings": findings}
    content = {"report": report, "draft": draft, "revision": 1, "pdf": False}
    proof = {
        "schema_version": "verifat-web-readback/1",
        "scope": scope,
        "status": "MATCHED",
        "checks": checks,
        "revision": 1,
        "source_sha256": "b" * 64,
        "content_sha256": digest(content),
        "correction_watermark": 0,
    }
    return (
        {"id": "test-version", "version": 1, "receipt": proof, "report": report, "draft": draft, "pdf": False},
        cells,
        receipt,
    )


@pytest.mark.parametrize("group", (False, True))
def test_matches_actual_grid_including_all_members(group: bool):
    publication, cells, receipt = close_books(group)
    result = compare(publication, grid_from_cells(cells), receipt)
    assert result["differences"] == [] and result["checked_cells"] >= 400


@pytest.mark.parametrize(
    ("cell", "replacement"),
    [
        ("Data_5_FAT!K3", 11),
        ("Data_5_FAT!K18", "n.a."),
        ("Data_5_FAT!AC37", 9),
        ("Data_5_FAT!K44", 10.01),
        ("Pajak!R19", 0),
        ("Data_5_FAT!O69", False),
        ("Laba Rugi!S42", "Saran lama"),
        ("Jejak_Audit!C15", "SELISIH"),
        ("Jejak_Audit!D13", "c" * 64),
    ],
)
def test_reports_differing_address(cell: str, replacement: Any):
    pub, cells, receipt = close_books()
    cells[cell] = replacement
    result = compare(pub, grid_from_cells(cells), receipt)
    assert result["status"] == "MISMATCH"
    assert any(change["cell"] == cell for change in result["differences"])


def test_rejects_cross_scope_stale_receipt_and_incomplete_checks():
    pub, cells, receipt = close_books()
    with pytest.raises(ValueError):
        compare(pub, grid_from_cells(cells), {**receipt, "entity_id": "other"})
    with pytest.raises(ValueError):
        compare({**pub, "pdf": True}, grid_from_cells(cells), receipt)
    pub["report"]["checks"].pop()
    pub["receipt"]["content_sha256"] = digest(
        {"report": pub["report"], "revision": 1, "draft": pub["draft"], "pdf": False}
    )
    with pytest.raises(ValueError, match="Enam"):
        compare(pub, grid_from_cells(cells), receipt)


def test_current_evidence_and_record_against_live_postgres(api_env: dict[str, Any], tmp_path: Path):
    admin = api_env["admin"]
    pg_dsn = api_env["pg_dsn"]
    db_path = api_env["db"]
    root = Path(__file__).resolve().parents[3]
    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    work = admin.get(base).json()
    rev1 = admin.put(base + "/draft", json={"expected_revision": 0, "draft": fill_valid_findings(work)}).json()["revision"]
    run = admin.post(
        base + "/runs",
        headers={"Idempotency-Key": "parity-run-1"},
        json={"expected_revision": rev1, "pdf": False},
    ).json()
    pub_meta = admin.post(
        base + "/publish",
        headers={"Idempotency-Key": "parity-pub-1"},
        json={"expected_revision": rev1, "run_id": run["id"]},
    ).json()

    with open_connection(pg_dsn) as pg_conn:
        row = pg_conn.execute("SELECT payload FROM publications WHERE id = %s", (pub_meta["id"],)).fetchone()
        raw_pub = row["payload"] if isinstance(row["payload"], dict) else json.loads(row["payload"])
        result = {
            "scope": raw_pub["receipt"]["scope"],
            "publication_id": raw_pub["id"],
            "version": raw_pub["version"],
            "publication_sha256": digest(raw_pub),
            "members": ["bu_01_fnb"],
            "status": "MATCHED",
            "differences": [],
        }
        result["comparison_sha256"] = digest(result)
        valid = current_evidence(pg_conn, result, root, db_path)
        assert valid["correction_watermark"] == 0

    operator = Operator(
        user_id="usr_parity",
        username="admin_keuangan",
        full_name="Direktur Keuangan",
        company_id=COMPANY_ID,
        scopes=(
            OperatorScope(
                company_id=COMPANY_ID,
                entity_id="bu_01_fnb",
                is_group_scope=False,
                permissions=frozenset({"read", "approve"}),
            ),
        ),
    )
    register = tmp_path / "cutover_register.sqlite3"
    saved = record(result, result["comparison_sha256"], operator, pg_dsn, register, root, db_path)
    assert saved["approved_by"] == "admin_keuangan"
    assert record(result, result["comparison_sha256"], operator, pg_dsn, register, root, db_path) == saved

    with closing(sqlite3.connect(register)) as reg_conn:
        assert reg_conn.execute("SELECT COUNT(*) FROM decisions").fetchone()[0] == 1

    # Ubah angka di DuckDB -> current_evidence harus mendeteksi perubahan laporan.
    with duckdb.connect(str(db_path)) as con:
        con.execute(
            """
            UPDATE fact_ledger_monthly
            SET amount_decimal = amount_decimal + 1.00
            WHERE entity_id = 'bu_01_fnb' AND period_id = '2026-09'
              AND basis_type = 'actual' AND group_account_code = 'TX-PPN-OUT'
            """
        )
    with open_connection(pg_dsn) as pg_conn, pytest.raises(ValueError, match="Isi laporan berubah"):
        current_evidence(pg_conn, result, root, db_path)


def test_cli_refuses_grid_with_formula_error(tmp_path: Path, capsys: pytest.CaptureFixture[str]):
    pub, cells, receipt = close_books()
    grid = grid_from_cells(cells)
    grid["sheets"][0]["data"][0]["rowData"][0]["values"][0]["effectiveValue"] = {"errorValue": {"type": "REF"}}
    args = ["compare"]
    for name, data in (("publication", pub), ("grid", grid), ("sheets-receipt", receipt)):
        path = tmp_path / f"{name}.json"
        path.write_text(json.dumps(data), encoding="utf-8")
        args.extend(["--" + name, str(path)])
    assert main(args) == 2
    assert "Galat formula" in capsys.readouterr().err


def test_record_rejects_unauthorized_operator(pg_dsn: str, isolated_db: Path, tmp_path: Path):
    pub, cells, receipt = close_books()
    result = compare(pub, grid_from_cells(cells), receipt)
    reader_only = Operator(
        user_id="usr_read",
        username="viewer",
        full_name="Viewer",
        company_id="grup-test",
        scopes=(
            OperatorScope(
                company_id="grup-test",
                entity_id="unit-test",
                is_group_scope=False,
                permissions=frozenset({"read"}),
            ),
        ),
    )
    with pytest.raises(ValueError, match="berwenang"):
        record(result, result["comparison_sha256"], reader_only, pg_dsn, tmp_path / "reg.sqlite3", tmp_path, isolated_db)
    with transaction(pg_dsn) as conn:
        assert conn.execute("SELECT COUNT(*) AS n FROM publications").fetchone()["n"] == 0
