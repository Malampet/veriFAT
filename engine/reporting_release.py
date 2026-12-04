"""Gerbang penerbitan workbook Reporting. Nilai uang dalam rupiah kecuali sel berlabel juta."""
from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
import hashlib
import json
import re

from engine import FAT_REPORT_SCOPE


def spreadsheet_id(value, label):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9_-]+", value):
        raise ValueError(f"ID {label} wajib diisi dengan ID spreadsheet yang benar")
    return value


def cycle_name(value):
    aliases = {"bulanan": "Bulanan", "monthly": "Bulanan", "triwulanan": "Triwulanan",
               "kuartalan": "Triwulanan", "q": "Triwulanan", "quarterly": "Triwulanan",
               "tahunan": "Tahunan", "annual": "Tahunan", "yearly": "Tahunan", "fy": "Tahunan"}
    try:
        return aliases[str(value).strip().lower()]
    except KeyError:
        raise ValueError(f"Siklus tidak dikenal: {value}") from None


def numeric(value):
    try:
        result = Decimal(str(value))
        return result if result.is_finite() else None
    except (ValueError, InvalidOperation):
        return None


def build_release_contract(statements, aid, sheet_ids_by_tab, staging_sheet_id, audit_sheet_id, period_cycle_label):
    months = statements.get("proyeksi_kas", {}).get("months", [])
    expected = {
        "Laba Rugi!J30": statements["laba_rugi"].get("total_rev"),
        "Laba Rugi!J38": statements["laba_rugi"].get("net_income"),
        "Arus Kas!M22": statements["arus_kas"].get("cfo"),
        "Arus Kas!M23": statements["arus_kas"].get("cfi"),
        "Arus Kas!M24": statements["arus_kas"].get("cff"),
        "Arus Kas!M27": statements["arus_kas"].get("cash_begin"),
        "Arus Kas!M28": statements["arus_kas"].get("cash_end"),
        "Neraca!W23": statements["neraca"].get("total_assets"),
        "Pajak!O19": statements["pajak"].get("pph_badan_est"),
    }
    cycle = cycle_name(period_cycle_label)
    if cycle != "Bulanan":
        year, last = (int(v) for v in statements["period_id"].split("-"))
        first = 1 if cycle == "Tahunan" else last - 2
        if (cycle == "Tahunan" and last != 12) or (cycle == "Triwulanan" and last not in (3, 6, 9, 12)):
            raise ValueError("Tanggal penutupan tidak sesuai dengan akhir siklus")
        periods = statements.get("source_periods", {}).get("actual", {})
        expected["Arus Kas!M27"] = periods.get(f"{year}-{first:02d}", {}).get("CF-BEGIN")
        for address, code in (("Arus Kas!M23", "CF-CFI"), ("Arus Kas!M24", "CF-CFF"), ("Laba Rugi!J30", "GRP-4100"), ("Laba Rugi!J38", "GRP-NI"),
                              ("Arus Kas!M22", "CF-CFO"), ("Pajak!O19", "TX-PPH")):
            values = [numeric(periods.get(f"{year}-{m:02d}", {}).get(code)) for m in range(first, last+1)]
            expected[address] = sum(values) if None not in values else None
    opening = numeric(months[0].get("opening_cash_idr")) if months else None
    expected["Proyeksi Kas!J28"] = opening / 1000000 if opening is not None else None
    if cycle == "Bulanan":
        pids = [statements["period_id"]]
    else:
        pids = [f"{year}-{m:02d}" for m in range(first,last+1)]
    budgets = statements.get("source_periods", {}).get("budget", {})
    budget = [numeric(budgets.get(pid, {}).get("GRP-4100")) for pid in pids]
    actual = numeric(expected["Laba Rugi!J30"])
    total = sum(budget) if None not in budget else None
    optional = {"Laba Rugi!N30": str(total) if total is not None else "n.a.",
                "Laba Rugi!R30": str(actual-total) if actual is not None and total is not None else "n.a."}
    from engine.unit_financial_sources import tax_evidence_values
    tax = statements["pajak"]
    if "Ringkasan Grup" in sheet_ids_by_tab:
        # Agregator sudah mencakup semua unit dan masa pada siklus ini.
        records = [tax.get("payment_evidence", {})]
    else:
        by_period = tax.get("payment_evidence_by_period", {statements["period_id"]: tax.get("payment_evidence", {})})
        records = [by_period.get(pid, {}) for pid in pids]
    for row, (paid, filed) in zip((19, 20, 23, 24, 25), tax_evidence_values(records)):
        optional[f"Pajak!R{row}"] = str(paid) if paid is not None else "n.a."
        optional[f"Pajak!T{row}"] = filed
    checks = statements.get("tie_outs", [])
    ready = (statements.get("is_provisional") is False and len(checks) == 6
             and {row.get("code") for row in checks} == {f"TO-{i}" for i in range(1, 7)}
             and all(row.get("passed") is True and numeric(row.get("diff_idr")) == 0 for row in checks)
             and all(numeric(value) is not None for value in expected.values()))
    return {
        "company_id": statements.get("company_id"), "entity_id": statements.get("entity_id"),
        "period_id": statements.get("period_id"), "cycle": cycle_name(period_cycle_label),
        "analyst_spreadsheet_id": spreadsheet_id(aid, "Analyst"), "source_row": 151, "source_ready": ready,
        "tab_ids": {**sheet_ids_by_tab, "Data_5_FAT": staging_sheet_id, "Jejak_Audit": audit_sheet_id},
        "expected_cells": {addr: str(value) for addr, value in expected.items()},
        "optional_cells": optional,
        "zero_cells": ["Arus Kas!M32"] + [f"Jejak_Audit!B{i}" for i in (10, 11, 12, *range(14, 20))],
        "status_cells": {f"Jejak_Audit!C{i}": "COCOK" for i in range(14, 20)},
    }


def _column(index):
    result = ""
    while index:
        index, digit = divmod(index - 1, 26)
        result = chr(65 + digit) + result
    return result


class Workbook:
    def __init__(self, response, expected_id):
        if response.get("spreadsheetId") != expected_id:
            raise ValueError("ID hasil baca berbeda dari workbook yang diminta")
        self.tabs = {}
        self.cells = {}
        self.nonempty = set()
        self.chart_ids = {}
        for sheet in response.get("sheets", []):
            props = sheet["properties"]
            tab = props["title"]
            self.tabs[tab] = props
            for chart in sheet.get("charts", []):
                self.chart_ids[chart["chartId"]] = tab
            for block in sheet.get("data", []):
                for r, row in enumerate(block.get("rowData", []), block.get("startRow", 0) + 1):
                    for c, cell in enumerate(row.get("values", []), block.get("startColumn", 0) + 1):
                        if cell.get("effectiveValue") or cell.get("userEnteredValue"):
                            key = f"{tab}!{_column(c)}{r}"
                            self.cells[key] = cell
                            if self.value(key) not in (None, ""):
                                self.nonempty.add(tab)

    def value(self, address):
        value = self.cells.get(address, {}).get("effectiveValue", {})
        return next((value[k] for k in ("numberValue", "stringValue", "boolValue") if k in value), None)

    def check_tabs(self, ids):
        if {k: v["sheetId"] for k, v in self.tabs.items()} != ids:
            raise ValueError("Nama atau ID tab Reporting berbeda dari rencana")


def _identity(contract):
    return [contract.get(k) for k in ("company_id", "entity_id", "period_id", "cycle")]


def _source(client, target, plan):
    contract = plan["publication"]
    source = spreadsheet_id(contract["analyst_spreadsheet_id"], "Analyst")
    if spreadsheet_id(target, "Reporting") == source or contract.get("source_ready") is not True:
        raise ValueError("Analyst belum siap atau ID Analyst sama dengan Reporting")
    group = "Ringkasan Grup" in contract["tab_ids"]
    expected_tabs = set(FAT_REPORT_SCOPE) | {"Data_5_FAT", "Jejak_Audit"}
    if group:
        expected_tabs.add("Ringkasan Grup")
    if set(contract["tab_ids"]) != expected_tabs or len(set(contract["tab_ids"].values())) != len(expected_tabs):
        raise ValueError("Daftar tab pada rencana penerbitan tidak lengkap")
    if not all(_identity(contract)) or not all(contract.get(key) for key in ("zero_cells", "status_cells", "expected_cells")):
        raise ValueError("Identitas laporan atau pemeriksaan silang tidak lengkap")
    row = int(contract["source_row"])
    sheet = Workbook(client.read(source, [f"'Data_Deret_12B'!A{row}:D{row}"]), source)
    if [sheet.value(f"Data_Deret_12B!{c}{row}") for c in "ABCD"] != _identity(contract):
        raise ValueError("Perusahaan, unit, periode atau siklus workbook Analyst tidak cocok")
    return contract


def _planned_formulas(plan):
    ids = {sid: tab for tab, sid in plan["publication"]["tab_ids"].items()}
    formulas = {}
    for request in plan["stage_a_requests"]:
        if "repeatCell" in request:
            op = request["repeatCell"]
            grid = op["range"]
            formula = op["cell"].get("userEnteredValue", {}).get("formulaValue")
            if formula:
                addr = f"{ids[grid['sheetId']]}!{_column(grid.get('startColumnIndex', 0)+1)}{grid.get('startRowIndex',0)+1}"
                formulas[addr] = formula
        elif "updateCells" in request:
            update = request["updateCells"]
            start = update["start"]
            tab = ids[start["sheetId"]]
            for r, row in enumerate(update.get("rows", []), start.get("rowIndex", 0) + 1):
                for c, cell in enumerate(row.get("values", []), start.get("columnIndex", 0) + 1):
                    formula = cell.get("userEnteredValue", {}).get("formulaValue")
                    if formula:
                        formulas[f"{tab}!{_column(c)}{r}"] = formula
    return formulas


def _imports(plan, formulas=None):
    if formulas is None:
        formulas = _planned_formulas(plan)
    found = {addr: formula for addr, formula in formulas.items()
             if addr.startswith("Data_5_FAT!") and formula.startswith('=IMPORTRANGE($B$1,')}
    if "Data_5_FAT!K3" not in found or len(found) != (8 if "Ringkasan Grup" in plan["publication"]["tab_ids"] else 7):
        raise ValueError("Jumlah blok IMPORTRANGE dalam rencana salah")
    return found


def _check_values(book, plan):
    contract = plan["publication"]
    book.check_tabs(contract["tab_ids"])
    if set(book.tabs) != book.nonempty:
        raise ValueError("Tab wajib kosong: " + ", ".join(sorted(set(book.tabs) - book.nonempty)))
    for addr, cell in book.cells.items():
        effective = cell.get("effectiveValue", {})
        if ("errorValue" in effective or effective.get("stringValue") in {"#REF!", "#DIV/0!", "#VALUE!", "#NUM!", "#NAME?", "#N/A", "#NULL!", "#ERROR!"}
                or (cell.get("userEnteredValue", {}).get("formulaValue") and not effective)):
            raise ValueError(f"Rumus gagal atau belum selesai di {addr}")
    if book.value("Data_5_FAT!B1") != contract["analyst_spreadsheet_id"]:
        raise ValueError("ID sumber pada Data_5_FAT berbeda")
    if book.value("Jejak_Audit!D13") != _plan_hash(plan):
        raise ValueError("Tahap A belum diterapkan untuk versi laporan ini")
    formulas = _planned_formulas(plan)
    for addr in (*contract.get("optional_cells", {}), *contract["expected_cells"], *contract["zero_cells"], *contract["status_cells"]):
        actual = book.cells.get(addr, {}).get("userEnteredValue", {}).get("formulaValue")
        if not formulas.get(addr) or actual != formulas[addr]:
            raise ValueError(f"Rumus kontrol berbeda atau diganti nilai tetap di {addr}")
    for addr, formula in _imports(plan, formulas).items():
        if book.cells.get(addr, {}).get("userEnteredValue", {}).get("formulaValue") != formula or book.value(addr) in (None, ""):
            raise ValueError(f"Akses atau rumus IMPORTRANGE belum cocok di {addr}")
    if "numberValue" not in book.cells["Data_5_FAT!K3"]["effectiveValue"]:
        raise ValueError("Hasil akses IMPORTRANGE di K3 belum berupa angka")
    for addr, expected in {**contract["expected_cells"], **dict.fromkeys(contract["zero_cells"], 0)}.items():
        raw = book.cells.get(addr, {}).get("effectiveValue", {})
        if "numberValue" not in raw or numeric(expected) is None or numeric(raw["numberValue"]) != numeric(expected):
            raise ValueError(f"Selisih atau angka kosong di {addr}: harapan {expected}, terbaca {book.value(addr)}")
    for addr, expected in contract.get("optional_cells", {}).items():
        raw = book.cells.get(addr, {}).get("effectiveValue", {})
        if numeric(expected) is None:
            ok = raw.get("stringValue") == expected
        else:
            ok = "numberValue" in raw and numeric(raw["numberValue"]) == numeric(expected)
        if not ok:
            raise ValueError(f"Nilai di {addr} tidak sesuai dengan bukti penutupan")
    for addr, expected in contract["status_cells"].items():
        if book.value(addr) != expected:
            raise ValueError(f"Status di {addr} belum {expected}")


def _chart_requests(plan):
    charts = deepcopy(plan["stage_b_chart_requests"])
    if not charts:
        raise ValueError("Rencana belum memiliki grafik")
    for request in charts:
        chart = request["addChart"]["chart"]
        anchor = chart["position"]["overlayPosition"]["anchorCell"]
        key = json.dumps(anchor, sort_keys=True).encode()
        chart.setdefault("chartId", int.from_bytes(hashlib.sha256(key).digest()[:4], "big") & 0x7fffffff)
    return charts


def _hidden(contract, hidden):
    return {"updateSheetProperties": {"properties": {"sheetId": contract["tab_ids"]["Data_5_FAT"], "hidden": hidden}, "fields": "hidden"}}


def _audit_cell(contract, column, value):
    return {"updateCells": {"start": {"sheetId": contract["tab_ids"]["Jejak_Audit"], "rowIndex": 12, "columnIndex": column},
                            "rows": [{"values": [{"userEnteredValue": {"stringValue": value}}]}], "fields": "userEnteredValue"}}


def _status(contract, status):
    return _audit_cell(contract, 1, status)


def _plan_hash(plan):
    contents = [plan[key] for key in ("publication", "stage_a_requests", "stage_b_chart_requests")]
    return hashlib.sha256(json.dumps(contents, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def prepare_reporting(client, target, plan):
    contract = _source(client, target, plan)
    book = Workbook(client.read(target), target)
    book.check_tabs(contract["tab_ids"])
    _imports(plan)
    if any("addChart" in r for r in plan["stage_a_requests"]):
        raise ValueError("Tahap A memuat grafik")
    stamp = _plan_hash(plan)
    if book.value("Jejak_Audit!D13") == stamp:
        try:
            _check_values(book, plan)
        except ValueError:
            pass
        else:
            if book.value("Jejak_Audit!B13") == "MATCHED":
                return verify_reporting(client, target, plan)
            return {"status": "PENDING", "spreadsheet_id": target}
    client.batch(target, [*plan["stage_a_requests"], _hidden(contract, False),
                          _audit_cell(contract, 3, stamp), _status(contract, "PENDING")])
    return {"status": "PENDING", "spreadsheet_id": target}


def _final_check(book, plan):
    _check_values(book, plan)
    contract = plan["publication"]
    if book.tabs["Data_5_FAT"].get("hidden") is not True:
        raise ValueError("Tab Data_5_FAT masih terlihat")
    for request in _chart_requests(plan):
        chart = request["addChart"]["chart"]
        owner = chart["position"]["overlayPosition"]["anchorCell"]["sheetId"]
        if book.tabs.get(book.chart_ids.get(chart["chartId"]), {}).get("sheetId") != owner:
            raise ValueError("Grafik wajib belum tersedia di tab tujuan")


def _receipt(contract, target, plan_hash):
    return {"schema_version": "verifat-reporting-readback/1", "status": "MATCHED", "spreadsheet_id": target,
            **{k: contract[k] for k in ("company_id", "entity_id", "period_id", "cycle", "analyst_spreadsheet_id")},
            "verified_at_utc": datetime.now(timezone.utc).isoformat(), "plan_sha256": plan_hash,
            "checked_amounts": contract["expected_cells"], "checked_comparisons": contract.get("optional_cells", {}),
            "zero_cells": dict.fromkeys(contract["zero_cells"], 0)}


def _target(client, target, plan):
    contract = plan["publication"]
    if spreadsheet_id(target, "Reporting") == spreadsheet_id(contract["analyst_spreadsheet_id"], "Analyst"):
        raise ValueError("Analyst dan Reporting harus memiliki ID berbeda")
    book = Workbook(client.read(target), target)
    book.check_tabs(contract["tab_ids"])
    return book


def _revoke(client, target, plan, book):
    if book.value("Jejak_Audit!D13") == _plan_hash(plan) and book.value("Jejak_Audit!B13") == "MATCHED":
        client.batch(target, [_status(plan["publication"], "PENDING")])


def finish_reporting(client, target, plan):
    book = _target(client, target, plan)
    _revoke(client, target, plan, book)
    contract = _source(client, target, plan)
    _check_values(book, plan)
    charts = []
    for request in _chart_requests(plan):
        chart = request["addChart"]["chart"]
        if chart["chartId"] in book.chart_ids:
            charts.append({"updateChartSpec": {"chartId": chart["chartId"], "spec": chart["spec"]}})
        else:
            charts.append(request)
    client.batch(target, [*charts, _hidden(contract, True)])
    _final_check(Workbook(client.read(target), target), plan)
    client.batch(target, [_status(contract, "MATCHED")])
    try:
        return verify_reporting(client, target, plan)
    except Exception:
        client.batch(target, [_status(contract, "PENDING")])
        raise


def verify_reporting(client, target, plan):
    book = _target(client, target, plan)
    try:
        contract = _source(client, target, plan)
        _final_check(book, plan)
        if book.value("Jejak_Audit!B13") != "MATCHED":
            raise ValueError("Penerbitan belum selesai")
    except ValueError:
        _revoke(client, target, plan, book)
        raise
    return _receipt(contract, target, book.value("Jejak_Audit!D13"))


def require_delivery_receipt(receipt, *, company_id, entity_id, period_id, cadence, spreadsheet_id):
    expected = {"schema_version": "verifat-reporting-readback/1", "status": "MATCHED", "company_id": company_id,
                "entity_id": entity_id, "period_id": period_id, "cycle": cycle_name(cadence), "spreadsheet_id": spreadsheet_id}
    if not all(expected.values()) or not isinstance(receipt, dict) or any(receipt.get(k) != v for k, v in expected.items()):
        raise ValueError("Bukti readback tidak cocok dengan laporan atau workbook tujuan")
    diffs = receipt.get("zero_cells")
    if entity_id == company_id:
        required = {f"Jejak_Audit!C{i}" for i in range(3, 8)}
    else:
        required = {f"Jejak_Audit!B{i}" for i in (10, 11, 12, *range(14, 20))}
    if (not re.fullmatch("[a-f0-9]{64}", str(receipt.get("plan_sha256", ""))) or not receipt.get("checked_amounts")
            or not receipt.get("verified_at_utc") or not receipt.get("analyst_spreadsheet_id")
            or receipt["analyst_spreadsheet_id"] == spreadsheet_id or not isinstance(diffs, dict)
            or not required.issubset(diffs) or any(type(v) not in (int, float) or v != 0 for v in diffs.values())):
        raise ValueError("Bukti pemeriksaan silang tidak lengkap")
