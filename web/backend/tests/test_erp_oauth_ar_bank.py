"""Pengujian Fase 3: OAuth 2.0 ERP (+ Sandbox & Fernet), Piutang (AR Aging), dan Rekonsiliasi Bank."""

from __future__ import annotations

from datetime import datetime
from typing import Any

import httpx
from fastapi.testclient import TestClient

from web.backend.db import transaction
from web.backend.services.actuals_ingestion import run_erp_sync
from web.backend.services.duckdb_sync_worker import WIB_TZ, trigger_manual_sync
from web.backend.services.erp_oauth import encrypt_secret
from web.backend.tests.conftest import COMPANY_ID, ROOT


def test_erp_oauth_sandbox_encrypted_storage_and_sync(api_env: dict[str, Any]) -> None:
    admin: TestClient = api_env["admin"]
    base = f"/api/v1/sources/{COMPANY_ID}/bu_01_fnb"

    # 1. Start OAuth dalam mode sandbox
    st_res = admin.post(f"{base}/oauth/accurate_online/start", json={"mode": "sandbox"})
    assert st_res.status_code == 200, st_res.text
    state_token = st_res.json()["state"]

    # 2. Complete OAuth -> menyimpan token terenkripsi Fernet (bukan plaintext)
    comp_res = admin.post(
        f"{base}/oauth/accurate_online/complete",
        json={"state": state_token, "code": "sbx-code"},
    )
    assert comp_res.status_code == 200, comp_res.text
    assert comp_res.json()["connected"] is True

    with transaction(api_env["pg_dsn"]) as conn:
        row = conn.execute(
            "SELECT access_token_enc FROM erp_oauth_tokens WHERE company_id = %s AND entity_id = %s AND provider = 'accurate_online'",
            (COMPANY_ID, "bu_01_fnb"),
        ).fetchone()
        assert row is not None
        assert not str(row["access_token_enc"]).startswith("sbx_accurate_online_")

    # 3. Replay state lama wajib ditolak (single-use anti-CSRF)
    replay_res = admin.post(
        f"{base}/oauth/accurate_online/complete",
        json={"state": state_token, "code": "sbx-code"},
    )
    assert replay_res.status_code == 422

    # 4. Tarik COA & Neraca Saldo melalui mode Sandbox berhasil
    coa_res = admin.post(
        f"{base}/erp-sync",
        json={"source_type": "accurate_online", "action": "fetch_coa"},
    )
    assert coa_res.status_code == 200
    assert coa_res.json()["synced"] is True
    assert len(coa_res.json()["accounts"]) >= 5

    tb_res = admin.post(
        f"{base}/erp-sync",
        json={"source_type": "accurate_online", "action": "fetch_trial_balance", "period_id": "2026-09"},
    )
    assert tb_res.status_code == 200
    assert tb_res.json()["synced"] is True
    assert tb_res.json()["batch_id"]

    # 5. Putus koneksi menghapus token
    disc_res = admin.delete(f"{base}/oauth/accurate_online")
    assert disc_res.status_code == 200
    assert disc_res.json()["disconnected"] is True


def test_ar_aging_and_bank_reconciliation_csv_mt940_idempotent(api_env: dict[str, Any]) -> None:
    admin: TestClient = api_env["admin"]
    base = f"/api/v1/monitoring/{COMPANY_ID}/bu_01_fnb"

    # 1. AR Aging 5 kelompok umur otomatis terisi dan terhitung tepat
    ar_res = admin.get(f"{base}/ar")
    assert ar_res.status_code == 200, ar_res.text
    ar_data = ar_res.json()
    assert len(ar_data["summary"]["buckets"]) == 5
    assert ar_data["summary"]["open_count"] >= 3
    assert any(inv["invoice_id"] == "AR-FNB-2026-101" for inv in ar_data["invoices"])

    # 2. Impor CSV mutasi bank: credit cocok ke AR-FNB-2026-101, pengulangan CSV bersifat idempoten
    csv_body = (
        "tanggal,credit,debit,referensi,uraian,saldo\n"
        "2026-12-05,42500000,0,AR-FNB-2026-101,Pelunasan PT Katering Korporat,285000000\n"
        "2026-12-05,0,5000000,BIAYA-LISTRIK,Pembayaran Utilitas Desember,280000000\n"
    )
    imp1 = admin.post(f"{base}/bank-statements/import", json={"source_format": "csv", "content_text": csv_body})
    assert imp1.status_code == 200, imp1.text
    assert imp1.json()["inserted_count"] == 2
    assert imp1.json()["auto_matched_count"] == 1

    imp2 = admin.post(f"{base}/bank-statements/import", json={"source_format": "csv", "content_text": csv_body})
    assert imp2.status_code == 200
    assert imp2.json()["inserted_count"] == 0
    assert imp2.json()["skipped_duplicate_count"] == 2

    # 3. Impor MT940 juga dikenali otomatis
    mt940_body = (
        ":20:STMT20261206\n"
        ":61:261206C28400000,00NTRFAR-FNB-2026-102\n"
        ":86:Transfer Hotel Bintang Timur AR-FNB-2026-102\n"
        ":62F:C261206IDR308400000,00\n"
    )
    imp3 = admin.post(f"{base}/bank-statements/import", json={"source_format": "auto", "content_text": mt940_body})
    assert imp3.status_code == 200, imp3.text
    assert imp3.json()["source_format"] == "mt940"
    assert imp3.json()["inserted_count"] == 1
    assert imp3.json()["auto_matched_count"] == 1

    # 4. Konfirmasi manual baris yang belum cocok
    recon = admin.get(f"{base}/bank-recon").json()
    assert recon["summary"]["total_lines"] == 3
    assert recon["summary"]["matched_count"] == 2
    unmatched = next(line for line in recon["lines"] if line["match_status"] == "unmatched")
    conf_res = admin.post(
        f"{base}/bank-recon/match",
        json={
            "statement_line_id": unmatched["id"],
            "target_type": "manual",
            "target_ref": "BKK-UTIL-2026-12",
            "status": "confirmed",
        },
    )
    assert conf_res.status_code == 200
    assert conf_res.json()["status"] == "confirmed"


def test_erp_oauth_live_token_used_without_env_and_scheduler_fetches_current_period(
    api_env: dict[str, Any],
    monkeypatch: Any,
) -> None:
    for var in (
        "VERIFAT_ACCURATE_CLIENT_ID",
        "VERIFAT_ACCURATE_CLIENT_SECRET",
        "VERIFAT_ACCURATE_ACCESS_TOKEN",
        "VERIFAT_ACCURATE_SESSION_ID",
        "VERIFAT_ACCURATE_API_BASE",
    ):
        monkeypatch.delenv(var, raising=False)

    expected_period = datetime.now(WIB_TZ).strftime("%Y-%m")
    seen_requests: list[tuple[str, str, str, dict[str, str]]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen_requests.append(
            (
                str(request.url),
                request.headers.get("Authorization", ""),
                request.headers.get("X-Session-ID", ""),
                dict(request.url.params),
            )
        )
        return httpx.Response(
            200,
            json={"d": [{"no": "FNB-4100", "name": "Pendapatan Usaha", "balance": "500000000.00"}]},
        )

    with transaction(api_env["pg_dsn"]) as conn:
        conn.execute(
            """
            INSERT INTO erp_oauth_tokens (
                company_id, entity_id, provider, mode, access_token_enc,
                refresh_token_enc, session_id_enc, api_base_url, connected_by
            )
            VALUES (%s, 'bu_01_fnb', 'accurate_online', 'live', %s, '', %s, 'https://custom.accurate.example/api', 'admin_keuangan')
            ON CONFLICT (company_id, entity_id, provider) DO UPDATE SET
                mode = 'live',
                access_token_enc = EXCLUDED.access_token_enc,
                session_id_enc = EXCLUDED.session_id_enc,
                api_base_url = EXCLUDED.api_base_url
            """,
            (COMPANY_ID, encrypt_secret("db-live-token-xyz"), encrypt_secret("db-session-99")),
        )
        conn.execute(
            """
            INSERT INTO actuals_data_sources (id, company_id, entity_id, source_type, profile_name, connection_status, updated_by)
            VALUES ('src_live_acc_test', %s, 'bu_01_fnb', 'accurate_online', 'Accurate Live DB', 'active', 'admin_keuangan')
            ON CONFLICT (company_id, entity_id) DO UPDATE SET
                source_type = 'accurate_online',
                connection_status = 'active'
            """,
            (COMPANY_ID,),
        )

    mock_client = httpx.Client(transport=httpx.MockTransport(handler))
    try:
        with transaction(api_env["pg_dsn"]) as conn:
            res = run_erp_sync(
                conn,
                ROOT,
                COMPANY_ID,
                "bu_01_fnb",
                {"source_type": "accurate_online", "action": "fetch_trial_balance", "period_id": "2026-10"},
                "admin_keuangan",
                http_client=mock_client,
            )
            assert res["synced"] is True
            assert res["valid_row_count"] == 1
            assert res["batch_id"]
            assert seen_requests[0][0].startswith("https://custom.accurate.example/api/glaccount/trial-balance.do")
            assert seen_requests[0][1] == "Bearer db-live-token-xyz"
            assert seen_requests[0][2] == "db-session-99"

            seen_requests.clear()
            sync_out = trigger_manual_sync(
                ROOT,
                api_env["db"],
                company_id=COMPANY_ID,
                entity_id="bu_01_fnb",
                actor="scheduler",
                pg_conn=conn,
                http_client=mock_client,
            )
            live_items = sync_out["details"]["live_sources"]
            assert len(live_items) == 1
            assert live_items[0]["period_id"] == expected_period
            assert live_items[0]["batch_id"]
            assert seen_requests[0][3]["start_date"] == f"{expected_period}-01"
    finally:
        mock_client.close()
