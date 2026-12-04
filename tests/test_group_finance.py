from copy import deepcopy
import json
from pathlib import Path

import pytest

from engine.group_consolidation_engine import run_group_consolidation


SELLER, BUYER = "bu_01_alpha", "bu_02_beta"
RULE = {"rule_id": "ic_01", "elim_type": "revenue_cogs", "seller_entity_id": SELLER,
        "buyer_entity_id": BUYER, "seller_group_account": "GRP-4900", "buyer_group_account": "GRP-5900"}
RULES = {"company_id": "holding_uji", "group_scope_entity_ids": [SELLER, BUYER],
         "matching_tolerance_amount": "1000", "rules": [RULE]}
PROFILES = {e: {"company_id": "holding_uji", "entity_id": e, "sector": "retail",
                "healthy_margin_benchmarks": {"net_margin_min_pct": 10, "min_cash_runway_days": 14}}
            for e in (SELLER, BUYER)}


def row(account, value, party="EXTERNAL", period="2026-01"):
    return {"group_account_code": account, "amount_decimal": str(value),
            "counterparty_entity_id": party, "period_id": period}


def consolidate(seller, buyer=None, rules=RULES):
    books = {SELLER: seller}
    if buyer is not None:
        books[BUYER] = buyer
    return run_group_consolidation("2026-01", rules, PROFILES, entity_ledgers=books)


def test_external_rows_are_not_eliminated():
    bundle = consolidate([row("GRP-4900", 100)], [row("GRP-5900", 100)])
    assert bundle["tie_out_check"]["consolidated_revenue"] == "100.00"


def test_signed_corrections_reverse_the_matching_trade():
    bundle = consolidate([row("GRP-4900", n, BUYER) for n in (100, -30)],
                         [row("GRP-5900", n, SELLER) for n in (100, -30)])
    assert bundle["tie_out_check"]["total_eliminated_revenue"] == "70.00"


def test_partial_match_stays_open_even_inside_legacy_tolerance():
    bundle = consolidate([row("GRP-4900", 100, BUYER)], [row("GRP-5900", 80, SELLER)])
    assert bundle["consolidation_status"] == "blocked_mismatch"
    assert bundle["intercompany_eliminations"][0]["eliminated_amount"] == "0.00"


def test_missing_book_remains_in_scope():
    bundle = consolidate([row("GRP-4100", 100)])
    assert bundle["included_entity_ids"] == [SELLER, BUYER]
    assert bundle["consolidation_status"] == "blocked_mismatch"
    assert BUYER in bundle["provisional_entities"]


def test_rule_cannot_consume_a_leg_twice():
    rules = deepcopy(RULES)
    rules["rules"].append(dict(RULE, rule_id="duplicate"))
    with pytest.raises(ValueError):
        consolidate([row("GRP-4900", 100, BUYER)], [row("GRP-5900", 100, SELLER)], rules)


def test_quarter_retains_january_exception_even_if_march_matches():
    from engine.group_5_fat_aggregator import _cycle_group_checks

    def month(period, **_kwargs):
        book = consolidate([row("GRP-4900", 100, BUYER)],
                           [row("GRP-5900", 80 if period.endswith("01") else 100, SELLER)])
        return {**book, "period_id": period}
    cutoff, checks = _cycle_group_checks("2026-03", False, month)
    assert cutoff["consolidation_status"] == "blocked_mismatch"
    assert list(checks) == ["2026-01", "2026-02", "2026-03"]
    assert "2026-01" in cutoff["intercompany_mismatches"][0]["reason"]


def test_annual_requires_twelve_complete_books_and_capex_must_be_current():
    from engine.group_5_fat_aggregator import _capex_evidence, _cycle_group_checks

    def month(pid):
        book = consolidate([row("GRP-4100", 100)], None if pid.endswith("-02") else [row("GRP-4100", 0)])
        return {**book, "period_id": pid}

    bundle, months = _cycle_group_checks("2026-12", True, month)
    assert len(months) == 12
    assert bundle["consolidation_status"] == "blocked_mismatch"
    assert BUYER in bundle["provisional_entities"]
    stale = {"analytics_bundle": {"company_id": "holding_uji", "entity_id": SELLER,
                                  "period_range": {"end_period_id": "2026-09"},
                                  "target_criteria_evaluation": {"expansion_capacity": {"max_safe_capex": 80}}}}
    assert _capex_evidence(stale, "holding_uji", SELLER, "2026-12") == {}


@pytest.mark.parametrize("size", [2, 10, 30])
def test_summary_mirrors_the_last_member_and_total(size):
    from engine.opsi1_group_reporting_builder import _build_ringkasan_grup_tab_requests

    agg = {"period_id": "2026-03", "quarter_label": "Q1/26", "unit_rows_10": [{}] * size,
           "risk_band_counts": {"red": 0, "amber": 0, "green": size}}
    requests = _build_ringkasan_grup_tab_requests(10, 11, agg, "Triwulanan")
    text = str(requests)
    assert f"=SUM(H18:H{17 + size})" in text
    assert "JUL-SEP" not in text and "NM Q3" not in text


def test_two_unit_quarter_from_books_to_analyst_and_reporting(tmp_path):
    import duckdb
    from engine.duckdb_loader import init_verifat_history_db, ingest_ledger_records, ingest_treasury_period_feed
    from engine.group_5_fat_aggregator import aggregate_group_5_fat_consolidation
    from engine.opsi1_group_analyst_builder import GROUP_ANALYST_12_TABS, build_opsi1_group_analyst_batch_requests
    from engine.opsi1_group_reporting_builder import GROUP_REPORTING_8_TABS, build_opsi1_group_reporting_batch_requests
    from auditor.analytics_auditor import GROUP_CURATED_TAB_KEYS

    db = tmp_path / "group.duckdb"
    init_verifat_history_db(db)
    config = tmp_path / "config"
    (config / "group").mkdir(parents=True)
    (config / "group/intercompany_rules.json").write_text(json.dumps(RULES))
    templates = Path(__file__).resolve().parents[1] / "config/templates"
    company = RULES["company_id"]
    for eid,party in ((SELLER,BUYER), (BUYER,SELLER)):
        folder = config / "entities" / eid
        folder.mkdir(parents=True)
        profile = json.loads((templates / "unit_driver_profile.template.json").read_text())
        profile.update(company_id=company, entity_id=eid, entity_name=eid)
        (folder / "unit_driver_profile.json").write_text(json.dumps(profile))
        common = {"GRP-4100":100, "GRP-6200":20, "GRP-6300":10, "GRP-7100":5,
                  "GRP-1100":110,"BS-TA":200,"BS-TL":75,"BS-EQ":125,"BS-TAX":8,
                  "TX-PPH":5,"TX-RESERVE":8,"TX-TTC":7,"TX-PPN-NET":2,
                  "CF-CFO":15,"CF-CFI":-5,"CF-CFF":0}
        rows = []
        mappings = {}
        for month in range(1,4):
            pid = f"2026-{month:02d}"
            trade = month * 10
            closing_cash = 100 + trade
            intercompany = "GRP-4900" if eid == SELLER else "GRP-5900"
            entries = dict(common, **{intercompany:trade, "GRP-3300":65+(trade if eid==SELLER else -trade)})
            entries["GRP-1100"] = closing_cash
            def ledger(key, amount, **extra):
                category = ("pajak" if key.startswith("TX") else "arus_kas" if key.startswith("CF")
                            else "proyeksi_kas" if key.startswith("CP") else "neraca" if key.startswith(("BS","GRP-1","GRP-3")) else "laba_rugi")
                mappings[key] = {"local_account_code":key,"group_account_code":key,"group_account_name":key,
                                 "statement_category":category,"normal_sign":"debit","aggregation_rule":"sum",
                                 "is_intercompany_eligible":key==intercompany}
                return {"local_account_code":key,"group_account_code":key,"statement_category":category,
                        "amount_decimal":amount,"basis_type":"actual", **extra}
            rows = [ledger(k,v,counterparty_entity_id=party if k==intercompany else "EXTERNAL") for k,v in entries.items()]
            ingest_ledger_records(db, rows, company, eid, pid, "ledger")
            ingest_ledger_records(db,[ledger("CP-OPEN",closing_cash,basis_type="forecast",effective_from=pid+"-01")],
                                  company,eid,f"2026-{month+1:02d}","plan")
            ingest_treasury_period_feed(db,[dict(week_start_date=pid+"-07",opening_balance=closing_cash-10,
                                       cash_in=20,cash_out=10,closing_balance=closing_cash)],company,eid,pid,"cash")
        (folder/"group_coa_map.json").write_text(json.dumps({"company_id":company,"entity_id":eid,"mappings":list(mappings.values())}))
    def quarter():
        return aggregate_group_5_fat_consolidation(db_path=db, period_id="2026-03", verifat_root=tmp_path)
    def correct_buyer(amount):
        with duckdb.connect(str(db)) as conn:
            conn.execute("UPDATE fact_ledger_monthly SET amount_decimal=? WHERE entity_id=? AND period_id='2026-01' AND group_account_code='GRP-5900'", [amount, BUYER])
    correct_buyer(30)
    blocked = quarter()
    assert blocked["group_bundle"]["consolidation_status"] == "blocked_mismatch"
    assert blocked["cycle_checks"]["2026-01"]["issues"][0]["mismatch_amount"] == "20.00"
    with pytest.raises(ValueError, match="blocked_mismatch"):
        build_opsi1_group_reporting_batch_requests(group_agg=blocked, sheet_ids_by_tab={}, analyst_spreadsheet_id="test")
    correct_buyer(10)
    agg = quarter()
    assert agg["q3_totals"]["cons_q3_rev"] == "600.00"
    assert agg["q3_totals"]["elim_q_rev"] == "60.00"
    assert agg["group_statements"]["laba_rugi"]["elim_rev"] == "30.00"
    assert all(check["passed"] for check in agg["tie_outs"])
    cur = {"entity_id":company,"period_id":"2026-03","schema_version":"verifat-curated-findings-group/1",
           "bundle_sha256":agg["bundle_sha256"], "authored_with_skills":["fpa-analytical-forecasting-core","humanizer-indonesia","antislop-copywriting"],
           "reports":{tab:[dict(code=f"R-{i}",default_selected=i==0,priority="Rendah",topic="Penutupan",
                                finding="Buku unit sudah ditutup.",recommendation="Simpan bukti pemeriksaan.",
                                pic_target="Tim keuangan",evidence_refs=["group_statements.laba_rugi.total_rev"]) for i in range(4)]
                      for tab in GROUP_CURATED_TAB_KEYS}}
    analyst_ids = {t:i for i,t in enumerate(GROUP_ANALYST_12_TABS)}
    analyst = build_opsi1_group_analyst_batch_requests(group_agg=agg, sheet_ids_by_tab=analyst_ids, curated_findings=cur)
    def grid(sheet, ids, requests):
        return next(r["updateCells"]["rows"] for r in requests if r.get("updateCells",{}).get("start",{}).get("sheetId")==ids[sheet])
    table = grid("Data_Deret_12B",analyst_ids,analyst["requests"])
    assert [c["userEnteredValue"]["stringValue"] for c in table[153]["values"][:4]] == [company,company,"2026-03","Triwulanan"]
    fakta = grid("Data_Fakta_Grup",analyst_ids,analyst["requests"])
    assert fakta[5]["values"][6]["userEnteredValue"] == {"numberValue":-60}
    ids = {t:i+20 for i,t in enumerate(GROUP_REPORTING_8_TABS)}
    plan = build_opsi1_group_reporting_batch_requests(group_agg=agg,sheet_ids_by_tab=ids,analyst_spreadsheet_id="fixture_analyst")
    assert plan["publication"]["source_ready"]
    assert plan["publication"]["expected_cells"]["Ringkasan Grup!H21"] == "0.0006"
    assert plan["publication"]["expected_cells"]["Laba Rugi!J30"] == "600.00"
    assert len(plan["stage_b_chart_requests"]) == 7
    assert all("addChart" not in r for r in plan["requests"])

    from test_reporting_stages import Sheets
    from engine.reporting_release import prepare_reporting, finish_reporting
    simulator = Sheets(plan)
    assert prepare_reporting(simulator, "fixture_reporting", plan)["status"] == "PENDING"
    receipt = finish_reporting(simulator, "fixture_reporting", plan)
    assert receipt["status"] == "MATCHED"
    assert receipt["checked_amounts"]["Ringkasan Grup!H21"] == "0.0006"
