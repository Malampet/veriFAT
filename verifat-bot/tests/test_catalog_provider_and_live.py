"""Uji kontrak CatalogProvider (produksi DuckDB dan uji coba lokal) serta sinkronisasi Gateway."""
from __future__ import annotations

from datetime import date
from decimal import Decimal
from pathlib import Path

import duckdb

from wa_preview.catalog_provider import AccountingSyncCatalogProvider


def _create_minimal_verifat_duckdb(db_path: Path) -> None:
    schema_sql = (Path(__file__).resolve().parents[2] / "db" / "schema_verifat_history.sql").read_text(encoding="utf-8")
    with duckdb.connect(str(db_path)) as conn:
        conn.execute(schema_sql)
        conn.execute(
            """
            INSERT INTO dim_entity (company_id, entity_id, entity_name, sector, currency_code, is_active, config_version, config_sha256)
            VALUES ('induk_group_01', 'bu_01_fnb', 'Unit 01 Kuliner dan Restoran', 'fnb', 'IDR', TRUE, '1.0', '0000000000000000000000000000000000000000000000000000000000000000')
            """
        )
        sha = "0" * 64
        conn.execute(
            """
            INSERT INTO meta_ingestion_runs
            (ingestion_run_id, company_id, entity_id, period_id, source_domain, idempotency_key,
             source_uri, source_sha256, pandera_status, row_count_loaded)
            VALUES
            ('run-cash-1', 'induk_group_01', 'bu_01_fnb', '2026-12', 'treasury', 'k-cash-1', 'file://cash', ?, 'passed', 1),
            ('run-spend-1', 'induk_group_01', 'bu_01_fnb', '2026-11', 'spend_ap', 'k-spend-1', 'file://spend', ?, 'passed', 1)
            """,
            (sha, sha),
        )
        conn.execute(
            """
            INSERT INTO fact_cash_weekly
            (ingestion_run_id, entity_id, period_id, week_start_date, data_status,
             opening_balance, cash_in, cash_out, net_cash, closing_balance)
            VALUES
            ('run-cash-1', 'bu_01_fnb', '2026-12', DATE '2026-11-30', 'actual',
             100000000.00, 50000000.00, 30000000.00, 20000000.00, 120000000.00)
            """
        )
        conn.execute(
            """
            INSERT INTO fact_spend_monthly
            (ingestion_run_id, entity_id, period_id, segment_id, segment_name, vendor_group,
             total_spend, open_ap_amount, overdue_ap_amount)
            VALUES
            ('run-spend-1', 'bu_01_fnb', '2026-11', 'seg-1', 'Bahan Baku', 'Pemasok Utama',
             80000000.00, 15000000.00, 2000000.00)
            """
        )


def test_accounting_sync_provider_pulls_actual_duckdb_and_runs_hook_safely(tmp_path: Path) -> None:
    db_path = tmp_path / "verifat_history.duckdb"
    _create_minimal_verifat_duckdb(db_path)
    hook_calls: list[date] = []

    def _sync_hook(target_day: date) -> None:
        hook_calls.append(target_day)

    provider = AccountingSyncCatalogProvider(
        db_path,
        company_id="induk_group_01",
        entities={"bu_01_fnb": "Unit 01 Kuliner dan Restoran"},
        sync_hook=_sync_hook,
    )
    assert provider.source_kind == "accounting_duckdb"
    assert provider.sync_until(date(2026, 12, 10)) is True
    assert hook_calls == [date(2026, 12, 10)]

    catalog = provider.build_catalog()
    wk_key = ("induk_group_01", "bu_01_fnb", "weekly", "2026-12-06")
    sp_key = ("induk_group_01", "bu_01_fnb", "spend_monthly", "2026-11")
    assert wk_key in catalog
    assert sp_key in catalog
    assert catalog[wk_key]["demo"]["closing_balance"] == Decimal("120000000.00")
    # Nol angka dummy untuk hari ini yang belum masuk ke DuckDB.
    assert ("induk_group_01", "bu_01_fnb", "daily", "2026-12-10") not in catalog

    # Panggilan kedua di hari yang sama tanpa perubahan mtime -> no-op.
    assert provider.sync_until(date(2026, 12, 10)) is False

    # Jika sync_hook gagal sementara (misal jaringan baru nyambung), bot tidak boleh jatuh.
    def _failing_hook(_day: date) -> None:
        raise RuntimeError("Koneksi alat akuntansi belum siap")

    provider_err = AccountingSyncCatalogProvider(
        db_path,
        company_id="induk_group_01",
        entities={"bu_01_fnb": "Unit 01 Kuliner dan Restoran"},
        sync_hook=_failing_hook,
    )
    assert provider_err.sync_until(date(2026, 12, 10)) is True
    assert wk_key in provider_err.build_catalog()
    summary = provider_err.status_summary()
    assert summary["source_kind"] == "accounting_duckdb"
    assert summary["last_sync_error"] == "RuntimeError"


def test_dummy_trial_provider_backfills_from_jan_2026_is_deterministic_and_recovers_corrupt(tmp_path: Path) -> None:
    from wa_preview.live_simulator import START_DATE, DummyTrialCatalogProvider

    ledger_path = tmp_path / "live_ledger.json"
    p1 = DummyTrialCatalogProvider(ledger_path)
    assert p1.source_kind == "dummy_trial"
    assert p1.sync_until(date(2026, 12, 10)) is True
    assert p1.last_synced_date == date(2026, 12, 10)
    assert p1.sync_until(date(2026, 12, 10)) is False

    cat1 = p1.build_catalog()
    for unit in ("bu_01_fnb", "bu_02_retail", "bu_03_services"):
        # Hari pertama 2026-01-01 dan hari terakhir 2026-12-10 hadir dan bersambung.
        d_first = cat1[("induk_group_01", unit, "daily", START_DATE.isoformat())]["demo"]
        d_second = cat1[("induk_group_01", unit, "daily", "2026-01-02")]["demo"]
        assert d_first["closing_balance"] == d_second["opening_balance"]
        assert ("induk_group_01", unit, "daily", "2026-12-10") in cat1
        assert ("induk_group_01", unit, "monthly", "2026-01") in cat1
        assert ("induk_group_01", unit, "monthly", "2026-11") in cat1
        assert ("induk_group_01", unit, "credit_purchases", "active") in cat1

    # Deterministik saat dibangun ulang di path berbeda.
    p2 = DummyTrialCatalogProvider(tmp_path / "live_ledger_2.json")
    p2.sync_until(date(2026, 12, 10))
    cat2 = p2.build_catalog()
    assert (
        cat1[("induk_group_01", "bu_01_fnb", "daily", "2026-12-10")]["demo"]["closing_balance"]
        == cat2[("induk_group_01", "bu_01_fnb", "daily", "2026-12-10")]["demo"]["closing_balance"]
    )

    # Pemulihan otomatis saat berkas JSON korup (simulasi mati listrik).
    ledger_path.write_text("{corrupt-json", encoding="utf-8")
    p3 = DummyTrialCatalogProvider(ledger_path)
    assert p3.sync_until(date(2026, 12, 10)) is True
    assert (tmp_path / "live_ledger.json.corrupt").exists()
    assert ("induk_group_01", "bu_01_fnb", "daily", "2026-12-10") in p3.build_catalog()


def test_dummy_trial_provider_triggers_all_four_alerts_and_supports_january_2026_chat(
    tmp_path: Path, make_turn
) -> None:
    from wa_preview.alerts import evaluate_unit_alert
    from wa_preview.live_simulator import DummyTrialCatalogProvider
    from wa_preview.tools_registry import execute_tool
    from wa_preview.verifat import _assert_clean_wa_layout

    provider = DummyTrialCatalogProvider(tmp_path / "live_ledger.json")
    provider.sync_until(date(2026, 12, 14))
    catalog = provider.build_catalog()

    # Pastikan query historis Januari 2026 terbaca mulus lewat tools_registry + business_chat.read().
    turn = make_turn("kas kuliner 15 Januari 2026")
    jan_res = execute_tool("get_cash_daily", {"entity_id": "bu_01_fnb", "date": "2026-01-15"}, turn=turn, catalog=catalog)
    assert jan_res["found"] is True

    # Dalam rentang 1 pekan (2026-12-08..2026-12-14), seluruh 4 jenis alert harus terpicu minimal 1 kali.
    triggered: set[str] = set()
    for day_num in range(8, 15):
        ref_day = date(2026, 12, day_num)
        for unit in ("bu_01_fnb", "bu_02_retail"):
            for atype in ("ap_due_urgent", "cash_floor_warning", "daily_digest", "spend_price_spike"):
                cand = evaluate_unit_alert(turn, unit, atype, catalog, today=ref_day)
                if cand is not None:
                    _assert_clean_wa_layout(cand.text, f"live {atype}")
                    triggered.add(atype)
    assert triggered == {"ap_due_urgent", "cash_floor_warning", "daily_digest", "spend_price_spike"}


def test_gateway_syncs_catalog_after_5_day_downtime_and_alerts_only_today(tmp_path: Path) -> None:
    from fastapi.testclient import TestClient

    from wa_preview.alert_config import load_alert_rules
    from wa_preview.alert_store import ProactiveAlertStore
    from wa_preview.alerts import list_registered_alerts
    from wa_preview.gateway import Gateway, Sender, create_app
    from wa_preview.live_simulator import DummyTrialCatalogProvider
    from wa_preview.replay import EXAMPLES, read_case

    case = read_case(EXAMPLES / "percakapan.json")
    secret = case["fixture_secret"].encode()
    p = case["directory"][0]
    route = tuple(p[k] for k in ("device_id", "chat_id", "from"))
    directory = {route: p["profile"]}
    sent_records: list[tuple[str, str]] = []

    class StubClient:
        def send_text_message(self, recipient, message):
            mid = f"wamid-live-{len(sent_records) + 1}"
            sent_records.append((mid, message))
            return {"code": "SUCCESS", "results": {"message_id": mid}}

    provider = DummyTrialCatalogProvider(tmp_path / "live_ledger.json")
    # Simulasi komputer terakhir menyala tanggal 2026-12-05.
    provider.sync_until(date(2026, 12, 5))
    rules = load_alert_rules(known_types=list_registered_alerts())
    assert rules.rules["spend_price_spike"].enabled is True

    gw = Gateway(
        tmp_path / "journal.sqlite3",
        secret,
        lambda: directory,
        (),
        Sender(StubClient(), tmp_path / "receipts.json", interactive_mode="text"),
        alert_store=ProactiveAlertStore(tmp_path / "alerts.sqlite3"),
        alert_rules=rules,
        catalog_provider=provider,
    )

    # Komputer mati 5 hari lalu menyala tanggal 2026-12-10 -> data 6..10 Des terisi penuh, alert hanya untuk 10 Des.
    res = gw.run_proactive_alerts(today=date(2026, 12, 10), force=False)
    assert provider.last_synced_date == date(2026, 12, 10)
    assert ("induk_group_01", "bu_01_fnb", "daily", "2026-12-07") in gw.catalog
    assert ("induk_group_01", "bu_01_fnb", "daily", "2026-12-10") in gw.catalog
    assert res["sent_count"] >= 1
    for _mid, msg in sent_records:
        assert "10 Desember 2026" in msg

    # Restart berulang di hari yang sama -> nol pengiriman duplikat.
    res_again = gw.run_proactive_alerts(today=date(2026, 12, 10), force=False)
    assert res_again["sent_count"] == 0

    with TestClient(create_app(gw, worker=False)) as client:
        assert client.get("/admin/catalog/status").status_code == 401
        r_status = client.get("/admin/catalog/status", headers={"X-Admin-Secret": secret.decode()})
        assert r_status.status_code == 200
        body = r_status.json()
        assert body["source_kind"] == "dummy_trial"
        assert body["last_synced_date"] == "2026-12-10"
