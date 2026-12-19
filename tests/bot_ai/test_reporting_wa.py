"""Pengujian pelaporan WA Bot veriFAT: periode dinamis, 5 bab FAT, MTD/QTD/YTD, cabang, grup, dan audit angka."""

from __future__ import annotations

import json
import re
from decimal import Decimal
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from tests.bot_ai.test_consistency_and_security import ROOT, bot_runtime_env  # noqa: F401
from web.backend.app import create_app
from web.backend.db import transaction
from web.backend.services.auth import authenticate_user, create_user
from web.backend.services.bot_ai.llm_provider import save_llm_config
from web.backend.services.bot_ai.orchestra import (
    bind_user_whatsapp,
    handle_incoming_message,
    normalize_intent,
)
from web.backend.services.bot_ai.report_formatter import (
    build_report_reply,
    resolve_available_periods,
)
from web.backend.services.bot_ai.security_guard import audit_numbers_against_source
from web.backend.services.common import digest, pack, reporting_data
from web.backend.services.duckdb_snapshot import adjusted_book
from web.backend.services.financial_reports import calculate
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID


@pytest.fixture(autouse=True)
def _clean_reporting_tables(bot_runtime_env: dict[str, Any]) -> Any:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    with transaction(dsn) as conn:
        conn.execute(
            "TRUNCATE TABLE publications, verification_runs, correction_audits, approved_corrections RESTART IDENTITY CASCADE"
        )
    yield
    with transaction(dsn) as conn:
        conn.execute(
            "TRUNCATE TABLE publications, verification_runs, correction_audits, approved_corrections RESTART IDENTITY CASCADE"
        )


def test_resolve_available_periods_identifies_final_and_open_periods(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    db = bot_runtime_env["db"]
    info = resolve_available_periods(ROOT, db, COMPANY_ID, "bu_02_retail")
    assert info["latest_final_monthly"] == "2026-11"
    assert info["latest_open_monthly"] == "2026-12"
    assert info["latest_final_quarterly"] == "2026-09"
    assert info["latest_open_quarterly"] == "2026-12"
    assert info["default_by_cycle"]["monthly"] == "2026-11"
    assert info["default_by_cycle"]["quarterly"] == "2026-09"
    assert info["default_by_cycle"]["annual"] == "2026-12"
    assert "2026-01" in info["available_months"]
    assert "2026-12" in info["available_months"]


def test_missing_period_returns_unavailable_card_never_zero(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with transaction(dsn) as conn:
        res = build_report_reply(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id="bu_02_retail",
            short_unit="Ritel",
            cycle="monthly",
            period_id="2025-01",
            availability_check=True,
        )
    assert res["available"] is False
    assert "belum tersedia" in res["raw_card"].lower()
    assert "Januari 2026 sampai Desember 2026" in res["raw_card"]
    assert "Rp 0" not in res["raw_card"]
    assert res["metrics"]["revenue_idr"] is None


def test_summary_and_five_fat_chapter_cards_compact_vs_detail(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with transaction(dsn) as conn:
        summary = build_report_reply(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id="bu_02_retail",
            short_unit="Ritel",
            cycle="monthly",
            period_id="2026-11",
            report_section="",
            detail=False,
        )
        assert summary["available"] is True
        txt = summary["raw_card"]
        assert "Laporan bulanan Ritel\nNovember 2026" in txt
        assert "Laba rugi" in txt and "Arus kas" in txt and "Neraca" in txt and "Pajak" in txt and "Proyeksi kas" in txt
        assert "BvA" not in txt and "EAC" not in txt
        assert "|" not in txt and "\u2014" not in txt and "\u2013" not in txt

        summary_det = build_report_reply(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id="bu_02_retail",
            short_unit="Ritel",
            cycle="monthly",
            period_id="2026-11",
            report_section="",
            detail=True,
        )
        assert "BvA" in summary_det["raw_card"]
        assert "MoM" in summary_det["raw_card"]
        assert "FvA" in summary_det["raw_card"]

        for sec, expected_title in (
            ("Laba_Rugi", "Laba rugi Ritel"),
            ("Arus_Kas", "Arus kas Ritel"),
            ("Neraca", "Neraca Ritel"),
            ("Pajak", "Pajak Ritel"),
            ("Proyeksi_Kas", "Proyeksi kas Ritel"),
        ):
            compact = build_report_reply(
                conn,
                ROOT,
                db,
                company_id=COMPANY_ID,
                entity_id="bu_02_retail",
                short_unit="Ritel",
                cycle="monthly",
                period_id="2026-11",
                report_section=sec,
                detail=False,
            )
            assert expected_title in compact["raw_card"]
            assert "BvA" not in compact["raw_card"]
            detailed = build_report_reply(
                conn,
                ROOT,
                db,
                company_id=COMPANY_ID,
                entity_id="bu_02_retail",
                short_unit="Ritel",
                cycle="monthly",
                period_id="2026-11",
                report_section=sec,
                detail=True,
            )
            assert f"{expected_title} (Rincian)" in detailed["raw_card"]
            allowed = list(detailed["extra_allowed_numbers"]) + [
                v for v in detailed["metrics"].values() if v is not None
            ]
            assert audit_numbers_against_source(detailed["raw_card"], allowed)


def test_open_period_mtd_qtd_ytd_cards_show_status_and_prorata_eac_on_detail(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with transaction(dsn) as conn:
        for cyc, mode_label, ratio_label in (
            ("monthly", "MTD", "18/31 hari"),
            ("quarterly", "QTD", "79/92 hari"),
            ("annual", "YTD", "352/365 hari"),
        ):
            compact = build_report_reply(
                conn,
                ROOT,
                db,
                company_id=COMPANY_ID,
                entity_id="bu_01_fnb",
                short_unit="Kuliner",
                cycle=cyc,
                period_id="2026-12",
                detail=False,
            )
            assert f"Status: Sementara ({mode_label} {ratio_label}" in compact["raw_card"]
            assert "terbitan final terkunci hingga tutup buku" in compact["raw_card"].lower()
            assert "EAC" not in compact["raw_card"]
            assert "Pro-rata" not in compact["raw_card"]

            detailed = build_report_reply(
                conn,
                ROOT,
                db,
                company_id=COMPANY_ID,
                entity_id="bu_01_fnb",
                short_unit="Kuliner",
                cycle=cyc,
                period_id="2026-12",
                detail=True,
            )
            assert "BvA Pro-rata" in detailed["raw_card"]
            assert "FvA Pro-rata" in detailed["raw_card"]
            assert "Prakiraan akhir periode (EAC)" in detailed["raw_card"]
            nums = [int(x) for x in detailed["extra_allowed_numbers"] if isinstance(x, int)]
            if mode_label == "QTD":
                assert 79 in nums and 92 in nums
            if mode_label == "YTD":
                assert 352 in nums and 365 in nums


def test_pnl_cash_only_branch_hides_neraca_pajak_and_explains_parent_consolidation(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with transaction(dsn) as conn:
        summary = build_report_reply(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id="bu_04_coffee_selatan",
            short_unit="Kedai Kopi Selatan",
            cycle="monthly",
            period_id="2026-11",
            detail=False,
        )
        assert "dikonsolidasikan pada unit induk kedai kopi" in summary["raw_card"].lower()
        assert "Total aset" not in summary["raw_card"]
        assert "Estimasi PPh badan" not in summary["raw_card"]

        neraca = build_report_reply(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id="bu_04_coffee_selatan",
            short_unit="Kedai Kopi Selatan",
            cycle="monthly",
            period_id="2026-11",
            report_section="Neraca",
            detail=True,
        )
        assert "pnl_cash_only" in neraca["raw_card"]
        assert "dikonsolidasikan pada unit induk Kedai Kopi" in neraca["raw_card"]
        assert "Kas dan setara kas" not in neraca["raw_card"]


def test_group_monthly_and_branch_contribution_cards_and_blocked_mismatch(
    bot_runtime_env: dict[str, Any],  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with transaction(dsn) as conn:
        grp_compact = build_report_reply(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id=COMPANY_ID,
            short_unit="Konsolidasi Grup",
            cycle="monthly",
            period_id="2026-11",
            detail=False,
        )
        assert "Laporan bulanan Konsolidasi Grup\nNovember 2026" in grp_compact["raw_card"]
        assert "Eliminasi antarunit" in grp_compact["raw_card"]
        assert "Kontribusi unit" not in grp_compact["raw_card"]

        grp_contrib = build_report_reply(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id=COMPANY_ID,
            short_unit="Konsolidasi Grup",
            cycle="monthly",
            period_id="2026-11",
            report_section="Kontribusi",
            detail=False,
        )
        assert "Kontribusi unit Konsolidasi Grup" in grp_contrib["raw_card"]
        assert "Eliminasi Antarunit" in grp_contrib["raw_card"]
        assert "Total Konsolidasi" in grp_contrib["raw_card"]

        coffee_compact = build_report_reply(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id="bu_04_coffee",
            short_unit="Kedai Kopi",
            cycle="monthly",
            period_id="2026-11",
            detail=False,
        )
        assert "Sub-konsolidasi 2 cabang" in coffee_compact["raw_card"]
        coffee_det = build_report_reply(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id="bu_04_coffee",
            short_unit="Kedai Kopi",
            cycle="monthly",
            period_id="2026-11",
            detail=True,
        )
        assert "Kontribusi cabang" in coffee_det["raw_card"]
        assert "Kedai Kopi Cabang Pusat" in coffee_det["raw_card"]
        assert "Kedai Kopi Cabang Selatan" in coffee_det["raw_card"]

        def fake_blocked(*args: Any, **kwargs: Any) -> dict[str, Any]:
            real = calculate(*args, **kwargs)
            real["status"] = "blocked_mismatch"
            real["ready"] = False
            return real

        monkeypatch.setattr("web.backend.services.bot_ai.report_formatter.calculate", fake_blocked)
        blocked_res = build_report_reply(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id=COMPANY_ID,
            short_unit="Konsolidasi Grup",
            cycle="monthly",
            period_id="2026-11",
            detail=False,
        )
        assert "blocked_mismatch" in blocked_res["raw_card"]
        assert "Laba rugi" not in blocked_res["raw_card"]
        assert blocked_res["metrics"]["revenue_idr"] is None


def test_approved_corrections_and_publication_version_reflected_in_wa_report(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with adjusted_book(db, COMPANY_ID, []) as (snap_path, src_sha, _):
        base_rep = calculate(ROOT, snap_path, COMPANY_ID, "bu_01_fnb", "monthly", "2026-11")
    with transaction(dsn) as conn:
        conn.execute(
            "TRUNCATE TABLE publications, verification_runs, correction_audits, approved_corrections RESTART IDENTITY CASCADE"
        )
        scope_key = f"{COMPANY_ID}/bu_01_fnb/monthly/2026-11"
        rep_sha = digest(reporting_data(base_rep))
        conn.execute(
            """
            INSERT INTO verification_runs (
                id, scope_key, company_id, entity_id, cycle, period_id, revision,
                fingerprint, source_sha256, correction_watermark, pdf_requested, ready, issues, payload, actor
            )
            VALUES (
                'run-wa-test-1', %s, %s, 'bu_01_fnb', 'monthly', '2026-11', 1,
                'fp-wa-1', %s, 0, FALSE, TRUE, '[]'::jsonb, %s::jsonb, 'cfo_bot'
            )
            """,
            (scope_key, COMPANY_ID, src_sha, pack(base_rep)),
        )
        conn.execute(
            """
            INSERT INTO publications (
                id, scope_key, company_id, entity_id, cycle, period_id, version,
                run_id, fingerprint, source_sha256, report_sha256, correction_watermark,
                pdf_requested, payload, published_by
            )
            VALUES (
                'pub-wa-test-1', %s, %s, 'bu_01_fnb', 'monthly', '2026-11', 1,
                'run-wa-test-1', 'fp-wa-1', %s, %s, 0,
                FALSE, %s::jsonb, 'cfo_bot'
            )
            """,
            (scope_key, COMPANY_ID, src_sha, rep_sha, pack(base_rep)),
        )
        pub_card = build_report_reply(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            short_unit="Kuliner",
            cycle="monthly",
            period_id="2026-11",
            detail=False,
        )
        assert "Terbitan resmi Versi 1 (veriFAT Web)" in pub_card["raw_card"]

        import duckdb

        with duckdb.connect(str(db), read_only=True) as dconn:
            acct_row = dconn.execute(
                """
                SELECT local_account_code, counterparty_entity_id, amount_decimal
                FROM fact_ledger_monthly
                WHERE entity_id = 'bu_01_fnb' AND period_id = '2026-11'
                  AND basis_type = 'actual' AND currency_code = 'IDR' AND comparator_status = 'present'
                ORDER BY local_account_code ASC
                LIMIT 1
                """
            ).fetchone()
        assert acct_row is not None
        orig_amt = Decimal(str(acct_row[2]))
        new_amt = orig_amt + Decimal("1000000.00")
        conn.execute(
            """
            INSERT INTO approved_corrections (
                company_id, entity_id, period_id, local_account_code, counterparty_entity_id,
                source_amount, effective_amount, corrected_amount, reason, evidence_ref, proposer, approver
            )
            VALUES (%s, 'bu_01_fnb', '2026-11', %s, %s, %s, %s, %s, 'Uji koreksi WA', 'REF-WA-1', 'cfo_bot', 'cfo_bot')
            """,
            (COMPANY_ID, acct_row[0], acct_row[1], str(orig_amt), str(orig_amt), str(new_amt)),
        )
        stale_card = build_report_reply(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            short_unit="Kuliner",
            cycle="monthly",
            period_id="2026-11",
            detail=False,
        )
        assert "Terbitan Versi 1 perlu tinjau ulang" in stale_card["raw_card"]


def test_word_boundary_prevents_ap_ar_hijacking(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]
    allowed = ["bu_01_fnb", "bu_02_retail", "bu_03_services", "bu_04_coffee"]

    for phrase in (
        "laporan bulanan oktober 2026 apakah ada?",
        "laporan arus kas oktober 2026",
        "rekap lengkap november 2026",
        "daftar aset neraca november 2026",
    ):
        intent = normalize_intent(
            phrase,
            company_id=COMPANY_ID,
            default_entity_id="bu_01_fnb",
            default_period_id="2026-11",
            allowed_entities=allowed,
        )
        assert intent.intent == "profit_loss", f"Kalimat '{phrase}' malah ke {intent.intent}"

    with transaction(dsn) as conn:
        ap_res = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="cek ap ritel")
        assert ap_res["canonical_intent"]["intent"] == "ap_payables"
        assert ap_res["canonical_intent"]["entity_id"] == "bu_02_retail"

        ar_res = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="cek ar kuliner")
        assert ar_res["canonical_intent"]["intent"] == "ar_receivables"
        assert ar_res["canonical_intent"]["entity_id"] == "bu_01_fnb"


def test_natural_period_quarter_year_and_followup_turns(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]

    with transaction(dsn) as conn:
        r1 = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="laporan oktober 2026")
        assert r1["canonical_intent"]["intent"] == "profit_loss"
        assert r1["canonical_intent"]["period_id"] == "2026-10"
        assert "Oktober 2026" in r1["reply_text"]

        r2 = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="november")
        assert r2["canonical_intent"]["intent"] == "profit_loss"
        assert r2["canonical_intent"]["period_id"] == "2026-11"
        assert "November 2026" in r2["reply_text"]

        r3 = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="desember")
        assert r3["canonical_intent"]["intent"] == "profit_loss"
        assert r3["canonical_intent"]["period_id"] == "2026-12"
        assert "MTD 18/31 hari" in r3["reply_text"]

        r4 = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="neraca")
        assert r4["canonical_intent"]["intent"] == "profit_loss"
        assert r4["canonical_intent"]["period_id"] == "2026-12"
        assert "Neraca Kuliner" in r4["reply_text"]

        r5 = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="q3 2026")
        assert r5["canonical_intent"]["intent"] == "profit_loss"
        assert r5["canonical_intent"]["period_id"] == "2026-09"
        assert "Triwulan III 2026" in r5["reply_text"]
        assert "Neraca Kuliner" in r5["reply_text"]

        r6 = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="rincian")
        assert r6["canonical_intent"]["intent"] == "profit_loss"
        assert "Neraca Kuliner (Rincian)" in r6["reply_text"]
        assert "BvA:" in r6["reply_text"]


def test_menu_cycle_resets_period_to_latest_final_even_after_old_month(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]

    with transaction(dsn) as conn:
        old_res = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="laporan oktober 2026")
        assert old_res["canonical_intent"]["period_id"] == "2026-10"

        menu_res = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="3")
        assert "3. Bulanan\n4. Triwulanan" in menu_res["reply_text"]
        assert "tutup buku terbaru" not in menu_res["reply_text"].lower()

        monthly_res = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="3")
        assert monthly_res["canonical_intent"]["intent"] == "profit_loss"
        assert monthly_res["canonical_intent"]["period_id"] == "2026-11"
        assert "November 2026" in monthly_res["reply_text"]

        handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="3")
        quarterly_res = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="4")
        assert quarterly_res["canonical_intent"]["intent"] == "profit_loss"
        assert quarterly_res["canonical_intent"]["period_id"] == "2026-09"
        assert "Triwulan III 2026" in quarterly_res["reply_text"]


def test_availability_query_is_deterministic_while_analytical_query_triggers_llm(
    bot_runtime_env: dict[str, Any],  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]

    calls: list[str] = []

    def spy_generate_audited_text(
        _conn: Any,
        _company_id: str,
        *,
        prompt: str,
        **_kwargs: Any,
    ) -> dict[str, Any]:
        calls.append(prompt)
        return {
            "text": "Kinerja Kuliner pada November 2026 mencatat laba bersih positif.",
            "mode": "gemini",
            "fallback_used": False,
            "reason": "ok",
        }

    monkeypatch.setattr("web.backend.services.bot_ai.core_analyzer.generate_audited_text", spy_generate_audited_text)

    with transaction(dsn) as conn:
        save_llm_config(
            conn,
            COMPANY_ID,
            {"provider": "gemini", "model_name": "gemini-3.5-flash-lite", "api_key": "AIzaSyDummyTestKey1234"},
            actor="test",
        )
        avail = handle_incoming_message(
            conn, ROOT, db, operator=op_cfo, message="laporan bulanan oktober 2026 apakah ada?"
        )
        assert avail["canonical_intent"]["intent"] == "profit_loss"
        assert avail["canonical_intent"]["period_id"] == "2026-10"
        assert avail["llm_mode"] == "deterministic"
        assert "sudah tersedia" in avail["reply_text"].lower()
        assert len(calls) == 0

        analytic = handle_incoming_message(
            conn, ROOT, db, operator=op_cfo, message="bagaimana kinerja laporan kuliner november 2026?"
        )
        assert analytic["canonical_intent"]["intent"] == "profit_loss"
        assert analytic["llm_mode"] == "gemini"
        assert len(calls) == 1


def test_layer2_llm_router_extracts_report_section_and_passes_number_audit(
    bot_runtime_env: dict[str, Any],  # noqa: F811
) -> None:
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]

    def mock_gemini_ok(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode("utf-8"))
        if body.get("generationConfig", {}).get("responseMimeType") == "application/json":
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {
                                        "text": json.dumps(
                                            {
                                                "intent": "profit_loss",
                                                "entity_id": "bu_01_fnb",
                                                "period_id": "2026-12",
                                                "cycle": "quarterly",
                                                "report_section": "Proyeksi_Kas",
                                                "sub_filter": "",
                                                "detail": False,
                                                "analytical": True,
                                            }
                                        )
                                    }
                                ]
                            }
                        }
                    ]
                },
            )
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": (
                                        "Pada triwulan berjalan dengan realisasi 79/92 hari, "
                                        "proyeksi kas Kuliner tetap terjaga di atas batas minimum 14 hari."
                                    )
                                }
                            ]
                        }
                    }
                ]
            },
        )

    def mock_gemini_hallucinate(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode("utf-8"))
        if body.get("generationConfig", {}).get("responseMimeType") == "application/json":
            return mock_gemini_ok(request)
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {"content": {"parts": [{"text": "Saldo proyeksi mencapai angka palsu Rp 999.888.777."}]}}
                ]
            },
        )

    with transaction(dsn) as conn:
        save_llm_config(
            conn,
            COMPANY_ID,
            {"provider": "gemini", "model_name": "gemini-3.5-flash-lite", "api_key": "AIzaSyLayer2ReportTest123"},
            actor="test",
        )
        with httpx.Client(transport=httpx.MockTransport(mock_gemini_ok)) as client:
            res_ok = handle_incoming_message(
                conn,
                ROOT,
                db,
                operator=op_cfo,
                message="gimana kondisi dana depan untuk kuliner dong?",
                http_client=client,
            )
        assert res_ok["blocked"] is False
        assert res_ok["canonical_intent"]["intent"] == "profit_loss"
        assert res_ok["llm_mode"] == "gemini"
        assert "79/92 hari" in res_ok["reply_text"]
        assert "Proyeksi kas Kuliner" in res_ok["reply_text"]
        assert "QTD 79/92 hari" in res_ok["reply_text"]

        with httpx.Client(transport=httpx.MockTransport(mock_gemini_hallucinate)) as bad_client:
            res_bad = handle_incoming_message(
                conn,
                ROOT,
                db,
                operator=op_cfo,
                message="gimana kondisi dana depan untuk kuliner dong?",
                http_client=bad_client,
            )
        assert res_bad["blocked"] is False
        assert res_bad["llm_mode"] == "deterministic"
        assert "999.888.777" not in res_bad["reply_text"]
        assert "Proyeksi kas Kuliner" in res_bad["reply_text"]


def test_whatsapp_incoming_endpoint_reporting_end_to_end(
    bot_runtime_env: dict[str, Any],  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]
    cfo_phone = "+628119990001"
    branch_phone = "+628119990002"

    with transaction(dsn) as conn:
        create_user(
            conn,
            username="branch_selatan_wa_e2e",
            full_name="Kepala Cabang Selatan",
            company_id=COMPANY_ID,
            password="SandiCabangE2E2026!",
            entities=["bu_04_coffee_selatan"],
            permissions=["read"],
            allow_group=False,
        )
        op_branch = authenticate_user(conn, "branch_selatan_wa_e2e", "SandiCabangE2E2026!", root=ROOT)[2]
        bind_user_whatsapp(conn, ROOT, op_cfo, cfo_phone)
        bind_user_whatsapp(conn, ROOT, op_branch, branch_phone)

    monkeypatch.setenv("VERIFAT_BOT_BRIDGE_TOKEN", "BridgeReportingTest2026")
    app = create_app(root=ROOT, db_path=db, pg_dsn=dsn, run_migrations=False)
    client = TestClient(app)
    headers = {"X-Verifat-Bot-Token": "BridgeReportingTest2026"}

    def _ask(phone: str, msg: str) -> dict[str, Any]:
        resp = client.post(
            "/api/v1/bot/whatsapp/incoming",
            headers=headers,
            json={"sender_phone": phone, "message": msg},
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        txt = data["reply_text"]
        assert "|" not in txt
        assert "\u2014" not in txt and "\u2013" not in txt
        assert not re.search(r"[\U0001F300-\U0001FAFF]", txt)
        return data

    # 1. Oktober 2026 cek ketersediaan -> profit_loss, bukan ap_payables
    d1 = _ask(cfo_phone, "laporan bulanan oktober 2026 apakah ada?")
    assert d1["canonical_intent"]["intent"] == "profit_loss"
    assert d1["canonical_intent"]["period_id"] == "2026-10"
    assert "sudah tersedia" in d1["reply_text"].lower()

    # 2. Menu 3 -> 3 -> November 2026 (FINAL)
    m3 = _ask(cfo_phone, "3")
    assert "3. Bulanan\n4. Triwulanan" in m3["reply_text"]
    assert "tutup buku terbaru" not in m3["reply_text"].lower()
    d2 = _ask(cfo_phone, "3")
    assert d2["canonical_intent"]["period_id"] == "2026-11"
    assert "November 2026" in d2["reply_text"]
    assert "BvA:" not in d2["reply_text"]

    # 3. Desember 2026 -> MTD 18/31 hari, lalu rincian -> BvA Pro-rata & EAC
    d3 = _ask(cfo_phone, "desember 2026")
    assert d3["canonical_intent"]["period_id"] == "2026-12"
    assert "MTD 18/31 hari" in d3["reply_text"]
    assert "EAC" not in d3["reply_text"]

    d3_det = _ask(cfo_phone, "rincian")
    assert "BvA Pro-rata:" in d3_det["reply_text"]
    assert "FvA Pro-rata:" in d3_det["reply_text"]
    assert "Prakiraan akhir periode (EAC):" in d3_det["reply_text"]

    # 4. Bab Arus Kas & Neraca
    d4_cf = _ask(cfo_phone, "arus kas oktober 2026")
    assert d4_cf["canonical_intent"]["intent"] == "profit_loss"
    assert "Arus kas " in d4_cf["reply_text"] and "Oktober 2026" in d4_cf["reply_text"]

    d4_bs = _ask(cfo_phone, "neraca november 2026")
    assert d4_bs["canonical_intent"]["intent"] == "profit_loss"
    assert "Neraca " in d4_bs["reply_text"] and "November 2026" in d4_bs["reply_text"]

    # 5. Cabang Selatan (pnl_cash_only) oleh manajer cabang
    d5 = _ask(branch_phone, "neraca kopi selatan")
    assert d5["blocked"] is False
    assert d5["canonical_intent"]["entity_id"] == "bu_04_coffee_selatan"
    assert "pnl_cash_only" in d5["reply_text"]
    assert "dikonsolidasikan pada unit induk Kedai Kopi" in d5["reply_text"]
    assert "548.375.000" not in d5["reply_text"]

    # 6. Konsolidasi Grup Bulanan + rincian kontribusi
    d6 = _ask(cfo_phone, "laporan bulanan grup november 2026")
    assert d6["canonical_intent"]["entity_id"] == COMPANY_ID
    assert "Laporan bulanan Konsolidasi Grup\nNovember 2026" in d6["reply_text"]
    assert "Eliminasi antarunit" in d6["reply_text"]

    d6_det = _ask(cfo_phone, "rincian")
    assert "Kontribusi unit" in d6_det["reply_text"]
    assert "Eliminasi Antarunit" in d6_det["reply_text"]
    assert "Total Konsolidasi" in d6_det["reply_text"]

    # 7. Periode kosong -> pesan belum tersedia tanpa Rp 0 dan tanpa teks tutup buku terbaru
    d7 = _ask(cfo_phone, "laporan januari 2025 apakah ada?")
    assert "belum tersedia" in d7["reply_text"].lower()
    assert "tutup buku terbaru" not in d7["reply_text"].lower()
    assert "Rp 0" not in d7["reply_text"]


def test_no_rincian_hint_when_report_has_no_extra_detail(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]

    with transaction(dsn) as conn:
        # Kas mingguan tidak punya rincian tambahan -> tidak ada petunjuk rincian dan membalas singkat bila diminta rincian.
        wk = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="kas mingguan kuliner")
        assert wk["canonical_intent"]["intent"] == "cash_weekly"
        assert "rincian" not in wk["reply_text"].lower()

        wk_det = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="rincian")
        assert "seluruh data yang tersedia" in wk_det["reply_text"].lower()

        # Bab Kontribusi unit tidak punya rincian tambahan -> tidak ada petunjuk rincian.
        contrib = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="kontribusi unit november 2026")
        assert "Kontribusi unit Konsolidasi Grup" in contrib["reply_text"]
        assert "rincian" not in contrib["reply_text"].lower()

        contrib_det = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="rincian")
        assert "seluruh data yang tersedia" in contrib_det["reply_text"].lower()

        # Proyeksi kas memiliki rincian skenario tekanan & 6 bulan -> petunjuk menyesuaikan isi nyatanya.
        proj = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="proyeksi kas november 2026")
        assert "skenario tekanan dan proyeksi 6 bulan" in proj["reply_text"]
        assert "pembanding anggaran" not in proj["reply_text"]
