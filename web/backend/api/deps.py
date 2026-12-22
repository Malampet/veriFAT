"""Dependensi FastAPI, otorisasi RBAC PostgreSQL, dan helper transaksi ruang kerja."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Annotated, Any

from fastapi import Depends, Header, HTTPException, Request

from engine import format_workbook_filename, plan_cycle_production_sequence
from web.backend.db import PostgresPool
from web.backend.services.auth import Operator, resolve_operator
from web.backend.services.common import (
    CYCLES,
    IDENTIFIER_RE,
    PERIOD_RE,
    digest,
    load_entity_profiles,
    load_group_rules,
    pack,
    reporting_data,
)
from web.backend.services.duckdb_snapshot import adjusted_book, ledger_rows
from web.backend.services.financial_reports import calculate


@dataclass(frozen=True)
class AppContext:
    root: Path
    db_path: Path
    pg_dsn: str
    pool: PostgresPool


@dataclass(frozen=True)
class MonitoringScope:
    operator: Operator
    company: str
    entity: str

    @property
    def is_group(self) -> bool:
        return self.entity == self.company

    def permit(self, permission: str) -> None:
        if not self.operator.has_permission(self.company, self.entity, permission):
            raise HTTPException(403, "Akun tidak memiliki hak untuk tindakan ini.")


@dataclass(frozen=True)
class WorkspaceContext:
    operator: Operator
    company: str
    entity: str
    cycle: str
    period: str

    @property
    def key(self) -> str:
        return f"{self.company}/{self.entity}/{self.cycle}/{self.period}"

    @property
    def is_group(self) -> bool:
        return self.entity == self.company

    def permit(self, permission: str) -> None:
        if not self.operator.has_permission(self.company, self.entity, permission):
            raise HTTPException(403, "Akun tidak memiliki hak untuk tindakan ini.")


def get_context(request: Request) -> AppContext:
    return request.app.state.ctx


def extract_bearer_token(authorization: Annotated[str, Header()] = "") -> str:
    kind, _, token = authorization.partition(" ")
    if kind.lower() != "bearer" or not token.strip():
        raise HTTPException(401, "Masukkan token operator yang sah.")
    return token.strip()


DEMO_READONLY_POST_PATHS: frozenset[str] = frozenset(
    {
        "/api/v1/auth/logout",
        "/api/v1/assistant/chat",
        "/api/v1/assistant/thread/reset",
        "/api/v1/analysis/investigate",
    }
)


def require_operator(
    request: Request,
    token: Annotated[str, Depends(extract_bearer_token)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> Operator:
    with ctx.pool.transaction() as conn:
        operator = resolve_operator(conn, token, root=ctx.root)
    if operator is None:
        raise HTTPException(401, "Token sesi tidak sah atau sudah kedaluwarsa.")
    if "read" not in operator.all_permissions:
        raise HTTPException(403, "Hak baca diperlukan.")
    if (
        operator.is_demo
        and request.method in ("POST", "PUT", "PATCH", "DELETE")
        and request.url.path not in DEMO_READONLY_POST_PATHS
    ):
        raise HTTPException(403, "Akun demo hanya memiliki izin baca.")
    return operator


def require_admin(
    operator: Annotated[Operator, Depends(require_operator)],
) -> Operator:
    if not operator.is_admin:
        raise HTTPException(403, "Halaman Admin memerlukan hak persetujuan dan penerbitan tingkat grup.")
    return operator


def _has_configured_entity_access(root: Path, operator: Operator, company: str, entity: str) -> bool:
    if company != operator.company_id or not operator.has_permission(company, entity, "read"):
        return False
    profiles = load_entity_profiles(root, company)
    if entity == company:
        rules = load_group_rules(root)
        members = set(rules.get("group_scope_entity_ids", []))
        return (
            rules.get("company_id") == company
            and bool(members)
            and members <= set(profiles)
            and all(operator.has_permission(company, m, "read") for m in members)
        )
    return entity in profiles


def require_monitoring_scope(
    company: str,
    entity: str,
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> MonitoringScope:
    if not IDENTIFIER_RE.fullmatch(company) or not IDENTIFIER_RE.fullmatch(entity):
        raise HTTPException(422, "Identitas perusahaan atau unit tidak sah.")
    if not _has_configured_entity_access(ctx.root, operator, company, entity):
        raise HTTPException(403, "Cakupan pemantauan berada di luar hak akses.")
    return MonitoringScope(operator=operator, company=company, entity=entity)


def require_entity_scope(
    company_id: str,
    entity_id: str,
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> MonitoringScope:
    if not IDENTIFIER_RE.fullmatch(company_id) or not IDENTIFIER_RE.fullmatch(entity_id):
        raise HTTPException(422, "Identitas perusahaan atau unit tidak sah.")
    if not _has_configured_entity_access(ctx.root, operator, company_id, entity_id):
        raise HTTPException(403, "Cakupan perusahaan atau unit berada di luar hak akses.")
    return MonitoringScope(operator=operator, company=company_id, entity=entity_id)


def require_workspace(
    company: str,
    entity: str,
    cycle: str,
    period: str,
    operator: Annotated[Operator, Depends(require_operator)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> WorkspaceContext:
    if not IDENTIFIER_RE.fullmatch(company) or not IDENTIFIER_RE.fullmatch(entity):
        raise HTTPException(422, "Identitas perusahaan atau unit tidak sah.")
    if not _has_configured_entity_access(ctx.root, operator, company, entity):
        raise HTTPException(403, "Ruang kerja berada di luar cakupan akses.")
    if cycle not in CYCLES or not PERIOD_RE.fullmatch(period):
        raise HTTPException(422, "Siklus atau periode tidak sah.")
    month = int(period[-2:])
    if (cycle == "quarterly" and month % 3) or (cycle == "annual" and month != 12):
        raise HTTPException(422, "Pilih periode penutup yang sesuai dengan siklus.")
    return WorkspaceContext(
        operator=operator,
        company=company,
        entity=entity,
        cycle=cycle,
        period=period,
    )


def default_draft() -> dict[str, Any]:
    return {"notes": "", "row_notes": {}, "findings": {}, "corrections": [], "simulation": {}}


def read_draft(conn: Any, scope_key: str, *, for_update: bool = False) -> tuple[int, dict[str, Any], str]:
    sql = "SELECT revision, body, updated_by FROM workspace_drafts WHERE scope_key = %s"
    if for_update:
        sql += " FOR UPDATE"
    row = conn.execute(sql, (scope_key,)).fetchone()
    if row:
        body = row["body"] if isinstance(row["body"], dict) else json.loads(row["body"])
        return int(row["revision"]), body, row["updated_by"]
    return 0, default_draft(), ""


def require_current_revision(conn: Any, ws: WorkspaceContext, expected: int) -> tuple[int, dict[str, Any], str]:
    rev, draft, actor = read_draft(conn, ws.key, for_update=True)
    if rev != expected:
        raise HTTPException(409, "Draf telah berubah. Muat ulang sebelum menyimpan.")
    return rev, draft, actor


def write_draft(
    conn: Any,
    ws: WorkspaceContext,
    current_rev: int,
    draft: dict[str, Any],
    actor_username: str,
    proposer_user_id: str | None = None,
) -> dict[str, int]:
    new_rev = current_rev + 1
    if current_rev == 0:
        row = conn.execute(
            """
            INSERT INTO workspace_drafts (
                scope_key, company_id, entity_id, cycle, period_id,
                revision, body, proposer_user_id, updated_by, updated_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s, NOW())
            ON CONFLICT (scope_key) DO NOTHING
            RETURNING revision
            """,
            (
                ws.key,
                ws.company,
                ws.entity,
                ws.cycle,
                ws.period,
                new_rev,
                pack(draft),
                proposer_user_id,
                actor_username,
            ),
        ).fetchone()
    else:
        row = conn.execute(
            """
            UPDATE workspace_drafts
            SET revision = %s,
                body = %s::jsonb,
                proposer_user_id = COALESCE(%s, proposer_user_id),
                updated_by = %s,
                updated_at = NOW()
            WHERE scope_key = %s AND revision = %s
            RETURNING revision
            """,
            (
                new_rev,
                pack(draft),
                proposer_user_id,
                actor_username,
                ws.key,
                current_rev,
            ),
        ).fetchone()
    if row is None:
        raise HTTPException(409, "Draf telah berubah. Muat ulang sebelum menyimpan.")
    return {"revision": int(row["revision"])}


def replay_idempotency(
    conn: Any,
    scope_key: str,
    action: str,
    key: str,
    payload: dict[str, Any],
) -> dict[str, Any] | None:
    if not key or len(key) > 160:
        raise HTTPException(422, "Header Idempotency-Key diperlukan.")
    row = conn.execute(
        """
        SELECT input_sha256, response_body
        FROM idempotency_keys
        WHERE scope_key = %s AND action = %s AND idempotency_key = %s
        """,
        (scope_key, action, key),
    ).fetchone()
    if row is None:
        return None
    if digest(payload) != row["input_sha256"]:
        raise HTTPException(409, "Kunci idempotensi telah dipakai untuk permintaan berbeda.")
    body = row["response_body"]
    return body if isinstance(body, dict) else json.loads(body)


def remember_idempotency(
    conn: Any,
    scope_key: str,
    action: str,
    key: str,
    payload: dict[str, Any],
    response: dict[str, Any],
) -> dict[str, Any]:
    conn.execute(
        """
        INSERT INTO idempotency_keys (
            scope_key, action, idempotency_key, input_sha256, status_code, response_body
        )
        VALUES (%s, %s, %s, %s, 200, %s::jsonb)
        """,
        (scope_key, action, key, digest(payload), pack(response)),
    )
    return response


def scope_members(root: Path, company: str, entity: str) -> list[str]:
    if entity == company:
        return list(load_group_rules(root).get("group_scope_entity_ids", []))
    return [entity]


def load_approved_changes(conn: Any, root: Path, ws: WorkspaceContext) -> list[dict[str, Any]]:
    members = scope_members(root, ws.company, ws.entity)
    if not members:
        return []
    rows = conn.execute(
        """
        SELECT ac.id, ac.company_id, ac.entity_id, ac.period_id,
               ac.local_account_code, ac.counterparty_entity_id,
               ac.source_amount, ac.effective_amount, ac.corrected_amount,
               ac.reason, ac.evidence_ref, ac.proposer, ac.approver, ac.approved_at,
               ca.receipt AS audit_receipt
        FROM approved_corrections ac
        LEFT JOIN correction_audits ca ON ca.correction_id = ac.id
        WHERE ac.company_id = %s AND ac.period_id <= %s AND ac.entity_id = ANY(%s)
        ORDER BY ac.id ASC
        """,
        (ws.company, ws.period, members),
    ).fetchall()
    return [dict(r) for r in rows]


def correction_watermark(conn: Any, root: Path, company: str, entity: str, period: str) -> int:
    members = scope_members(root, company, entity)
    if not members:
        return 0
    row = conn.execute(
        """
        SELECT COALESCE(MAX(id), 0) AS mark
        FROM approved_corrections
        WHERE company_id = %s AND period_id <= %s AND entity_id = ANY(%s)
        """,
        (company, period, members),
    ).fetchone()
    return int(row["mark"]) if row else 0


def source_stamp(report: dict[str, Any], source_hash: str, history: list[dict[str, Any]]) -> str:
    return digest([report, source_hash, [r["id"] for r in history]])


def run_fingerprint(report: dict[str, Any], draft: dict[str, Any], revision: int, pdf: bool) -> str:
    return digest({"report": report, "draft": draft, "revision": revision, "pdf": pdf})


def publication_index(
    conn: Any,
    root: Path,
    ws: WorkspaceContext,
    report_loader: Any,
) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT id, version, verified_at, correction_watermark, report_sha256
        FROM publications
        WHERE scope_key = %s
        ORDER BY version DESC
        """,
        (ws.key,),
    ).fetchall()
    if not rows:
        return []
    latest_mark = correction_watermark(conn, root, ws.company, ws.entity, ws.period)
    current_hash = digest(reporting_data(report_loader()))
    return [
        {
            "id": r["id"],
            "version": int(r["version"]),
            "verified_at": r["verified_at"].isoformat() if hasattr(r["verified_at"], "isoformat") else str(r["verified_at"]),
            "needs_review": latest_mark > int(r["correction_watermark"]) or r["report_sha256"] != current_hash,
        }
        for r in rows
    ]


def check_dependencies(
    conn: Any,
    root: Path,
    ws: WorkspaceContext,
    snapshot: Path,
) -> list[dict[str, Any]]:
    if ws.cycle == "monthly":
        return []
    standard = root / "config" / "templates" / "reporting_standard.approved.json"
    options: dict[str, Any] = {}
    if standard.is_file():
        policy = json.loads(standard.read_text(encoding="utf-8-sig"))["cycle_dependency_policy"]
        options["operational_start_period"] = policy["operational_start_period"]
    plan = plan_cycle_production_sequence(ws.entity, "reporting", ws.period, CYCLES[ws.cycle], **options)
    missing: list[dict[str, Any]] = []
    for item in plan["to_produce"]:
        if (item["period_id"], item["cycle"]) == (ws.period, CYCLES[ws.cycle]):
            continue
        members = (
            list(load_group_rules(root).get("group_scope_entity_ids", []))
            if ws.is_group and item["cycle"] == "Bulanan"
            else [ws.entity]
        )
        cycle_key = next(k for k, label in CYCLES.items() if label == item["cycle"])
        for member in members:
            component = WorkspaceContext(ws.operator, ws.company, member, cycle_key, item["period_id"])
            versions = publication_index(
                conn,
                root,
                component,
                lambda m=member, ck=cycle_key, p=item["period_id"]: calculate(
                    root, snapshot, ws.company, m, ck, p
                ),
            )
            if not versions or versions[0]["needs_review"]:
                title = format_workbook_filename(member, "reporting", item["period_id"], cycle=item["cycle"])
                missing.append({**item, "entity_id": member, "title": title})
    return missing


def compute_workspace(
    ctx: AppContext,
    ws: WorkspaceContext,
    history: list[dict[str, Any]],
    *,
    proposed: list[dict[str, Any]] = (),
    pdf: bool = False,
    include_ledger: bool = False,
    pg_conn_for_deps: Any = None,
) -> tuple[dict[str, Any], str, list[dict[str, str]], list[dict[str, Any]]]:
    ledger_scope = (ws.entity, ws.period) if include_ledger else None
    with adjusted_book(ctx.db_path, ws.company, history, proposed, ledger_scope=ledger_scope) as (
        snapshot,
        source_hash,
        originals,
    ):
        report = calculate(ctx.root, snapshot, ws.company, ws.entity, ws.cycle, ws.period, pdf)
        balances = ledger_rows(snapshot, ws.company, ws.entity, ws.period) if include_ledger else []
        for row in balances:
            row["source"] = originals[(row["account"], row["party"])]
        missing = (
            check_dependencies(pg_conn_for_deps, ctx.root, ws, snapshot)
            if pg_conn_for_deps is not None
            else []
        )
    return report, source_hash, balances, missing
