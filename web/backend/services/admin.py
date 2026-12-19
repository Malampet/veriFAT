"""Layanan Admin Web: manajemen operator, RBAC 5 tingkat per unit, dan profil entitas bisnis."""

from __future__ import annotations

import hashlib
import json
import uuid
from pathlib import Path
from typing import Any

import duckdb

from engine import ensure_duckdb_hierarchy_columns
from engine.pii_guard import find_pii_violations
from web.backend.services.auth import (
    Operator,
    OperatorScope,
    _load_entity_parents_map,
    hash_password,
)
from web.backend.services.bot_ai.autonomous_formatter import (
    build_wa_preferences_payload,
)
from web.backend.services.common import (
    ALL_PERMISSIONS,
    IDENTIFIER_RE,
    get_entity_level,
    get_parent_entity_id,
    get_reporting_scope,
    load_entity_profiles,
)

_ALLOWED_SCHEMA_SECTORS: frozenset[str] = frozenset(
    {
        "fnb_hospitality",
        "retail_trading",
        "services_b2b",
        "logistics_distribution",
        "property_leasing",
        "manufacturing_light",
        "agriculture_processing",
        "digital_commerce",
        "healthcare_clinic",
        "other_sector",
    }
)


_DEFAULT_ROOT = Path(__file__).resolve().parents[3]


def _build_operator_for_scopes(
    conn: Any,
    root: Path | None,
    row: dict[str, Any],
    scopes: list[dict[str, Any]],
    entity_parents: tuple[tuple[str, str], ...] | None = None,
) -> Operator:
    eff_root = root or _DEFAULT_ROOT
    cid = str(row["company_id"])
    parents = entity_parents if entity_parents is not None else _load_entity_parents_map(conn, cid, eff_root)
    return Operator(
        user_id=str(row["id"]),
        username=str(row["username"]),
        full_name=str(row["full_name"]),
        company_id=cid,
        scopes=tuple(
            OperatorScope(
                company_id=cid,
                entity_id=str(s["entity_id"]),
                is_group_scope=bool(s["is_group_scope"]),
                permissions=frozenset(s["permissions"]),
            )
            for s in scopes
        ),
        is_demo=bool(row.get("is_demo", False)),
        entity_parents=parents,
    )


def _format_user_row(
    row: dict[str, Any],
    scopes: list[dict[str, Any]],
    *,
    wa_masked_number: str | None = None,
    wa_preferences: dict[str, Any] | None = None,
) -> dict[str, Any]:
    masked = str(wa_masked_number) if wa_masked_number else None
    out: dict[str, Any] = {
        "user_id": str(row["id"]),
        "username": str(row["username"]),
        "full_name": str(row["full_name"]),
        "company_id": str(row["company_id"]),
        "is_active": bool(row["is_active"]),
        "is_demo": bool(row.get("is_demo", False)),
        "wa_bound": bool(masked),
        "wa_masked_number": masked,
        "scopes": scopes,
        "created_at": row["created_at"].isoformat()
        if hasattr(row["created_at"], "isoformat")
        else str(row["created_at"]),
    }
    if wa_preferences is not None:
        out["wa_preferences"] = wa_preferences
    return out


def list_admin_users(conn: Any, company_id: str, *, root: Path | None = None) -> list[dict[str, Any]]:
    eff_root = root or _DEFAULT_ROOT
    entity_parents = _load_entity_parents_map(conn, company_id, eff_root)
    users = conn.execute(
        """
        SELECT u.id, u.username, u.full_name, u.company_id, u.is_active, u.is_demo, u.created_at,
               w.masked_number AS wa_masked_number,
               w.recipient_role_profile,
               w.digest_daily_cash,
               w.digest_urgent_bills,
               w.digest_weekly_cash,
               w.digest_monthly_report
        FROM app_users u
        LEFT JOIN user_wa_bindings w ON w.user_id = u.id
        WHERE u.company_id = %s
        ORDER BY u.is_demo ASC, u.username ASC
        """,
        (company_id,),
    ).fetchall()
    scope_rows = conn.execute(
        """
        SELECT user_id, entity_id, is_group_scope, permissions
        FROM user_scopes
        WHERE company_id = %s
        ORDER BY is_group_scope ASC, entity_id ASC
        """,
        (company_id,),
    ).fetchall()
    by_user: dict[str, list[dict[str, Any]]] = {}
    for s in scope_rows:
        by_user.setdefault(str(s["user_id"]), []).append(
            {
                "entity_id": str(s["entity_id"]),
                "is_group_scope": bool(s["is_group_scope"]),
                "permissions": list(s["permissions"]),
            }
        )
    out: list[dict[str, Any]] = []
    for u in users:
        u_dict = dict(u)
        u_scopes = by_user.get(str(u_dict["id"]), [])
        op = _build_operator_for_scopes(conn, eff_root, u_dict, u_scopes, entity_parents=entity_parents)
        wa_row = u_dict if u_dict.get("wa_masked_number") else None
        wa_prefs = build_wa_preferences_payload(eff_root, company_id, op, wa_row)
        out.append(
            _format_user_row(
                u_dict,
                u_scopes,
                wa_masked_number=u_dict.get("wa_masked_number"),
                wa_preferences=wa_prefs,
            )
        )
    return out


def load_admin_target_operator(
    conn: Any,
    *,
    company_id: str,
    user_id: str,
    reject_demo: bool = True,
    root: Path | None = None,
) -> Operator:
    """Memuat profil dan cakupan RBAC operator sasaran dalam perusahaan yang sama untuk manajemen Admin."""
    eff_root = root or _DEFAULT_ROOT
    entity_parents = _load_entity_parents_map(conn, company_id, eff_root)
    row = conn.execute(
        """
        SELECT id, username, full_name, company_id, is_active, is_demo
        FROM app_users
        WHERE id = %s AND company_id = %s
        """,
        (user_id, company_id),
    ).fetchone()
    if not row:
        raise KeyError("Operator tidak ditemukan pada perusahaan ini.")
    if reject_demo and bool(row.get("is_demo", False)):
        raise ValueError("Akun demo sistem tidak dapat ditautkan ke nomor WhatsApp.")
    scope_rows = conn.execute(
        """
        SELECT company_id, entity_id, is_group_scope, permissions
        FROM user_scopes
        WHERE user_id = %s
        ORDER BY entity_id
        """,
        (row["id"],),
    ).fetchall()
    scopes = tuple(
        OperatorScope(
            company_id=str(s["company_id"]),
            entity_id=str(s["entity_id"]),
            is_group_scope=bool(s["is_group_scope"]),
            permissions=frozenset(s["permissions"]),
        )
        for s in scope_rows
    )
    return Operator(
        user_id=str(row["id"]),
        username=str(row["username"]),
        full_name=str(row["full_name"]),
        company_id=str(row["company_id"]),
        scopes=scopes,
        is_demo=bool(row.get("is_demo", False)),
        entity_parents=entity_parents,
    )


def _validate_scopes(company_id: str, scopes: list[dict[str, Any]]) -> list[tuple[str, bool, list[str]]]:
    cleaned: list[tuple[str, bool, list[str]]] = []
    seen: set[str] = set()
    for item in scopes:
        ent = str(item["entity_id"]).strip()
        is_group = bool(item.get("is_group_scope", False)) or ent == company_id
        if ent != "*" and not IDENTIFIER_RE.fullmatch(ent):
            raise ValueError(f"Identitas entitas tidak sah: {ent}")
        if ent in seen:
            raise ValueError(f"Cakupan entitas {ent} tidak boleh ganda.")
        seen.add(ent)
        perms = sorted({"read", *(str(p) for p in item.get("permissions", []))})
        invalid = set(perms) - set(ALL_PERMISSIONS)
        if invalid:
            raise ValueError(f"Izin tidak dikenal: {', '.join(sorted(invalid))}")
        cleaned.append((ent, is_group, perms))
    return cleaned


def create_admin_user(
    conn: Any,
    *,
    company_id: str,
    username: str,
    full_name: str,
    password: str,
    scopes: list[dict[str, Any]],
    root: Path | None = None,
) -> dict[str, Any]:
    clean_user = username.strip()
    clean_name = full_name.strip()
    if find_pii_violations(clean_name):
        raise ValueError("Nama lengkap tidak boleh mengandung data pribadi sensitif (PII).")
    dup = conn.execute("SELECT id FROM app_users WHERE username = %s", (clean_user,)).fetchone()
    if dup:
        raise ValueError("Nama pengguna sudah terdaftar.")
    validated_scopes = _validate_scopes(company_id, scopes)

    user_id = f"usr_{uuid.uuid4().hex[:16]}"
    pw_hash = hash_password(password)
    row = conn.execute(
        """
        INSERT INTO app_users (id, username, full_name, company_id, password_hash, is_active, is_demo)
        VALUES (%s, %s, %s, %s, %s, TRUE, FALSE)
        RETURNING id, username, full_name, company_id, is_active, is_demo, created_at
        """,
        (user_id, clean_user, clean_name, company_id, pw_hash),
    ).fetchone()
    for ent, is_group, perms in validated_scopes:
        conn.execute(
            """
            INSERT INTO user_scopes (user_id, company_id, entity_id, is_group_scope, permissions)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (user_id, company_id, ent, is_group, perms),
        )
    eff_root = root or _DEFAULT_ROOT
    formatted_scopes = [{"entity_id": e, "is_group_scope": g, "permissions": p} for e, g, p in validated_scopes]
    op = _build_operator_for_scopes(conn, eff_root, dict(row), formatted_scopes)
    return _format_user_row(
        dict(row),
        formatted_scopes,
        wa_preferences=build_wa_preferences_payload(eff_root, company_id, op, None),
    )


def update_admin_user(
    conn: Any,
    *,
    company_id: str,
    user_id: str,
    actor_user_id: str,
    full_name: str | None = None,
    password: str | None = None,
    is_active: bool | None = None,
    scopes: list[dict[str, Any]] | None = None,
    root: Path | None = None,
) -> dict[str, Any]:
    existing = conn.execute(
        """
        SELECT id, username, full_name, company_id, is_active, is_demo, created_at
        FROM app_users
        WHERE id = %s AND company_id = %s
        """,
        (user_id, company_id),
    ).fetchone()
    if not existing:
        raise KeyError("Operator tidak ditemukan pada perusahaan ini.")
    if bool(existing["is_demo"]):
        raise ValueError("Akun demo sistem tidak dapat diubah melalui halaman Admin.")
    if is_active is False and user_id == actor_user_id:
        raise ValueError("Anda tidak dapat menonaktifkan akun Anda sendiri.")

    validated_scopes: list[tuple[str, bool, list[str]]] | None = None
    if scopes is not None:
        validated_scopes = _validate_scopes(company_id, scopes)
        if user_id == actor_user_id:
            has_admin_group = any(
                is_group and ent in (company_id, "*") and "approve" in perms and "publish" in perms
                for ent, is_group, perms in validated_scopes
            )
            if not has_admin_group:
                raise ValueError("Anda tidak dapat mencabut izin persetujuan atau penerbitan grup pada akun Admin Anda sendiri.")

    next_name = full_name.strip() if full_name is not None else str(existing["full_name"])
    if find_pii_violations(next_name):
        raise ValueError("Nama lengkap tidak boleh mengandung data pribadi sensitif (PII).")
    next_active = bool(is_active) if is_active is not None else bool(existing["is_active"])

    if password:
        pw_hash = hash_password(password)
        updated = conn.execute(
            """
            UPDATE app_users
            SET full_name = %s, password_hash = %s, is_active = %s, updated_at = NOW()
            WHERE id = %s
            RETURNING id, username, full_name, company_id, is_active, is_demo, created_at
            """,
            (next_name, pw_hash, next_active, user_id),
        ).fetchone()
    else:
        updated = conn.execute(
            """
            UPDATE app_users
            SET full_name = %s, is_active = %s, updated_at = NOW()
            WHERE id = %s
            RETURNING id, username, full_name, company_id, is_active, is_demo, created_at
            """,
            (next_name, next_active, user_id),
        ).fetchone()

    if not next_active:
        conn.execute(
            "UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = %s AND revoked_at IS NULL",
            (user_id,),
        )

    if validated_scopes is not None:
        conn.execute("DELETE FROM user_scopes WHERE user_id = %s", (user_id,))
        for ent, is_group, perms in validated_scopes:
            conn.execute(
                """
                INSERT INTO user_scopes (user_id, company_id, entity_id, is_group_scope, permissions)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (user_id, company_id, ent, is_group, perms),
            )

    scope_rows = conn.execute(
        """
        SELECT entity_id, is_group_scope, permissions
        FROM user_scopes
        WHERE user_id = %s
        ORDER BY is_group_scope ASC, entity_id ASC
        """,
        (user_id,),
    ).fetchall()
    formatted_scopes = [
        {
            "entity_id": str(s["entity_id"]),
            "is_group_scope": bool(s["is_group_scope"]),
            "permissions": list(s["permissions"]),
        }
        for s in scope_rows
    ]
    wa_row = conn.execute(
        """
        SELECT masked_number, recipient_role_profile, digest_daily_cash, digest_urgent_bills,
               digest_weekly_cash, digest_monthly_report
        FROM user_wa_bindings
        WHERE user_id = %s AND company_id = %s
        """,
        (user_id, company_id),
    ).fetchone()
    eff_root = root or _DEFAULT_ROOT
    updated_dict = dict(updated)
    op = _build_operator_for_scopes(conn, eff_root, updated_dict, formatted_scopes)
    wa_dict = dict(wa_row) if wa_row else None
    return _format_user_row(
        updated_dict,
        formatted_scopes,
        wa_masked_number=wa_dict.get("masked_number") if wa_dict else None,
        wa_preferences=build_wa_preferences_payload(eff_root, company_id, op, wa_dict),
    )


def list_admin_entities(conn: Any, root: Path, company_id: str) -> list[dict[str, Any]]:
    profiles = load_entity_profiles(root, company_id)
    reg_rows = conn.execute(
        """
        SELECT entity_id, entity_name, sector, currency_code, fiscal_year_start_month,
               min_cash_floor_days, is_active, entity_level, parent_entity_id,
               reporting_scope, wa_aliases, erp_branch_code, updated_by, updated_at
        FROM entity_registry
        WHERE company_id = %s
        ORDER BY entity_id ASC
        """,
        (company_id,),
    ).fetchall()
    reg_map = {str(r["entity_id"]): dict(r) for r in reg_rows}

    merged: list[dict[str, Any]] = []
    for ent_id in sorted(set(profiles.keys()) | set(reg_map.keys())):
        prof = profiles.get(ent_id, {})
        reg = reg_map.get(ent_id, {})
        level = str(reg.get("entity_level") or get_entity_level(prof) or "unit")
        parent_id = reg.get("parent_entity_id") if reg.get("parent_entity_id") is not None else get_parent_entity_id(prof)
        rep_scope = str(reg.get("reporting_scope") or get_reporting_scope(prof) or "full_5_fat")
        wa_aliases = list(reg.get("wa_aliases") or prof.get("wa_aliases") or [])
        erp_code = reg.get("erp_branch_code") if reg.get("erp_branch_code") is not None else prof.get("erp_branch_code")
        merged.append(
            {
                "entity_id": ent_id,
                "company_id": company_id,
                "entity_name": str(reg.get("entity_name") or prof.get("entity_name") or ent_id),
                "sector": str(reg.get("sector") or prof.get("sector") or "other_sector"),
                "currency_code": str(reg.get("currency_code") or "IDR"),
                "min_cash_floor_days": int(
                    reg.get("min_cash_floor_days")
                    or (prof.get("healthy_margin_benchmarks") or {}).get("min_cash_runway_days")
                    or (prof.get("cash_guardrails") or {}).get("min_cash_floor_days")
                    or 14
                ),
                "entity_level": level,
                "parent_entity_id": str(parent_id) if parent_id else None,
                "reporting_scope": rep_scope,
                "wa_aliases": [str(a) for a in wa_aliases],
                "erp_branch_code": str(erp_code) if erp_code else None,
                "is_active": bool(reg.get("is_active", True)),
                "config_on_disk": ent_id in profiles,
                "updated_by": str(reg.get("updated_by") or "konfigurasi_awal"),
            }
        )
    children_counts: dict[str, int] = {}
    for item in merged:
        pid = item.get("parent_entity_id")
        if pid and item.get("entity_level") == "branch" and item.get("is_active", True):
            children_counts[pid] = children_counts.get(pid, 0) + 1
    for item in merged:
        cnt = children_counts.get(item["entity_id"], 0)
        item["children_count"] = cnt
        item["has_children"] = cnt > 0
    merged.sort(
        key=lambda x: (
            0 if x["entity_level"] == "unit" else 1,
            x["parent_entity_id"] or x["entity_id"],
            x["entity_id"],
        )
    )
    return merged


def _build_schema_valid_driver_profile(
    root: Path,
    *,
    company_id: str,
    entity_id: str,
    entity_name: str,
    sector: str,
    min_cash_floor_days: int,
    entity_level: str,
    parent_entity_id: str | None,
    reporting_scope: str,
    wa_aliases: list[str],
    erp_branch_code: str | None,
    actor: str,
) -> dict[str, Any]:
    tpl_path = root / "config" / "templates" / "unit_driver_profile.template.json"
    schema_sector = sector if sector in _ALLOWED_SCHEMA_SECTORS else "other_sector"
    if tpl_path.is_file():
        prof = json.loads(tpl_path.read_text(encoding="utf-8-sig"))
    else:
        prof = {
            "schema_version": "unit-driver-profile/1",
            "revenue_drivers": [
                {
                    "driver_id": "primary_volume",
                    "label": "Volume Penjualan Utama",
                    "unit_of_measure": "transaksi",
                    "driver_role": "volume",
                    "mapped_group_accounts": ["GRP-4100"],
                    "is_primary_ols_regressor": True,
                    "expected_elasticity_sign": "positive",
                }
            ],
            "cost_structure": {
                "fixed_cost_group_accounts": ["GRP-6100", "GRP-6200", "GRP-6300"],
                "variable_cost_group_accounts": ["GRP-5100", "GRP-5900"],
                "semi_variable_group_accounts": ["GRP-6400"],
                "variable_cost_ratio_min": 0.25,
                "variable_cost_ratio_max": 0.65,
            },
            "healthy_margin_benchmarks": {
                "gross_margin_min_pct": 30.0,
                "gross_margin_target_pct": 45.0,
                "net_margin_min_pct": 8.0,
                "net_margin_target_pct": 14.0,
                "min_cash_runway_days": int(min_cash_floor_days),
                "benchmark_note": "Acuan margin sehat entitas bisnis.",
            },
            "seasonality_profile": {
                "min_history_months_for_seasonal": 12,
                "seasonal_periods": 12,
                "preferred_seasonal_model": "holt_winters_additive",
                "short_history_fallback_method": "linear_trend",
                "peak_months": [4, 12],
            },
            "target_criteria_defaults": {
                "breakeven_enabled": True,
                "expansion_working_capital_buffer_days": 30,
                "cash_floor_multiplier_peak_daily_burn": 14,
                "max_debt_service_to_ebitda_ratio": 2.5,
            },
        }
    prof["company_id"] = company_id
    prof["entity_id"] = entity_id
    prof["entity_name"] = entity_name
    prof["sector"] = schema_sector
    prof["currency_code"] = "IDR"
    prof["entity_level"] = entity_level
    prof["parent_entity_id"] = parent_entity_id
    prof["reporting_scope"] = reporting_scope
    prof["wa_aliases"] = list(dict.fromkeys(a.strip().lower() for a in wa_aliases if str(a).strip()))
    prof["erp_branch_code"] = erp_branch_code
    prof.setdefault("healthy_margin_benchmarks", {})["min_cash_runway_days"] = int(min_cash_floor_days)
    prof["lifecycle"] = {
        "status": "approved",
        "version": "1.0.0",
        "approved_by": actor or "finance_director",
        "effective_from": "2026-01-01",
    }
    return prof


def upsert_admin_entity(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    entity_name: str,
    sector: str,
    min_cash_floor_days: int,
    is_active: bool,
    actor: str,
    entity_level: str = "unit",
    parent_entity_id: str | None = None,
    reporting_scope: str = "full_5_fat",
    wa_aliases: list[str] | None = None,
    erp_branch_code: str | None = None,
    write_disk_config: bool = True,
) -> dict[str, Any]:
    clean_id = entity_id.strip()
    clean_name = entity_name.strip()
    clean_sector = sector.strip()
    clean_level = str(entity_level or "unit").strip().lower()
    clean_parent = str(parent_entity_id).strip() if parent_entity_id else None
    clean_scope = str(reporting_scope or "full_5_fat").strip().lower()
    clean_aliases = list(dict.fromkeys(str(a).strip().lower() for a in (wa_aliases or []) if str(a).strip()))
    clean_erp_code = str(erp_branch_code).strip() if erp_branch_code and str(erp_branch_code).strip() else None

    if not IDENTIFIER_RE.fullmatch(clean_id):
        raise ValueError("Identitas entitas tidak sah.")
    if clean_level not in ("unit", "branch"):
        raise ValueError("Tingkat entitas harus bernilai unit atau branch.")
    if clean_scope not in ("full_5_fat", "pnl_cash_only"):
        raise ValueError("Cakupan laporan harus full_5_fat atau pnl_cash_only.")
    if find_pii_violations(clean_name) or find_pii_violations(clean_sector):
        raise ValueError("Nama entitas atau sektor tidak boleh mengandung PII.")

    existing_profiles = load_entity_profiles(root, company_id)
    if clean_level == "branch":
        if not clean_parent or clean_parent == clean_id:
            raise ValueError("Entitas cabang wajib menunjuk parent_entity_id unit induk yang berbeda.")
        reg_parent = conn.execute(
            "SELECT entity_level, company_id FROM entity_registry WHERE entity_id = %s",
            (clean_parent,),
        ).fetchone()
        disk_parent = existing_profiles.get(clean_parent)
        if not reg_parent and not disk_parent:
            raise ValueError(f"Unit induk {clean_parent} belum terdaftar pada perusahaan ini.")
        parent_company = str(reg_parent["company_id"]) if reg_parent else str(disk_parent["company_id"])
        parent_level = str(reg_parent["entity_level"]) if reg_parent else get_entity_level(disk_parent)
        if parent_company != company_id:
            raise ValueError("Unit induk cabang berada pada perusahaan lain.")
        if parent_level != "unit":
            raise ValueError("Induk cabang harus bertingkat unit bisnis (maksimal 3 tingkat hierarki).")
        # Anti-siklus: pastikan entitas ini tidak sedang menjadi induk bagi cabang lain.
        has_children = conn.execute(
            "SELECT 1 FROM entity_registry WHERE company_id = %s AND parent_entity_id = %s LIMIT 1",
            (company_id, clean_id),
        ).fetchone()
        if has_children:
            raise ValueError("Entitas yang sudah memiliki cabang anak tidak dapat diubah menjadi cabang.")
    else:
        if clean_parent:
            raise ValueError("Entitas tingkat unit tidak boleh memiliki parent_entity_id.")
        clean_parent = None

    driver_profile = _build_schema_valid_driver_profile(
        root,
        company_id=company_id,
        entity_id=clean_id,
        entity_name=clean_name,
        sector=clean_sector,
        min_cash_floor_days=int(min_cash_floor_days),
        entity_level=clean_level,
        parent_entity_id=clean_parent,
        reporting_scope=clean_scope,
        wa_aliases=clean_aliases,
        erp_branch_code=clean_erp_code,
        actor=actor,
    )

    if write_disk_config:
        ent_dir = root / "config" / "entities" / clean_id
        ent_dir.mkdir(parents=True, exist_ok=True)
        prof_path = ent_dir / "unit_driver_profile.json"
        if prof_path.is_file():
            existing_prof = json.loads(prof_path.read_text(encoding="utf-8-sig"))
            existing_prof["entity_name"] = clean_name
            existing_prof["sector"] = driver_profile["sector"]
            existing_prof["entity_level"] = clean_level
            existing_prof["parent_entity_id"] = clean_parent
            existing_prof["reporting_scope"] = clean_scope
            existing_prof["wa_aliases"] = clean_aliases
            existing_prof["erp_branch_code"] = clean_erp_code
            existing_prof.setdefault("healthy_margin_benchmarks", {})["min_cash_runway_days"] = int(min_cash_floor_days)
            driver_profile = existing_prof
        prof_path.write_text(json.dumps(driver_profile, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

        coa_path = ent_dir / "group_coa_map.json"
        if not coa_path.is_file():
            tpl_coa = root / "config" / "templates" / "group_coa_map.template.json"
            if tpl_coa.is_file():
                coa_data = json.loads(tpl_coa.read_text(encoding="utf-8-sig"))
                coa_data["company_id"] = company_id
                coa_data["entity_id"] = clean_id
                coa_data["lifecycle"] = {
                    "status": "approved",
                    "version": "1.0.0",
                    "approved_by": actor or "finance_director",
                    "effective_from": "2026-01-01",
                }
                coa_path.write_text(json.dumps(coa_data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

        # Pada konfigurasi produksi aktif, sinkronkan group_scope_entity_ids hanya untuk tingkat unit (bukan cabang).
        prod_rules_path = root / "config" / "group" / "intercompany_rules.json"
        if clean_level == "unit" and prod_rules_path.is_file():
            rules_doc = json.loads(prod_rules_path.read_text(encoding="utf-8-sig"))
            if rules_doc.get("company_id") == company_id:
                scope_ids = list(rules_doc.get("group_scope_entity_ids") or [])
                if clean_id not in scope_ids:
                    scope_ids.append(clean_id)
                    rules_doc["group_scope_entity_ids"] = scope_ids
                    prod_rules_path.write_text(
                        json.dumps(rules_doc, indent=2, ensure_ascii=False) + "\n",
                        encoding="utf-8",
                    )

    cfg_sha = hashlib.sha256(json.dumps(driver_profile, sort_keys=True).encode("utf-8")).hexdigest()
    if db_path.is_file():
        with duckdb.connect(str(db_path)) as dconn:
            ensure_duckdb_hierarchy_columns(dconn)
            exists = dconn.execute(
                "SELECT 1 FROM dim_entity WHERE entity_id = ?",
                (clean_id,),
            ).fetchone()
            if exists:
                dconn.execute(
                    """
                    UPDATE dim_entity
                    SET entity_name = ?, sector = ?, entity_level = ?, parent_entity_id = ?,
                        reporting_scope = ?, is_active = ?,
                        config_sha256 = ?, updated_at_utc = CURRENT_TIMESTAMP
                    WHERE entity_id = ?
                    """,
                    (
                        clean_name,
                        driver_profile["sector"],
                        clean_level,
                        clean_parent,
                        clean_scope,
                        bool(is_active),
                        cfg_sha,
                        clean_id,
                    ),
                )
            else:
                dconn.execute(
                    """
                    INSERT INTO dim_entity (
                        entity_id, company_id, entity_name, sector, entity_level, parent_entity_id,
                        reporting_scope, currency_code, fiscal_year_start_month, is_active,
                        config_version, config_sha256
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'IDR', 1, ?, '1.0.0', ?)
                    """,
                    (
                        clean_id,
                        company_id,
                        clean_name,
                        driver_profile["sector"],
                        clean_level,
                        clean_parent,
                        clean_scope,
                        bool(is_active),
                        cfg_sha,
                    ),
                )

    conn.execute(
        """
        INSERT INTO entity_registry (
            entity_id, company_id, entity_name, sector, currency_code,
            fiscal_year_start_month, min_cash_floor_days, driver_profile_json,
            entity_level, parent_entity_id, reporting_scope, wa_aliases, erp_branch_code,
            is_active, updated_by, updated_at
        )
        VALUES (%s, %s, %s, %s, 'IDR', 1, %s, %s::jsonb, %s, %s, %s, %s, %s, %s, %s, NOW())
        ON CONFLICT (entity_id) DO UPDATE SET
            entity_name = excluded.entity_name,
            sector = excluded.sector,
            min_cash_floor_days = excluded.min_cash_floor_days,
            driver_profile_json = excluded.driver_profile_json,
            entity_level = excluded.entity_level,
            parent_entity_id = excluded.parent_entity_id,
            reporting_scope = excluded.reporting_scope,
            wa_aliases = excluded.wa_aliases,
            erp_branch_code = excluded.erp_branch_code,
            is_active = excluded.is_active,
            updated_by = excluded.updated_by,
            updated_at = NOW()
        """,
        (
            clean_id,
            company_id,
            clean_name,
            clean_sector,
            int(min_cash_floor_days),
            json.dumps(driver_profile, ensure_ascii=False),
            clean_level,
            clean_parent,
            clean_scope,
            clean_aliases,
            clean_erp_code,
            bool(is_active),
            actor,
        ),
    )

    from web.backend.services.financial_reports import invalidate_report_cache

    invalidate_report_cache()

    return {
        "entity_id": clean_id,
        "company_id": company_id,
        "entity_name": clean_name,
        "sector": clean_sector,
        "currency_code": "IDR",
        "min_cash_floor_days": int(min_cash_floor_days),
        "entity_level": clean_level,
        "parent_entity_id": clean_parent,
        "reporting_scope": clean_scope,
        "wa_aliases": clean_aliases,
        "erp_branch_code": clean_erp_code,
        "is_active": bool(is_active),
        "config_on_disk": write_disk_config,
        "updated_by": actor,
    }
