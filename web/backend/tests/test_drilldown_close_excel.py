"""Pengujian Fase 4: Penelusuran varians (drill-down Rp 0), Daftar Periksa Tutup Buku, dan ekspor Excel .xlsx."""

from __future__ import annotations

import io
from typing import Any

from fastapi.testclient import TestClient
from openpyxl import load_workbook

from web.backend.tests.conftest import COMPANY_ID, fill_valid_findings


def test_account_drilldown_reconciles_to_zero_and_variance_bridge(api_env: dict[str, Any]) -> None:
    admin: TestClient = api_env["admin"]
    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    res = admin.get(f"{base}/drilldown", params={"account_key": "GRP-4100"})
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["summary"]["reconciled"] is True
    assert data["summary"]["reconciliation_diff_idr"] == "0.00"
    assert data["summary"]["ledger_actual_idr"] == data["summary"]["lines_sum_idr"]
    assert data["summary"]["line_count"] >= 2
    assert len(data["variance_bridge"]) == 3


def test_close_checklist_and_excel_export_6_sheets(api_env: dict[str, Any]) -> None:
    admin: TestClient = api_env["admin"]
    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    # 1. Daftar Periksa Tutup Buku awal: actuals_uploaded otomatis done, tapi group_ready False
    chk1 = admin.get(f"{base}/close-checklist")
    assert chk1.status_code == 200, chk1.text
    d1 = chk1.json()
    assert d1["group_ready"] is False
    assert len(d1["units"]) == 4
    fnb_unit = next(u for u in d1["units"] if u["entity_id"] == "bu_01_fnb")
    assert any(s["step_key"] == "actuals_uploaded" and s["status"] == "done" for s in fnb_unit["steps"])

    # 2. Perbarui langkah manual analyst_reviewed -> done
    upd = admin.put(
        f"{base}/close-checklist/bu_01_fnb/analyst_reviewed",
        json={"status": "done", "note": "Seluruh pos telah diverifikasi analis."},
    )
    assert upd.status_code == 200, upd.text
    fnb_after = next(u for u in upd.json()["units"] if u["entity_id"] == "bu_01_fnb")
    assert any(s["step_key"] == "analyst_reviewed" and s["status"] == "done" for s in fnb_after["steps"])

    # 3. Terbitkan versi resmi lalu unduh paket Excel (.xlsx) 6 sheet terformat
    ws = admin.get(base).json()
    rev = ws["revision"]
    save_res = admin.put(f"{base}/draft", json={"expected_revision": rev, "draft": fill_valid_findings(ws)})
    rev = save_res.json()["revision"]
    run_id = admin.post(
        f"{base}/runs",
        json={"expected_revision": rev, "pdf": False},
        headers={"Idempotency-Key": "run-fase4-xlsx"},
    ).json()["id"]
    pub_id = admin.post(
        f"{base}/publish",
        json={"expected_revision": rev, "run_id": run_id},
        headers={"Idempotency-Key": "pub-fase4-xlsx"},
    ).json()["id"]

    xlsx_res = admin.get(f"{base}/publications/{pub_id}/export.xlsx")
    assert xlsx_res.status_code == 200, xlsx_res.text
    assert "spreadsheetml.sheet" in xlsx_res.headers["content-type"]

    wb = load_workbook(io.BytesIO(xlsx_res.content))
    assert wb.sheetnames == [
        "1_Ringkasan",
        "2_Laba_Rugi",
        "3_Arus_Kas",
        "4_Neraca",
        "5_Pajak_Temuan",
        "6_Proyeksi_Kas",
    ]
    assert wb["2_Laba_Rugi"].max_row >= 5
