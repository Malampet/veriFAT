"""Layanan Fase 4: Daftar Periksa Tutup Buku (Close Checklist) per unit dan kesiapan konsolidasi grup."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import duckdb

from engine.pii_guard import find_pii_violations
from web.backend.services.common import load_entity_profiles, load_group_rules

CLOSE_STEPS: tuple[tuple[str, str, bool], ...] = (
    ("actuals_uploaded", "Unggah Aktual", True),
    ("tieouts_passed", "Rekonsiliasi 6 Tie-Out", True),
    ("analyst_reviewed", "Tinjau Analis", False),
    ("ready_for_consolidation", "Siap Konsolidasi", False),
)


def get_close_checklist(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    period_id: str,
) -> dict[str, Any]:
    profiles = load_entity_profiles(root, company_id)
    rules = load_group_rules(root)
    unit_ids = list(rules.get("group_scope_entity_ids", [])) or sorted(profiles.keys())

    # 1. Status otomatis: apakah data aktual periode ada di DuckDB?
    actual_units: set[str] = set()
    if db_path.is_file():
        with duckdb.connect(str(db_path), read_only=True) as dconn:
            rows = dconn.execute(
                """
                SELECT DISTINCT entity_id
                FROM fact_ledger_monthly
                WHERE entity_id = ANY(?) AND period_id = ? AND basis_type = 'actual'
                """,
                [unit_ids, period_id],
            ).fetchall()
            actual_units = {str(r[0]) for r in rows}

    # 2. Status otomatis: apakah verification_runs ready=True pernah lulus untuk unit+period?
    tieout_rows = conn.execute(
        """
        SELECT DISTINCT entity_id
        FROM verification_runs
        WHERE company_id = %s AND entity_id = ANY(%s) AND period_id = %s AND ready = TRUE
        """,
        (company_id, unit_ids, period_id),
    ).fetchall()
    tieout_units = {str(r["entity_id"]) for r in tieout_rows}

    # 3. Status manual dari close_checklist_items
    manual_rows = conn.execute(
        """
        SELECT entity_id, step_key, status, updated_by, note, updated_at
        FROM close_checklist_items
        WHERE company_id = %s AND period_id = %s
        """,
        (company_id, period_id),
    ).fetchall()
    manual_map = {(str(r["entity_id"]), str(r["step_key"])): dict(r) for r in manual_rows}

    units_out: list[dict[str, Any]] = []
    blocking_units: list[str] = []

    for ent_id in unit_ids:
        ent_name = str(profiles.get(ent_id, {}).get("entity_name", ent_id))
        steps_out: list[dict[str, Any]] = []
        all_done = True
        for step_key, step_label, is_auto in CLOSE_STEPS:
            m_row = manual_map.get((ent_id, step_key))
            if step_key == "actuals_uploaded":
                st = "done" if ent_id in actual_units else "pending"
                actor = "sistem_duckdb"
                note = "Data aktual periode tersedia." if st == "done" else "Belum ada data aktual periode ini."
            elif step_key == "tieouts_passed":
                st = "done" if ent_id in tieout_units else (str(m_row["status"]) if m_row else "pending")
                actor = "sistem_rekonsiliasi" if ent_id in tieout_units else str(m_row["updated_by"] if m_row else "sistem")
                note = "6/6 rekonsiliasi lulus Rp 0." if st == "done" else "Jalankan pemeriksaan di Ruang Analis."
            else:
                st = str(m_row["status"]) if m_row else "pending"
                actor = str(m_row["updated_by"]) if m_row else ""
                note = str(m_row["note"]) if m_row else ""

            if st != "done":
                all_done = False
            steps_out.append(
                {
                    "step_key": step_key,
                    "label": step_label,
                    "is_auto": is_auto,
                    "status": st,
                    "updated_by": actor,
                    "note": note,
                }
            )

        if not all_done:
            blocking_units.append(ent_name)
        units_out.append(
            {
                "entity_id": ent_id,
                "entity_name": ent_name,
                "unit_ready": all_done,
                "steps": steps_out,
            }
        )

    return {
        "company_id": company_id,
        "period_id": period_id,
        "group_ready": len(blocking_units) == 0 and len(units_out) > 0,
        "blocking_units": blocking_units,
        "units": units_out,
    }


def update_close_checklist_step(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    period_id: str,
    step_key: str,
    status: str,
    actor: str,
    note: str = "",
) -> dict[str, Any]:
    if step_key not in ("analyst_reviewed", "ready_for_consolidation"):
        raise ValueError("Hanya langkah analyst_reviewed dan ready_for_consolidation yang dapat diubah manual.")
    if status not in ("pending", "done", "blocked"):
        raise ValueError("Status daftar periksa harus pending, done, atau blocked.")
    clean_note = note.strip()
    if find_pii_violations(clean_note):
        raise ValueError("Catatan tutup buku tidak boleh mengandung PII mentah.")

    profiles = load_entity_profiles(root, company_id)
    if entity_id not in profiles:
        raise ValueError("Unit bisnis tidak terdaftar pada perusahaan ini.")

    conn.execute(
        """
        INSERT INTO close_checklist_items (company_id, entity_id, period_id, step_key, status, updated_by, note, updated_at)
        VALUES (%s, %s, %s, %s, %s, %s, %s, NOW())
        ON CONFLICT (company_id, entity_id, period_id, step_key) DO UPDATE SET
            status = excluded.status,
            updated_by = excluded.updated_by,
            note = excluded.note,
            updated_at = NOW()
        """,
        (company_id, entity_id, period_id, step_key, status, actor, clean_note),
    )
    return get_close_checklist(conn, root, db_path, company_id=company_id, period_id=period_id)
