"""Pengujian Ruang 1: pemantauan kas harian/mingguan, runway, dan tagihan belum dibayar 2026."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from web.backend.tools.seed_2026_jan_sep import COMPANY_ID, UNIT_IDS


def test_monitoring_overview_covers_jan_to_dec_2026_for_units_and_group(api_env: dict[str, Any]):
    admin = api_env["admin"]

    unit_liquids: list[Decimal] = []
    for unit_id in UNIT_IDS:
        resp = admin.get(
            f"/api/v1/monitoring/{COMPANY_ID}/{unit_id}/overview",
            params={"start_date": "2026-01-05", "end_date": "2026-09-27"},
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["is_group"] is False
        assert data["start_date"] == "2026-01-05"
        assert data["end_date"] == "2026-09-27"
        assert len(data["weekly_series"]) == 38
        assert len(data["daily_series"]) == 38 * 7
        assert data["summary"]["cash_band"] in {"green", "amber", "red"}
        assert isinstance(data["summary"]["liquid_cash_idr"], str)
        unit_liquids.append(Decimal(data["summary"]["liquid_cash_idr"]))

    # Verifikasi kesinambungan saldo penutup 27 Sep 2026 pada endpoint monitoring untuk 3 unit bot & unit ke-4 positif.
    assert unit_liquids[:3] == [
        Decimal("1276486134.10"),
        Decimal("1845690880.54"),
        Decimal("1208252015.36"),
    ]
    assert unit_liquids[3] > Decimal("0.00")

    # Agregasi grup untuk rentang yang sama = tepat jumlah ke-4 unit.
    grp = admin.get(
        f"/api/v1/monitoring/{COMPANY_ID}/{COMPANY_ID}/overview",
        params={"start_date": "2026-01-05", "end_date": "2026-09-27"},
    )
    assert grp.status_code == 200, grp.text
    gdata = grp.json()
    assert gdata["is_group"] is True
    assert len(gdata["units"]) == 4
    assert Decimal(gdata["summary"]["liquid_cash_idr"]) == sum(unit_liquids, Decimal("0.00"))
    assert len(gdata["monthly_series"]) == 9

    # Pastikan setahun penuh 2026 pada grup memiliki 12 bulan, 51 pekan tanpa celah 2026-11-30 (tanpa jatuh palsu).
    grp_full = admin.get(
        f"/api/v1/monitoring/{COMPANY_ID}/{COMPANY_ID}/overview",
        params={"start_date": "2026-01-01", "end_date": "2026-12-31"},
    )
    assert grp_full.status_code == 200, grp_full.text
    gf = grp_full.json()
    assert len(gf["monthly_series"]) == 12
    assert gf["monthly_series"][0]["period_id"] == "2026-01"
    assert gf["monthly_series"][-1]["period_id"] == "2026-12"
    nov30_wk = next(w for w in gf["weekly_series"] if w["week_start_date"] == "2026-11-30")
    nov23_wk = next(w for w in gf["weekly_series"] if w["week_start_date"] == "2026-11-23")
    assert Decimal(nov30_wk["closing_balance"]) >= Decimal(nov23_wk["closing_balance"]) * Decimal("0.90")

    # Filter rentang terbalik harus ditolak HTTP 422.
    bad = admin.get(
        f"/api/v1/monitoring/{COMPANY_ID}/bu_01_fnb/overview",
        params={"start_date": "2026-10-01", "end_date": "2026-09-01"},
    )
    assert bad.status_code == 422


def test_monitoring_payables_filters_and_monthly_spend_ap(api_env: dict[str, Any]):
    admin = api_env["admin"]

    all_resp = admin.get(f"/api/v1/monitoring/{COMPANY_ID}/{COMPANY_ID}/payables")
    assert all_resp.status_code == 200, all_resp.text
    data = all_resp.json()
    assert data["is_group"] is True
    assert len(data["monthly_spend_ap"]) == 12
    assert data["summary"]["total_open_count"] > 0
    assert data["summary"]["overdue_count"] > 0
    assert data["summary"]["due_7d_count"] > 0
    assert Decimal(data["summary"]["total_open_idr"]) > Decimal("0.00")

    overdue_resp = admin.get(
        f"/api/v1/monitoring/{COMPANY_ID}/bu_01_fnb/payables",
        params={"status": "overdue"},
    )
    assert overdue_resp.status_code == 200
    overdue_items = overdue_resp.json()["invoices"]
    assert overdue_items and all(item["aging_bucket"] == "overdue" for item in overdue_items)

    search_resp = admin.get(
        f"/api/v1/monitoring/{COMPANY_ID}/bu_01_fnb/payables",
        params={"search": "Sumber Pangan"},
    )
    assert search_resp.status_code == 200
    found = search_resp.json()["invoices"]
    assert found and all("Sumber Pangan" in item["supplier_name"] for item in found)

    bad_status = admin.get(
        f"/api/v1/monitoring/{COMPANY_ID}/bu_01_fnb/payables",
        params={"status": "status_salah"},
    )
    assert bad_status.status_code == 422
