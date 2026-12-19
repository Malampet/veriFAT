"""Pengujian mode periode berjalan dinamis (MTD, QTD, YTD), pro-rata, EAC, 6 tie-out Rp 0, dan pagar terbitan 422."""

from __future__ import annotations

from decimal import Decimal
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from web.backend.api.schemas import PeriodProgress, ReportRow
from web.backend.services.financial_reports import calculate
from web.backend.tests.conftest import COMPANY_ID, ROOT, fill_valid_findings


def _row_by_key(report: dict[str, Any], section_key: str, row_key: str) -> dict[str, Any]:
    section = next(sec for sec in report["sections"] if sec["key"] == section_key)
    return next(row for row in section["rows"] if row["key"] == row_key)


def test_closed_periods_stay_final_and_publishable(api_env: dict[str, Any]) -> None:
    admin: TestClient = api_env["admin"]

    # 1. Bulanan 2026-11 (periode selesai) -> FINAL, tidak diblokir, tanpa kolom pro-rata.
    base_nov = f"/api/v1/work/{COMPANY_ID}/bu_04_coffee/monthly/2026-11"
    ws_nov = admin.get(base_nov)
    assert ws_nov.status_code == 200, ws_nov.text
    rep_nov = ws_nov.json()["report"]
    pp_nov = PeriodProgress.model_validate(rep_nov["period_progress"])
    assert pp_nov.is_open is False
    assert pp_nov.mode == "FINAL"
    assert pp_nov.as_of == "2026-12-18"
    assert pp_nov.period_start == "2026-11-01"
    assert pp_nov.period_end == "2026-11-30"
    assert pp_nov.elapsed_days == 30
    assert pp_nov.total_days == 30
    assert pp_nov.progress_ratio == "1.0000"
    assert pp_nov.publish_blocked is False
    assert pp_nov.message == ""
    rev_nov = _row_by_key(rep_nov, "Laba_Rugi", "GRP-4100")
    assert "prorata_budget" not in rev_nov
    assert "eac" not in rev_nov

    # 2. Triwulanan 2026-09 (Q3 selesai) -> FINAL dan publish_blocked False.
    ws_q3 = admin.get(f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/quarterly/2026-09")
    assert ws_q3.status_code == 200, ws_q3.text
    pp_q3 = PeriodProgress.model_validate(ws_q3.json()["report"]["period_progress"])
    assert pp_q3.is_open is False
    assert pp_q3.mode == "FINAL"
    assert pp_q3.publish_blocked is False

    # 3. POST /publish pada 2026-11 berjalan normal (200 OK).
    rev = ws_nov.json()["revision"]
    saved = admin.put(f"{base_nov}/draft", json={"expected_revision": rev, "draft": fill_valid_findings(ws_nov.json())})
    assert saved.status_code == 200, saved.text
    rev = saved.json()["revision"]
    run_res = admin.post(
        f"{base_nov}/runs",
        json={"expected_revision": rev, "pdf": False},
        headers={"Idempotency-Key": "open-period-nov-run"},
    )
    assert run_res.status_code == 200, run_res.text
    pub_res = admin.post(
        f"{base_nov}/publish",
        json={"expected_revision": rev, "run_id": run_res.json()["id"]},
        headers={"Idempotency-Key": "open-period-nov-pub"},
    )
    assert pub_res.status_code == 200, pub_res.text
    assert pub_res.json()["version"] == 1


def test_open_period_mtd_qtd_ytd_prorata_eac_and_zero_tie_outs(isolated_db: Path) -> None:
    cases = (
        ("bu_04_coffee", "monthly", "2026-12", "MTD", 18, 31, "0.5806", "2026-12-01", "2026-12-31"),
        ("bu_04_coffee", "quarterly", "2026-12", "QTD", 79, 92, "0.8587", "2026-10-01", "2026-12-31"),
        ("bu_04_coffee", "annual", "2026-12", "YTD", 352, 365, "0.9644", "2026-01-01", "2026-12-31"),
        (COMPANY_ID, "monthly", "2026-12", "MTD", 18, 31, "0.5806", "2026-12-01", "2026-12-31"),
        (COMPANY_ID, "quarterly", "2026-12", "QTD", 79, 92, "0.8587", "2026-10-01", "2026-12-31"),
        (COMPANY_ID, "annual", "2026-12", "YTD", 352, 365, "0.9644", "2026-01-01", "2026-12-31"),
    )

    for entity_id, cycle, period_id, exp_mode, exp_elapsed, exp_total, exp_ratio, exp_start, exp_end in cases:
        report = calculate(ROOT, isolated_db, COMPANY_ID, entity_id, cycle, period_id)
        pp = PeriodProgress.model_validate(report["period_progress"])
        assert pp.is_open is True
        assert pp.mode == exp_mode
        assert pp.as_of == "2026-12-18"
        assert pp.period_start == exp_start
        assert pp.period_end == exp_end
        assert pp.elapsed_days == exp_elapsed
        assert pp.total_days == exp_total
        assert pp.progress_ratio == exp_ratio
        assert pp.publish_blocked is True
        assert exp_mode in pp.message and "18 Desember 2026" in pp.message
        assert "\u2014" not in pp.message and "\u2013" not in pp.message

        # Seluruh 6 tie-out (dan eliminasi grup bila grup) wajib tepat Rp 0.00.
        assert report["ready"] is True, [c for c in report["checks"] if not c["passed"]]
        assert all(c["passed"] and c["diff_idr"] == "0.00" for c in report["checks"])

        rev = ReportRow.model_validate(_row_by_key(report, "Laba_Rugi", "GRP-4100"))
        assert rev.value is not None
        assert rev.budget is not None
        assert rev.prorata_budget is not None
        assert rev.prorata_bva is not None
        assert rev.prorata_bva_pct is not None
        assert rev.prorata_forecast is not None
        assert rev.prorata_fva is not None
        assert rev.eac is not None
        assert rev.is_provisional_accrual is False

        # Verifikasi aritmetika Decimal pro-rata dan EAC: prorata_bva == value - prorata_budget; EAC > value.
        assert Decimal(rev.prorata_budget) < Decimal(rev.budget)
        assert Decimal(rev.prorata_bva) == Decimal(rev.value) - Decimal(rev.prorata_budget)
        assert Decimal(rev.eac) > Decimal(rev.value)

        # Verifikasi penanda akrual sementara pada Neraca dan Pajak.
        for sec_k, acc_k in (("Neraca", "BS-INV"), ("Neraca", "BS-FA"), ("Neraca", "BS-TAX"), ("Pajak", "TX-PPH"), ("Laba_Rugi", "GRP-7100")):
            row = _row_by_key(report, sec_k, acc_k)
            assert row["is_provisional_accrual"] is True
        assert _row_by_key(report, "Neraca", "BS-CASH")["is_provisional_accrual"] is False
        assert _row_by_key(report, "Arus_Kas", "CF-CFO")["is_provisional_accrual"] is False

        # Verifikasi pos saldo Neraca tidak dipotong proporsional (prorata_budget == budget).
        bs_ta = _row_by_key(report, "Neraca", "BS-TA")
        assert bs_ta["prorata_budget"] == bs_ta["budget"]
        assert bs_ta["value"] == _row_by_key(report, "Neraca", "BS-TLE")["value"]

    # Khusus Bulanan 2026-12: pendapatan MTD harus sekitar 18/31 dari anggaran bulan penuh (sekitar 58%).
    dec_report = calculate(ROOT, isolated_db, COMPANY_ID, "bu_04_coffee", "monthly", "2026-12")
    dec_rev = _row_by_key(dec_report, "Laba_Rugi", "GRP-4100")
    ratio_val = Decimal(dec_rev["value"]) / Decimal(dec_rev["budget"])
    assert Decimal("0.55") <= ratio_val <= Decimal("0.65")


def test_publish_blocked_with_http_422_for_open_period_2026_12(api_env: dict[str, Any]) -> None:
    admin: TestClient = api_env["admin"]
    base_dec = f"/api/v1/work/{COMPANY_ID}/bu_04_coffee/monthly/2026-12"

    ws_res = admin.get(base_dec)
    assert ws_res.status_code == 200, ws_res.text
    ws_data = ws_res.json()
    assert ws_data["report"]["period_progress"]["is_open"] is True
    assert ws_data["report"]["period_progress"]["publish_blocked"] is True

    rev = ws_data["revision"]
    save_res = admin.put(f"{base_dec}/draft", json={"expected_revision": rev, "draft": fill_valid_findings(ws_data)})
    assert save_res.status_code == 200, save_res.text
    rev = save_res.json()["revision"]

    run_res = admin.post(
        f"{base_dec}/runs",
        json={"expected_revision": rev, "pdf": False},
        headers={"Idempotency-Key": "open-period-dec-run"},
    )
    assert run_res.status_code == 200, run_res.text
    assert run_res.json()["ready"] is True

    pub_res = admin.post(
        f"{base_dec}/publish",
        json={"expected_revision": rev, "run_id": run_res.json()["id"]},
        headers={"Idempotency-Key": "open-period-dec-pub"},
    )
    assert pub_res.status_code == 422, pub_res.text
    assert "Periode berjalan belum tutup buku" in pub_res.json()["detail"]
