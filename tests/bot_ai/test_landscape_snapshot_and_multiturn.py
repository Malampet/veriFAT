"""Pengujian Company Landscape Snapshot (cache berbasis sidik jari & RBAC) dan memori multi-giliran asli."""

from __future__ import annotations

import json
import os
from typing import Any

import httpx
import pytest

from tests.bot_ai.test_consistency_and_security import ROOT, bot_runtime_env  # noqa: F401
from web.backend.db import transaction
from web.backend.services.auth import Operator, OperatorScope, create_user
from web.backend.services.bot_ai.graphs.checkpointer import (
    close_langgraph_checkpointer,
    init_langgraph_checkpointer,
)
from web.backend.services.bot_ai.graphs.investigation_graph import (
    run_investigation_graph,
)
from web.backend.services.bot_ai.graphs.tools import ToolRuntimeContext
from web.backend.services.bot_ai.landscape_snapshot import (
    LandscapeSnapshotResult,
    build_company_landscape_snapshot,
    invalidate_landscape_cache,
)
from web.backend.services.bot_ai.llm_provider import save_llm_config
from web.backend.services.bot_ai.memory.store import (
    MAX_WEB_SUMMARY_CHARS,
    append_web_conversation_turn,
    load_web_conversation_thread,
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
        password="SandiLandscape2026!",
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
def landscape_env(bot_runtime_env: dict[str, Any]) -> Any:  # noqa: F811
    invalidate_landscape_cache()
    try:
        yield bot_runtime_env
    finally:
        invalidate_landscape_cache()
        close_langgraph_checkpointer()


def test_landscape_snapshot_group_rbac_and_cache_invalidation(landscape_env: dict[str, Any]) -> None:
    dsn = landscape_env["dsn"]
    db = landscape_env["db"]
    with transaction(dsn) as conn:
        op_group = _make_op(conn, "ls_group_cfo", list(UNIT_IDS), allow_group=True)
        op_fnb = _make_op(conn, "ls_analis_fnb", ["bu_01_fnb"])

        all_allowed = [COMPANY_ID, *UNIT_IDS]
        rt_group = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op_group,
            company_id=COMPANY_ID,
            entity_id=COMPANY_ID,
            cycle="monthly",
            period_id="2026-11",
            stateless=True,
        )
        snap1 = build_company_landscape_snapshot(rt_group, allowed_entities=all_allowed)
        assert isinstance(snap1, LandscapeSnapshotResult)
        assert snap1.cache_hit is False
        assert len(snap1.source_sha256) == 64
        assert snap1.allowed_numbers
        assert COMPANY_ID in snap1.entity_ids
        for uid in UNIT_IDS:
            assert uid in snap1.entity_ids
            assert f"[{uid} |" in snap1.text
        assert "Kas:" in snap1.text and "Batas14h:" in snap1.text and "Runway:" in snap1.text

        # Panggilan kedua dengan sidik jari identik wajib cache hit.
        snap2 = build_company_landscape_snapshot(rt_group, allowed_entities=all_allowed)
        assert snap2.cache_hit is True
        assert snap2.source_sha256 == snap1.source_sha256

        # Invalidasi eksplisit menggugurkan cache.
        invalidate_landscape_cache(COMPANY_ID)
        snap3 = build_company_landscape_snapshot(rt_group, allowed_entities=all_allowed)
        assert snap3.cache_hit is False

        # Perubahan mtime berkas DuckDB menggugurkan cache secara otomatis.
        st = db.stat()
        os.utime(db, ns=(st.st_atime_ns, st.st_mtime_ns + 10_000_000))
        snap4 = build_company_landscape_snapshot(rt_group, allowed_entities=all_allowed)
        assert snap4.cache_hit is False

        # Perubahan watermark koreksi disetujui menggugurkan cache.
        try:
            conn.execute(
                """
                INSERT INTO approved_corrections (
                    company_id, entity_id, period_id, local_account_code,
                    counterparty_entity_id, source_amount, effective_amount,
                    corrected_amount, reason, evidence_ref, proposer, approver
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    COMPANY_ID,
                    "bu_01_fnb",
                    "2026-11",
                    "4100",
                    "EXTERNAL",
                    "1000.00",
                    "1000.00",
                    "1001.00",
                    "Uji watermark",
                    "BUKTI-UJI-01",
                    "analis_uji",
                    "admin_uji",
                ),
            )
            snap5 = build_company_landscape_snapshot(rt_group, allowed_entities=all_allowed)
            assert snap5.cache_hit is False
        finally:
            conn.execute(
                "DELETE FROM approved_corrections WHERE company_id = %s AND evidence_ref = %s",
                (COMPANY_ID, "BUKTI-UJI-01"),
            )

        # Isolasi RBAC: analis bu_01_fnb hanya melihat bu_01_fnb walau daftar masukan memuat unit lain.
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
        snap_fnb = build_company_landscape_snapshot(rt_fnb, allowed_entities=all_allowed)
        assert snap_fnb.entity_ids == ("bu_01_fnb",)
        assert "bu_02_retail" not in snap_fnb.text
        assert COMPANY_ID not in snap_fnb.text


def test_web_memory_360_chars_and_native_multiturn_with_landscape_direct_answer(
    landscape_env: dict[str, Any],
) -> None:
    dsn = landscape_env["dsn"]
    db = landscape_env["db"]
    init_langgraph_checkpointer(dsn)

    long_prompt = (
        "Jika ada tambahan modal sebesar 1 miliar rupiah bulan depan, bagaimana skenario "
        "pembagian utang dan kas cadangan agar seluruh unit tetap di atas batas aman 14 hari "
        "tanpa mengganggu pembayaran pemasok utama serta target laba bersih tahunan berjalan "
        "dan rencana ekspansi gerai kuliner di kuartal berikutnya?"
    )
    assert 220 < len(long_prompt) <= 360
    assert MAX_WEB_SUMMARY_CHARS == 360

    with transaction(dsn) as conn:
        op = _make_op(conn, "ls_mt_cfo", list(UNIT_IDS), allow_group=True)
        append_web_conversation_turn(
            conn,
            op.user_id,
            COMPANY_ID,
            entity_id="bu_01_fnb",
            period_id="2026-11",
            topic="skenario_modal",
            user_intent_summary=long_prompt,
            assistant_conclusion_summary="Ringkasan alokasi awal telah disusun.",
            max_turns=5,
        )
        saved = load_web_conversation_thread(conn, op.user_id, COMPANY_ID, max_turns=5)
        assert len(saved) == 1
        assert "1 miliar" in saved[0]["user_intent_summary"]
        assert "pembagian utang dan kas" in saved[0]["user_intent_summary"]

        save_llm_config(
            conn,
            COMPANY_ID,
            {
                "provider": "gemini",
                "model_name": "gemini-2.5-flash",
                "api_key": "AIzaSyLandscapeDirectFake001",
                "max_daily_calls": 50,
            },
            actor="admin_uji",
        )
        captured_requests: list[dict[str, Any]] = []

        def direct_handler(req: httpx.Request) -> httpx.Response:
            body = json.loads(req.content.decode("utf-8"))
            captured_requests.append(body)
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {
                                        "text": (
                                            "Kondisi grup dan seluruh unit periode 2026-11 siap ditinjau "
                                            "langsung dari lanskap perusahaan yang tersedia."
                                        )
                                    }
                                ]
                            }
                        }
                    ]
                },
            )

        rt = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op,
            company_id=COMPANY_ID,
            entity_id=COMPANY_ID,
            cycle="monthly",
            period_id="2026-11",
            stateless=False,
        )
        recent_turns = [
            {
                "entity_id": "bu_01_fnb",
                "period_id": "2026-11",
                "user_intent_summary": f"Pertanyaan giliran {i}",
                "assistant_conclusion_summary": f"Jawaban giliran {i}",
            }
            for i in range(1, 5)
        ]
        with httpx.Client(transport=httpx.MockTransport(direct_handler)) as client:
            res = run_investigation_graph(
                rt,
                question="Bagaimana ringkasan pembagian utang dan kas sekarang?",
                channel="web",
                http_client=client,
                recent_turns=recent_turns,
                allowed_entities=[COMPANY_ID, *UNIT_IDS],
            )

        # Hanya 1 panggilan LLM karena jawaban langsung beralaskan landscape_snapshot diterima.
        assert len(captured_requests) == 1
        assert res["llm_mode"] == "gemini"
        assert res["tools_called"] == []
        assert any(c["tool"] == "landscape_snapshot" for c in res["citations"])

        req0 = captured_requests[0]
        sys_text = json.dumps(req0.get("systemInstruction") or {})
        assert "Lanskap keuangan perusahaan" in sys_text
        assert "Ringkasan percakapan sebelumnya" not in sys_text

        contents = req0["contents"]
        # 3 giliran terakhir (6 pesan user/assistant) + 1 pertanyaan baru = 7 pesan.
        assert len(contents) == 7
        assert contents[0]["role"] == "user"
        assert "Pertanyaan giliran 2" in contents[0]["parts"][0]["text"]
        assert "Pertanyaan giliran 1" not in json.dumps(contents)
        assert contents[1]["role"] == "assistant" or contents[1]["role"] == "model"
        assert contents[-1]["role"] == "user"
        assert "pembagian utang dan kas sekarang" in contents[-1]["parts"][0]["text"]
