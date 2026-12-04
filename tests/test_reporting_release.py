from copy import deepcopy

import pytest

from engine.opsi1_reporting_builder import build_opsi1_reporting_batch_requests
from engine import FAT_REPORT_SCOPE


def statements():
    return {
        "entity_id": "bu_01_fnb", "company_id": "company_a", "entity_name": "Unit Uji",
        "period_id": "2026-09", "is_provisional": False,
        "laba_rugi": {"total_rev": "100", "net_income": "70", "total_cogs": "0"},
        "neraca": {"total_assets": "220"},
        "arus_kas": {"cash_begin": "100", "cash_end": "170", "cfo": "70", "cfi": "0", "cff": "0"},
        "pajak": {"ebt": "70", "pph_badan_est": "0"},
        "proyeksi_kas": {"months": [{"period_id": f"2027-{n:02}", "opening_cash_idr": "170"} for n in range(1,7)]},
        "tie_outs": [{"code": f"TO-{i}", "passed": True, "diff_idr": "0.00"} for i in range(1,7)],
    }


def build(source):
    return build_opsi1_reporting_batch_requests(statements(), dict(zip(FAT_REPORT_SCOPE, range(1,6))), 6, 7,
                                               analyst_spreadsheet_id=source)


def test_source_is_required():
    with pytest.raises(ValueError, match="Analyst"):
        build("")


def test_batch_has_two_separate_stages():
    plan = build("analyst_id")
    assert plan["requests"] == plan["stage_a_requests"]
    assert not any("addChart" in r for r in plan["stage_a_requests"])
    assert len(plan["stage_b_chart_requests"]) == 6
    assert not any("SESUAI SPT" in str(r) for r in plan["stage_a_requests"])
    assert all(row["passed"] for row in statements()["tie_outs"])


def test_old_reader_does_not_certify_empty_tab(tmp_path):
    from tools.verify_phase6_readback import audit_readback
    source = tmp_path / "readback.txt"
    source.write_text("--- Neraca ---\n[]", encoding="utf-8")
    assert audit_readback("uji", "reporting", source, ["Neraca"])["status"] != "MATCHED"
