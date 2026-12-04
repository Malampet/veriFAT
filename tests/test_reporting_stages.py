"""Baca ulang memakai bentuk respons Sheets v4, tanpa akun atau jaringan."""
import re
from copy import deepcopy

import pytest

from engine import reporting_release as release
from test_reporting_release import build


def cell(tab, address, effective, formula=None):
    letters, row = re.fullmatch(r"([A-Z]+)([0-9]+)", address).groups()
    col = 0
    for letter in letters:
        col = col * 26 + ord(letter) - 64
    value = {"effectiveValue": effective}
    if formula:
        value["userEnteredValue"] = {"formulaValue": formula}
    tab["data"].append({"startRow": int(row)-1, "startColumn": col-1, "rowData": [{"values": [value]}]})
    return value


class Sheets:
    def __init__(self, plan):
        p = plan["publication"]
        self.source_id = p["analyst_spreadsheet_id"]
        self.audit_id = p["tab_ids"]["Jejak_Audit"]
        self.tabs = {name: {"properties": {"sheetId": sid, "title": name}, "data": [], "charts": []}
                     for name, sid in p["tab_ids"].items()}
        self.source = {"properties": {"sheetId": 10, "title": "Data_Deret_12B"}, "data": []}
        for c, key in zip("ABCD", ("company_id", "entity_id", "period_id", "cycle")):
            cell(self.source, c + str(p["source_row"]), {"stringValue": p[key]})
        self.requests = []
        self.control = {}
        self.tab_by_id = {t["properties"]["sheetId"]: t for t in self.tabs.values()}
        formulas = {}
        for req in plan["stage_a_requests"]:
            repeat = req.get("repeatCell", {})
            rg = repeat.get("range", {})
            if rg and "formulaValue" in repeat.get("cell", {}).get("userEnteredValue", {}):
                tab = self.tab_by_id[rg["sheetId"]]["properties"]["title"]
                formulas[f"{tab}!{release._column(rg.get('startColumnIndex',0)+1)}{rg.get('startRowIndex',0)+1}"] = repeat["cell"]["userEnteredValue"]["formulaValue"]
            update = req.get("updateCells", {})
            if update:
                start = update["start"]
                tab = self.tab_by_id[start["sheetId"]]["properties"]["title"]
                for r, row in enumerate(update.get("rows", []), start.get("rowIndex",0)+1):
                    for c, data in enumerate(row["values"], start.get("columnIndex",0)+1):
                        if "formulaValue" in data.get("userEnteredValue", {}):
                            formulas[f"{tab}!{release._column(c)}{r}"] = data["userEnteredValue"]["formulaValue"]
        for key, expected in {**p["expected_cells"], **p.get("optional_cells", {}), **dict.fromkeys(p["zero_cells"], 0), **p["status_cells"]}.items():
            number = release.numeric(expected)
            raw = {"numberValue": float(number)} if number is not None else {"stringValue": expected}
            tab, address = key.split("!")
            self.control[key] = cell(self.tabs[tab], address, raw, formulas[key])
        for key, formula in release._imports(plan).items():
            self.control[key] = cell(self.tabs["Data_5_FAT"], key.split("!")[1], {"numberValue": 100}, formula)
        cell(self.tabs["Data_5_FAT"], "B1", {"stringValue": self.source_id})
        self.state = cell(self.tabs["Jejak_Audit"], "B13", {"stringValue": "PENDING"})

        self.stamp = cell(self.tabs["Jejak_Audit"], "D13", {"stringValue": ""})

    def read(self, target, ranges=()):
        return {"spreadsheetId": target, "sheets": deepcopy([self.source] if target == self.source_id else list(self.tabs.values()))}

    def batch(self, target, requests):
        self.requests.append(requests)
        for req in requests:
            if "addChart" in req:
                chart = req["addChart"]["chart"]
                tab = self.tab_by_id[chart["position"]["overlayPosition"]["anchorCell"]["sheetId"]]
                tab["charts"].append({"chartId":chart["chartId"]})
            if "hidden" in req.get("updateSheetProperties", {}).get("properties", {}):
                self.tabs["Data_5_FAT"]["properties"]["hidden"] = req["updateSheetProperties"]["properties"]["hidden"]
            if req.get("updateCells", {}).get("start") == {"sheetId": self.audit_id,"rowIndex": 12,"columnIndex": 1}:
                self.state["effectiveValue"] = req["updateCells"]["rows"][0]["values"][0]["userEnteredValue"]
            if req.get("updateCells", {}).get("start") == {"sheetId": self.audit_id,"rowIndex": 12,"columnIndex": 3}:
                self.stamp["effectiveValue"] = req["updateCells"]["rows"][0]["values"][0]["userEnteredValue"]


def test_authorization_precedes_charts_and_match_survives_retry():
    plan = build("analyst_id")
    api = Sheets(plan)
    assert release.prepare_reporting(api, "report_id", plan)["status"] == "PENDING"
    assert not any("addChart" in req for req in api.requests[0])
    release.prepare_reporting(api, "report_id", plan)
    assert len(api.requests) == 1
    receipt = release.finish_reporting(api, "report_id", plan)
    assert receipt["status"] == "MATCHED"
    assert api.tabs["Data_5_FAT"]["properties"]["hidden"]
    assert len([r for r in api.requests[1] if "addChart" in r]) == 6
    release.finish_reporting(api, "report_id", plan)
    assert sum(len(tab["charts"]) for tab in api.tabs.values()) == 6
    release.require_delivery_receipt(receipt, company_id="company_a", entity_id="bu_01_fnb",
                                     period_id="2026-09", cadence="monthly", spreadsheet_id="report_id")


@pytest.mark.parametrize("fault", ["formula_error", "empty", "one_rupiah", "wrong_source", "blank_zero", "static_amount", "false_control"])
def test_invalid_data_stops_before_charts(fault):
    plan = build("analyst_id")
    api = Sheets(plan)
    release.prepare_reporting(api, "report_id", plan)
    api.requests.clear()
    if fault == "formula_error":
        api.control["Data_5_FAT!K3"]["effectiveValue"] = {"errorValue": {"type": "REF", "message": "#REF!"}}
    if fault == "empty":
        api.tabs["Pajak"]["data"].clear()
    if fault == "one_rupiah":
        api.control["Laba Rugi!J30"]["effectiveValue"] = {"numberValue": 99}
    if fault == "wrong_source":
        cell(api.source, "B151", {"stringValue": "bu_02"})
    if fault == "blank_zero":
        api.control["Jejak_Audit!B14"]["effectiveValue"] = {}
    if fault == "static_amount":
        api.control["Laba Rugi!J30"].pop("userEnteredValue")
    if fault == "false_control":
        api.control["Jejak_Audit!C14"]["userEnteredValue"] = {"formulaValue": '="COCOK"'}
    with pytest.raises(ValueError):
        release.finish_reporting(api, "report_id", plan)
    assert not api.requests

def test_finish_needs_matching_stage_a_even_if_numbers_look_right():
    plan = build("analyst_id")
    api = Sheets(plan)
    with pytest.raises(ValueError):
        release.finish_reporting(api, "report_id", plan)
    assert not api.requests


def test_paid_amount_and_filing_status_require_exact_voucher_values():
    from engine.opsi1_reporting_builder import build_opsi1_reporting_batch_requests
    from engine import FAT_REPORT_SCOPE
    from test_reporting_release import statements
    st = statements()
    st["pajak"]["payment_evidence"] = {"pph_badan": {"paid_idr": "20", "payment_reference": "BPN-01",
                                                   "filing_reference": "BPE-01", "filing_status": "Dilaporkan"}}
    plan = build_opsi1_reporting_batch_requests(st, dict(zip(FAT_REPORT_SCOPE, range(1,6))), 6, 7,
                                                analyst_spreadsheet_id="analyst_id")
    api = Sheets(plan)
    release.prepare_reporting(api,"report_id",plan)
    api.control["Pajak!R19"]["effectiveValue"] = {"numberValue": 21}
    with pytest.raises(ValueError, match="Pajak!R19"):
        release.finish_reporting(api, "report_id", plan)
    api.control["Pajak!R19"]["effectiveValue"] = {"numberValue": 20}
    api.control["Pajak!T19"]["effectiveValue"] = {"stringValue": "Belum dilaporkan"}
    with pytest.raises(ValueError, match="Pajak!T19"):
        release.finish_reporting(api, "report_id", plan)

def test_reading_changed_workbook_revokes_previous_match():
    plan = build("analyst_id")
    api = Sheets(plan)
    release.prepare_reporting(api, "report_id", plan)
    release.finish_reporting(api, "report_id", plan)
    api.control["Laba Rugi!J30"]["effectiveValue"] = {"numberValue": 99}
    with pytest.raises(ValueError, match="Laba Rugi!J30"):
        release.verify_reporting(api, "report_id", plan)
    assert api.state["effectiveValue"] == {"stringValue": "PENDING"}
