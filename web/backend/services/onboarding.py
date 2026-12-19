"""Layanan onboarding mandiri untuk inisialisasi perusahaan produksi bersih tanpa data demo."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from engine import (
    init_verifat_history_db,
    is_demo_mode_enabled,
    resolve_active_company_id,
)
from engine.pii_guard import find_pii_violations
from web.backend.services.admin import upsert_admin_entity
from web.backend.services.auth import _issue_session_for_user, create_user
from web.backend.services.common import ALL_PERMISSIONS

_SLUG_RE = re.compile(r"^[a-z][a-z0-9_]{2,63}$")


class OnboardingConflictError(RuntimeError):
    """Dilempar ketika perusahaan atau akun Admin produksi sudah pernah diinisialisasi."""


def get_onboarding_status(conn: Any, root: Path) -> dict[str, Any]:
    """Memeriksa apakah ruang kerja produksi sudah memiliki perusahaan dan akun Admin aktif."""
    demo_enabled = is_demo_mode_enabled()

    admin_row = conn.execute(
        """
        SELECT COUNT(*) AS cnt
        FROM app_users
        WHERE is_active = TRUE AND is_demo = FALSE
        """
    ).fetchone()
    has_admin = bool(admin_row and int(admin_row["cnt"]) > 0)

    prof_row = conn.execute(
        """
        SELECT company_id, company_name, onboarding_completed
        FROM company_profiles
        ORDER BY onboarding_completed DESC, created_at ASC
        LIMIT 1
        """
    ).fetchone()

    company_id: str | None = None
    company_name: str | None = None
    profile_completed = False
    if prof_row:
        company_id = str(prof_row["company_id"])
        company_name = str(prof_row["company_name"])
        profile_completed = bool(prof_row["onboarding_completed"])
    else:
        company_id = resolve_active_company_id(conn, root)
        if company_id:
            company_name = company_id

    initialized = bool(has_admin and (profile_completed or company_id is not None))
    return {
        "initialized": initialized,
        "demo_enabled": demo_enabled,
        "has_admin_user": has_admin,
        "company_id": company_id,
        "company_name": company_name,
    }


def _write_clean_group_configs(
    root: Path,
    *,
    company_id: str,
    currency_code: str,
    top_unit_ids: list[str],
    approved_by: str,
) -> None:
    tpl_dir = root / "config" / "templates"
    group_dir = root / "config" / "group"
    group_dir.mkdir(parents=True, exist_ok=True)

    chart_tpl = json.loads((tpl_dir / "group_consolidation_map.template.json").read_text(encoding="utf-8-sig"))
    chart_tpl["company_id"] = company_id
    chart_tpl["fat_reports"] = ["Laba Rugi", "Arus Kas", "Neraca", "Pajak", "Proyeksi Kas"]
    chart_tpl["lifecycle"] = {
        "status": "approved",
        "version": "1.0.0",
        "approved_by": approved_by,
        "effective_from": "2026-01-01",
    }
    (group_dir / "group_consolidation_map.json").write_text(
        json.dumps(chart_tpl, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    rules_tpl = json.loads((tpl_dir / "intercompany_rules.template.json").read_text(encoding="utf-8-sig"))
    rules_tpl["company_id"] = company_id
    rules_tpl["currency_code"] = currency_code
    rules_tpl["group_scope_entity_ids"] = list(dict.fromkeys(top_unit_ids))
    rules_tpl["rules"] = []
    rules_tpl["lifecycle"] = {
        "status": "approved",
        "version": "1.0.0",
        "approved_by": approved_by,
        "effective_from": "2026-01-01",
    }
    (group_dir / "intercompany_rules.json").write_text(
        json.dumps(rules_tpl, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )


def bootstrap_company_workspace(
    conn: Any,
    root: Path,
    db_path: Path,
    payload: dict[str, Any],
) -> dict[str, Any]:
    """Menginisialisasi perusahaan produksi baru secara bersih, membuat struktur unit/cabang dan akun Admin pertama."""
    existing_admin = conn.execute(
        "SELECT id FROM app_users WHERE is_demo = FALSE LIMIT 1"
    ).fetchone()
    if existing_admin is not None:
        raise OnboardingConflictError(
            "Ruang kerja perusahaan sudah diinisialisasi. Gunakan halaman Admin untuk mengelola entitas atau operator."
        )

    company_id = str(payload["company_id"]).strip().lower()
    company_name = str(payload["company_name"]).strip()
    currency_code = str(payload.get("currency_code") or "IDR").strip().upper()
    fiscal_start = int(payload.get("fiscal_year_start_month") or 1)
    admin_username = str(payload["admin_username"]).strip()
    admin_full_name = str(payload["admin_full_name"]).strip()
    admin_password = str(payload["admin_password"])
    raw_entities = list(payload.get("entities") or [])

    if not _SLUG_RE.fullmatch(company_id):
        raise ValueError("Identitas perusahaan harus huruf kecil, angka, atau garis bawah (3 sampai 64 karakter).")
    if find_pii_violations(company_name) or find_pii_violations(admin_full_name):
        raise ValueError("Nama perusahaan atau nama Admin tidak boleh mengandung PII sensitif.")
    if not raw_entities:
        raise ValueError("Sertakan minimal 1 entitas tingkat unit bisnis saat inisialisasi.")

    unit_items = [e for e in raw_entities if str(e.get("entity_level") or "unit").strip().lower() == "unit"]
    branch_items = [e for e in raw_entities if str(e.get("entity_level") or "unit").strip().lower() == "branch"]
    if not unit_items:
        raise ValueError("Minimal harus ada 1 entitas bertingkat unit bisnis sebagai induk.")

    seen_ids: set[str] = set()
    unit_ids: list[str] = []
    for item in [*unit_items, *branch_items]:
        eid = str(item["entity_id"]).strip().lower()
        if eid == company_id:
            raise ValueError("Identitas entitas tidak boleh sama dengan identitas perusahaan.")
        if eid in seen_ids:
            raise ValueError(f"Identitas entitas duplikat pada daftar inisialisasi: {eid}")
        seen_ids.add(eid)
        if str(item.get("entity_level") or "unit").strip().lower() == "unit":
            unit_ids.append(eid)

    for br in branch_items:
        parent_id = str(br.get("parent_entity_id") or "").strip().lower()
        if not parent_id or parent_id not in unit_ids:
            raise ValueError(
                f"Cabang {br['entity_id']} wajib menunjuk parent_entity_id bertingkat unit yang ada dalam daftar."
            )

    # 1. Pastikan DuckDB bersih siap dipakai.
    if not db_path.is_file():
        init_verifat_history_db(db_path, ddl_path=root / "db" / "schema_verifat_history.sql")

    # 2. Catat profil perusahaan di PostgreSQL.
    conn.execute(
        """
        INSERT INTO company_profiles (
            company_id, company_name, currency_code, fiscal_year_start_month, onboarding_completed, updated_at
        )
        VALUES (%s, %s, %s, %s, TRUE, NOW())
        ON CONFLICT (company_id) DO UPDATE SET
            company_name = EXCLUDED.company_name,
            currency_code = EXCLUDED.currency_code,
            fiscal_year_start_month = EXCLUDED.fiscal_year_start_month,
            onboarding_completed = TRUE,
            updated_at = NOW()
        """,
        (company_id, company_name, currency_code, fiscal_start),
    )

    # 3. Tulis konfigurasi grup bersih (hanya unit tingkat atas dalam group_scope_entity_ids).
    _write_clean_group_configs(
        root,
        company_id=company_id,
        currency_code=currency_code,
        top_unit_ids=unit_ids,
        approved_by=admin_username,
    )

    # 4. Buat entitas unit terlebih dahulu, lalu cabang di bawahnya.
    created_entities: list[dict[str, Any]] = []
    for item in [*unit_items, *branch_items]:
        created = upsert_admin_entity(
            conn,
            root,
            db_path,
            company_id=company_id,
            entity_id=str(item["entity_id"]).strip().lower(),
            entity_name=str(item["entity_name"]).strip(),
            sector=str(item.get("sector") or "other_sector").strip(),
            min_cash_floor_days=int(item.get("min_cash_floor_days") or 14),
            is_active=True,
            actor=admin_username,
            entity_level=str(item.get("entity_level") or "unit").strip().lower(),
            parent_entity_id=str(item["parent_entity_id"]).strip().lower() if item.get("parent_entity_id") else None,
            reporting_scope=str(item.get("reporting_scope") or "full_5_fat").strip().lower(),
            wa_aliases=list(item.get("wa_aliases") or []),
            erp_branch_code=str(item["erp_branch_code"]).strip() if item.get("erp_branch_code") else None,
            write_disk_config=True,
        )
        created_entities.append(created)

    # 5. Buat akun Admin pertama dengan hak penuh pada seluruh unit (mewarisi cabang) dan Grup.
    user_id = create_user(
        conn,
        username=admin_username,
        full_name=admin_full_name,
        company_id=company_id,
        password=admin_password,
        entities=unit_ids,
        permissions=list(ALL_PERMISSIONS),
        allow_group=True,
    )
    user_row = conn.execute(
        "SELECT id, username, full_name, company_id, is_active, is_demo FROM app_users WHERE id = %s",
        (user_id,),
    ).fetchone()
    token, expires_at, operator = _issue_session_for_user(conn, dict(user_row), root=root)

    return {
        "company_id": company_id,
        "company_name": company_name,
        "entities": created_entities,
        "access_token": token,
        "token_type": "bearer",
        "expires_at": expires_at.isoformat(),
        "operator": operator,
    }
