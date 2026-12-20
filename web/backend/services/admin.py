"""Layanan Admin Web: manajemen operator, RBAC 5 tingkat per unit, dan profil entitas bisnis."""

from __future__ import annotations

import hashlib
import json
import shutil
import uuid
from pathlib import Path
from typing import Any

import duckdb

from engine import ensure_duckdb_hierarchy_columns
from engine.pii_guard import find_pii_violations
from web.backend.services.admin_audit import record_admin_audit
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
from web.backend.services.duckdb_sync_worker import (
    duckdb_read_guard,
    run_serialized_duckdb_write,
)


class AdminConflictError(ValueError):
    """Konflik aturan bisnis Admin yang dipetakan ke HTTP 409."""


class AdminDemoAccountError(ValueError):
    """Mutasi akun demo sistem yang dipetakan ke HTTP 400."""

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


def _iso_or_none(val: Any) -> str | None:
    if val is None:
        return None
    return val.isoformat() if hasattr(val, "isoformat") else str(val)


def _format_user_row(
    row: dict[str, Any],
    scopes: list[dict[str, Any]],
    *,
    wa_masked_number: str | None = None,
    wa_preferences: dict[str, Any] | None = None,
    has_audit_history: bool = False,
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
        "has_audit_history": bool(has_audit_history),
        "archived_at": _iso_or_none(row.get("archived_at")),
        "archived_by": str(row["archived_by"]) if row.get("archived_by") else None,
        "scopes": scopes,
        "created_at": _iso_or_none(row["created_at"]) or "",
    }
    if wa_preferences is not None:
        out["wa_preferences"] = wa_preferences
    return out


def _batch_user_audit_history(conn: Any, company_id: str, users: list[dict[str, Any]]) -> set[str]:
    if not users:
        return set()
    usernames = [str(u["username"]) for u in users]
    user_ids = [str(u["id"]) for u in users]
    uname_to_id = {str(u["username"]): str(u["id"]) for u in users}
    found_ids: set[str] = set()

    queries: list[tuple[str, tuple[Any, ...], str]] = [
        ("SELECT DISTINCT published_by AS ref FROM publications WHERE company_id = %s AND published_by = ANY(%s)", (company_id, usernames), "uname"),
        ("SELECT DISTINCT proposer AS ref FROM approved_corrections WHERE company_id = %s AND proposer = ANY(%s)", (company_id, usernames), "uname"),
        ("SELECT DISTINCT approver AS ref FROM approved_corrections WHERE company_id = %s AND approver = ANY(%s)", (company_id, usernames), "uname"),
        ("SELECT DISTINCT updated_by AS ref FROM workspace_drafts WHERE company_id = %s AND updated_by = ANY(%s)", (company_id, usernames), "uname"),
        ("SELECT DISTINCT proposer_user_id AS ref FROM workspace_drafts WHERE company_id = %s AND proposer_user_id = ANY(%s)", (company_id, user_ids), "uid"),
        ("SELECT DISTINCT actor AS ref FROM verification_runs WHERE company_id = %s AND actor = ANY(%s)", (company_id, usernames), "uname"),
        ("SELECT DISTINCT committed_by AS ref FROM planning_versions WHERE company_id = %s AND committed_by = ANY(%s)", (company_id, usernames), "uname"),
        ("SELECT DISTINCT actor_user_id AS ref FROM admin_audit_logs WHERE company_id = %s AND actor_user_id = ANY(%s)", (company_id, user_ids), "uid"),
        ("SELECT DISTINCT actor_username AS ref FROM admin_audit_logs WHERE company_id = %s AND actor_username = ANY(%s)", (company_id, usernames), "uname"),
    ]
    for sql, params, mode in queries:
        for row in conn.execute(sql, params).fetchall():
            ref = str(row["ref"]) if row.get("ref") else ""
            if not ref:
                continue
            if mode == "uid":
                found_ids.add(ref)
            elif ref in uname_to_id:
                found_ids.add(uname_to_id[ref])
    return found_ids


def _user_has_audit_history(conn: Any, company_id: str, user_id: str, username: str) -> bool:
    return user_id in _batch_user_audit_history(conn, company_id, [{"id": user_id, "username": username}])


def _is_group_admin_scopes(company_id: str, scopes: list[tuple[str, bool, list[str]]] | list[dict[str, Any]]) -> bool:
    for item in scopes:
        if isinstance(item, tuple):
            ent, is_group, perms = item
        else:
            ent = str(item.get("entity_id") or "")
            is_group = bool(item.get("is_group_scope", False))
            perms = list(item.get("permissions") or [])
        if is_group and ent in (company_id, "*") and "approve" in perms and "publish" in perms:
            return True
    return False


def _count_other_active_group_admins(conn: Any, company_id: str, exclude_user_id: str) -> int:
    row = conn.execute(
        """
        SELECT COUNT(DISTINCT u.id) AS cnt
        FROM app_users u
        JOIN user_scopes s ON s.user_id = u.id
        WHERE u.company_id = %s
          AND u.id <> %s
          AND u.is_active = TRUE
          AND u.is_demo = FALSE
          AND s.is_group_scope = TRUE
          AND s.entity_id IN (%s, '*')
          AND 'approve' = ANY(s.permissions)
          AND 'publish' = ANY(s.permissions)
        """,
        (company_id, exclude_user_id, company_id),
    ).fetchone()
    return int(row["cnt"]) if row else 0


def list_admin_users(
    conn: Any,
    company_id: str,
    *,
    root: Path | None = None,
    q: str | None = None,
    status: str = "all",
    entity_id: str | None = None,
) -> list[dict[str, Any]]:
    eff_root = root or _DEFAULT_ROOT
    entity_parents = _load_entity_parents_map(conn, company_id, eff_root)
    users = conn.execute(
        """
        SELECT u.id, u.username, u.full_name, u.company_id, u.is_active, u.is_demo,
               u.archived_at, u.archived_by, u.created_at,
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
    user_dicts = [dict(u) for u in users]
    audited_ids = _batch_user_audit_history(conn, company_id, user_dicts)
    needle = (q or "").strip().lower()
    norm_status = (status or "all").strip().lower()
    ent_filter = (entity_id or "").strip()

    out: list[dict[str, Any]] = []
    for u_dict in user_dicts:
        if norm_status == "active" and not bool(u_dict["is_active"]):
            continue
        if norm_status == "inactive" and bool(u_dict["is_active"]):
            continue
        if needle:
            haystack = f"{u_dict['username']} {u_dict['full_name']}".lower()
            if needle not in haystack:
                continue
        u_scopes = by_user.get(str(u_dict["id"]), [])
        if ent_filter and ent_filter != "all":
            has_ent = any(s["entity_id"] in (ent_filter, "*") for s in u_scopes)
            if not has_ent:
                continue
        op = _build_operator_for_scopes(conn, eff_root, u_dict, u_scopes, entity_parents=entity_parents)
        wa_row = u_dict if u_dict.get("wa_masked_number") else None
        wa_prefs = build_wa_preferences_payload(eff_root, company_id, op, wa_row)
        out.append(
            _format_user_row(
                u_dict,
                u_scopes,
                wa_masked_number=u_dict.get("wa_masked_number"),
                wa_preferences=wa_prefs,
                has_audit_history=str(u_dict["id"]) in audited_ids,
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
        raise AdminDemoAccountError("Akun demo sistem tidak dapat ditautkan ke nomor WhatsApp.")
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
    actor_user_id: str | None = None,
    actor_username: str = "admin",
) -> dict[str, Any]:
    clean_user = username.strip()
    clean_name = full_name.strip()
    if find_pii_violations(clean_name):
        raise ValueError("Nama lengkap tidak boleh mengandung data pribadi sensitif (PII).")
    dup = conn.execute("SELECT id FROM app_users WHERE username = %s", (clean_user,)).fetchone()
    if dup:
        raise AdminConflictError("Nama pengguna sudah terdaftar.")
    validated_scopes = _validate_scopes(company_id, scopes)

    user_id = f"usr_{uuid.uuid4().hex[:16]}"
    pw_hash = hash_password(password)
    row = conn.execute(
        """
        INSERT INTO app_users (id, username, full_name, company_id, password_hash, is_active, is_demo)
        VALUES (%s, %s, %s, %s, %s, TRUE, FALSE)
        RETURNING id, username, full_name, company_id, is_active, is_demo, archived_at, archived_by, created_at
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
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor_username,
        resource_type="user",
        resource_id=user_id,
        action="create",
        summary=f"Menambahkan operator {clean_user} dengan {len(validated_scopes)} cakupan akses.",
        metadata={"username": clean_user, "scope_count": len(validated_scopes)},
    )
    eff_root = root or _DEFAULT_ROOT
    formatted_scopes = [{"entity_id": e, "is_group_scope": g, "permissions": p} for e, g, p in validated_scopes]
    op = _build_operator_for_scopes(conn, eff_root, dict(row), formatted_scopes)
    return _format_user_row(
        dict(row),
        formatted_scopes,
        wa_preferences=build_wa_preferences_payload(eff_root, company_id, op, None),
        has_audit_history=False,
    )


def update_admin_user(
    conn: Any,
    *,
    company_id: str,
    user_id: str,
    actor_user_id: str,
    actor_username: str = "admin",
    full_name: str | None = None,
    password: str | None = None,
    is_active: bool | None = None,
    scopes: list[dict[str, Any]] | None = None,
    root: Path | None = None,
) -> dict[str, Any]:
    existing = conn.execute(
        """
        SELECT id, username, full_name, company_id, is_active, is_demo, archived_at, archived_by, created_at
        FROM app_users
        WHERE id = %s AND company_id = %s
        """,
        (user_id, company_id),
    ).fetchone()
    if not existing:
        raise KeyError("Operator tidak ditemukan pada perusahaan ini.")
    if bool(existing["is_demo"]):
        raise AdminDemoAccountError("Akun demo sistem tidak dapat diubah melalui halaman Admin.")
    if is_active is False and user_id == actor_user_id:
        raise AdminConflictError("Anda tidak dapat menonaktifkan akun Anda sendiri.")

    prev_scope_rows = conn.execute(
        """
        SELECT entity_id, is_group_scope, permissions
        FROM user_scopes
        WHERE user_id = %s
        """,
        (user_id,),
    ).fetchall()
    was_group_admin = bool(existing["is_active"]) and _is_group_admin_scopes(company_id, [dict(r) for r in prev_scope_rows])

    validated_scopes: list[tuple[str, bool, list[str]]] | None = None
    if scopes is not None:
        validated_scopes = _validate_scopes(company_id, scopes)
        if user_id == actor_user_id and not _is_group_admin_scopes(company_id, validated_scopes):
            raise AdminConflictError(
                "Anda tidak dapat mencabut izin persetujuan atau penerbitan grup pada akun Admin Anda sendiri."
            )

    next_active = bool(is_active) if is_active is not None else bool(existing["is_active"])
    will_be_group_admin = next_active and (
        _is_group_admin_scopes(company_id, validated_scopes)
        if validated_scopes is not None
        else _is_group_admin_scopes(company_id, [dict(r) for r in prev_scope_rows])
    )
    if was_group_admin and not will_be_group_admin and _count_other_active_group_admins(conn, company_id, user_id) == 0:
        raise AdminConflictError(
            "Tidak dapat menonaktifkan atau mencabut hak Admin terakhir yang aktif pada perusahaan ini."
        )

    next_name = full_name.strip() if full_name is not None else str(existing["full_name"])
    if find_pii_violations(next_name):
        raise ValueError("Nama lengkap tidak boleh mengandung data pribadi sensitif (PII).")

    status_changed = bool(existing["is_active"]) != next_active
    if status_changed and not next_active:
        archive_sql = "archived_at = NOW(), archived_by = %s,"
        archive_params: tuple[Any, ...] = (actor_username,)
    elif status_changed and next_active:
        archive_sql = "archived_at = NULL, archived_by = NULL,"
        archive_params = ()
    else:
        archive_sql = ""
        archive_params = ()

    if password:
        pw_hash = hash_password(password)
        updated = conn.execute(
            f"""
            UPDATE app_users
            SET full_name = %s, password_hash = %s, is_active = %s, {archive_sql} updated_at = NOW()
            WHERE id = %s
            RETURNING id, username, full_name, company_id, is_active, is_demo, archived_at, archived_by, created_at
            """,
            (next_name, pw_hash, next_active, *archive_params, user_id),
        ).fetchone()
    else:
        updated = conn.execute(
            f"""
            UPDATE app_users
            SET full_name = %s, is_active = %s, {archive_sql} updated_at = NOW()
            WHERE id = %s
            RETURNING id, username, full_name, company_id, is_active, is_demo, archived_at, archived_by, created_at
            """,
            (next_name, next_active, *archive_params, user_id),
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

    action = "deactivate" if (status_changed and not next_active) else ("reactivate" if status_changed else "update")
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor_username,
        resource_type="user",
        resource_id=user_id,
        action=action,
        summary=f"Memperbarui operator {existing['username']} ({action}).",
        metadata={
            "username": str(existing["username"]),
            "is_active": next_active,
            "password_reset": bool(password),
            "scopes_updated": validated_scopes is not None,
        },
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
        has_audit_history=_user_has_audit_history(conn, company_id, user_id, str(updated_dict["username"])),
    )


def delete_admin_user(
    conn: Any,
    *,
    company_id: str,
    user_id: str,
    actor_user_id: str,
    actor_username: str,
) -> dict[str, Any]:
    existing = conn.execute(
        """
        SELECT id, username, is_active, is_demo
        FROM app_users
        WHERE id = %s AND company_id = %s
        """,
        (user_id, company_id),
    ).fetchone()
    if not existing:
        raise KeyError("Operator tidak ditemukan pada perusahaan ini.")
    if bool(existing["is_demo"]):
        raise AdminDemoAccountError("Akun demo sistem tidak dapat dihapus melalui halaman Admin.")
    if user_id == actor_user_id:
        raise AdminConflictError("Anda tidak dapat menghapus akun Anda sendiri.")

    prev_scope_rows = conn.execute(
        "SELECT entity_id, is_group_scope, permissions FROM user_scopes WHERE user_id = %s",
        (user_id,),
    ).fetchall()
    if (
        bool(existing["is_active"])
        and _is_group_admin_scopes(company_id, [dict(r) for r in prev_scope_rows])
        and _count_other_active_group_admins(conn, company_id, user_id) == 0
    ):
        raise AdminConflictError("Tidak dapat menghapus Admin terakhir yang aktif pada perusahaan ini.")

    if _user_has_audit_history(conn, company_id, user_id, str(existing["username"])):
        raise AdminConflictError(
            "Operator memiliki riwayat audit atau transaksi sehingga tidak dapat dihapus. Gunakan opsi Nonaktifkan."
        )

    username = str(existing["username"])
    conn.execute("DELETE FROM app_users WHERE id = %s AND company_id = %s", (user_id, company_id))
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor_username,
        resource_type="user",
        resource_id=user_id,
        action="delete",
        summary=f"Menghapus permanen operator {username} tanpa riwayat audit.",
        metadata={"username": username},
    )
    return {"deleted": True, "user_id": user_id, "username": username}


def _batch_entity_financial_data(
    conn: Any,
    db_path: Path,
    company_id: str,
    entity_ids: list[str],
) -> set[str]:
    if not entity_ids:
        return set()
    has_data: set[str] = set()
    pg_tables = (
        "workspace_drafts",
        "approved_corrections",
        "verification_runs",
        "publications",
        "planning_scenarios",
        "planning_versions",
        "actuals_import_batches",
        "monitoring_invoice_drafts",
        "monitoring_ar_invoices",
        "bank_statement_lines",
        "journal_entry_lines",
        "close_checklist_items",
    )
    for table in pg_tables:
        rows = conn.execute(
            f"SELECT DISTINCT entity_id FROM {table} WHERE company_id = %s AND entity_id = ANY(%s)",
            (company_id, entity_ids),
        ).fetchall()
        for r in rows:
            if r.get("entity_id"):
                has_data.add(str(r["entity_id"]))

    if db_path.is_file():
        remaining = [e for e in entity_ids if e not in has_data]
        if remaining:
            placeholders = ", ".join("?" for _ in remaining)
            with duckdb_read_guard(db_path), duckdb.connect(str(db_path), read_only=True) as dconn:
                col_rows = dconn.execute(
                    """
                    SELECT table_name,
                           SUM(CASE WHEN column_name = 'company_id' THEN 1 ELSE 0 END) AS has_company
                    FROM information_schema.columns
                    WHERE table_schema = 'main'
                      AND table_name LIKE 'fact_%'
                      AND column_name IN ('entity_id', 'company_id')
                    GROUP BY table_name
                    HAVING SUM(CASE WHEN column_name = 'entity_id' THEN 1 ELSE 0 END) > 0
                    """
                ).fetchall()
                for tbl_name, has_company in col_rows:
                    if int(has_company or 0) > 0:
                        found = dconn.execute(
                            f'SELECT DISTINCT entity_id FROM "{tbl_name}" WHERE company_id = ? AND entity_id IN ({placeholders})',
                            [company_id, *remaining],
                        ).fetchall()
                    else:
                        found = dconn.execute(
                            f'SELECT DISTINCT entity_id FROM "{tbl_name}" WHERE entity_id IN ({placeholders})',
                            list(remaining),
                        ).fetchall()
                    for frow in found:
                        if frow and frow[0]:
                            has_data.add(str(frow[0]))
    return has_data


def _sync_dim_entity_serialized(
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    entity_name: str,
    sector: str,
    entity_level: str,
    parent_entity_id: str | None,
    reporting_scope: str,
    is_active: bool,
    config_sha256: str,
) -> None:
    if not db_path.is_file():
        return

    def _writer(dconn: duckdb.DuckDBPyConnection) -> None:
        ensure_duckdb_hierarchy_columns(dconn)
        exists = dconn.execute(
            "SELECT 1 FROM dim_entity WHERE entity_id = ?",
            (entity_id,),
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
                    entity_name,
                    sector,
                    entity_level,
                    parent_entity_id,
                    reporting_scope,
                    bool(is_active),
                    config_sha256,
                    entity_id,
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
                    entity_id,
                    company_id,
                    entity_name,
                    sector,
                    entity_level,
                    parent_entity_id,
                    reporting_scope,
                    bool(is_active),
                    config_sha256,
                ),
            )

    run_serialized_duckdb_write(db_path, _writer, label=f"admin_entity_sync:{entity_id}")


def _delete_dim_entity_serialized(db_path: Path, entity_id: str) -> None:
    if not db_path.is_file():
        return

    def _writer(dconn: duckdb.DuckDBPyConnection) -> None:
        dconn.execute("DELETE FROM dim_entity WHERE entity_id = ?", (entity_id,))

    run_serialized_duckdb_write(db_path, _writer, label=f"admin_entity_delete:{entity_id}")


def _sync_group_scope_entity_ids(
    root: Path,
    *,
    company_id: str,
    entity_id: str,
    include_in_group: bool,
) -> None:
    prod_rules_path = root / "config" / "group" / "intercompany_rules.json"
    if not prod_rules_path.is_file():
        return
    rules_doc = json.loads(prod_rules_path.read_text(encoding="utf-8-sig"))
    if rules_doc.get("company_id") != company_id:
        return
    scope_ids = list(rules_doc.get("group_scope_entity_ids") or [])
    changed = False
    if include_in_group and entity_id not in scope_ids:
        scope_ids.append(entity_id)
        changed = True
    elif not include_in_group and entity_id in scope_ids:
        scope_ids = [eid for eid in scope_ids if eid != entity_id]
        changed = True
    if changed:
        rules_doc["group_scope_entity_ids"] = scope_ids
        prod_rules_path.write_text(
            json.dumps(rules_doc, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )


def list_admin_entities(
    conn: Any,
    root: Path,
    company_id: str,
    *,
    db_path: Path | None = None,
    q: str | None = None,
    level: str = "all",
    status: str = "all",
) -> list[dict[str, Any]]:
    profiles = load_entity_profiles(root, company_id)
    reg_rows = conn.execute(
        """
        SELECT entity_id, entity_name, sector, currency_code, fiscal_year_start_month,
               min_cash_floor_days, is_active, entity_level, parent_entity_id,
               reporting_scope, wa_aliases, erp_branch_code, archived_at, archived_by,
               updated_by, updated_at
        FROM entity_registry
        WHERE company_id = %s
        ORDER BY entity_id ASC
        """,
        (company_id,),
    ).fetchall()
    reg_map = {str(r["entity_id"]): dict(r) for r in reg_rows}
    all_ids = sorted(set(profiles.keys()) | set(reg_map.keys()))
    eff_db = db_path if db_path is not None else (root / "db" / "verifat_history.duckdb")
    data_ids = _batch_entity_financial_data(conn, eff_db, company_id, all_ids)

    merged: list[dict[str, Any]] = []
    for ent_id in all_ids:
        prof = profiles.get(ent_id, {})
        reg = reg_map.get(ent_id, {})
        ent_level = str(reg.get("entity_level") or get_entity_level(prof) or "unit")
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
                "entity_level": ent_level,
                "parent_entity_id": str(parent_id) if parent_id else None,
                "reporting_scope": rep_scope,
                "wa_aliases": [str(a) for a in wa_aliases],
                "erp_branch_code": str(erp_code) if erp_code else None,
                "is_active": bool(reg.get("is_active", True)),
                "config_on_disk": ent_id in profiles,
                "has_financial_data": ent_id in data_ids,
                "archived_at": _iso_or_none(reg.get("archived_at")),
                "archived_by": str(reg["archived_by"]) if reg.get("archived_by") else None,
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

    needle = (q or "").strip().lower()
    norm_level = (level or "all").strip().lower()
    norm_status = (status or "all").strip().lower()
    filtered = [
        item
        for item in merged
        if (norm_level == "all" or item["entity_level"] == norm_level)
        and (
            norm_status == "all"
            or (norm_status == "active" and item["is_active"])
            or (norm_status in ("archived", "inactive") and not item["is_active"])
        )
        and (
            not needle
            or needle in f"{item['entity_id']} {item['entity_name']} {item['sector']}".lower()
        )
    ]
    filtered.sort(
        key=lambda x: (
            0 if x["entity_level"] == "unit" else 1,
            x["parent_entity_id"] or x["entity_id"],
            x["entity_id"],
        )
    )
    return filtered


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
            raise AdminConflictError("Entitas yang sudah memiliki cabang anak tidak dapat diubah menjadi cabang.")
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

        # Pada konfigurasi produksi aktif, sinkronkan group_scope_entity_ids hanya untuk tingkat unit aktif.
        _sync_group_scope_entity_ids(
            root,
            company_id=company_id,
            entity_id=clean_id,
            include_in_group=(clean_level == "unit" and bool(is_active)),
        )

    cfg_sha = hashlib.sha256(json.dumps(driver_profile, sort_keys=True).encode("utf-8")).hexdigest()
    _sync_dim_entity_serialized(
        db_path,
        company_id=company_id,
        entity_id=clean_id,
        entity_name=clean_name,
        sector=driver_profile["sector"],
        entity_level=clean_level,
        parent_entity_id=clean_parent,
        reporting_scope=clean_scope,
        is_active=bool(is_active),
        config_sha256=cfg_sha,
    )

    conn.execute(
        """
        INSERT INTO entity_registry (
            entity_id, company_id, entity_name, sector, currency_code,
            fiscal_year_start_month, min_cash_floor_days, driver_profile_json,
            entity_level, parent_entity_id, reporting_scope, wa_aliases, erp_branch_code,
            is_active, archived_at, archived_by, updated_by, updated_at
        )
        VALUES (
            %s, %s, %s, %s, 'IDR', 1, %s, %s::jsonb, %s, %s, %s, %s, %s, %s,
            CASE WHEN %s THEN NULL ELSE NOW() END,
            CASE WHEN %s THEN NULL ELSE %s END,
            %s, NOW()
        )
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
            archived_at = CASE WHEN excluded.is_active THEN NULL ELSE COALESCE(entity_registry.archived_at, NOW()) END,
            archived_by = CASE WHEN excluded.is_active THEN NULL ELSE COALESCE(entity_registry.archived_by, excluded.updated_by) END,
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
            bool(is_active),
            bool(is_active),
            actor,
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


def create_admin_entity(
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
    actor_user_id: str | None = None,
    entity_level: str = "unit",
    parent_entity_id: str | None = None,
    reporting_scope: str = "full_5_fat",
    wa_aliases: list[str] | None = None,
    erp_branch_code: str | None = None,
    write_disk_config: bool = True,
) -> dict[str, Any]:
    clean_id = entity_id.strip()
    clean_sector = sector.strip()
    if clean_sector not in _ALLOWED_SCHEMA_SECTORS:
        raise ValueError(f"Sektor entitas tidak sah: {clean_sector}.")
    exists_pg = conn.execute(
        "SELECT 1 FROM entity_registry WHERE entity_id = %s LIMIT 1",
        (clean_id,),
    ).fetchone()
    profiles = load_entity_profiles(root, company_id)
    if exists_pg or clean_id in profiles:
        raise AdminConflictError(f"Entitas dengan kode {clean_id} sudah terdaftar. Gunakan Ubah Entitas.")

    entity = upsert_admin_entity(
        conn,
        root,
        db_path,
        company_id=company_id,
        entity_id=clean_id,
        entity_name=entity_name,
        sector=clean_sector,
        min_cash_floor_days=min_cash_floor_days,
        is_active=is_active,
        actor=actor,
        entity_level=entity_level,
        parent_entity_id=parent_entity_id,
        reporting_scope=reporting_scope,
        wa_aliases=wa_aliases,
        erp_branch_code=erp_branch_code,
        write_disk_config=write_disk_config,
    )
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="entity",
        resource_id=clean_id,
        action="create",
        summary=f"Menambahkan entitas {entity['entity_name']} ({entity['entity_level']}).",
        metadata={"sector": clean_sector, "entity_level": entity["entity_level"]},
    )
    entity["has_financial_data"] = False
    entity["children_count"] = 0
    entity["has_children"] = False
    entity["archived_at"] = None
    entity["archived_by"] = None
    return entity


def update_admin_entity(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    changes: dict[str, Any],
    actor: str,
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    clean_id = entity_id.strip()
    existing_list = list_admin_entities(conn, root, company_id, db_path=db_path)
    current = next((e for e in existing_list if e["entity_id"] == clean_id), None)
    if current is None:
        raise KeyError("Entitas tidak ditemukan pada perusahaan ini.")

    next_name = str(changes["entity_name"]).strip() if changes.get("entity_name") is not None else current["entity_name"]
    next_sector = str(changes["sector"]).strip() if changes.get("sector") is not None else current["sector"]
    if next_sector not in _ALLOWED_SCHEMA_SECTORS:
        raise ValueError(f"Sektor entitas tidak sah: {next_sector}.")
    next_floor = (
        int(changes["min_cash_floor_days"])
        if changes.get("min_cash_floor_days") is not None
        else int(current["min_cash_floor_days"])
    )
    next_level = (
        str(changes["entity_level"]).strip().lower()
        if changes.get("entity_level") is not None
        else current["entity_level"]
    )
    next_parent = (
        (str(changes["parent_entity_id"]).strip() if changes.get("parent_entity_id") else None)
        if "parent_entity_id" in changes
        else current["parent_entity_id"]
    )
    if next_level == "unit":
        next_parent = None
    next_scope = (
        str(changes["reporting_scope"]).strip().lower()
        if changes.get("reporting_scope") is not None
        else current["reporting_scope"]
    )
    next_aliases = (
        list(changes["wa_aliases"])
        if changes.get("wa_aliases") is not None
        else list(current["wa_aliases"])
    )
    next_erp = (
        changes["erp_branch_code"]
        if "erp_branch_code" in changes
        else current["erp_branch_code"]
    )
    next_active = (
        bool(changes["is_active"])
        if changes.get("is_active") is not None
        else bool(current["is_active"])
    )

    if current["is_active"] and not next_active:
        active_children = [
            e for e in existing_list
            if e.get("parent_entity_id") == clean_id and e.get("is_active")
        ]
        if active_children:
            raise AdminConflictError(
                "Unit tidak dapat diarsipkan karena masih memiliki cabang aktif. Arsipkan cabang terlebih dahulu."
            )

    if current["entity_level"] == "unit" and next_level == "branch":
        any_children = [e for e in existing_list if e.get("parent_entity_id") == clean_id]
        if any_children:
            raise AdminConflictError("Unit yang memiliki cabang tidak dapat diubah menjadi cabang.")

    updated = upsert_admin_entity(
        conn,
        root,
        db_path,
        company_id=company_id,
        entity_id=clean_id,
        entity_name=next_name,
        sector=next_sector,
        min_cash_floor_days=next_floor,
        is_active=next_active,
        actor=actor,
        entity_level=next_level,
        parent_entity_id=next_parent,
        reporting_scope=next_scope,
        wa_aliases=next_aliases,
        erp_branch_code=next_erp,
        write_disk_config=bool(current.get("config_on_disk", True)),
    )
    status_changed = bool(current["is_active"]) != next_active
    action = "deactivate" if (status_changed and not next_active) else ("reactivate" if status_changed else "update")
    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="entity",
        resource_id=clean_id,
        action=action,
        summary=f"Memperbarui entitas {updated['entity_name']} ({action}).",
        metadata={"is_active": next_active, "entity_level": next_level, "sector": next_sector},
    )
    refreshed = next(
        (e for e in list_admin_entities(conn, root, company_id, db_path=db_path) if e["entity_id"] == clean_id),
        updated,
    )
    return refreshed


def delete_admin_entity(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    actor: str,
    actor_user_id: str | None = None,
) -> dict[str, Any]:
    clean_id = entity_id.strip()
    existing_list = list_admin_entities(conn, root, company_id, db_path=db_path)
    current = next((e for e in existing_list if e["entity_id"] == clean_id), None)
    if current is None:
        raise KeyError("Entitas tidak ditemukan pada perusahaan ini.")

    children = [e for e in existing_list if e.get("parent_entity_id") == clean_id]
    if children:
        raise AdminConflictError("Unit masih memiliki cabang sehingga tidak dapat dihapus. Arsipkan unit terlebih dahulu.")

    if current.get("has_financial_data"):
        raise AdminConflictError(
            "Entitas sudah memiliki data transaksi atau laporan sehingga tidak dapat dihapus. Gunakan opsi Arsipkan."
        )

    conn.execute("DELETE FROM user_scopes WHERE company_id = %s AND entity_id = %s", (company_id, clean_id))
    conn.execute("DELETE FROM entity_registry WHERE company_id = %s AND entity_id = %s", (company_id, clean_id))
    _delete_dim_entity_serialized(db_path, clean_id)
    _sync_group_scope_entity_ids(root, company_id=company_id, entity_id=clean_id, include_in_group=False)

    entities_root = (root / "config" / "entities").resolve()
    target_dir = (entities_root / clean_id).resolve()
    if target_dir != entities_root and entities_root in target_dir.parents and target_dir.is_dir():
        shutil.rmtree(target_dir)

    from web.backend.services.financial_reports import invalidate_report_cache

    invalidate_report_cache()

    record_admin_audit(
        conn,
        company_id=company_id,
        actor_user_id=actor_user_id,
        actor_username=actor,
        resource_type="entity",
        resource_id=clean_id,
        action="delete",
        summary=f"Menghapus permanen entitas {current['entity_name']} tanpa data keuangan.",
        metadata={"entity_level": current["entity_level"]},
    )
    return {"deleted": True, "entity_id": clean_id, "entity_name": current["entity_name"]}
