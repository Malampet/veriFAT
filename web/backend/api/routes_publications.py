"""Rute Ruang 3: penerbitan arsip laporan direksi terkunci permanen dan pembacaan terbitan."""

from __future__ import annotations

import json
import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.responses import Response

from web.backend.api.deps import (
    AppContext,
    WorkspaceContext,
    compute_workspace,
    correction_watermark,
    get_context,
    load_approved_changes,
    remember_idempotency,
    replay_idempotency,
    require_current_revision,
    require_workspace,
    run_fingerprint,
)
from web.backend.api.schemas import PublicationWaNotifyRequest, PublishRequest
from web.backend.services.bot_bridge import dispatch_publication_wa_notice
from web.backend.services.common import (
    digest,
    load_entity_profiles,
    pack,
    reporting_data,
    utc_now_iso,
)
from web.backend.services.duckdb_snapshot import SourceConflict
from web.backend.services.excel_export import build_publication_xlsx
from web.backend.services.financial_reports import (
    build_publication_visuals,
    enrich_report_presentation,
)

router = APIRouter(prefix="/api/v1/work/{company}/{entity}/{cycle}/{period}", tags=["Publications"])


@router.post("/publish")
def publish_report(
    body: PublishRequest,
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
    idempotency_key: Annotated[str, Header()] = "",
) -> dict[str, Any]:
    ws.permit("publish")
    payload_dict = body.model_dump()
    with ctx.pool.transaction() as conn:
        cached = replay_idempotency(conn, ws.key, "publish", idempotency_key, payload_dict)
        if cached is not None:
            return cached
        rev, draft, _ = require_current_revision(conn, ws, body.expected_revision)
        row = conn.execute(
            """
            SELECT id, fingerprint, payload, actor, created_at
            FROM verification_runs
            WHERE scope_key = %s AND id = %s AND revision = %s
            """,
            (ws.key, body.run_id, rev),
        ).fetchone()
        if not row:
            raise HTTPException(409, "Jalankan pemeriksaan untuk revisi ini.")

        run_data = row["payload"] if isinstance(row["payload"], dict) else json.loads(row["payload"])
        if not run_data["ready"]:
            raise HTTPException(422, "Pemeriksaan masih tertahan.")

        history = load_approved_changes(conn, ctx.root, ws)
        report, current_sha, _, missing = compute_workspace(
            ctx, ws, history, pdf=bool(run_data["pdf"]), pg_conn_for_deps=conn
        )
        if report["status"] == "blocked_mismatch":
            raise HTTPException(422, "Penerbitan konsolidasi diblokir karena selisih antarunit.")
        if (report.get("period_progress") or {}).get("publish_blocked"):
            raise HTTPException(
                422,
                "Periode berjalan belum tutup buku dan tidak dapat diterbitkan sebagai Laporan Resmi Final.",
            )

        stamp = run_fingerprint(report, draft, rev, bool(run_data["pdf"]))
        mark = max((int(r["id"]) for r in history), default=0)
        if (
            stamp != row["fingerprint"]
            or current_sha != run_data["source_sha256"]
            or mark != int(run_data["correction_watermark"])
            or missing
        ):
            raise SourceConflict("Angka atau prasyarat berubah. Jalankan pemeriksaan ulang.")

        public_report = reporting_data(report)
        selected = {
            section: [c for c in candidates if c["selected"]]
            for section, candidates in draft["findings"].items()
        }
        public_draft = {"findings": selected}
        content_hash = run_fingerprint(public_report, public_draft, rev, bool(run_data["pdf"]))
        edition = digest([content_hash, current_sha, mark])

        conn.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (ws.key,))

        existing = conn.execute(
            """
            SELECT id, version, verified_at
            FROM publications
            WHERE scope_key = %s AND fingerprint = %s
            """,
            (ws.key, edition),
        ).fetchone()
        if existing:
            res = {
                "id": existing["id"],
                "version": int(existing["version"]),
                "verified_at": existing["verified_at"].isoformat()
                if hasattr(existing["verified_at"], "isoformat")
                else str(existing["verified_at"]),
            }
            return remember_idempotency(conn, ws.key, "publish", idempotency_key, payload_dict, res)

        next_ver_row = conn.execute(
            "SELECT COALESCE(MAX(version), 0) + 1 AS ver FROM publications WHERE scope_key = %s",
            (ws.key,),
        ).fetchone()
        version = int(next_ver_row["ver"])
        verified_at = utc_now_iso()
        pub_id = uuid.uuid4().hex
        report_hash = digest(public_report)
        checked_at = (
            row["created_at"].isoformat() if hasattr(row["created_at"], "isoformat") else str(row["created_at"])
        )
        result = {"id": pub_id, "version": version, "verified_at": verified_at}
        artifact = {
            **result,
            "report": public_report,
            "draft": public_draft,
            "pdf": bool(run_data["pdf"]),
            "receipt": {
                "schema_version": "verifat-web-readback/1",
                "scope": ws.key,
                "revision": rev,
                "run_id": body.run_id,
                "source_sha256": current_sha,
                "content_sha256": content_hash,
                "report_sha256": report_hash,
                "correction_watermark": mark,
                "operator": ws.operator.username,
                "checked_by": row["actor"],
                "checked_at": checked_at,
                "status": "MATCHED",
                "checks": report["checks"],
            },
        }
        conn.execute(
            """
            INSERT INTO publications (
                id, scope_key, company_id, entity_id, cycle, period_id, version,
                run_id, fingerprint, source_sha256, report_sha256,
                correction_watermark, pdf_requested, payload, published_by, verified_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s)
            """,
            (
                pub_id,
                ws.key,
                ws.company,
                ws.entity,
                ws.cycle,
                ws.period,
                version,
                body.run_id,
                edition,
                current_sha,
                report_hash,
                mark,
                bool(run_data["pdf"]),
                pack(artifact),
                ws.operator.username,
                verified_at,
            ),
        )
        verify_row = conn.execute("SELECT payload FROM publications WHERE id = %s", (pub_id,)).fetchone()
        loaded = (
            verify_row["payload"]
            if isinstance(verify_row["payload"], dict)
            else json.loads(verify_row["payload"])
        )
        if (
            run_fingerprint(loaded["report"], loaded["draft"], rev, loaded["pdf"]) != content_hash
            or loaded["receipt"] != artifact["receipt"]
        ):
            raise ValueError("Pembacaan ulang terbitan gagal.")

        return remember_idempotency(conn, ws.key, "publish", idempotency_key, payload_dict, result)


@router.get("/publications/{pub_id}")
def read_publication(
    pub_id: str,
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    with ctx.pool.transaction() as conn:
        row = conn.execute(
            """
            SELECT payload, fingerprint, correction_watermark, report_sha256
            FROM publications
            WHERE scope_key = %s AND id = %s
            """,
            (ws.key, pub_id),
        ).fetchone()
        if not row:
            raise HTTPException(404, "Terbitan tidak ditemukan.")

        item = row["payload"] if isinstance(row["payload"], dict) else json.loads(row["payload"])
        receipt = item["receipt"]
        stamp = run_fingerprint(item["report"], item["draft"], receipt["revision"], item["pdf"])
        if (
            stamp != receipt["content_sha256"]
            or digest([stamp, receipt["source_sha256"], receipt["correction_watermark"]]) != row["fingerprint"]
        ):
            raise ValueError("Isi terbitan berbeda dari bukti pemeriksaan.")

        history = load_approved_changes(conn, ctx.root, ws)
        latest_mark = correction_watermark(conn, ctx.root, ws.company, ws.entity, ws.period)
        current_report, _, _, _ = compute_workspace(ctx, ws, history, pdf=bool(item["pdf"]))
        enriched_report = enrich_report_presentation(item["report"])
        current_hash = digest(reporting_data(current_report))
        needs_review = latest_mark > int(row["correction_watermark"]) or (
            current_hash != row["report_sha256"] and current_hash != digest(enriched_report)
        )

    kpis, profit_flow = build_publication_visuals(enriched_report)
    return {
        "id": item["id"],
        "version": item["version"],
        "verified_at": item["verified_at"],
        "needs_review": needs_review,
        "pdf": item["pdf"],
        "kpis": kpis,
        "profit_flow": profit_flow,
        "report": enriched_report,
        "draft": item["draft"],
        "receipt": receipt,
    }


@router.post("/publications/{pub_id}/notify-wa")
def notify_publication_whatsapp(
    pub_id: str,
    body: PublicationWaNotifyRequest,
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> dict[str, Any]:
    ws.permit("publish")
    with ctx.pool.transaction() as conn:
        try:
            return dispatch_publication_wa_notice(
                conn,
                ctx.root,
                pub_id=pub_id,
                scope_key=ws.key,
                actor=ws.operator.username,
                wa_distribution_approved=body.wa_distribution_approved,
                dry_run=body.dry_run,
                recipient_phone=body.recipient_phone,
            )
        except KeyError as exc:
            raise HTTPException(404, str(exc)) from None


@router.get("/publications/{pub_id}/export.xlsx")
def export_publication_xlsx(
    pub_id: str,
    ws: Annotated[WorkspaceContext, Depends(require_workspace)],
    ctx: Annotated[AppContext, Depends(get_context)],
) -> Response:
    with ctx.pool.transaction() as conn:
        row = conn.execute(
            """
            SELECT id, company_id, entity_id, cycle, period_id, version, payload, published_by
            FROM publications
            WHERE scope_key = %s AND id = %s
            """,
            (ws.key, pub_id),
        ).fetchone()
    if not row:
        raise HTTPException(404, "Terbitan tidak ditemukan.")

    profiles = load_entity_profiles(ctx.root, ws.company)
    entity_name = (
        "Konsolidasi Grup"
        if ws.entity == ws.company
        else str(profiles.get(ws.entity, {}).get("entity_name", ws.entity))
    )
    xlsx_bytes = build_publication_xlsx(dict(row), entity_name)
    safe_name = f"veriFAT_{ws.entity}_{ws.period}_v{row['version']}.xlsx"
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}"'},
    )
