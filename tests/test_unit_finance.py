from pathlib import Path

import pytest

from engine.duckdb_loader import (
    fetch_entity_mom_yoy, ingest_ledger_records, ingest_treasury_period_feed,
    init_verifat_history_db, validate_records_with_quarantine,
)
from engine.opsi1_analyst_builder import build_opsi1_analyst_batch_requests
from engine.sot_fat_5_reports_builder import compute_5_fat_unit_statements


ROOT = Path(__file__).resolve().parents[1]
UNIT = "bu_01_fnb"


def account(code, amount, basis="actual", **extra):
    return {"local_account_code": code, "group_account_code": code,
            "statement_category": "laba_rugi", "amount_decimal": amount,
            "basis_type": basis, **extra}


@pytest.fixture
def books(tmp_path):
    folder = tmp_path / "config" / "entities" / UNIT
    folder.mkdir(parents=True)
    for name in ("unit_driver_profile", "group_coa_map"):
        doc = (ROOT / "config/templates" / f"{name}.template.json").read_bytes()
        (folder / f"{name}.json").write_bytes(doc)
    db = tmp_path / "finance.duckdb"
    init_verifat_history_db(db)
    return db, tmp_path


def load(db, period, records):
    return ingest_ledger_records(db, records, "induk_group_01", UNIT, period, "local-book")


def close(books, period):
    db, root = books
    return compute_5_fat_unit_statements(db_path=db, entity_id=UNIT, period_id=period, verifat_root=root)


def workbook(st, cycle):
    from engine.opsi1_analyst_builder import OPSI1_ANALYST_ALL_TABS
    ids = {tab:i for i,tab in enumerate(OPSI1_ANALYST_ALL_TABS,1)}
    result = build_opsi1_analyst_batch_requests(st,st["analytics_bundle"],ids,cycle_mode=cycle)
    writes = [r["updateCells"] for r in result["requests"] if "updateCells" in r]
    return ids,result,writes


def test_rejects_foreign_identity_date_and_currency(books):
    db, _ = books
    records = [account("GRP-4100", 1, entity_id="bu_02_test"), account("GRP-4101", 1, period_id="2026-10"),
               account("GRP-4102", 1, currency_code="USD"), account("GRP-4103", 1, period_date="2026-10-01")]
    result = load(db, "2026-09", records)
    assert result["row_count_loaded"] == 0
    assert result["row_count_quarantined"] == 4


def test_cash_and_spend_consistency(books):
    db, _ = books
    row = {"week_start_date": "2026-09-07", "opening_balance": 100, "cash_in": 20,
           "cash_out": 10, "net_cash": 90, "closing_balance": 190}
    result = ingest_treasury_period_feed(db, [row], "induk_group_01", UNIT, "2026-09", "kas")
    assert result["row_count_loaded"] == 0
    rows, _, _ = validate_records_with_quarantine(
        [{"segment_id": "purchase", "segment_name": "Belanja", "vendor_group": "Vendor",
          "total_spend": 100, "open_ap_amount": 10, "overdue_ap_amount": 90}],
        "fact_spend_monthly", UNIT, "2026-09")
    assert not rows


def test_calendar_mom_gap(books):
    db, _ = books
    load(db, "2026-01", [account("GRP-4100", 100)])
    load(db, "2026-03", [account("GRP-4100", 120)])
    rows = fetch_entity_mom_yoy(db, UNIT)
    assert next(r for r in rows if r["period_id"] == "2026-03")["prev_month_amount"] is None


def test_actual_budget_forecast_and_closed_dates(books):
    db, _ = books
    for period in ("2026-07", "2026-08", "2026-09"):
        load(db, period, [account("GRP-4100",100), account("GRP-6200",20), account("GRP-6300",10),
                          account("GRP-4100",250,"budget", effective_from="2026-06-30"),
                          account("GRP-4100",150,"forecast", effective_from="2026-06-30")])
    before = close(books, "2026-09")
    assert before["laba_rugi"]["net_income"] == "70.00"
    assert before["neraca"]["fixed_assets_net"] == "n.a."
    assert not all(row["passed"] for row in before["tie_outs"])
    load(db, "2026-10", [account("GRP-4100",1000)])
    after = close(books, "2026-09")
    assert before["proyeksi_kas"] == after["proyeksi_kas"]
    assert before["analytics_bundle"]["forecast_models"] == after["analytics_bundle"]["forecast_models"]
    ids,wb,writes = workbook(after, "monthly")
    profit = next(w for w in writes if w.get("start",{}).get("sheetId")==ids["Laba_Rugi"])
    cells = [v["userEnteredValue"] for v in profit["rows"][3]["values"]]
    assert [cells[i]["numberValue"] for i in (4,5,8)] == [100,250,150]
    assert "E4-F4" in cells[6]["formulaValue"]
    assert wb["comparison_payload"]["trend_series"]["rev_jt"][:3] == ["n.a."]*3


def test_cash_actual_only_and_independent_tieout(books):
    db, _ = books
    load(db, "2026-09", [account("GRP-4100",100), account("GRP-1100",108,statement_category="neraca")])
    base = {"week_start_date":"2026-09-07","opening_balance":100,"cash_in":20,"cash_out":10,
            "closing_balance":110, "peak_daily_burn":2,"runway_days":55}
    ingest_treasury_period_feed(db, [base, {**base,"week_start_date":"2026-09-28","data_status":"forecast",
        "cash_in":410,"closing_balance":500}], "induk_group_01",UNIT,"2026-09","kas")
    report = close(books, "2026-09")
    assert report["arus_kas"]["cash_end"] == "110.00"
    assert report["neraca"]["cash_end"] == "108.00"
    assert report["tie_outs"][1]["diff_idr"] == "2.00"
    assert not report["tie_outs"][1]["passed"]

def test_revised_plan_and_undated_plan_do_not_leak_into_closed_month(books):
    db, _ = books
    load(db, "2026-09", [account("GRP-4100",100),
        account("GRP-4100",250,"budget",effective_from="2026-08-20")])
    load(db, "2026-09", [account("GRP-4100",999,"budget",effective_from="2026-10-03"),
        account("GRP-4100",123,"forecast",effective_from="2026-10-03")])
    init_verifat_history_db(db)
    sources = close(books,"2026-09")["source_periods"]
    assert sources["budget"]["2026-09"]["GRP-4100"] == 250
    assert not sources.get("forecast",{}).get("2026-09")
    with pytest.raises(ValueError):
        load(db,"2026-09",[account("GRP-4100",1,"budget",effective_from="2026-08-20")])


def test_settlement_evidence_is_scoped_and_not_counted_twice(books):
    db, _ = books
    proof = dict(company_id="induk_group_01",entity_id=UNIT,period_id="2026-09",
                 tax_type="pph_badan",payment_reference="BPN001",paid_idr=20,
                 filing_reference="BPE001",filing_status="Dilaporkan",evidence_date="2026-09-30")
    args = (db,[account("GRP-4100",100)],"induk_group_01",UNIT,"2026-09","local-book")
    with pytest.raises(ValueError):
        ingest_ledger_records(*args,tax_evidence=[{**proof,"entity_id":"bu_02_test"}])
    ingest_ledger_records(*args,tax_evidence=[proof])
    ingest_ledger_records(*args,tax_evidence=[proof])
    pay = close(books,"2026-09")["pajak"]["payment_evidence"]
    assert pay["pph_badan"]["paid_idr"] == "20.00"
    assert pay["pph_badan"]["filing_status"] == "Dilaporkan"
    assert "pph_25" not in pay
    for cycle,amt,status in (("monthly",{"numberValue":20},{"stringValue":"Dilaporkan"}),
                             ("quarterly",{"stringValue":"n.a."},{"stringValue":"n.a."})):
        ids, _, writes = workbook(close(books,"2026-09"), cycle)
        grid = next(w for w in writes if w["start"]["sheetId"]==ids["Data_Deret_12B"])["rows"]
        assert grid[65]["values"][4]["userEnteredValue"] == amt
        assert grid[66]["values"][4]["userEnteredValue"] == status
        identity = [c["userEnteredValue"]["stringValue"] for c in grid[150]["values"][:4]]
        assert identity == ["induk_group_01",UNIT,"2026-09","Bulanan" if cycle=="monthly" else "Triwulanan"]
        assert grid[151]["values"][0]["userEnteredValue"] == {"stringValue":"n.a."}


def test_six_independent_accounts_can_reconcile(books):
    db, _ = books
    entries = [account("GRP-4100",100), account("GRP-6200",20), account("GRP-6300",10),
               account("GRP-7100",5,statement_category="pajak")]
    entries += [account(k,v,statement_category="neraca") for k,v in
        (("GRP-1100",110),("GRP-3300",65),("BS-TA",200),("BS-TL",75),("BS-EQ",125),("BS-TAX",8))]
    entries += [account(k,v,statement_category="pajak") for k,v in (("TX-PPH",5),("TX-RESERVE",8))]
    entries += [account(k,v,statement_category="arus_kas") for k,v in (("CF-CFO",15),("CF-CFI",-5),("CF-CFF",0))]
    load(db,"2026-09",entries)
    load(db,"2026-10",[account("CP-OPEN",110,"forecast",statement_category="proyeksi_kas",effective_from="2026-09-29")])
    ingest_treasury_period_feed(db,[dict(week_start_date="2026-09-07",opening_balance=100,
        cash_in=20,cash_out=10,closing_balance=110)],"induk_group_01",UNIT,"2026-09","cash")
    st = close(books,"2026-09")
    assert all(c["passed"] is True and c["diff_idr"]=="0.00" for c in st["tie_outs"])
    assert st["arus_kas"]["cfi"] == "-5.00"
    assert st["source_periods"]["actual"]["2026-09"]["CF-CFI"] == -5


def test_upgrade_recovers_only_known_legacy_plan_versions(books):
    import duckdb
    db,_ = books
    load(db,"2026-09",[account("GRP-4100",100),account("GRP-4100",222,"budget",effective_from="2026-08-01")])
    # Recreate the pre-archive schema within this test's temporary database.
    with duckdb.connect(str(db)) as conn:
        conn.execute("DROP TABLE fact_ledger_plan_versions")
        conn.execute("DROP TABLE fact_tax_evidence")
    init_verifat_history_db(db)
    init_verifat_history_db(db)
    with duckdb.connect(str(db),read_only=True) as conn:
        archived = conn.execute("""SELECT count(*),min(effective_from)=CAST(min(ingested_at_utc) AS DATE)
            FROM fact_ledger_plan_versions JOIN meta_ingestion_runs USING(ingestion_run_id)""").fetchone()
    assert archived == (1,True)


def test_future_forecast_cash_and_capex_use_approved_version(books):
    db,_ = books
    load(db,"2026-09",[account("GRP-4100",100)])
    for code,value in (("CP-OPEN",40),("CP-IN",15),("CP-OUT",20),("CX-KTC",12)):
        load(db,"2026-10",[account(code,value,"forecast",statement_category="proyeksi_kas",effective_from="2026-09-18")])
    load(db,"2026-10",[account("CP-OUT",400,"forecast",statement_category="proyeksi_kas",effective_from="2026-10-02")])
    st = close(books,"2026-09")
    assert st["proyeksi_kas"]["months"][0]["ending_cash_idr"] == "35.00"
    assert st["source_periods"]["forecast"]["2026-10"]["CX-KTC"] == 12
    assert st["proyeksi_kas"]["months"][1]["ending_cash_idr"] == "n.a."
