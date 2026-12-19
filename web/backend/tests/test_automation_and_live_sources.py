"""Pengujian otomatisasi jadwal WIB, konektor live (Opsi 1 & Opsi 4), dan data YTD 2026-01-01..2026-12-17."""

from __future__ import annotations

import json
import uuid
from datetime import date, datetime, timedelta
from decimal import Decimal
from pathlib import Path
from typing import Any

import duckdb
import httpx
import openpyxl
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

from web.backend.services.alerts_engine import evaluate_and_dispatch_alerts
from web.backend.services.automation_scheduler import (
    WIB_TZ,
    WibAutomationScheduler,
    advance_demo_daily_transactions_if_due,
    in_wib_window,
    run_monthly_digest_job,
    save_scheduler_settings,
)
from web.backend.services.live_connectors import (
    GoogleSheetsLiveConnector,
    extract_google_spreadsheet_id,
    run_live_source_sync,
    validate_local_sync_path,
)
from web.backend.services.monitoring import (
    get_monitoring_overview,
    get_monitoring_payables,
)
from web.backend.services.wa_transport import GowaTransport
from web.backend.tests.conftest import COMPANY_ID, ROOT


def _generate_test_service_account_json() -> str:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    pem = key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode("utf-8")
    return json.dumps(
        {
            "type": "service_account",
            "client_email": "verifat-sync@demo-project.iam.gserviceaccount.com",
            "private_key": pem,
            "token_uri": "https://oauth2.googleapis.com/token",
        }
    )


@pytest.fixture
def auto_env(api_env: dict[str, Any], tmp_path: Path):
    admin = api_env["admin"]
    bind_resp = admin.put("/api/v1/auth/me/whatsapp-binding", json={"whatsapp_e164": "+6281299001122"})
    assert bind_resp.status_code == 200, bind_resp.text
    return {
        "app": api_env["app"],
        "pool": api_env["app"].state.ctx.pool,
        "db": api_env["db"],
        "tmp_path": tmp_path,
        "admin": admin,
        "analis": api_env["analyst_fnb"],
    }


def test_wib_scheduler_daily_window_and_idempotency(auto_env: dict[str, Any]):
    pool = auto_env["pool"]
    db_path = auto_env["db"]
    sent_payloads: list[dict[str, Any]] = []

    def _wa_handler(request: httpx.Request) -> httpx.Response:
        sent_payloads.append(json.loads(request.content.decode("utf-8")))
        return httpx.Response(200, json={"status": "sent"})

    wa_transport = GowaTransport(
        base_url="http://gowa.local",
        http_client=httpx.Client(transport=httpx.MockTransport(_wa_handler)),
    )
    sched = WibAutomationScheduler(pool, ROOT, db_path, company_id=COMPANY_ID)

    # Uji helper jendela 5 menit WIB.
    assert not in_wib_window(datetime(2026, 12, 17, 7, 59, tzinfo=WIB_TZ), "08:00")
    assert in_wib_window(datetime(2026, 12, 17, 8, 0, tzinfo=WIB_TZ), "08:00")
    assert in_wib_window(datetime(2026, 12, 17, 8, 5, tzinfo=WIB_TZ), "08:00")
    assert not in_wib_window(datetime(2026, 12, 17, 8, 6, tzinfo=WIB_TZ), "08:00")

    # 1. Di luar jendela (07:30 WIB) -> daily_alerts dilewati, nol pesan WA.
    t_out = sched.tick_once(
        current_wib=datetime(2026, 12, 17, 7, 30, tzinfo=WIB_TZ),
        run_sync_if_due=False,
        wa_transport=wa_transport,
    )
    assert t_out["jobs"]["daily_alerts"]["status"] == "skipped"
    assert len(sent_payloads) == 0

    # 2. Masuk jendela 08:03 WIB -> aturan jadwal 08:00 dievaluasi & dikirim WA sekali.
    t_in = sched.tick_once(
        current_wib=datetime(2026, 12, 17, 8, 3, tzinfo=WIB_TZ),
        run_sync_if_due=False,
        wa_transport=wa_transport,
    )
    assert t_in["jobs"]["daily_alerts"]["status"] == "ok"
    first_created = t_in["jobs"]["daily_alerts"]["notifications_created"]
    first_wa_count = len(sent_payloads)
    assert first_created > 0
    assert first_wa_count > 0

    # 3. Detak ulang 1 menit kemudian (08:04 WIB) -> idempoten penuh (0 baru, 0 kirim ulang WA).
    t_dup = sched.tick_once(
        current_wib=datetime(2026, 12, 17, 8, 4, tzinfo=WIB_TZ),
        run_sync_if_due=False,
        wa_transport=wa_transport,
    )
    assert t_dup["jobs"]["daily_alerts"]["notifications_created"] == 0
    assert t_dup["jobs"]["daily_alerts"]["wa_dispatched_count"] == 0
    assert len(sent_payloads) == first_wa_count


def test_wib_scheduler_weekly_and_monthly_publications_gate(auto_env: dict[str, Any], monkeypatch: pytest.MonkeyPatch):
    pool = auto_env["pool"]
    db_path = auto_env["db"]
    sent_texts: list[str] = []

    def _wa_handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode("utf-8"))
        sent_texts.append(body.get("message", ""))
        return httpx.Response(200, json={"status": "sent"})

    wa_transport = GowaTransport(
        base_url="http://gowa.local",
        http_client=httpx.Client(transport=httpx.MockTransport(_wa_handler)),
    )
    sched = WibAutomationScheduler(pool, ROOT, db_path, company_id=COMPANY_ID)

    # 1. Senin 2026-12-14 pukul 08:02 WIB -> weekly_digest berjalan, 1 pesan kas terpadu per penerima.
    res_week = sched.tick_once(
        current_wib=datetime(2026, 12, 14, 8, 2, tzinfo=WIB_TZ),
        run_sync_if_due=False,
        wa_transport=wa_transport,
    )
    weekly_job = res_week["jobs"]["weekly_digest"]
    assert weekly_job["status"] == "ok"
    assert weekly_job["notifications_created"] >= 3
    assert weekly_job["wa_dispatched_count"] == 1
    assert res_week["jobs"]["daily_alerts"]["wa_dispatched_count"] == 1
    assert len(sent_texts) == 2
    weekly_msgs = [m["wa_message"] for m in weekly_job["wa_messages"]]
    assert len(weekly_msgs) == 1
    assert "Kas mingguan seluruh unit" in weekly_msgs[0]
    assert "Utang" not in weekly_msgs[0] and "Piutang" not in weekly_msgs[0]
    for msg in sent_texts:
        assert "|" not in msg
        assert "\u2014" not in msg and "\u2013" not in msg
        assert "Konsolidasi Grup" not in msg

    # 2. Tanggal 1 pukul 08:31 WIB saat publications kosong -> monthly_digest wajib dilewati.
    sent_texts.clear()
    monkeypatch.setenv("VERIFAT_BOARD_DELIVERY_ENABLED", "0")
    res_month_empty = sched.tick_once(
        current_wib=datetime(2026, 12, 1, 8, 31, tzinfo=WIB_TZ),
        run_sync_if_due=False,
        wa_transport=wa_transport,
    )
    assert res_month_empty["jobs"]["monthly_digest"]["status"] == "skipped"
    assert res_month_empty["jobs"]["monthly_digest"]["notifications_created"] == 0
    assert res_month_empty["jobs"]["monthly_digest"]["wa_dispatched_count"] == 0
    assert not any("RINGKASAN LAPORAN RESMI BULANAN" in m for m in sent_texts)

    # 3. Sisipkan 1 arsip sah di tabel publications (didahului verification_runs) untuk bu_01_fnb.
    pub_payload = {
        "kpis": [
            {"key": "GRP-4100", "label": "Pendapatan Usaha", "value": "910000000.00"},
            {"key": "GRP-NI", "label": "Laba Bersih", "value": "142500000.00"},
            {"key": "CF-END", "label": "Kas Akhir", "value": "320188225.82"},
            {"key": "BS-TA", "label": "Total Aset", "value": "2480000000.00"},
        ]
    }
    run_id = uuid.uuid4().hex
    scope_key = f"{COMPANY_ID}:bu_01_fnb:monthly:2026-11"
    with pool.transaction() as conn:
        conn.execute(
            """
            INSERT INTO verification_runs (
                id, scope_key, company_id, entity_id, cycle, period_id, revision,
                fingerprint, source_sha256, correction_watermark, pdf_requested,
                ready, issues, payload, actor
            )
            VALUES (%s, %s, %s, 'bu_01_fnb', 'monthly', '2026-11', 1, 'fp_test_v1', %s, 0, FALSE, TRUE, '[]'::jsonb, %s::jsonb, 'admin_keuangan')
            """,
            (run_id, scope_key, COMPANY_ID, "a" * 64, json.dumps(pub_payload)),
        )
        conn.execute(
            """
            INSERT INTO publications (
                id, scope_key, company_id, entity_id, cycle, period_id, version,
                run_id, fingerprint, source_sha256, report_sha256, correction_watermark,
                pdf_requested, payload, published_by
            )
            VALUES (%s, %s, %s, 'bu_01_fnb', 'monthly', '2026-11', 1, %s, 'fp_test_v1', %s, %s, 0, FALSE, %s::jsonb, 'admin_keuangan')
            """,
            (uuid.uuid4().hex, scope_key, COMPANY_ID, run_id, "a" * 64, "b" * 64, json.dumps(pub_payload)),
        )
        # Flag VERIFAT_BOARD_DELIVERY_ENABLED=0 -> Web notifikasi dibuat, WA ditahan!
        m_held = run_monthly_digest_job(
            conn,
            ROOT,
            db_path,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            current_wib=datetime(2026, 12, 1, 8, 32, tzinfo=WIB_TZ),
            respect_window=True,
            send_whatsapp=True,
            dry_run=False,
            wa_transport=wa_transport,
        )
        assert m_held["status"] == "ok"
        assert m_held["notifications_created"] == 1
        assert m_held["wa_dispatched_count"] == 0
        assert m_held["items"][0]["wa_held_by_board_flag"] is True

        # Flag VERIFAT_BOARD_DELIVERY_ENABLED=1 -> WA bulanan dikirim!
        monkeypatch.setenv("VERIFAT_BOARD_DELIVERY_ENABLED", "1")
        m_sent = run_monthly_digest_job(
            conn,
            ROOT,
            db_path,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            current_wib=datetime(2026, 12, 1, 8, 33, tzinfo=WIB_TZ),
            respect_window=True,
            send_whatsapp=True,
            dry_run=False,
            wa_transport=wa_transport,
        )
        assert m_sent["status"] == "ok"
        assert m_sent["notifications_created"] == 0  # idempoten Web
        assert m_sent["wa_dispatched_count"] == 1
        assert any("RINGKASAN LAPORAN RESMI BULANAN" in m for m in sent_texts)


def test_option1_google_sheets_live_connector_and_security(auto_env: dict[str, Any]):
    admin = auto_env["admin"]
    pool = auto_env["pool"]
    db_path = auto_env["db"]
    base = f"/api/v1/sources/{COMPANY_ID}/bu_02_retail"
    sa_json = _generate_test_service_account_json()

    assert extract_google_spreadsheet_id(
        "https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit#gid=0"
    ) == "1AbCdEfGhIjKlMnOpQrStUvWxYz"

    # 1. Simpan mode google_sheets_live + Service Account JSON terenkripsi Fernet.
    put_resp = admin.put(
        base + "/mode",
        json={
            "source_type": "google_sheets_live",
            "profile_name": "Google Sheets Kas Harian Ritel",
            "metadata": {
                "spreadsheet_url": "https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit#gid=0",
                "sheet_range": "KasHarian!A1:F100",
                "data_kind": "daily_cash",
            },
            "service_account_json": sa_json,
            "coa_overrides": [],
        },
    )
    assert put_resp.status_code == 200, put_resp.text
    body = put_resp.json()
    assert body["active_source"]["source_type"] == "google_sheets_live"
    assert body["active_source"]["metadata"]["spreadsheet_id"] == "1AbCdEfGhIjKlMnOpQrStUvWxYz"
    assert body["active_source"]["live_credentials"]["has_credentials"] is True
    assert body["active_source"]["live_credentials"]["client_email"] == "verifat-sync@demo-project.iam.gserviceaccount.com"
    assert "PRIVATE KEY" not in put_resp.text

    # 2. Mock OAuth token + Google Sheets API untuk daily_cash valid.
    sheet_rows_valid = [
        ["id", "date", "direction", "amount", "category"],
        ["GS-RTL-001", "2026-12-18", "in", "25000000.00", "Penjualan Ritel"],
        ["GS-RTL-002", "2026-12-18", "out", "10000000.00", "Pembelian Stok"],
    ]

    def _mock_google_valid(request: httpx.Request) -> httpx.Response:
        if "oauth2.googleapis.com" in str(request.url):
            return httpx.Response(200, json={"access_token": "mock_gs_token_123", "token_type": "Bearer"})
        assert request.headers.get("Authorization") == "Bearer mock_gs_token_123"
        return httpx.Response(200, json={"values": sheet_rows_valid})

    with pool.transaction() as conn:
        # Test-only
        res_test = run_live_source_sync(
            conn,
            ROOT,
            db_path,
            company_id=COMPANY_ID,
            entity_id="bu_02_retail",
            actor="admin_auto",
            test_only=True,
            http_client=httpx.Client(transport=httpx.MockTransport(_mock_google_valid)),
        )
        assert res_test["ok"] is True
        assert res_test["status"] == "connected"
        assert res_test["rows_detected"] == 2

        # Live sync commit
        res_sync = run_live_source_sync(
            conn,
            ROOT,
            db_path,
            company_id=COMPANY_ID,
            entity_id="bu_02_retail",
            actor="admin_auto",
            test_only=False,
            http_client=httpx.Client(transport=httpx.MockTransport(_mock_google_valid)),
        )
        assert res_sync["ok"] is True
        assert res_sync["status"] == "committed"
        assert res_sync["inserted_count"] == 2
        assert res_sync["updated_weeks"] > 0

        # Anti-duplikat saat ditarik ulang
        res_dup = run_live_source_sync(
            conn,
            ROOT,
            db_path,
            company_id=COMPANY_ID,
            entity_id="bu_02_retail",
            actor="admin_auto",
            test_only=False,
            http_client=httpx.Client(transport=httpx.MockTransport(_mock_google_valid)),
        )
        assert res_dup["ok"] is True
        assert res_dup["inserted_count"] == 0
        assert res_dup["skipped_duplicate_count"] == 2

    # 3. Baris rusak -> tahan (jangan ubah DuckDB), buat notifikasi sync_warning.
    def _mock_google_bad(request: httpx.Request) -> httpx.Response:
        if "oauth2.googleapis.com" in str(request.url):
            return httpx.Response(200, json={"access_token": "mock_gs_token_123"})
        return httpx.Response(
            200,
            json={
                "values": [
                    ["id", "date", "direction", "amount"],
                    ["GS-BAD-1", "18-12-2026", "in", "-500"],
                ]
            },
        )

    with pool.transaction() as conn:
        res_bad = run_live_source_sync(
            conn,
            ROOT,
            db_path,
            company_id=COMPANY_ID,
            entity_id="bu_02_retail",
            actor="admin_auto",
            http_client=httpx.Client(transport=httpx.MockTransport(_mock_google_bad)),
        )
        assert res_bad["ok"] is False
        assert res_bad["status"] == "warning"
        assert res_bad["inserted_count"] == 0
        assert res_bad["error_count"] == 1
        warn_row = conn.execute(
            "SELECT category, status FROM web_notifications WHERE company_id = %s AND entity_id = 'bu_02_retail' AND category = 'sync_warning'",
            (COMPANY_ID,),
        ).fetchone()
        assert warn_row is not None

    # 4. Mode trial_balance -> masuk pratinjau manual (preview_ready), bukan auto-commit.
    admin.put(
        base + "/mode",
        json={
            "source_type": "google_sheets_live",
            "metadata": {
                "spreadsheet_id": "1AbCdEfGhIjKlMnOpQrStUvWxYz",
                "sheet_range": "NeracaSaldo!A1:D20",
                "data_kind": "trial_balance",
            },
            "coa_overrides": [],
        },
    )

    def _mock_google_tb(request: httpx.Request) -> httpx.Response:
        if "oauth2.googleapis.com" in str(request.url):
            return httpx.Response(200, json={"access_token": "mock_gs_token_123"})
        return httpx.Response(
            200,
            json={
                "values": [
                    ["period_id", "local_account_code", "local_account_name", "amount"],
                    ["2026-12", "4101", "Penjualan Ritel", "1250000000.00"],
                ]
            },
        )

    with pool.transaction() as conn:
        res_tb = run_live_source_sync(
            conn,
            ROOT,
            db_path,
            company_id=COMPANY_ID,
            entity_id="bu_02_retail",
            actor="admin_auto",
            http_client=httpx.Client(transport=httpx.MockTransport(_mock_google_tb)),
        )
        assert res_tb["ok"] is True
        assert res_tb["status"] == "preview_ready"
        assert res_tb["batch_id"]

    # Pastikan JWT RS256 valid format 3 segmen.
    sa_dict = json.loads(sa_json)
    jwt_str = GoogleSheetsLiveConnector.build_rs256_jwt(sa_dict["client_email"], sa_dict["private_key"])
    assert len(jwt_str.split(".")) == 3


def test_option4_local_folder_sync_traversal_csv_xlsx_and_sha_skip(
    auto_env: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
):
    admin = auto_env["admin"]
    tmp_path: Path = auto_env["tmp_path"]
    inbox = tmp_path / "sync_inbox"
    unit_dir = inbox / "bu_03_services"
    unit_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setenv("VERIFAT_ALLOWED_SYNC_ROOTS", str(inbox))

    base = f"/api/v1/sources/{COMPANY_ID}/bu_03_services"

    # 1. Path traversal .. atau folder luar ditolak 422!
    with pytest.raises(ValueError, match="traversal"):
        validate_local_sync_path("../rahasia", ROOT)

    bad_resp = admin.put(
        base + "/mode",
        json={
            "source_type": "local_folder_sync",
            "metadata": {"folder_path": "../etc/passwd", "data_kind": "daily_cash"},
            "coa_overrides": [],
        },
    )
    assert bad_resp.status_code == 422

    outside_resp = admin.put(
        base + "/mode",
        json={
            "source_type": "local_folder_sync",
            "metadata": {"folder_path": str(ROOT / "config"), "data_kind": "daily_cash"},
            "coa_overrides": [],
        },
    )
    assert outside_resp.status_code == 422

    # 2. Simpan jalur sah + unggah CSV di folder lokal -> sync sukses!
    ok_mode = admin.put(
        base + "/mode",
        json={
            "source_type": "local_folder_sync",
            "profile_name": "Folder Sinkronisasi Jasa",
            "metadata": {"folder_path": "bu_03_services", "data_kind": "daily_cash"},
            "coa_overrides": [],
        },
    )
    assert ok_mode.status_code == 200, ok_mode.text

    csv_file = unit_dir / "kas_20261218.csv"
    csv_file.write_text(
        "id,date,direction,amount\nLOC-SRV-001,2026-12-18,in,31000000.00\nLOC-SRV-002,2026-12-18,out,14000000.00\n",
        encoding="utf-8",
    )

    sync1 = admin.post(base + "/live-sync", json={"source_type": "local_folder_sync", "test_only": False})
    assert sync1.status_code == 200, sync1.text
    s1_data = sync1.json()
    assert s1_data["ok"] is True
    assert s1_data["status"] == "committed"
    assert s1_data["inserted_count"] == 2

    # 3. Tarik ulang berkas identik -> skip karena SHA-256 tidak berubah.
    sync2 = admin.post(base + "/live-sync", json={"source_type": "local_folder_sync", "test_only": False})
    assert sync2.status_code == 200, sync2.text
    assert sync2.json()["status"] == "skipped"
    assert sync2.json()["inserted_count"] == 0

    # 4. Tambah berkas XLSX terbaru -> otomatis dipindai & diimpor!
    xlsx_file = unit_dir / "kas_20261219.xlsx"
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(["id", "date", "direction", "amount"])
    ws.append(["LOC-SRV-003", "2026-12-19", "in", "29500000.00"])
    wb.save(xlsx_file)

    sync3 = admin.post(base + "/live-sync", json={"source_type": "local_folder_sync", "test_only": False})
    assert sync3.status_code == 200, sync3.text
    assert sync3.json()["ok"] is True
    assert sync3.json()["status"] == "committed"
    assert sync3.json()["inserted_count"] == 1


def test_admin_scheduler_endpoints_rbac_and_run_now(auto_env: dict[str, Any]):
    admin = auto_env["admin"]
    analis = auto_env["analis"]

    # Non-admin wajib 403.
    assert analis.get("/api/v1/admin/scheduler").status_code == 403
    assert analis.put("/api/v1/admin/scheduler", json={"enabled": False}).status_code == 403
    assert analis.post("/api/v1/admin/scheduler/run-now", json={"job_type": "sync", "dry_run": True}).status_code == 403

    # Admin baca konfigurasi bawaan.
    r_get = admin.get("/api/v1/admin/scheduler")
    assert r_get.status_code == 200, r_get.text
    ov = r_get.json()
    assert ov["timezone"] == "Asia/Jakarta"
    assert ov["settings"]["sync_interval_minutes"] == 30

    # Admin perbarui jadwal.
    r_put = admin.put(
        "/api/v1/admin/scheduler",
        json={
            "enabled": True,
            "send_whatsapp_live": False,
            "sync_interval_minutes": 20,
            "weekly_enabled": True,
            "weekly_day_of_week": 1,
            "weekly_time_wib": "08:15",
            "monthly_enabled": True,
            "monthly_day_of_month": 2,
            "monthly_time_wib": "09:00",
        },
    )
    assert r_put.status_code == 200, r_put.text
    assert r_put.json()["settings"]["sync_interval_minutes"] == 20
    assert r_put.json()["settings"]["weekly_time_wib"] == "08:15"

    # Jalankan 4 job_type dengan dry_run=True dan verifikasi tercatat di automation_run_logs.
    for job_type in ("sync", "daily_alerts", "weekly_digest", "monthly_digest"):
        r_run = admin.post(
            "/api/v1/admin/scheduler/run-now",
            json={"job_type": job_type, "entity_id": "bu_01_fnb", "dry_run": True},
        )
        assert r_run.status_code == 200, r_run.text
        assert r_run.json()["job_type"] == job_type
        assert r_run.json()["log_id"]

    logs = admin.get("/api/v1/admin/scheduler").json()["recent_logs"]
    logged_types = {row["job_type"] for row in logs}
    assert {"sync", "daily_alerts", "weekly_digest", "monthly_digest"}.issubset(logged_types)

    # Cek filter kategori notifikasi baru (weekly_digest, sync_warning) valid pada endpoint Lonceng Web.
    notif_resp = admin.get(f"/api/v1/notifications/{COMPANY_ID}/bu_01_fnb?category=weekly_digest")
    assert notif_resp.status_code == 200, notif_resp.text


def test_ytd_2026_12_17_continuity_and_fnb_crisis_scenario(auto_env: dict[str, Any]):
    db_path = Path(auto_env["db"])
    expected_dates = [
        (date(2026, 1, 1) + timedelta(days=i)).isoformat()
        for i in range((date(2026, 12, 18) - date(2026, 1, 1)).days + 1)
    ]
    assert len(expected_dates) == 352

    with duckdb.connect(str(db_path), read_only=True) as dconn:
        last_week_by_unit = {
            str(r[0]): Decimal(str(r[1]))
            for r in dconn.execute(
                """
                SELECT entity_id, closing_balance
                FROM (
                    SELECT entity_id, closing_balance,
                           ROW_NUMBER() OVER (PARTITION BY entity_id ORDER BY week_start_date DESC) AS rn
                    FROM fact_cash_weekly
                    WHERE data_status = 'actual'
                )
                WHERE rn = 1
                """
            ).fetchall()
        }
        coffee_revs = [
            Decimal(str(r[0]))
            for r in dconn.execute(
                """
                SELECT amount_decimal
                FROM fact_ledger_monthly
                WHERE entity_id = 'bu_04_coffee'
                  AND group_account_code = 'GRP-4100'
                  AND basis_type = 'actual'
                  AND period_id LIKE '2026-%'
                ORDER BY period_id
                """
            ).fetchall()
        ]
    assert len(coffee_revs) == 12
    for rev in coffee_revs:
        assert Decimal("500000000.00") <= rev <= Decimal("565000000.00")

    for uid in ("bu_01_fnb", "bu_02_retail", "bu_03_services", "bu_04_coffee"):
        ov = get_monitoring_overview(
            root=ROOT,
            db_path=db_path,
            company_id=COMPANY_ID,
            entity_id=uid,
            start_date=date(2026, 1, 1),
            end_date=date(2026, 12, 18),
        )
        got_dates = [d["date"] for d in ov["daily_series"]]
        assert got_dates == expected_dates, f"Ada celah tanggal pada {uid}"
        last_daily_close = Decimal(ov["daily_series"][-1]["closing_balance"])
        liquid = Decimal(ov["summary"]["liquid_cash_idr"])
        assert liquid == last_daily_close
        assert liquid == last_week_by_unit[uid], f"Selisih daily vs fact_cash_weekly bukan Rp 0 pada {uid}"

        runway = Decimal(ov["summary"]["runway_days"])
        band = ov["summary"]["cash_band"]
        if uid == "bu_01_fnb":
            assert band == "red"
            assert Decimal("300000000.00") <= liquid <= Decimal("340000000.00")
            assert Decimal("8.00") <= runway <= Decimal("10.00")
        elif uid == "bu_02_retail":
            assert band == "red"
            assert Decimal("450000000.00") <= liquid <= Decimal("620000000.00")
            assert Decimal("8.00") <= runway <= Decimal("12.00")
        elif uid == "bu_03_services":
            assert band == "green"
            assert runway > Decimal("35.00")
        else:
            assert band == "green"
            assert runway >= Decimal("20.00")
            # Pola belanja coffee shop: harian jarang (banyak hari out=0), Senin/Kamis mingguan, tgl 2 & 26 bulanan.
            zero_out_days = [d for d in ov["daily_series"] if Decimal(d["cash_out"]) == Decimal("0.00")]
            assert len(zero_out_days) >= 120
            day2_outs = [Decimal(d["cash_out"]) for d in ov["daily_series"] if d["date"].endswith("-02")]
            day26_outs = [Decimal(d["cash_out"]) for d in ov["daily_series"] if d["date"].endswith("-26")]
            assert day2_outs and all(v >= Decimal("115000000.00") for v in day2_outs)
            assert day26_outs and all(v >= Decimal("95000000.00") for v in day26_outs)

    # Verifikasi Cabang Selatan krisis (red) sementara Cabang Pusat tetap sehat (green).
    ov_selatan = get_monitoring_overview(
        root=ROOT,
        db_path=db_path,
        company_id=COMPANY_ID,
        entity_id="bu_04_coffee_selatan",
        start_date=date(2026, 1, 1),
        end_date=date(2026, 12, 18),
    )
    assert ov_selatan["summary"]["cash_band"] == "red"
    assert Decimal(ov_selatan["summary"]["runway_days"]) < Decimal("14.00")

    ov_pusat = get_monitoring_overview(
        root=ROOT,
        db_path=db_path,
        company_id=COMPANY_ID,
        entity_id="bu_04_coffee_pusat",
        start_date=date(2026, 1, 1),
        end_date=date(2026, 12, 18),
    )
    assert ov_pusat["summary"]["cash_band"] == "green"
    assert Decimal(ov_pusat["summary"]["runway_days"]) >= Decimal("30.00")

    # Verifikasi peringatan cash_floor_warning dan ap_due_urgent aktif pada bu_01_fnb per 2026-12-18.
    payables_fnb = get_monitoring_payables(root=ROOT, db_path=db_path, company_id=COMPANY_ID, entity_id="bu_01_fnb")
    assert payables_fnb["as_of"] == "2026-12-18"
    assert payables_fnb["summary"]["overdue_count"] >= 1
    assert payables_fnb["summary"]["due_7d_count"] >= 1

    payables_coffee = get_monitoring_payables(root=ROOT, db_path=db_path, company_id=COMPANY_ID, entity_id="bu_04_coffee")
    assert payables_coffee["as_of"] == "2026-12-18"
    assert payables_coffee["summary"]["total_open_count"] == 4

    with auto_env["pool"].transaction() as conn:
        ev = evaluate_and_dispatch_alerts(
            conn,
            ROOT,
            db_path,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            dispatch_date=date(2026, 12, 18),
            send_whatsapp=False,
            dry_run=True,
        )
        fired_rules = {a["rule_key"] for a in ev["alerts"]}
        assert "cash_floor_warning" in fired_rules
        assert "ap_due_urgent" in fired_rules
        # Pastikan tidak ada em-dash/en-dash.
        for a in ev["alerts"]:
            assert "\u2014" not in a["summary"] and "\u2013" not in a["summary"]
            assert "\u2014" not in a["wa_message"] and "\u2013" not in a["wa_message"]


def test_scheduler_settings_persistence_helper(auto_env: dict[str, Any]):
    with auto_env["pool"].transaction() as conn:
        saved = save_scheduler_settings(
            conn,
            COMPANY_ID,
            {"enabled": False, "sync_interval_minutes": 45, "weekly_day_of_week": 5},
            actor="admin_auto",
        )
        assert saved["enabled"] is False
        assert saved["sync_interval_minutes"] == 45
        assert saved["weekly_day_of_week"] == 5


def test_demo_daily_auto_generator_advances_through_dec31_only_in_demo_mode(
    auto_env: dict[str, Any],
    monkeypatch: Any,
):
    demo_db = Path(auto_env["db"])

    # Nonaktif saat VERIFAT_DEMO_MODE tidak aktif (atau profil produksi).
    monkeypatch.delenv("VERIFAT_DEMO_MODE", raising=False)
    with auto_env["pool"].transaction() as conn:
        skipped = advance_demo_daily_transactions_if_due(
            ROOT,
            demo_db,
            company_id=COMPANY_ID,
            current_wib=datetime(2026, 12, 31, 9, 0, tzinfo=WIB_TZ),
            conn=conn,
        )
        assert skipped["advanced"] is False
        assert skipped["reason"] == "non_demo"

    # Aktif saat VERIFAT_DEMO_MODE=true, maju hingga 2026-12-31 lalu idempoten saat dipanggil ulang.
    monkeypatch.setenv("VERIFAT_DEMO_MODE", "true")
    with auto_env["pool"].transaction() as conn:
        adv31 = advance_demo_daily_transactions_if_due(
            ROOT,
            demo_db,
            company_id=COMPANY_ID,
            current_wib=datetime(2026, 12, 31, 9, 0, tzinfo=WIB_TZ),
            conn=conn,
        )
        assert adv31["advanced"] is True
        assert adv31["target_as_of"] == "2026-12-31"

        recheck = advance_demo_daily_transactions_if_due(
            ROOT,
            demo_db,
            company_id=COMPANY_ID,
            current_wib=datetime(2026, 12, 31, 9, 30, tzinfo=WIB_TZ),
            conn=conn,
        )
        assert recheck["advanced"] is False
        assert recheck["status"] == "up_to_date"

    for ent, exp_band in (("bu_02_retail", "red"), ("bu_04_coffee_selatan", "red"), ("bu_04_coffee_pusat", "green")):
        ov = get_monitoring_overview(
            root=ROOT,
            db_path=demo_db,
            company_id=COMPANY_ID,
            entity_id=ent,
            start_date=date(2026, 1, 1),
            end_date=date(2026, 12, 31),
        )
        assert ov["as_of"] == "2026-12-31"
        assert ov["summary"]["cash_band"] == exp_band
        assert Decimal(ov["summary"]["liquid_cash_idr"]) > Decimal("0.00")
