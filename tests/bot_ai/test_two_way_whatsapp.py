"""Pengujian alur percakapan dua arah WhatsApp, format kartu deterministik, dan impor verifat-bot."""

from __future__ import annotations

import importlib.util
import json
import re
from decimal import Decimal
from pathlib import Path
from typing import Any

import httpx

from tests.bot_ai.test_consistency_and_security import ROOT, bot_runtime_env  # noqa: F401
from web.backend.db import transaction
from web.backend.services.bot_ai.llm_provider import save_llm_config
from web.backend.services.bot_ai.orchestra import (
    MAX_MEMORY_TURNS,
    handle_incoming_message,
)
from web.backend.services.bot_ai.security_guard import sanitize_llm_output
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID


def test_sanitize_preserves_single_blank_line_sections() -> None:
    raw = "*Mau cek apa?*\nUnit aktif: Kuliner\n\n\n\n1. Kas hari ini\n\n2. Tagihan\n\n"
    cleaned = sanitize_llm_output(raw, channel="whatsapp")
    assert cleaned == "*Mau cek apa?*\nUnit aktif: Kuliner\n\n1. Kas hari ini\n\n2. Tagihan"


def test_menu_greeting_typo_and_unknown_do_not_dump_cash(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]
    expected_menu = (
        "*Mau cek apa?*\nUnit aktif: Kuliner\n\n"
        "1. Kas hari ini\n2. Tagihan\n3. Laporan\n4. Ganti unit\n5. Bantuan petugas\n\n"
        "Balas angka atau langsung ketik pertanyaan."
    )
    with transaction(dsn) as conn:
        for phrase in ("menu", "halo", "mn", "bantuan"):
            res = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message=phrase)
            assert res["blocked"] is False
            assert res["canonical_intent"]["intent"] == "menu"
            assert res["reply_text"] == expected_menu
            assert res["llm_mode"] == "deterministic"

        unk = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="xyz tidak dikenal")
        assert unk["blocked"] is False
        assert unk["canonical_intent"]["intent"] == "unknown"
        assert unk["reply_text"].startswith("Permintaan belum dikenali.\n\n*Mau cek apa?*")


def test_two_way_dialogue_transitions_rbac_and_memory_cap(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]
    op_fnb = bot_runtime_env["op_fnb"]

    with transaction(dsn) as conn:
        # Operator F&B hanya melihat unit Kuliner pada menu ganti unit.
        r_fnb_unit = handle_incoming_message(conn, ROOT, db, operator=op_fnb, message="4")
        assert r_fnb_unit["reply_text"] == "Untuk unit mana?\n1. Kuliner"

        # CFO: 4 -> 2 berpindah ke Ritel lalu menampilkan menu utama Ritel.
        r_u = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="4")
        assert "1. Kuliner" in r_u["reply_text"]
        assert "2. Ritel" in r_u["reply_text"]
        assert "4. Kedai Kopi" in r_u["reply_text"]
        assert "7. Konsolidasi Grup" in r_u["reply_text"]

        r_sw = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="2")
        assert r_sw["canonical_intent"]["entity_id"] == "bu_02_retail"
        assert "*Mau cek apa?*\nUnit aktif: Ritel" in r_sw["reply_text"]

        # 1 -> Kas harian Ritel format verifat-bot (rupiah bulat tanpa sen, bullet, bold, spasi paragraf).
        r_kas = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="1")
        txt = r_kas["reply_text"]
        assert txt.startswith("Kas harian Ritel\n")
        assert "\n\n- Saldo awal Rp " in txt
        assert "- *Saldo akhir Rp " in txt
        assert "\n\nSumber: buku analitik veriFAT Web" in txt
        assert not re.search(r"Rp [\d.]+,\d{2}\b", txt)

        # rincian -> detail likuiditas dengan desimal koma.
        r_det = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="rincian")
        assert r_det["reply_text"].startswith("Kas harian Ritel (Rincian)\n")
        assert "Likuiditas\n- Batas aman 14 hari Rp " in r_det["reply_text"]
        assert re.search(r"Ketahanan kas \d+,\d hari", r_det["reply_text"])

        # kenapa saldo turun? -> penjelasan perubahan kas.
        r_exp = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="kenapa saldo turun?")
        assert "dari saldo awal." in r_exp["reply_text"] or "Saldo tetap" in r_exp["reply_text"]

        # 2 -> submenu tagihan -> 1 (AP) -> rincian.
        r_t = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="2")
        assert "1. Utang pemasok (AP)" in r_t["reply_text"]
        assert "2. Piutang klien (AR)" in r_t["reply_text"]

        r_ap = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="1")
        assert r_ap["canonical_intent"]["intent"] == "ap_payables"
        assert "Tagihan tempo Ritel\nPer " in r_ap["reply_text"]
        assert "*Total tagihan terbuka Rp " in r_ap["reply_text"]

        r_ap_det = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="rincian")
        assert "Tagihan tempo Ritel (Rincian)\n" in r_ap_det["reply_text"]

        # 2 -> 2 (AR).
        handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="tagihan")
        r_ar = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="2")
        assert r_ar["canonical_intent"]["intent"] == "ar_receivables"
        assert "Piutang klien Ritel\nPer " in r_ar["reply_text"]

        # 3 -> submenu siklus laporan -> 3 (Bulanan) -> 5 (Tahunan).
        r_l = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="3")
        assert "Pilih laporan yang ingin Anda lihat.\n1. Harian\n2. Mingguan\n3. Bulanan\n4. Triwulanan\n5. Tahunan" in r_l["reply_text"]

        r_m = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="3")
        assert "Laporan bulanan Ritel\nNovember 2026" in r_m["reply_text"]
        assert "Laba rugi\n- Pendapatan Rp " in r_m["reply_text"]
        assert "- *Laba bersih Rp " in r_m["reply_text"]
        assert "\n\nArus kas\n- Kas bersih dari operasi Rp " in r_m["reply_text"]
        assert "\n\nNeraca\n- Total aset Rp " in r_m["reply_text"]

        handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="laporan")
        r_y = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="5")
        assert "Laporan tahunan Ritel\nTahun 2026" in r_y["reply_text"]

        # 5 -> bantuan petugas.
        r_help = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="5")
        assert r_help["reply_text"].startswith("Bantuan petugas (Ritel)\n\n")

        # Panjang array turns_json tetap <= MAX_MEMORY_TURNS (5).
        row = conn.execute(
            "SELECT jsonb_array_length(turns_json) AS cnt FROM wa_conversation_state WHERE user_id = %s",
            (op_cfo.user_id,),
        ).fetchone()
        assert int(row["cnt"]) == MAX_MEMORY_TURNS


def test_structured_cards_stay_deterministic_even_when_llm_configured(
    bot_runtime_env: dict[str, Any],  # noqa: F811
    monkeypatch: Any,
) -> None:
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]

    def fail_if_called(*_args: Any, **_kwargs: Any) -> dict[str, Any]:
        raise AssertionError("Kartu WhatsApp terstruktur tidak boleh ditulis ulang oleh LLM.")

    monkeypatch.setattr("web.backend.services.bot_ai.core_analyzer.generate_audited_text", fail_if_called)

    with transaction(dsn) as conn:
        save_llm_config(
            conn,
            COMPANY_ID,
            {
                "provider": "gemini",
                "model_name": "gemini-2.5-flash-lite",
                "api_key": "AIzaSyDummyKeyForDeterministicTest1234",
            },
            actor="test",
        )
        r1 = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="cek kas kuliner")
        r2 = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="cek kas kuliner")
        assert r1["reply_text"] == r2["reply_text"]
        assert r1["llm_mode"] == "deterministic"
        assert r2["llm_mode"] == "deterministic"


def test_legacy_verifat_bot_bridge_imports_without_reporting_release() -> None:
    target = Path(ROOT) / "verifat-bot" / "wa_preview" / "verifat.py"
    spec = importlib.util.spec_from_file_location("verifat_preview_bridge", target)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    assert mod.numeric("12500.50") == Decimal("12500.50")
    assert mod.numeric(None) is None
    assert mod.numeric(True) is None
    assert callable(mod.require_delivery_receipt)


def test_fuzzy_typo_erincian_triggers_detail_without_llm(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]

    with transaction(dsn) as conn:
        handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="piutang ritel")
        r_typo = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="erincian")
        assert r_typo["blocked"] is False
        assert r_typo["canonical_intent"]["intent"] == "ar_receivables"
        assert "Piutang klien Ritel (Rincian)" in r_typo["reply_text"]


def test_layer2_gemini_router_and_audited_analyst_lead_in(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]
    seen_bodies: list[dict[str, Any]] = []

    def mock_gemini(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode("utf-8"))
        seen_bodies.append(body)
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
                                                "intent": "cash_health",
                                                "entity_id": "bu_02_retail",
                                                "period_id": None,
                                                "cycle": None,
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
                                {"text": "Pemikiran internal", "thought": True},
                                {
                                    "text": (
                                        "Kondisi kas Ritel saat ini aman di atas batas 14 hari "
                                        "dan cukup untuk menutup tagihan berjalan."
                                    )
                                },
                            ]
                        }
                    }
                ]
            },
        )

    with transaction(dsn) as conn:
        save_llm_config(
            conn,
            COMPANY_ID,
            {
                "provider": "gemini",
                "model_name": "gemini-3.5-flash-lite",
                "api_key": "AIzaSyMockLayer2TestKey9876",
            },
            actor="test",
        )
        with httpx.Client(transport=httpx.MockTransport(mock_gemini)) as client:
            res = handle_incoming_message(
                conn,
                ROOT,
                db,
                operator=op_cfo,
                message="duit ritel cukup gak buat nutup kewajiban sekarang?",
                http_client=client,
            )
        assert res["blocked"] is False
        assert res["canonical_intent"]["intent"] == "cash_health"
        assert res["canonical_intent"]["entity_id"] == "bu_02_retail"
        assert res["llm_mode"] == "gemini"
        assert res["reply_text"].startswith("Kondisi kas Ritel saat ini aman")
        assert "\n\nKesehatan kas Ritel\nPer " in res["reply_text"]
        assert "Pemikiran internal" not in res["reply_text"]
        assert len(seen_bodies) == 2
        assert seen_bodies[0]["generationConfig"]["thinkingConfig"] == {"thinkingLevel": "minimal"}


def test_layer2_analyst_hallucinated_number_falls_back_to_card_only(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]

    def hallucinate_gemini(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [{"text": "Kas aman dengan cadangan palsu Rp 999.888.777."}]
                        }
                    }
                ]
            },
        )

    with transaction(dsn) as conn:
        save_llm_config(
            conn,
            COMPANY_ID,
            {
                "provider": "gemini",
                "model_name": "gemini-3.5-flash-lite",
                "api_key": "AIzaSyMockHallucinateKey9876",
            },
            actor="test",
        )
        with httpx.Client(transport=httpx.MockTransport(hallucinate_gemini)) as client:
            res = handle_incoming_message(
                conn,
                ROOT,
                db,
                operator=op_cfo,
                message="Apakah kesehatan kas ritel aman?",
                http_client=client,
            )
        assert res["blocked"] is False
        assert res["llm_mode"] == "deterministic"
        assert "999.888.777" not in res["reply_text"]
        assert res["reply_text"].startswith("Kesehatan kas Ritel\nPer ")


def test_whatsapp_group_monthly_report_runs_directly(bot_runtime_env: dict[str, Any]) -> None:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]

    with transaction(dsn) as conn:
        res = handle_incoming_message(conn, ROOT, db, operator=op_cfo, message="laporan bulanan grup september 2026")
        assert res["blocked"] is False
        assert res["canonical_intent"]["intent"] == "profit_loss"
        assert res["canonical_intent"]["entity_id"] == COMPANY_ID
        assert "Laporan bulanan Konsolidasi Grup" in res["reply_text"]
        assert "disajikan pada siklus triwulanan" not in res["reply_text"]
