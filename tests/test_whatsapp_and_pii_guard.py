"""Uji mandiri konektor WhatsApp GoWA dan local-pii-guard di dalam paket SOT_veriFAT_2."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import pytest
from jsonschema import Draft202012Validator, FormatChecker

KIT_ROOT = Path(__file__).resolve().parent.parent
if str(KIT_ROOT) not in sys.path:
    sys.path.insert(0, str(KIT_ROOT))

from engine.pii_guard import PIILeakError, assert_pii_safe, mask_bank_account, sanitize_text  # noqa: E402
from engine.whatsapp_outbound import (  # noqa: E402
    GoWAClient,
    format_daily_digest,
    format_monthly_fpa_digest,
    format_quarterly_or_annual_digest,
    format_weekly_finance_digest,
    normalize_wa_recipient,
    send_with_idempotency,
)


def test_kit_whatsapp_contract_and_pii_guard() -> None:
    schema = json.loads((KIT_ROOT / "contracts" / "whatsapp-outbound.schema.json").read_text(encoding="utf-8"))
    tpl = json.loads((KIT_ROOT / "config" / "templates" / "whatsapp_outbound.approved.json").read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    assert list(Draft202012Validator(schema, format_checker=FormatChecker()).iter_errors(tpl)) == []

    assert mask_bank_account("1234567890") == "****7890"
    assert "[NO-TELP-TERLINDUNGI]" in sanitize_text("Kontak 081234567890")
    with pytest.raises(PIILeakError):
        assert_pii_safe("Kirim ke REKENING: 1234567890", context="kit_test")


def test_kit_wa_cycles_and_idempotency(tmp_path: Path) -> None:
    assert normalize_wa_recipient("081234567890") == "6281234567890@s.whatsapp.net"
    treasury = {
        "entity_name": "PT Mandiri",
        "as_of": "2026-12-31",
        "liquidity": {"bank_name": "Bank Utama", "bank_account_mask": "****1111", "closing_bank": 500000000, "closing_kas": 20000000, "total_liquid_cash": 520000000},
        "daily": {"cash_in": 50000000, "cash_out": 30000000, "net_cashflow": 20000000, "active_warnings": []},
        "weekly": {
            "period_start": "2026-12-25",
            "period_end": "2026-12-31",
            "cash_in": 250000000,
            "cash_out": 200000000,
            "net_cashflow": 50000000,
            "opname_compliant_days": 6,
            "opname_recorded_days": 6,
            "projection_13w": {"base": {"min_balance": 400000000, "min_week": 3}, "ar_delay_10d": {"min_balance": 320000000, "min_week": 4}},
        },
    }
    spend = {
        "entity_name": "PT Mandiri",
        "as_of": "2026-12-31",
        "daily": {"tx_count": 2, "total_spend": 15000000, "kontan": 5000000, "tempo": 10000000, "top_rises": []},
        "weekly": {
            "period_start": "2026-12-25",
            "period_end": "2026-12-31",
            "ap_active": {"total": 40000000, "due_0_7_days": 30000000, "overdue_1_21_days": 10000000, "top_suppliers": [], "other_supplier_count": 0, "other_supplier_total": 0},
            "ap_stale_gt_21": {"total": 0, "invoice_count": 0, "top_suppliers": [], "other_supplier_count": 0, "other_supplier_total": 0, "other_invoice_count": 0},
            "ap_not_yet_due_gt_7": 15000000,
            "ap_total_recorded": 55000000,
            "total_spend": 80000000,
            "wow_pct": 0.02,
            "prev_week_total": 78431000,
            "top_persistent_rises": [],
        },
        "monthly": {"total_spend": 320000000, "ytd_total": 3500000000, "casbon_share_month_pct": 20.0, "casbon_share_ytd_pct": 18.0, "top_red_items": []},
    }
    fpa = {
        "entity_name": "PT Mandiri",
        "period_label": "Desember 2026",
        "ytd_months_count": 12,
        "budget_year": 2026,
        "revenue": {"month_actual": 800000000, "month_external_share_pct": 100.0, "ytd_actual": 9000000000, "ytd_vs_budget_pct": 2.5, "vs_budget_diff": 20000000, "vs_budget_pct": 2.6},
        "hpp": {"month_actual": 320000000, "month_ratio_pct": 40.0, "ytd_actual": 3600000000, "ytd_ratio_pct": 40.0, "vs_budget_diff": -5000000, "vs_budget_pp": -0.5},
        "net_profit": {"month_actual": 210000000, "month_margin_pct": 26.2, "ytd_actual": 2350000000, "ytd_margin_pct": 26.1, "vs_budget_diff": 12000000, "vs_budget_pct": 6.0},
        "tax_reserve_indicative": {"pph_badan_est": 46000000, "ppn_neto": 52000000},
        "findings": ["Realisasi kas dan margin terjaga stabil."],
    }
    annual = {
        "entity_name": "Grup Usaha",
        "period_label": "FY/26",
        "revenue_actual": 9000000000,
        "revenue_vs_budget_pct": 2.5,
        "yoy_label": "+8,4%",
        "net_income_actual": 2350000000,
        "net_margin_pct": 26.1,
        "cash_end": 520000000,
        "runway_days": 42.0,
        "ttc_total": 98000000,
        "ic_status": "MATCHED",
        "revenue_tie_out_diff": 0,
        "findings": ["Selisih rekonsiliasi pendapatan tercatat Rp0."],
    }
    for msg in (
        format_daily_digest(spend, treasury, entity_name="PT Mandiri"),
        format_weekly_finance_digest(spend, treasury, entity_name="PT Mandiri"),
        format_monthly_fpa_digest(fpa, spend, treasury, entity_name="PT Mandiri"),
        format_quarterly_or_annual_digest(annual, cycle_label="Tahunan"),
    ):
        assert "|" not in msg
        assert "\u2014" not in msg and "\u2013" not in msg

    sent: list[str] = []

    class _MockClient(GoWAClient):
        def send_text_message(self, recipient: str, message: str) -> dict[str, Any]:
            sent.append(recipient)
            return {"code": "SUCCESS", "results": {"message_id": "KIT-001"}}

    rcp = tmp_path / "receipts.json"
    c = _MockClient("http://127.0.0.1:3010", "u", "p")
    assert send_with_idempotency(c, "6281234567890", "Ringkasan aman", "co|2026-12-31|daily", receipts_path=rcp, dry_run=False)["status"] == "SENT"
    assert send_with_idempotency(c, "6281234567890", "Ringkasan aman", "co|2026-12-31|daily", receipts_path=rcp, dry_run=False)["status"] == "SKIPPED_DUPLICATE"
    assert len(sent) == 1
