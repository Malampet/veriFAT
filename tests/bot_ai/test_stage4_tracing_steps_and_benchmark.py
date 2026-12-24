"""Pengujian Tahap 4: pencatatan steps_json bebas PII pada llm_trace_logs dan uji banding provider."""

from __future__ import annotations

import json
import subprocess
import sys
from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.bot_ai.test_consistency_and_security import ROOT, bot_runtime_env  # noqa: F401
from web.backend.app import create_app
from web.backend.db import apply_migrations, transaction
from web.backend.services.auth import Operator, OperatorScope, create_user
from web.backend.services.bot_ai.graphs.checkpointer import close_langgraph_checkpointer
from web.backend.services.bot_ai.graphs.investigation_graph import (
    run_investigation_graph,
)
from web.backend.services.bot_ai.graphs.tools import ToolRuntimeContext
from web.backend.services.bot_ai.observability.tracing import (
    list_llm_traces,
    record_llm_trace,
)
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID, UNIT_IDS


def _make_admin(conn: Any, username: str) -> Operator:
    perms = ["read", "edit", "approve", "run", "publish"]
    create_user(
        conn,
        username=username,
        full_name=f"Operator {username}",
        company_id=COMPANY_ID,
        password="SandiStage4Trace2026!",
        entities=list(UNIT_IDS),
        permissions=perms,
        allow_group=True,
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
            permissions=frozenset(perms),
        )
        for eid in UNIT_IDS
    ]
    scopes.append(
        OperatorScope(
            company_id=COMPANY_ID,
            entity_id=COMPANY_ID,
            is_group_scope=True,
            permissions=frozenset(perms),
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
def stage4_env(bot_runtime_env: dict[str, Any], monkeypatch: pytest.MonkeyPatch) -> Any:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    monkeypatch.setenv("VERIFAT_CONFIG_PROFILE", "demo")
    monkeypatch.setenv("VERIFAT_DEMO_MODE", "true")
    monkeypatch.setenv("VERIFAT_AUTOMATION_SCHEDULER_ENABLED", "false")
    apply_migrations(dsn)
    with transaction(dsn) as conn:
        conn.execute(
            """
            TRUNCATE TABLE
                company_knowledge_chunks,
                company_knowledge_docs,
                llm_trace_logs,
                wa_conversation_state,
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


def test_trace_steps_recorded_sanitized_and_exposed_via_admin_api(stage4_env: dict[str, Any]) -> None:
    dsn = stage4_env["dsn"]
    db = stage4_env["db"]
    with transaction(dsn) as conn:
        op_admin = _make_admin(conn, "admin_trace_s4")
        rt = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op_admin,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            cycle="monthly",
            period_id="2026-11",
            stateless=False,
        )
        run_investigation_graph(
            rt,
            question="Ringkas performa laba rugi kuliner bulan ini",
            channel="web",
            allowed_entities=list(UNIT_IDS),
        )

        # Catat trace manual berisi PII dan bidang rahasia agar terbukti tersaring.
        record_llm_trace(
            conn,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            channel="web",
            provider="deterministic",
            graph_name="investigation_graph",
            steps=[
                {
                    "step_index": 0,
                    "node": "execute_tool_batch",
                    "tool_name": "get_financial_statement_summary",
                    "entity_id": "081234567890",
                    "latency_ms": 15,
                    "status": "ok",
                    "error_code": "finance@rahasia.id",
                    "prompt": "RAHASIA_PROMPT",
                    "reply": "RAHASIA_REPLY",
                }
            ],
        )

        raw_listing = list_llm_traces(conn, COMPANY_ID, limit=10)
        blob = json.dumps(raw_listing)
        assert "081234567890" not in blob
        assert "finance@rahasia.id" not in blob
        assert "RAHASIA_PROMPT" not in blob
        assert "RAHASIA_REPLY" not in blob
        assert any(len(t["steps"]) >= 1 for t in raw_listing["traces"])

    app = create_app(root=ROOT, db_path=db, pg_dsn=dsn, run_migrations=False)
    with TestClient(app) as client:
        login = client.post(
            "/api/v1/auth/login",
            json={"username": "admin_trace_s4", "password": "SandiStage4Trace2026!"},
        )
        assert login.status_code == 200
        hdr = {"Authorization": f"Bearer {login.json()['access_token']}"}
        resp = client.get("/api/v1/admin/llm-traces", headers=hdr)
        assert resp.status_code == 200, resp.text
        traces = resp.json()["traces"]
        assert len(traces) >= 2
        for tr in traces:
            assert "steps" in tr and isinstance(tr["steps"], list)
            for st in tr["steps"]:
                assert set(st.keys()) == {
                    "step_index",
                    "node",
                    "tool_name",
                    "entity_id",
                    "latency_ms",
                    "status",
                    "error_code",
                }


def test_benchmark_providers_mock_mode_exits_zero() -> None:
    proc = subprocess.run(
        [sys.executable, str(ROOT / "evals" / "benchmark_providers.py")],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, proc.stdout + proc.stderr
    assert "Gemini" in proc.stdout
    assert "Ollama Lokal" in proc.stdout
    assert "Deterministik" in proc.stdout
    assert "\u2014" not in proc.stdout and "\u2013" not in proc.stdout
