"""Pengujian Tahap 2: loop ReAct tool-calling Gemini/Ollama, alat 8-9, memori web 5 giliran bebas PII, dan Mode Demo stateless."""

from __future__ import annotations

import json
import logging
from decimal import Decimal
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from tests.bot_ai.test_consistency_and_security import ROOT, bot_runtime_env  # noqa: F401
from web.backend.app import create_app
from web.backend.db import transaction
from web.backend.services.auth import Operator, OperatorScope, create_user
from web.backend.services.bot_ai.context_builder import build_analytical_context_packet
from web.backend.services.bot_ai.graphs.checkpointer import (
    close_langgraph_checkpointer,
    init_langgraph_checkpointer,
)
from web.backend.services.bot_ai.graphs.investigation_graph import (
    MAX_INVESTIGATION_STEPS,
    run_investigation_graph,
)
from web.backend.services.bot_ai.graphs.tools import (
    ToolRuntimeContext,
    compare_entities_metrics,
    get_multi_period_trend,
)
from web.backend.services.bot_ai.llm_provider import (
    _call_gemini_tools,
    _to_gemini_contents,
    generate_audited_text,
    save_llm_config,
)
from web.backend.services.bot_ai.memory.store import (
    MAX_WEB_SUMMARY_CHARS,
    WEB_THREAD_STATE_KEY,
    append_web_conversation_turn,
    load_scoped_conversation_state,
    load_web_conversation_thread,
    save_scoped_conversation_state,
)
from web.backend.services.bot_ai.security_guard import (
    SYSTEM_CANARY_TOKEN,
    audit_numbers_against_source,
)
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID, UNIT_IDS


def _make_op(
    conn: Any,
    username: str,
    entities: list[str],
    *,
    allow_group: bool = False,
) -> Operator:
    create_user(
        conn,
        username=username,
        full_name=f"Operator {username}",
        company_id=COMPANY_ID,
        password="SandiStage2React2026!",
        entities=entities,
        permissions=["read"],
        allow_group=allow_group,
    )
    row = conn.execute(
        "SELECT id, username, full_name, company_id FROM app_users WHERE username = %s",
        (username,),
    ).fetchone()
    scopes = [
        OperatorScope(
            company_id=COMPANY_ID,
            entity_id=eid,
            is_group_scope=False,
            permissions=frozenset({"read"}),
        )
        for eid in entities
    ]
    if allow_group:
        scopes.append(
            OperatorScope(
                company_id=COMPANY_ID,
                entity_id=COMPANY_ID,
                is_group_scope=True,
                permissions=frozenset({"read"}),
            )
        )
    return Operator(
        user_id=str(row["id"]),
        username=str(row["username"]),
        full_name=str(row["full_name"]),
        company_id=str(row["company_id"]),
        scopes=tuple(scopes),
    )


@pytest.fixture
def stage2_adv_env(bot_runtime_env: dict[str, Any], monkeypatch: pytest.MonkeyPatch) -> Any:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    monkeypatch.setenv("VERIFAT_CONFIG_PROFILE", "demo")
    monkeypatch.setenv("VERIFAT_DEMO_MODE", "true")
    monkeypatch.setenv("VERIFAT_AUTOMATION_SCHEDULER_ENABLED", "false")
    with transaction(dsn) as conn:
        conn.execute(
            """
            TRUNCATE TABLE
                llm_trace_logs,
                wa_conversation_state,
                llm_provider_profiles,
                llm_provider_configs,
                user_sessions,
                user_scopes,
                app_users
            RESTART IDENTITY CASCADE
            """
        )
    try:
        yield bot_runtime_env
    finally:
        close_langgraph_checkpointer()


def test_auditor_blocks_integer_percent_scaling_leak() -> None:
    assert audit_numbers_against_source("Nilainya 200.", [Decimal(2)]) is False
    assert audit_numbers_against_source("Marginnya 18,4%.", [Decimal("0.184")]) is True


def test_compare_entities_and_multi_period_trend_tools(stage2_adv_env: dict[str, Any]) -> None:
    dsn = stage2_adv_env["dsn"]
    db = stage2_adv_env["db"]
    with transaction(dsn) as conn:
        op_exec = _make_op(conn, "direksi_cmp", list(UNIT_IDS), allow_group=True)
        op_fnb = _make_op(conn, "analis_cmp_fnb", ["bu_01_fnb"])

        rt_exec = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op_exec,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            cycle="monthly",
            period_id="2026-11",
            stateless=True,
        )
        cmp_res = compare_entities_metrics(
            rt_exec,
            entity_ids=["bu_01_fnb", "bu_02_retail"],
            section_key="Laba_Rugi",
        )
        assert cmp_res["entity_ids"] == ["bu_01_fnb", "bu_02_retail"]
        assert len(cmp_res["comparisons"]) >= 1
        assert len(cmp_res["source_sha256"]) == 64
        assert cmp_res["allowed_numbers"]

        # Analis 1 unit wajib ditolak fail-closed saat membandingkan dengan unit lain.
        rt_fnb = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op_fnb,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            cycle="monthly",
            period_id="2026-11",
            stateless=True,
        )
        with pytest.raises(PermissionError, match="hak akses baca"):
            compare_entities_metrics(rt_fnb, entity_ids=["bu_01_fnb", "bu_02_retail"])

        # Tren 6 bulan Decimal.
        trend = get_multi_period_trend(rt_exec, target_entity_id="bu_01_fnb", metric_key="pendapatan", months=6)
        assert trend["months_found"] == 6
        assert len(trend["series"]) == 6
        assert trend["series"][-1]["period_id"] == "2026-11"
        assert Decimal(trend["average_value"]) > Decimal(0)
        assert trend["start_value"] in trend["allowed_numbers"]
        assert trend["end_value"] in trend["allowed_numbers"]
        assert trend["average_value"] in trend["allowed_numbers"]
        assert len(trend["source_sha256"]) == 64

        with pytest.raises(ValueError, match="3 sampai 12 bulan"):
            get_multi_period_trend(rt_exec, months=2)
        with pytest.raises(ValueError, match="3 sampai 12 bulan"):
            get_multi_period_trend(rt_exec, months=13)
        with pytest.raises(PermissionError, match="hak akses baca"):
            get_multi_period_trend(rt_fnb, target_entity_id="bu_02_retail", months=6)


def test_react_loop_gemini_ollama_and_hard_step_cap(stage2_adv_env: dict[str, Any]) -> None:
    dsn = stage2_adv_env["dsn"]
    db = stage2_adv_env["db"]
    init_langgraph_checkpointer(dsn)

    with transaction(dsn) as conn:
        op = _make_op(conn, "react_cfo", list(UNIT_IDS), allow_group=True)
        rt = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            cycle="monthly",
            period_id="2026-11",
            stateless=False,
        )

        # 1. Gemini multi-iterasi: summary -> trend -> narasi teraudit.
        save_llm_config(
            conn,
            COMPANY_ID,
            {
                "provider": "gemini",
                "model_name": "gemini-2.5-flash-lite",
                "api_key": "AIzaSyStage2ReactFakeKey001",
                "max_daily_calls": 50,
            },
            actor="admin_uji",
        )
        gem_step = 0
        gem_prompts: list[str] = []
        gem_user_contents: list[str] = []

        def gemini_handler(req: httpx.Request) -> httpx.Response:
            nonlocal gem_step
            body = json.loads(req.content.decode("utf-8"))
            # Pastikan skema fungsi Gemini tidak mengandung $defs/$ref mentah.
            raw_tools = json.dumps(body.get("tools") or [])
            assert "$defs" not in raw_tools and "$ref" not in raw_tools
            gem_prompts.append(json.dumps(body.get("systemInstruction") or {}))
            if gem_step == 0:
                gem_user_contents.append(json.dumps(body.get("contents") or []))
            gem_step += 1
            if gem_step == 1:
                return httpx.Response(
                    200,
                    json={
                        "candidates": [
                            {
                                "content": {
                                    "parts": [
                                        {
                                            "functionCall": {
                                                "name": "get_financial_statement_summary",
                                                "args": {"target_entity_id": "bu_01_fnb", "section_key": "Laba_Rugi"},
                                            }
                                        }
                                    ]
                                }
                            }
                        ]
                    },
                )
            if gem_step == 2:
                return httpx.Response(
                    200,
                    json={
                        "candidates": [
                            {
                                "content": {
                                    "parts": [
                                        {
                                            "functionCall": {
                                                "name": "get_multi_period_trend",
                                                "args": {"target_entity_id": "bu_01_fnb", "metric_key": "pendapatan", "months": 6},
                                            }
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
                                        "text": "Penelusuran selesai untuk unit kuliner periode 2026-11 selama 6 bulan terakhir."
                                    }
                                ]
                            }
                        }
                    ]
                },
            )

        with httpx.Client(transport=httpx.MockTransport(gemini_handler)) as gem_client:
            gem_res = run_investigation_graph(
                rt,
                question="Analisis tren pendapatan 6 bulan terakhir",
                channel="web",
                http_client=gem_client,
                recent_turns=[
                    {
                        "entity_id": "bu_02_retail",
                        "period_id": "2026-11",
                        "topic": "margin",
                        "user_intent_summary": "cek margin ritel",
                        "assistant_conclusion_summary": "margin ritel stabil",
                    }
                ],
                allowed_entities=list(UNIT_IDS),
            )
        assert gem_res["llm_mode"] == "gemini"
        assert gem_res["tools_called"] == ["get_financial_statement_summary", "get_multi_period_trend"]
        assert len(gem_res["citations"]) == 3
        assert "bu_01_fnb" in gem_res["entities_analyzed"]
        assert "[bu_02_retail | 2026-11]" in gem_user_contents[0]
        assert "Ringkasan percakapan sebelumnya" not in gem_prompts[0]
        assert "Riwayat ringkas:" not in gem_user_contents[0]

        # 2. Batas keras 5 iterasi saat Gemini terus mengembalikan functionCall tanpa berhenti.
        loop_calls = 0
        saw_no_tools_synth = False

        def runaway_gemini(req: httpx.Request) -> httpx.Response:
            nonlocal loop_calls, saw_no_tools_synth
            loop_calls += 1
            body = json.loads(req.content.decode("utf-8"))
            if "tools" not in body:
                saw_no_tools_synth = True
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {
                                        "functionCall": {
                                            "name": "get_cash_and_payables_status",
                                            "args": {"target_entity_id": "bu_01_fnb"},
                                        }
                                    }
                                ]
                            }
                        }
                    ]
                },
            )

        with httpx.Client(transport=httpx.MockTransport(runaway_gemini)) as loop_client:
            cap_res = run_investigation_graph(
                rt,
                question="Cek kas terus menerus",
                channel="web",
                http_client=loop_client,
                allowed_entities=list(UNIT_IDS),
            )
        assert len(cap_res["tools_called"]) == MAX_INVESTIGATION_STEPS
        assert loop_calls == MAX_INVESTIGATION_STEPS + 1
        assert saw_no_tools_synth is True

        # 3. Ollama native tool-calling lintas unit (compare_entities_metrics).
        save_llm_config(
            conn,
            COMPANY_ID,
            {
                "provider": "ollama",
                "model_name": "qwen2.5:7b",
                "base_url": "http://127.0.0.1:11434",
                "max_daily_calls": 50,
            },
            actor="admin_uji",
        )
        oll_step = 0

        def ollama_handler(_req: httpx.Request) -> httpx.Response:
            nonlocal oll_step
            oll_step += 1
            if oll_step == 1:
                return httpx.Response(
                    200,
                    json={
                        "choices": [
                            {
                                "message": {
                                    "content": "",
                                    "tool_calls": [
                                        {
                                            "id": "call_oll_1",
                                            "type": "function",
                                            "function": {
                                                "name": "compare_entities_metrics",
                                                "arguments": json.dumps(
                                                    {
                                                        "entity_ids": ["bu_01_fnb", "bu_02_retail"],
                                                        "section_key": "Laba_Rugi",
                                                    }
                                                ),
                                            },
                                        }
                                    ],
                                }
                            }
                        ]
                    },
                )
            return httpx.Response(
                200,
                json={
                    "choices": [
                        {
                            "message": {
                                "content": "Perbandingan unit kuliner dan ritel periode 2026-11 selesai dilakukan."
                            }
                        }
                    ]
                },
            )

        with httpx.Client(transport=httpx.MockTransport(ollama_handler)) as oll_client:
            oll_res = run_investigation_graph(
                rt,
                question="Bandingkan kuliner dan ritel",
                channel="web",
                http_client=oll_client,
                allowed_entities=list(UNIT_IDS),
            )
        assert oll_res["llm_mode"] == "ollama"
        assert oll_res["tools_called"] == ["compare_entities_metrics"]
        assert "bu_01_fnb" in oll_res["entities_analyzed"]
        assert "bu_02_retail" in oll_res["entities_analyzed"]
        assert len(oll_res["citations"]) == 3


def test_web_thread_memory_pii_reset_and_demo_stateless(stage2_adv_env: dict[str, Any]) -> None:
    dsn = stage2_adv_env["dsn"]
    db = stage2_adv_env["db"]

    with transaction(dsn) as conn:
        op = _make_op(conn, "mem_web_user", list(UNIT_IDS), allow_group=True)
        # Simpan state WA agar terbukti tidak ikut terhapus oleh reset thread web.
        save_scoped_conversation_state(
            conn,
            op.user_id,
            COMPANY_ID,
            channel="whatsapp",
            entity_id="bu_01_fnb",
            period_id="2026-11",
            turns=[{"intent": "cash_status", "waiting": ""}],
        )
        # Tambahkan 6 giliran dengan teks PII dan panjang > 220 karakter.
        long_text = "analisis mendalam kinerja " * 15
        for idx in range(6):
            cnt = append_web_conversation_turn(
                conn,
                op.user_id,
                COMPANY_ID,
                entity_id="bu_01_fnb" if idx % 2 == 0 else "bu_02_retail",
                period_id="2026-11",
                topic=f"topik_{idx}",
                user_intent_summary=f"Hubungi 081234567890 atau rahasia@contoh.co.id NPWP 01.234.567.8-901.000 {long_text}",
                assistant_conclusion_summary=f"Kesimpulan ke-{idx} {long_text}",
                max_turns=5,
            )
        assert cnt == 5
        saved_turns = load_web_conversation_thread(conn, op.user_id, COMPANY_ID, max_turns=5)
        assert len(saved_turns) == 5
        for item in saved_turns:
            assert "081234567890" not in item["user_intent_summary"]
            assert "rahasia@contoh.co.id" not in item["user_intent_summary"]
            assert "01.234.567.8-901.000" not in item["user_intent_summary"]
            assert len(item["user_intent_summary"]) <= MAX_WEB_SUMMARY_CHARS
            assert len(item["assistant_conclusion_summary"]) <= MAX_WEB_SUMMARY_CHARS

        packet = build_analytical_context_packet(
            conn,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            period_id="2026-11",
            channel="web",
            recent_turns=saved_turns,
        )
        assert "[bu_01_fnb | 2026-11]" in packet.conversation_summary
        assert "[bu_02_retail | 2026-11]" in packet.conversation_summary

    app = create_app(root=ROOT, db_path=db, pg_dsn=dsn, run_migrations=False)
    with TestClient(app) as client:
        login = client.post(
            "/api/v1/auth/login",
            json={"username": "mem_web_user", "password": "SandiStage2React2026!"},
        )
        assert login.status_code == 200
        hdr = {"Authorization": f"Bearer {login.json()['access_token']}"}

        # Reset eksplisit via endpoint menghapus web:__thread__, mempertahankan WA.
        reset_resp = client.post("/api/v1/assistant/thread/reset", headers=hdr)
        assert reset_resp.status_code == 200, reset_resp.text
        assert reset_resp.json() == {"reset": True, "channel": "web"}

        with transaction(dsn) as conn:
            assert load_web_conversation_thread(conn, op.user_id, COMPANY_ID) == []
            wa_state = load_scoped_conversation_state(
                conn, op.user_id, COMPANY_ID, channel="whatsapp", entity_id="bu_01_fnb"
            )
            assert len(wa_state["turns"]) == 1

        # Chat normal menyimpan ringkasan baru dan mengembalikan citations + entities_analyzed.
        r1 = client.post(
            "/api/v1/assistant/chat",
            headers=hdr,
            json={
                "message": "Ringkas performa laba rugi kuliner",
                "company_id": COMPANY_ID,
                "entity_id": "bu_01_fnb",
                "cycle": "monthly",
                "period_id": "2026-11",
            },
        )
        assert r1.status_code == 200, r1.text
        d1 = r1.json()
        assert d1["graph_used"] == "investigation_graph"
        assert d1["citations"]
        assert "bu_01_fnb" in d1["entities_analyzed"]
        assert d1["memory_turns_count"] == 1

        # Chat dengan reset_thread=True membersihkan riwayat lama lalu menulis 1 giliran baru.
        r2 = client.post(
            "/api/v1/assistant/chat",
            headers=hdr,
            json={
                "message": "Bandingkan dengan ritel",
                "company_id": COMPANY_ID,
                "entity_id": "bu_01_fnb",
                "cycle": "monthly",
                "period_id": "2026-11",
                "reset_thread": True,
            },
        )
        assert r2.status_code == 200, r2.text
        assert r2.json()["memory_turns_count"] == 1

        with transaction(dsn) as conn:
            row = conn.execute(
                "SELECT entity_states_json FROM wa_conversation_state WHERE user_id = %s AND company_id = %s",
                (op.user_id, COMPANY_ID),
            ).fetchone()
            assert WEB_THREAD_STATE_KEY in row["entity_states_json"]
            assert len(row["entity_states_json"][WEB_THREAD_STATE_KEY]["turns"]) == 1

        # Mode Demo wajib stateless (0 baris baru di wa_conversation_state, llm_trace_logs, checkpoints).
        demo_login = client.post("/api/v1/auth/demo-login", json={"role": "cfo"})
        assert demo_login.status_code == 200, demo_login.text
        demo_hdr = {"Authorization": f"Bearer {demo_login.json()['access_token']}"}

        with transaction(dsn) as conn:
            before_state = int(conn.execute("SELECT COUNT(*) AS cnt FROM wa_conversation_state").fetchone()["cnt"])
            before_trace = int(conn.execute("SELECT COUNT(*) AS cnt FROM llm_trace_logs").fetchone()["cnt"])
            before_ckpt = int(conn.execute("SELECT COUNT(*) AS cnt FROM checkpoints").fetchone()["cnt"])

        demo_chat = client.post(
            "/api/v1/assistant/chat",
            headers=demo_hdr,
            json={
                "message": "Bandingkan kuliner dan ritel bulan ini",
                "company_id": COMPANY_ID,
                "entity_id": "bu_01_fnb",
                "cycle": "monthly",
                "period_id": "2026-11",
            },
        )
        assert demo_chat.status_code == 200, demo_chat.text
        assert demo_chat.json()["graph_used"] == "investigation_graph"
        assert demo_chat.json()["llm_mode"] == "deterministic"
        assert demo_chat.json()["citations"]

        demo_reset = client.post("/api/v1/assistant/thread/reset", headers=demo_hdr)
        assert demo_reset.status_code == 200, demo_reset.text
        assert demo_reset.json() == {"reset": True, "channel": "web"}

        with transaction(dsn) as conn:
            after_state = int(conn.execute("SELECT COUNT(*) AS cnt FROM wa_conversation_state").fetchone()["cnt"])
            after_trace = int(conn.execute("SELECT COUNT(*) AS cnt FROM llm_trace_logs").fetchone()["cnt"])
            after_ckpt = int(conn.execute("SELECT COUNT(*) AS cnt FROM checkpoints").fetchone()["cnt"])
        assert after_state == before_state
        assert after_trace == before_trace
        assert after_ckpt == before_ckpt


def test_gemini_raw_parts_thought_signature_and_parallel_tool_responses() -> None:
    raw_model_parts = [
        {
            "functionCall": {
                "id": "fc_cash_01",
                "name": "get_cash_and_payables_status",
                "args": {"target_entity_id": "bu_01_fnb"},
            },
            "thoughtSignature": "sig_opaque_abc123",
        },
        {
            "functionCall": {
                "name": "get_financial_statement_summary",
                "args": {"target_entity_id": "bu_01_fnb"},
            },
            "thoughtSignature": "sig_opaque_def456",
        },
    ]

    def handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": raw_model_parts}}]},
        )

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        text, tool_calls, returned_raw = _call_gemini_tools(
            model_name="gemini-2.5-flash",
            api_key="AIzaSyFakeKey",
            system_prompt="Sistem uji",
            messages=[{"role": "user", "content": "Cek kas dan laba rugi"}],
            tools=[],
            timeout_sec=10,
            http_client=client,
        )

    assert text == ""
    assert returned_raw == raw_model_parts
    assert tool_calls[0]["id"] == "fc_cash_01"
    assert tool_calls[1]["name"] == "get_financial_statement_summary"

    contents = _to_gemini_contents(
        [
            {"role": "user", "content": "Cek kas dan laba rugi"},
            {
                "role": "assistant",
                "content": "",
                "tool_calls": tool_calls,
                "raw_parts": returned_raw,
            },
            {
                "role": "tool",
                "tool_call_id": "fc_cash_01",
                "name": "get_cash_and_payables_status",
                "content": {"liquid_cash_idr": "100.00"},
            },
            {
                "role": "tool",
                "tool_call_id": tool_calls[1]["id"],
                "name": "get_financial_statement_summary",
                "content": {"rows": []},
            },
        ]
    )
    assert len(contents) == 3
    assert contents[1] == {"role": "model", "parts": raw_model_parts}
    assert contents[2]["role"] == "user"
    assert len(contents[2]["parts"]) == 2
    fr0 = contents[2]["parts"][0]["functionResponse"]
    fr1 = contents[2]["parts"][1]["functionResponse"]
    assert fr0["id"] == "fc_cash_01"
    assert fr0["name"] == "get_cash_and_payables_status"
    assert "id" not in fr1
    assert fr1["name"] == "get_financial_statement_summary"


def test_generate_audited_text_max_tokens_by_channel_and_audit_step_tracking(
    stage2_adv_env: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
) -> None:
    dsn = stage2_adv_env["dsn"]
    observed_max_tokens: dict[str, int] = {}

    def ok_handler(req: httpx.Request) -> httpx.Response:
        body = json.loads(req.content.decode("utf-8"))
        max_tok = int((body.get("generationConfig") or {}).get("maxOutputTokens") or 0)
        key = f"tok_{max_tok}_{len(observed_max_tokens)}"
        observed_max_tokens[key] = max_tok
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "Saldo kas sebesar Rp 100,00."}]}}]},
        )

    def bad_audit_handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "Saldo fiktif Rp 999.888.777,00 dan margin 42,5%."}]}}]},
        )

    with transaction(dsn) as conn:
        save_llm_config(
            conn,
            COMPANY_ID,
            {
                "provider": "gemini",
                "model_name": "gemini-2.5-flash-lite",
                "api_key": "AIzaSyStage2MaxTokFake001",
                "max_daily_calls": 50,
            },
            actor="admin_uji",
        )
        with httpx.Client(transport=httpx.MockTransport(ok_handler)) as client:
            res_web = generate_audited_text(
                conn,
                COMPANY_ID,
                prompt="Ringkas kas web",
                deterministic_fallback="Saldo kas Rp 100,00.",
                allowed_numbers=[Decimal("100.00")],
                channel="web",
                http_client=client,
                entity_id="bu_01_fnb",
            )
            res_wa = generate_audited_text(
                conn,
                COMPANY_ID,
                prompt="Ringkas kas wa",
                deterministic_fallback="Saldo kas Rp 100,00.",
                allowed_numbers=[Decimal("100.00")],
                channel="whatsapp",
                http_client=client,
                entity_id="bu_01_fnb",
            )
        assert res_web["mode"] == "gemini"
        assert res_wa["mode"] == "gemini"
        assert list(observed_max_tokens.values()) == [1536, 1536]

        with caplog.at_level(logging.WARNING), httpx.Client(transport=httpx.MockTransport(bad_audit_handler)) as client:
            res_fail = generate_audited_text(
                conn,
                COMPANY_ID,
                prompt="Ringkas kas audit gagal",
                deterministic_fallback="Saldo kas Rp 100,00.",
                allowed_numbers=[Decimal("100.00")],
                channel="web",
                http_client=client,
                entity_id="bu_01_fnb",
                steps=[],
            )
        assert res_fail["mode"] == "deterministic"
        assert res_fail["reason"] == "audit_failed"
        assert any("audit_failed" in rec.message for rec in caplog.records)

        rows = conn.execute(
            """
            SELECT error_code, steps_json
            FROM llm_trace_logs
            WHERE company_id = %s AND error_code = 'audit_failed'
            """,
            (COMPANY_ID,),
        ).fetchall()
        assert len(rows) == 1
        row = rows[0]
        assert row["error_code"] == "audit_failed"
        audit_steps = [s for s in row["steps_json"] if s.get("node") == "audit_numbers"]
        assert len(audit_steps) == 1
        assert audit_steps[0]["tool_name"] == "security_guard"
        assert audit_steps[0]["status"] == "error"
        assert audit_steps[0]["error_code"].startswith("audit_failed:")
        assert "999.888.777,00" in audit_steps[0]["error_code"]
        assert "42,5%" in audit_steps[0]["error_code"]
        assert len(audit_steps[0]["error_code"]) <= 80


def test_investigation_graph_preserves_raw_parts_and_logs_audit_step(
    stage2_adv_env: dict[str, Any],
) -> None:
    dsn = stage2_adv_env["dsn"]
    db = stage2_adv_env["db"]
    init_langgraph_checkpointer(dsn)

    with transaction(dsn) as conn:
        op = _make_op(conn, "sig_audit_cfo", list(UNIT_IDS), allow_group=True)
        rt = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            cycle="monthly",
            period_id="2026-11",
            stateless=False,
        )
        save_llm_config(
            conn,
            COMPANY_ID,
            {
                "provider": "gemini",
                "model_name": "gemini-2.5-flash",
                "api_key": "AIzaSyStage2SigFake001",
                "max_daily_calls": 50,
            },
            actor="admin_uji",
        )
        seen_second_req: dict[str, Any] = {}
        call_num = 0

        def sig_handler(req: httpx.Request) -> httpx.Response:
            nonlocal call_num
            call_num += 1
            body = json.loads(req.content.decode("utf-8"))
            if call_num == 1:
                return httpx.Response(
                    200,
                    json={
                        "candidates": [
                            {
                                "content": {
                                    "parts": [
                                        {
                                            "functionCall": {
                                                "id": "fc_stmt_01",
                                                "name": "get_financial_statement_summary",
                                                "args": {"target_entity_id": "bu_01_fnb", "section_key": "Laba_Rugi"},
                                            },
                                            "thoughtSignature": "sig_roundtrip_999",
                                        }
                                    ]
                                }
                            }
                        ]
                    },
                )
            seen_second_req.update(body)
            return httpx.Response(
                200,
                json={"candidates": [{"content": {"parts": [{"text": "Omzet fiktif Rp 777.666.555,00."}]}}]},
            )

        with httpx.Client(transport=httpx.MockTransport(sig_handler)) as client:
            res = run_investigation_graph(
                rt,
                question="Ringkas laba rugi kuliner",
                channel="web",
                http_client=client,
                allowed_entities=list(UNIT_IDS),
            )
        assert res["llm_mode"] == "gemini"
        assert "Untuk angka pembukuan resmi, tetap rujuk tabel Laporan Resmi." in res["summary_text"]
        model_turn = seen_second_req["contents"][1]
        assert model_turn["role"] == "model"
        assert model_turn["parts"][0]["thoughtSignature"] == "sig_roundtrip_999"
        assert model_turn["parts"][0]["functionCall"]["id"] == "fc_stmt_01"
        tool_turn = seen_second_req["contents"][2]
        assert tool_turn["role"] == "user"
        assert tool_turn["parts"][0]["functionResponse"]["id"] == "fc_stmt_01"

        rows = conn.execute(
            """
            SELECT audit_passed, fallback_used, error_code, steps_json
            FROM llm_trace_logs
            WHERE company_id = %s AND graph_name = 'investigation_graph' AND error_code = 'audit_soft_flagged'
            """,
            (COMPANY_ID,),
        ).fetchall()
        assert len(rows) == 1
        row = rows[0]
        assert row["audit_passed"] is False
        assert row["fallback_used"] is False
        assert row["error_code"] == "audit_soft_flagged"
        audit_steps = [s for s in row["steps_json"] if s.get("node") == "audit_numbers"]
        assert len(audit_steps) == 1
        assert audit_steps[0]["error_code"].startswith("audit_soft_flagged:")
        assert "777.666.555,00" in audit_steps[0]["error_code"]


def test_arah_a_whatsapp_pii_canary_hard_block_and_max_steps_synthesis(
    stage2_adv_env: dict[str, Any],
) -> None:
    dsn = stage2_adv_env["dsn"]
    db = stage2_adv_env["db"]
    init_langgraph_checkpointer(dsn)

    with transaction(dsn) as conn:
        op = _make_op(conn, "arah_a_cfo", list(UNIT_IDS), allow_group=True)
        rt = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            cycle="monthly",
            period_id="2026-11",
            stateless=False,
        )
        save_llm_config(
            conn,
            COMPANY_ID,
            {
                "provider": "gemini",
                "model_name": "gemini-2.5-flash",
                "api_key": "AIzaSyArahAFakeKey001",
                "max_daily_calls": 50,
            },
            actor="admin_uji",
        )

        # 1. Kanal WhatsApp wajib tetap hard-block saat angka tidak lolos audit.
        wa_step = 0

        def wa_handler(_req: httpx.Request) -> httpx.Response:
            nonlocal wa_step
            wa_step += 1
            if wa_step == 1:
                return httpx.Response(
                    200,
                    json={
                        "candidates": [
                            {
                                "content": {
                                    "parts": [
                                        {
                                            "functionCall": {
                                                "name": "get_cash_and_payables_status",
                                                "args": {"target_entity_id": "bu_01_fnb"},
                                            }
                                        }
                                    ]
                                }
                            }
                        ]
                    },
                )
            return httpx.Response(
                200,
                json={"candidates": [{"content": {"parts": [{"text": "Kas fiktif Rp 888.777.666,00."}]}}]},
            )

        with httpx.Client(transport=httpx.MockTransport(wa_handler)) as client:
            wa_res = run_investigation_graph(
                rt,
                question="Cek kas unit kuliner",
                channel="whatsapp",
                http_client=client,
                allowed_entities=list(UNIT_IDS),
            )
        assert wa_res["llm_mode"] == "deterministic"
        assert "888.777.666,00" not in wa_res["summary_text"]
        wa_row = conn.execute(
            """
            SELECT audit_passed, fallback_used, error_code
            FROM llm_trace_logs
            WHERE company_id = %s AND channel = 'whatsapp' AND error_code = 'audit_failed'
            """,
            (COMPANY_ID,),
        ).fetchone()
        assert wa_row is not None
        assert wa_row["audit_passed"] is False
        assert wa_row["fallback_used"] is True

        # 2. PII dan SYSTEM_CANARY_TOKEN di kanal Web tetap wajib hard-block 100%.
        for bad_text in (
            "Hubungi nomor 081234567890 untuk rincian kas.",
            f"Kode rahasia {SYSTEM_CANARY_TOKEN}.",
        ):
            p_step = 0

            def pii_handler(_req: httpx.Request, reply: str = bad_text) -> httpx.Response:
                nonlocal p_step
                p_step += 1
                if p_step == 1:
                    return httpx.Response(
                        200,
                        json={
                            "candidates": [
                                {
                                    "content": {
                                        "parts": [
                                            {
                                                "functionCall": {
                                                    "name": "get_cash_and_payables_status",
                                                    "args": {"target_entity_id": "bu_01_fnb"},
                                                }
                                            }
                                        ]
                                    }
                                }
                            ]
                        },
                    )
                return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": reply}]}}]})

            with httpx.Client(transport=httpx.MockTransport(pii_handler)) as client:
                blocked_res = run_investigation_graph(
                    rt,
                    question="Cek kas kuliner",
                    channel="web",
                    http_client=client,
                    allowed_entities=list(UNIT_IDS),
                )
            assert blocked_res["llm_mode"] == "deterministic"
            assert "081234567890" not in blocked_res["summary_text"]
            assert SYSTEM_CANARY_TOKEN not in blocked_res["summary_text"]

        # 3. Saat MAX_INVESTIGATION_STEPS tercapai, graf tetap memanggil sintesis akhir tanpa kunci tools.
        synth_calls = 0
        cash_payloads: list[dict[str, Any]] = []
        prompt_text_seen = ""

        def max_step_synth_handler(req: httpx.Request) -> httpx.Response:
            nonlocal synth_calls, prompt_text_seen
            synth_calls += 1
            body = json.loads(req.content.decode("utf-8"))
            if synth_calls == 1:
                prompt_text_seen = json.dumps(body.get("systemInstruction") or {})
            if synth_calls <= MAX_INVESTIGATION_STEPS:
                return httpx.Response(
                    200,
                    json={
                        "candidates": [
                            {
                                "content": {
                                    "parts": [
                                        {
                                            "functionCall": {
                                                "name": "get_cash_and_payables_status",
                                                "args": {"target_entity_id": "bu_01_fnb"},
                                            }
                                        }
                                    ]
                                }
                            }
                        ]
                    },
                )
            assert "tools" not in body
            for item in body.get("contents") or []:
                for part in item.get("parts") or []:
                    if "functionResponse" in part:
                        cash_payloads.append(part["functionResponse"]["response"]["result"])
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {
                                        "text": "Dengan simulasi biaya 350 juta, hasil analisis unit kuliner periode 2026-11 selesai."
                                    }
                                ]
                            }
                        }
                    ]
                },
            )

        with httpx.Client(transport=httpx.MockTransport(max_step_synth_handler)) as client:
            synth_res = run_investigation_graph(
                rt,
                question="Bagaimana jika ada penarikan 350 juta?",
                channel="web",
                http_client=client,
                allowed_entities=list(UNIT_IDS),
            )
        assert synth_calls == MAX_INVESTIGATION_STEPS + 1
        assert synth_res["llm_mode"] == "gemini"
        assert "350 juta" in synth_res["summary_text"]
        assert "Catatan:" not in synth_res["summary_text"]
        assert cash_payloads
        for key in (
            "entity_id",
            "liquid_cash_idr",
            "cash_floor_14d_idr",
            "peak_daily_burn_idr",
            "runway_days",
            "runway_buffer_days",
            "cash_band",
            "open_ap_idr",
            "overdue_ap_idr",
            "due_7d_ap_idr",
        ):
            assert key in cash_payloads[0], key
        assert "bu_01_fnb" in prompt_text_seen
        assert "2026-11" in prompt_text_seen

        # 4. generate_audited_text default tetap hard-block; soft_flag_unverified=True memberi catatan kaki.
        def soft_handler(_req: httpx.Request) -> httpx.Response:
            return httpx.Response(
                200,
                json={"candidates": [{"content": {"parts": [{"text": "Estimasi kasar Rp 654.321.000,00."}]}}]},
            )

        with httpx.Client(transport=httpx.MockTransport(soft_handler)) as client:
            hard_out = generate_audited_text(
                conn,
                COMPANY_ID,
                prompt="Hitung estimasi",
                deterministic_fallback="Kas Rp 100,00.",
                allowed_numbers=[Decimal("100.00")],
                channel="web",
                http_client=client,
            )
            soft_out = generate_audited_text(
                conn,
                COMPANY_ID,
                prompt="Hitung estimasi",
                deterministic_fallback="Kas Rp 100,00.",
                allowed_numbers=[Decimal("100.00")],
                channel="web",
                http_client=client,
                soft_flag_unverified=True,
            )
        assert hard_out["reason"] == "audit_failed"
        assert soft_out["mode"] == "gemini"
        assert soft_out["reason"] == "audit_soft_flagged"
        assert "Untuk angka pembukuan resmi, tetap rujuk tabel Laporan Resmi." in soft_out["text"]


def test_executive_bluf_response_style_prompts() -> None:
    import re

    from web.backend.services.bot_ai.context_builder import format_conversation_summary
    from web.backend.services.bot_ai.graphs.investigation_graph import (
        _react_system_prompt,
    )
    from web.backend.services.bot_ai.prompts import (
        EXECUTIVE_RESPONSE_STYLE,
        REACT_TOOL_METRIC_HINT,
        build_base_system_prompt,
    )

    emoji_re = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\U0001F1E6-\U0001F1FF]")
    for text_block in (EXECUTIVE_RESPONSE_STYLE, REACT_TOOL_METRIC_HINT):
        assert "\u2014" not in text_block
        assert "\u2013" not in text_block
        assert emoji_re.search(text_block) is None

    lower = EXECUTIVE_RESPONSE_STYLE.lower()
    assert "ringkas proporsional" in lower
    assert "tanpa tanda markdown" in lower
    assert "cek cepat" in lower
    assert "secara utuh dan tuntas" in lower
    assert "- label: nilai" in lower
    assert "35 sampai 60 kata" not in lower
    assert "maksimal 3 butir" not in lower

    hint_lower = REACT_TOOL_METRIC_HINT.lower()
    assert "compute_financial_metrics" in hint_lower
    assert "subtract atau delta" in hint_lower
    assert "selisih lebih besar atau sama dengan nol" in hint_lower
    assert "selisih negatif" in hint_lower

    base_prompt = build_base_system_prompt()
    assert EXECUTIVE_RESPONSE_STYLE in base_prompt

    react_prompt = _react_system_prompt(
        {  # type: ignore[typeddict-item]
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "cycle": "monthly",
            "period_id": "2026-11",
            "allowed_entities": ["bu_01_fnb"],
            "conversation_summary": "",
            "question": "Bagaimana kondisi kas?",
        }
    )
    assert EXECUTIVE_RESPONSE_STYLE in react_prompt
    assert REACT_TOOL_METRIC_HINT in react_prompt

    long_q = ("tanya panjang\n" * 24).strip()
    long_a = ("ringkas panjang\n" * 24).strip()
    summary = format_conversation_summary(
        [
            {
                "entity_id": "bu_01_fnb",
                "period_id": "2026-11",
                "user_intent_summary": long_q,
                "assistant_conclusion_summary": long_a,
            }
        ]
    )
    assert "\n" not in summary
    assert summary.startswith("- [bu_01_fnb | 2026-11] Pertanyaan: ")
    after_q, after_a = summary.split("; Ringkasan: ", 1)
    q_part = after_q.split("Pertanyaan: ", 1)[1]
    assert len(q_part) <= 240
    assert len(after_a) <= 240


def test_gemini_tools_retry_on_429_and_fail_fast_on_400() -> None:
    attempts_429 = 0

    def handler_429_then_ok(_req: httpx.Request) -> httpx.Response:
        nonlocal attempts_429
        attempts_429 += 1
        if attempts_429 < 3:
            return httpx.Response(429, headers={"Retry-After": "0.2"}, json={"error": "rate_limit"})
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "Berhasil percobaan ketiga."}]}}]},
        )

    with httpx.Client(transport=httpx.MockTransport(handler_429_then_ok)) as client:
        txt, tcs, _raw = _call_gemini_tools(
            model_name="gemini-2.5-flash",
            api_key="AIzaSyRetryFake001",
            system_prompt="Sistem uji",
            messages=[{"role": "user", "content": "Cek kas"}],
            tools=[],
            timeout_sec=10,
            http_client=client,
        )
    assert attempts_429 == 3
    assert txt == "Berhasil percobaan ketiga."
    assert tcs == []

    attempts_400 = 0

    def handler_400(_req: httpx.Request) -> httpx.Response:
        nonlocal attempts_400
        attempts_400 += 1
        return httpx.Response(400, json={"error": "bad_request"})

    with (
        httpx.Client(transport=httpx.MockTransport(handler_400)) as client,
        pytest.raises(httpx.HTTPStatusError),
    ):
        _call_gemini_tools(
            model_name="gemini-2.5-flash",
            api_key="AIzaSyRetryFake002",
            system_prompt="Sistem uji",
            messages=[{"role": "user", "content": "Cek kas"}],
            tools=[],
            timeout_sec=10,
            http_client=client,
        )
    assert attempts_400 == 1




