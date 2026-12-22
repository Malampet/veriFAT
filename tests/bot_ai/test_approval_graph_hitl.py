"""Pengujian Tahap 3: graf persetujuan HITL LangGraph (interrupt/Command), Web dan WA, maker-checker, usang, ganda, dan kedaluwarsa."""

from __future__ import annotations

import os
import re
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path
from typing import Any

import duckdb
import pytest
from fastapi.testclient import TestClient

from tests.bot_ai.test_consistency_and_security import ROOT, bot_runtime_env  # noqa: F401
from web.backend.app import create_app
from web.backend.db import PostgresPool, transaction
from web.backend.services.auth import Operator, OperatorScope, create_user
from web.backend.services.automation_scheduler import (
    WIB_TZ,
    WibAutomationScheduler,
    expire_stale_approval_tickets,
)
from web.backend.services.bot_ai.graphs import approval_graph as approval_graph_mod
from web.backend.services.bot_ai.graphs.checkpointer import (
    close_langgraph_checkpointer,
    init_langgraph_checkpointer,
)
from web.backend.services.bot_ai.orchestra import (
    bind_user_whatsapp,
    handle_incoming_message,
)
from web.backend.services.duckdb_snapshot import invalidate_file_sha256_cache
from web.backend.tests.conftest import fill_valid_findings
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID, UNIT_IDS

_EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\U0001F1E6-\U0001F1FF]")
_BOT_TOKEN = "TestStage3BotToken2026!"
_ANALYST_PHONE = "+6281300099001"
_APPROVER_PHONE = "+6281300099002"
_VIEWER_PHONE = "+6281300099003"


class _FakeWaTransport:
    def __init__(self) -> None:
        self.sent: list[dict[str, Any]] = []

    def send_text(
        self,
        recipient_phone: str,
        message: str,
        *,
        buttons: list[dict[str, str]] | None = None,
        dry_run: bool = False,
    ) -> dict[str, Any]:
        assert "|" not in message
        assert "\u2014" not in message and "\u2013" not in message
        assert not _EMOJI_RE.search(message)
        self.sent.append({"phone": recipient_phone, "message": message, "dry_run": dry_run})
        return {"ok": True, "dry_run": dry_run, "status_code": 200}


def _create_op_and_token(
    client: TestClient,
    dsn: str,
    *,
    username: str,
    password: str,
    entities: list[str],
    permissions: list[str],
    allow_group: bool = False,
    phone: str | None = None,
    root: Path = ROOT,
) -> tuple[Operator, dict[str, str]]:
    with transaction(dsn) as conn:
        create_user(
            conn,
            username=username,
            full_name=f"Operator {username}",
            company_id=COMPANY_ID,
            password=password,
            entities=entities,
            permissions=permissions,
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
                permissions=frozenset(permissions),
            )
            for eid in entities
        ]
        if allow_group:
            scopes.append(
                OperatorScope(
                    company_id=COMPANY_ID,
                    entity_id=COMPANY_ID,
                    is_group_scope=True,
                    permissions=frozenset(permissions),
                )
            )
        op = Operator(
            user_id=str(row["id"]),
            username=str(row["username"]),
            full_name=str(row["full_name"]),
            company_id=str(row["company_id"]),
            scopes=tuple(scopes),
        )
        if phone:
            bind_user_whatsapp(conn, root, op, phone)

    login = client.post("/api/v1/auth/login", json={"username": username, "password": password})
    assert login.status_code == 200, login.text
    token = login.json()["access_token"]
    return op, {"Authorization": f"Bearer {token}"}


def _prepare_balanced_correction_draft(
    client: TestClient,
    headers: dict[str, str],
    base_url: str,
) -> tuple[int, dict[str, Any]]:
    work = client.get(base_url, headers=headers).json()
    draft = fill_valid_findings(work)
    by_label = {row["label"]: row for row in work["ledger"]}
    rev_row = by_label["GRP-4100"]
    cogs_row = by_label["GRP-5100"]
    balanced_draft = {
        **draft,
        "corrections": [
            {
                "account": rev_row["account"],
                "party": rev_row["party"],
                "source": rev_row["source"],
                "effective": rev_row["effective"],
                "value": f"{(Decimal(rev_row['effective']) + Decimal('1000000.00')):.2f}",
                "reason": "Reklasifikasi pendapatan dan beban pokok katering",
                "evidence": "BA-HITL-202609-01",
            },
            {
                "account": cogs_row["account"],
                "party": cogs_row["party"],
                "source": cogs_row["source"],
                "effective": cogs_row["effective"],
                "value": f"{(Decimal(cogs_row['effective']) + Decimal('1000000.00')):.2f}",
                "reason": "Reklasifikasi pendapatan dan beban pokok katering",
                "evidence": "BA-HITL-202609-01",
            },
        ],
    }
    saved = client.put(
        base_url + "/draft",
        headers=headers,
        json={"expected_revision": work["revision"], "draft": balanced_draft},
    )
    assert saved.status_code == 200, saved.text
    return int(saved.json()["revision"]), balanced_draft


def _prepare_ready_verification_run(
    client: TestClient,
    headers: dict[str, str],
    base_url: str,
    *,
    idem_key: str,
) -> tuple[int, str]:
    work = client.get(base_url, headers=headers).json()
    draft = fill_valid_findings(work)
    draft["corrections"] = []
    saved = client.put(
        base_url + "/draft",
        headers=headers,
        json={"expected_revision": work["revision"], "draft": draft},
    )
    assert saved.status_code == 200, saved.text
    rev = int(saved.json()["revision"])
    after = client.get(base_url, headers=headers).json()
    run_resp = client.post(
        base_url + "/runs",
        headers={**headers, "Idempotency-Key": idem_key},
        json={"expected_revision": rev, "pdf": False, "source_stamp": after["source_stamp"]},
    )
    assert run_resp.status_code == 200, run_resp.text
    data = run_resp.json()
    assert data["ready"] is True, data
    return rev, str(data["id"])


@pytest.fixture
def hitl_env(bot_runtime_env: dict[str, Any], monkeypatch: pytest.MonkeyPatch) -> Any:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    monkeypatch.setenv("VERIFAT_CONFIG_PROFILE", "demo")
    monkeypatch.setenv("VERIFAT_DEMO_MODE", "true")
    monkeypatch.setenv("VERIFAT_BOARD_DELIVERY_ENABLED", "0")
    monkeypatch.setenv("VERIFAT_BOT_BRIDGE_TOKEN", _BOT_TOKEN)
    monkeypatch.setenv("VERIFAT_AUTOMATION_SCHEDULER_ENABLED", "false")

    with transaction(dsn) as conn:
        conn.execute(
            """
            TRUNCATE TABLE
                approval_workflow_tickets,
                web_notifications,
                publications,
                verification_runs,
                correction_audits,
                approved_corrections,
                workspace_drafts,
                idempotency_keys,
                wa_conversation_state,
                user_wa_bindings,
                user_sessions,
                user_scopes,
                app_users
            RESTART IDENTITY CASCADE
            """
        )

    fake_wa = _FakeWaTransport()
    monkeypatch.setattr(approval_graph_mod, "get_wa_transport", lambda: fake_wa)
    init_langgraph_checkpointer(dsn)

    app = create_app(root=ROOT, db_path=db, pg_dsn=dsn, run_migrations=False)
    with TestClient(app) as client:
        op_analyst, h_analyst = _create_op_and_token(
            client,
            dsn,
            username="analis_hitl",
            password="SandiAnalisHitl2026!",
            entities=["bu_01_fnb"],
            permissions=["read", "edit", "run"],
            phone=_ANALYST_PHONE,
        )
        op_approver, h_approver = _create_op_and_token(
            client,
            dsn,
            username="approver_hitl",
            password="SandiApproverHitl2026!",
            entities=list(UNIT_IDS),
            permissions=["read", "edit", "approve", "run", "publish"],
            allow_group=True,
            phone=_APPROVER_PHONE,
        )
        op_viewer, h_viewer = _create_op_and_token(
            client,
            dsn,
            username="viewer_hitl",
            password="SandiViewerHitl2026!",
            entities=["bu_01_fnb"],
            permissions=["read"],
            phone=_VIEWER_PHONE,
        )
        demo_login = client.post("/api/v1/auth/demo-login", json={})
        assert demo_login.status_code == 200, demo_login.text
        h_demo = {"Authorization": f"Bearer {demo_login.json()['access_token']}"}
        try:
            yield {
                "dsn": dsn,
                "db": db,
                "client": client,
                "fake_wa": fake_wa,
                "op_analyst": op_analyst,
                "op_approver": op_approver,
                "op_viewer": op_viewer,
                "h_analyst": h_analyst,
                "h_approver": h_approver,
                "h_viewer": h_viewer,
                "h_demo": h_demo,
            }
        finally:
            close_langgraph_checkpointer()


def _assert_clean_wa_text(text: str) -> None:
    assert "|" not in text
    assert "\u2014" not in text
    assert "\u2013" not in text
    assert not _EMOJI_RE.search(text)


def test_submit_correction_interrupt_wa_exempt_and_approve_web(hitl_env: dict[str, Any]) -> None:
    client: TestClient = hitl_env["client"]
    dsn: str = hitl_env["dsn"]
    fake_wa: _FakeWaTransport = hitl_env["fake_wa"]
    h_analyst = hitl_env["h_analyst"]
    h_approver = hitl_env["h_approver"]
    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    rev, _ = _prepare_balanced_correction_draft(client, h_analyst, base)
    assert os.environ["VERIFAT_BOARD_DELIVERY_ENABLED"] == "0"

    submit_resp = client.post(
        "/api/v1/approvals/submit",
        headers=h_analyst,
        json={
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "cycle": "monthly",
            "period_id": "2026-09",
            "action_type": "approve_correction",
            "expected_revision": rev,
            "note": "Mohon tinjau reklasifikasi katering.",
        },
    )
    assert submit_resp.status_code == 200, submit_resp.text
    payload = submit_resp.json()
    ticket = payload["ticket"]
    assert ticket["status"] == "pending"
    assert ticket["ticket_code"].startswith("APR-")
    assert ticket["can_decide"] is False
    assert payload["wa_notified_count"] == 1
    assert len(fake_wa.sent) == 1
    assert fake_wa.sent[0]["phone"] == _APPROVER_PHONE
    assert ticket["ticket_code"] in fake_wa.sent[0]["message"]
    _assert_clean_wa_text(fake_wa.sent[0]["message"])

    # Pastikan graf berhenti di node interrupt() await_decision.
    graph = approval_graph_mod._build_approval_graph()
    snap = graph.get_state({"configurable": {"thread_id": ticket["thread_id"]}})
    assert snap.next == ("await_decision",)

    # Notifikasi lonceng web tersimpan dengan kategori valid tanpa migrasi baru.
    with transaction(dsn) as conn:
        notif = conn.execute(
            "SELECT category, status FROM web_notifications WHERE dedup_key = %s",
            (f"approval_pending:{COMPANY_ID}:{ticket['ticket_code']}",),
        ).fetchone()
    assert notif is not None and notif["category"] == "sync_warning"

    pending_resp = client.get("/api/v1/approvals/pending", headers=h_approver)
    assert pending_resp.status_code == 200, pending_resp.text
    pending_data = pending_resp.json()
    assert pending_data["pending_count"] == 1
    assert pending_data["items"][0]["can_decide"] is True
    assert pending_data["items"][0]["cannot_decide_reason"] is None

    dec_resp = client.post(
        f"/api/v1/approvals/{ticket['ticket_code']}/decision",
        headers=h_approver,
        json={"decision": "approve", "note": "Sesuai bukti berita acara."},
    )
    assert dec_resp.status_code == 200, dec_resp.text
    dec_data = dec_resp.json()
    assert dec_data["ticket"]["status"] == "approved"
    assert dec_data["ticket"]["decision_channel"] == "web"
    assert dec_data["ticket"]["decided_by"] == "approver_hitl"
    assert dec_data["execution_result"]["approved_count"] == 2

    with transaction(dsn) as conn:
        assert conn.execute("SELECT COUNT(*) AS n FROM approved_corrections").fetchone()["n"] == 2
        assert conn.execute("SELECT COUNT(*) AS n FROM correction_audits").fetchone()["n"] == 2

    snap_after = graph.get_state({"configurable": {"thread_id": ticket["thread_id"]}})
    assert not snap_after.next


def test_publish_report_approve_and_reject_via_whatsapp(hitl_env: dict[str, Any]) -> None:
    client: TestClient = hitl_env["client"]
    dsn: str = hitl_env["dsn"]
    h_analyst = hitl_env["h_analyst"]
    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    rev, run_id = _prepare_ready_verification_run(client, h_analyst, base, idem_key="hitl-pub-run-1")
    submit1 = client.post(
        "/api/v1/approvals/submit",
        headers=h_analyst,
        json={
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "cycle": "monthly",
            "period_id": "2026-09",
            "action_type": "publish_report",
            "expected_revision": rev,
            "run_id": run_id,
        },
    )
    assert submit1.status_code == 200, submit1.text
    code1 = submit1.json()["ticket"]["ticket_code"]

    wa_approve = client.post(
        "/api/v1/bot/whatsapp/incoming",
        headers={"X-Verifat-Bot-Token": _BOT_TOKEN},
        json={"sender_phone": _APPROVER_PHONE, "message": f"SETUJU {code1} ok terbitkan"},
    )
    assert wa_approve.status_code == 200, wa_approve.text
    wa_data = wa_approve.json()
    assert wa_data["graph_used"] == "approval_graph"
    assert wa_data["blocked"] is False
    assert wa_data["metrics"]["status"] == "approved"
    assert wa_data["metrics"]["decision_channel"] == "whatsapp"
    _assert_clean_wa_text(wa_data["reply_text"])

    with transaction(dsn) as conn:
        assert conn.execute("SELECT COUNT(*) AS n FROM publications").fetchone()["n"] == 1
        t_row = conn.execute(
            "SELECT status, decision_channel, decision_note FROM approval_workflow_tickets WHERE ticket_code = %s",
            (code1,),
        ).fetchone()
    assert t_row["status"] == "approved"
    assert t_row["decision_channel"] == "whatsapp"
    assert t_row["decision_note"] == "ok terbitkan"

    submit2 = client.post(
        "/api/v1/approvals/submit",
        headers=h_analyst,
        json={
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "cycle": "monthly",
            "period_id": "2026-09",
            "action_type": "publish_report",
            "expected_revision": rev,
            "run_id": run_id,
        },
    )
    assert submit2.status_code == 200, submit2.text
    code2 = submit2.json()["ticket"]["ticket_code"]

    wa_reject = client.post(
        "/api/v1/bot/whatsapp/incoming",
        headers={"X-Verifat-Bot-Token": _BOT_TOKEN},
        json={"sender_phone": _APPROVER_PHONE, "message": f"TOLAK {code2} perlu cek ulang"},
    )
    assert wa_reject.status_code == 200, wa_reject.text
    rej_data = wa_reject.json()
    assert rej_data["graph_used"] == "approval_graph"
    assert rej_data["metrics"]["status"] == "rejected"
    _assert_clean_wa_text(rej_data["reply_text"])

    with transaction(dsn) as conn:
        assert conn.execute("SELECT COUNT(*) AS n FROM publications").fetchone()["n"] == 1
        t2 = conn.execute(
            "SELECT status, decision_note FROM approval_workflow_tickets WHERE ticket_code = %s",
            (code2,),
        ).fetchone()
    assert t2["status"] == "rejected"
    assert t2["decision_note"] == "perlu cek ulang"


def test_maker_checker_and_rbac_enforced_web_and_wa(hitl_env: dict[str, Any]) -> None:
    client: TestClient = hitl_env["client"]
    dsn: str = hitl_env["dsn"]
    h_approver = hitl_env["h_approver"]
    h_viewer = hitl_env["h_viewer"]
    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    rev, _ = _prepare_balanced_correction_draft(client, h_approver, base)
    submitted = client.post(
        "/api/v1/approvals/submit",
        headers=h_approver,
        json={
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "cycle": "monthly",
            "period_id": "2026-09",
            "action_type": "approve_correction",
            "expected_revision": rev,
        },
    )
    assert submitted.status_code == 200, submitted.text
    code = submitted.json()["ticket"]["ticket_code"]

    self_web = client.post(
        f"/api/v1/approvals/{code}/decision",
        headers=h_approver,
        json={"decision": "approve"},
    )
    assert self_web.status_code == 403

    self_wa = client.post(
        "/api/v1/bot/whatsapp/incoming",
        headers={"X-Verifat-Bot-Token": _BOT_TOKEN},
        json={"sender_phone": _APPROVER_PHONE, "message": f"SETUJU {code}"},
    )
    assert self_wa.status_code == 200
    assert self_wa.json()["blocked"] is True
    assert self_wa.json()["audit_status"] == "blocked_rbac"
    _assert_clean_wa_text(self_wa.json()["reply_text"])

    viewer_web = client.post(
        f"/api/v1/approvals/{code}/decision",
        headers=h_viewer,
        json={"decision": "approve"},
    )
    assert viewer_web.status_code == 403

    with transaction(dsn) as conn:
        st = conn.execute(
            "SELECT status FROM approval_workflow_tickets WHERE ticket_code = %s",
            (code,),
        ).fetchone()["status"]
    assert st == "pending"


def test_staleness_fail_closed_draft_and_source_change(hitl_env: dict[str, Any]) -> None:
    client: TestClient = hitl_env["client"]
    dsn: str = hitl_env["dsn"]
    db: Path = hitl_env["db"]
    h_analyst = hitl_env["h_analyst"]
    h_approver = hitl_env["h_approver"]
    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    rev, draft = _prepare_balanced_correction_draft(client, h_analyst, base)
    sub_draft = client.post(
        "/api/v1/approvals/submit",
        headers=h_analyst,
        json={
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "cycle": "monthly",
            "period_id": "2026-09",
            "action_type": "approve_correction",
            "expected_revision": rev,
        },
    )
    assert sub_draft.status_code == 200, sub_draft.text
    code_draft = sub_draft.json()["ticket"]["ticket_code"]

    bumped = client.put(
        base + "/draft",
        headers=h_analyst,
        json={"expected_revision": rev, "draft": {**draft, "notes": "Perubahan catatan setelah pengajuan"}},
    )
    assert bumped.status_code == 200

    stale_res1 = client.post(
        f"/api/v1/approvals/{code_draft}/decision",
        headers=h_approver,
        json={"decision": "approve"},
    )
    assert stale_res1.status_code == 200, stale_res1.text
    assert stale_res1.json()["ticket"]["status"] == "stale_cancelled"
    assert stale_res1.json()["execution_result"] is None
    with transaction(dsn) as conn:
        assert conn.execute("SELECT COUNT(*) AS n FROM approved_corrections").fetchone()["n"] == 0

    rev2, run_id = _prepare_ready_verification_run(client, h_analyst, base, idem_key="hitl-stale-pub-run")
    sub_pub = client.post(
        "/api/v1/approvals/submit",
        headers=h_analyst,
        json={
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "cycle": "monthly",
            "period_id": "2026-09",
            "action_type": "publish_report",
            "expected_revision": rev2,
            "run_id": run_id,
        },
    )
    assert sub_pub.status_code == 200, sub_pub.text
    code_pub = sub_pub.json()["ticket"]["ticket_code"]

    with duckdb.connect(str(db)) as dconn:
        dconn.execute(
            "CREATE TABLE IF NOT EXISTS _hitl_hash_bump (id INTEGER); INSERT INTO _hitl_hash_bump VALUES (1);"
        )
    invalidate_file_sha256_cache(db)

    stale_res2 = client.post(
        f"/api/v1/approvals/{code_pub}/decision",
        headers=h_approver,
        json={"decision": "approve"},
    )
    assert stale_res2.status_code == 200, stale_res2.text
    assert stale_res2.json()["ticket"]["status"] == "stale_cancelled"
    assert stale_res2.json()["execution_result"] is None
    with transaction(dsn) as conn:
        assert conn.execute("SELECT COUNT(*) AS n FROM publications").fetchone()["n"] == 0


def test_double_decision_conflict_web_and_wa(hitl_env: dict[str, Any]) -> None:
    client: TestClient = hitl_env["client"]
    dsn: str = hitl_env["dsn"]
    h_analyst = hitl_env["h_analyst"]
    h_approver = hitl_env["h_approver"]
    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    rev, _ = _prepare_balanced_correction_draft(client, h_analyst, base)
    sub = client.post(
        "/api/v1/approvals/submit",
        headers=h_analyst,
        json={
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "cycle": "monthly",
            "period_id": "2026-09",
            "action_type": "approve_correction",
            "expected_revision": rev,
        },
    )
    code = sub.json()["ticket"]["ticket_code"]

    first = client.post(
        f"/api/v1/approvals/{code}/decision",
        headers=h_approver,
        json={"decision": "approve"},
    )
    assert first.status_code == 200

    second_web = client.post(
        f"/api/v1/approvals/{code}/decision",
        headers=h_approver,
        json={"decision": "approve"},
    )
    assert second_web.status_code == 409

    second_wa = client.post(
        "/api/v1/bot/whatsapp/incoming",
        headers={"X-Verifat-Bot-Token": _BOT_TOKEN},
        json={"sender_phone": _APPROVER_PHONE, "message": f"SETUJU {code}"},
    )
    assert second_wa.status_code == 200
    assert second_wa.json()["blocked"] is True
    assert second_wa.json()["audit_status"] == "conflict"
    _assert_clean_wa_text(second_wa.json()["reply_text"])

    with transaction(dsn) as conn:
        assert conn.execute("SELECT COUNT(*) AS n FROM approved_corrections").fetchone()["n"] == 2


def test_expiry_7_days_scheduler_and_decision_reject(hitl_env: dict[str, Any]) -> None:
    client: TestClient = hitl_env["client"]
    dsn: str = hitl_env["dsn"]
    db: Path = hitl_env["db"]
    h_analyst = hitl_env["h_analyst"]
    h_approver = hitl_env["h_approver"]
    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    rev, _ = _prepare_balanced_correction_draft(client, h_analyst, base)
    sub1 = client.post(
        "/api/v1/approvals/submit",
        headers=h_analyst,
        json={
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "cycle": "monthly",
            "period_id": "2026-09",
            "action_type": "approve_correction",
            "expected_revision": rev,
        },
    )
    code1 = sub1.json()["ticket"]["ticket_code"]

    with transaction(dsn) as conn:
        conn.execute(
            "UPDATE approval_workflow_tickets SET expires_at = NOW() - INTERVAL '1 hour' WHERE ticket_code = %s",
            (code1,),
        )

    # Jalankan expire_stale_approval_tickets secara langsung dan verifikasi notifikasi.
    with transaction(dsn) as conn:
        exp_res = expire_stale_approval_tickets(conn, COMPANY_ID, now_utc=datetime.now(UTC))
        assert exp_res["expired_count"] == 1
        assert code1 in exp_res["ticket_codes"]
        notif = conn.execute(
            "SELECT category FROM web_notifications WHERE dedup_key = %s",
            (f"approval_expired:{COMPANY_ID}:{code1}",),
        ).fetchone()
        assert notif is not None and notif["category"] == "sync_warning"

    after_exp = client.post(
        f"/api/v1/approvals/{code1}/decision",
        headers=h_approver,
        json={"decision": "approve"},
    )
    assert after_exp.status_code == 409

    # Uji keputusan langsung pada tiket pending yang sudah lewat batas 7 hari -> commit expired dan 409.
    sub2 = client.post(
        "/api/v1/approvals/submit",
        headers=h_analyst,
        json={
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "cycle": "monthly",
            "period_id": "2026-09",
            "action_type": "approve_correction",
            "expected_revision": rev,
        },
    )
    code2 = sub2.json()["ticket"]["ticket_code"]
    with transaction(dsn) as conn:
        conn.execute(
            "UPDATE approval_workflow_tickets SET expires_at = %s WHERE ticket_code = %s",
            (datetime.now(UTC) - timedelta(days=8), code2),
        )
    dec_exp = client.post(
        f"/api/v1/approvals/{code2}/decision",
        headers=h_approver,
        json={"decision": "approve"},
    )
    assert dec_exp.status_code == 409
    with transaction(dsn) as conn:
        st2 = conn.execute(
            "SELECT status, decision_channel FROM approval_workflow_tickets WHERE ticket_code = %s",
            (code2,),
        ).fetchone()
    assert st2["status"] == "expired" and st2["decision_channel"] == "system"

    # Verifikasi tick_once memuat job approval_expiry tanpa memicu re-seed demo harian.
    pool = PostgresPool(dsn)
    pool.open()
    try:
        scheduler = WibAutomationScheduler(pool, ROOT, db, company_id=COMPANY_ID)
        tick = scheduler.tick_once(
            current_wib=datetime(2026, 9, 30, 12, 0, tzinfo=WIB_TZ),
            run_sync_if_due=False,
            wa_transport=_FakeWaTransport(),
        )
        assert "approval_expiry" in tick["jobs"]
    finally:
        pool.close()


def test_freeform_wa_mutation_guarded_web_chat_ignored_and_demo_blocked(hitl_env: dict[str, Any]) -> None:
    client: TestClient = hitl_env["client"]
    dsn: str = hitl_env["dsn"]
    db: Path = hitl_env["db"]
    h_analyst = hitl_env["h_analyst"]
    h_demo = hitl_env["h_demo"]
    op_approver: Operator = hitl_env["op_approver"]
    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    for raw_cmd in ("terbitkan laporan sekarang", "sahkan koreksi", "commit data"):
        resp = client.post(
            "/api/v1/bot/whatsapp/incoming",
            headers={"X-Verifat-Bot-Token": _BOT_TOKEN},
            json={"sender_phone": _APPROVER_PHONE, "message": raw_cmd},
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["graph_used"] == "fast_path"
        assert data["metrics"].get("requires_web_confirmation") is True
        _assert_clean_wa_text(data["reply_text"])

    rev, _ = _prepare_balanced_correction_draft(client, h_analyst, base)
    sub = client.post(
        "/api/v1/approvals/submit",
        headers=h_analyst,
        json={
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "cycle": "monthly",
            "period_id": "2026-09",
            "action_type": "approve_correction",
            "expected_revision": rev,
        },
    )
    code = sub.json()["ticket"]["ticket_code"]

    # Balasan teks SETUJU APR-xxxx pada kanal web tidak boleh mengeksekusi approval_graph.
    with transaction(dsn) as conn:
        web_res = handle_incoming_message(
            conn,
            ROOT,
            db,
            operator=op_approver,
            message=f"SETUJU {code}",
            channel="web",
        )
    assert web_res["graph_used"] != "approval_graph"
    with transaction(dsn) as conn:
        assert (
            conn.execute(
                "SELECT status FROM approval_workflow_tickets WHERE ticket_code = %s",
                (code,),
            ).fetchone()["status"]
            == "pending"
        )

    # Mode Demo: GET boleh baca (can_decide=False), POST wajib 403.
    demo_list = client.get("/api/v1/approvals/pending", headers=h_demo)
    assert demo_list.status_code == 200
    assert all(item["can_decide"] is False for item in demo_list.json()["items"])

    demo_submit = client.post(
        "/api/v1/approvals/submit",
        headers=h_demo,
        json={
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "cycle": "monthly",
            "period_id": "2026-09",
            "action_type": "approve_correction",
            "expected_revision": rev,
        },
    )
    assert demo_submit.status_code == 403

    demo_decision = client.post(
        f"/api/v1/approvals/{code}/decision",
        headers=h_demo,
        json={"decision": "approve"},
    )
    assert demo_decision.status_code == 403
