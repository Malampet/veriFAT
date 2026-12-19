"""Autentikasi operator, hashing sandi scrypt, manajemen sesi, dan RBAC berbasis PostgreSQL."""

from __future__ import annotations

import argparse
import hashlib
import hmac
import logging
import secrets
import sys
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from getpass import getpass
from pathlib import Path
from typing import Any

import duckdb

from web.backend.db import apply_migrations, get_dsn, transaction
from web.backend.services.common import (
    ALL_PERMISSIONS,
    IDENTIFIER_RE,
    get_entity_level,
    get_parent_entity_id,
    get_reporting_scope,
    is_demo_mode_enabled,
    list_child_entities,
    load_entity_profiles,
    load_group_rules,
    resolve_active_company_id,
)

DEFAULT_ROOT = Path(__file__).resolve().parents[3]

SCRYPT_N = 16384
SCRYPT_R = 8
SCRYPT_P = 1
SCRYPT_DKLEN = 32
DEFAULT_SESSION_HOURS = 12


@dataclass(frozen=True)
class OperatorScope:
    company_id: str
    entity_id: str
    is_group_scope: bool
    permissions: frozenset[str]


@dataclass(frozen=True)
class Operator:
    user_id: str
    username: str
    full_name: str
    company_id: str
    scopes: tuple[OperatorScope, ...]
    is_demo: bool = False
    entity_parents: tuple[tuple[str, str], ...] = ()

    @property
    def is_admin(self) -> bool:
        if self.is_demo:
            return False
        return self.has_permission(self.company_id, self.company_id, "approve") and self.has_permission(
            self.company_id, self.company_id, "publish"
        )

    @property
    def all_permissions(self) -> list[str]:
        merged = {perm for scope in self.scopes for perm in scope.permissions}
        return [p for p in ALL_PERMISSIONS if p in merged]

    def parent_of(self, entity_id: str) -> str | None:
        for child_id, parent_id in self.entity_parents:
            if child_id == entity_id:
                return parent_id
        return None

    def permissions_for(self, company_id: str, entity_id: str) -> frozenset[str]:
        if company_id != self.company_id:
            return frozenset()
        is_group = entity_id == company_id
        parent_id = None if is_group else self.parent_of(entity_id)
        granted: set[str] = set()
        for scope in self.scopes:
            if scope.company_id != company_id:
                continue
            if is_group:
                if scope.is_group_scope and scope.entity_id in (company_id, "*"):
                    granted.update(scope.permissions)
            elif not scope.is_group_scope and (
                scope.entity_id in (entity_id, "*") or (parent_id and scope.entity_id == parent_id)
            ):
                # Pewarisan hanya mengalir ke bawah: izin Unit berlaku pada seluruh Cabang anaknya.
                granted.update(scope.permissions)
        return frozenset(granted)

    def has_permission(self, company_id: str, entity_id: str, permission: str) -> bool:
        return permission in self.permissions_for(company_id, entity_id)


def hash_password(password: str, *, salt: bytes | None = None) -> str:
    if len(password) < 6:
        raise ValueError("Kata sandi memerlukan minimal 6 karakter.")
    raw_salt = salt if salt is not None else secrets.token_bytes(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=raw_salt,
        n=SCRYPT_N,
        r=SCRYPT_R,
        p=SCRYPT_P,
        dklen=SCRYPT_DKLEN,
    )
    return f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${raw_salt.hex()}${derived.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    parts = stored_hash.split("$")
    if len(parts) != 6 or parts[0] != "scrypt":
        return False
    try:
        n_val, r_val, p_val = int(parts[1]), int(parts[2]), int(parts[3])
        salt = bytes.fromhex(parts[4])
        expected = bytes.fromhex(parts[5])
    except ValueError:
        return False
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=n_val,
        r=r_val,
        p=p_val,
        dklen=len(expected),
    )
    return hmac.compare_digest(derived, expected)


def hash_session_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_user(
    conn: Any,
    *,
    username: str,
    full_name: str,
    company_id: str,
    password: str,
    entities: list[str],
    permissions: list[str],
    allow_group: bool = False,
) -> str:
    clean_user = username.strip()
    clean_name = full_name.strip()
    clean_company = company_id.strip()
    if len(clean_user) < 2 or not IDENTIFIER_RE.fullmatch(clean_company):
        raise ValueError("Nama pengguna atau identitas perusahaan tidak sah.")
    perms = sorted({"read", *permissions})
    invalid_perms = set(perms) - set(ALL_PERMISSIONS)
    if invalid_perms:
        raise ValueError(f"Izin tidak dikenal: {', '.join(sorted(invalid_perms))}")
    for ent in entities:
        if ent != "*" and not IDENTIFIER_RE.fullmatch(ent):
            raise ValueError(f"Identitas unit tidak sah: {ent}")

    user_id = f"usr_{uuid.uuid4().hex[:16]}"
    pw_hash = hash_password(password)
    conn.execute(
        """
        INSERT INTO app_users (id, username, full_name, company_id, password_hash, is_active)
        VALUES (%s, %s, %s, %s, %s, TRUE)
        """,
        (user_id, clean_user, clean_name, clean_company, pw_hash),
    )
    for ent in dict.fromkeys(entities):
        conn.execute(
            """
            INSERT INTO user_scopes (user_id, company_id, entity_id, is_group_scope, permissions)
            VALUES (%s, %s, %s, FALSE, %s)
            ON CONFLICT (user_id, company_id, entity_id) DO UPDATE SET
                permissions = excluded.permissions
            """,
            (user_id, clean_company, ent, perms),
        )
    if allow_group:
        conn.execute(
            """
            INSERT INTO user_scopes (user_id, company_id, entity_id, is_group_scope, permissions)
            VALUES (%s, %s, %s, TRUE, %s)
            ON CONFLICT (user_id, company_id, entity_id) DO UPDATE SET
                is_group_scope = TRUE,
                permissions = excluded.permissions
            """,
            (user_id, clean_company, clean_company, perms),
        )
    return user_id


def _load_entity_parents_map(conn: Any, company_id: str, root: Path | None = None) -> tuple[tuple[str, str], ...]:
    parents: dict[str, str] = {}
    resolved_root = root or DEFAULT_ROOT
    try:
        for eid, prof in load_entity_profiles(resolved_root, company_id).items():
            if get_entity_level(prof) == "branch":
                pid = get_parent_entity_id(prof)
                if pid:
                    parents[eid] = pid
    except ValueError:
        pass
    try:
        rows = conn.execute(
            """
            SELECT entity_id, parent_entity_id
            FROM entity_registry
            WHERE company_id = %s
              AND entity_level = 'branch'
              AND parent_entity_id IS NOT NULL
              AND is_active = TRUE
            """,
            (company_id,),
        ).fetchall()
        for row in rows:
            eid = str(row["entity_id"]).strip()
            pid = str(row["parent_entity_id"]).strip()
            if eid and pid:
                parents[eid] = pid
    except Exception as exc:  # noqa: BLE001
        logging.getLogger(__name__).debug("Gagal membaca peta induk cabang dari entity_registry: %s", exc)
    return tuple(sorted(parents.items()))


def _load_operator_by_id(conn: Any, user_row: dict[str, Any], *, root: Path | None = None) -> Operator:
    scope_rows = conn.execute(
        """
        SELECT company_id, entity_id, is_group_scope, permissions
        FROM user_scopes
        WHERE user_id = %s
        ORDER BY is_group_scope ASC, entity_id ASC
        """,
        (user_row["id"],),
    ).fetchall()
    scopes = tuple(
        OperatorScope(
            company_id=row["company_id"],
            entity_id=row["entity_id"],
            is_group_scope=bool(row["is_group_scope"]),
            permissions=frozenset(row["permissions"]),
        )
        for row in scope_rows
    )
    company_id = str(user_row["company_id"])
    return Operator(
        user_id=user_row["id"],
        username=user_row["username"],
        full_name=user_row["full_name"],
        company_id=company_id,
        scopes=scopes,
        is_demo=bool(user_row.get("is_demo", False)),
        entity_parents=_load_entity_parents_map(conn, company_id, root=root),
    )


def authenticate_user(
    conn: Any,
    username: str,
    password: str,
    *,
    ttl_hours: int = DEFAULT_SESSION_HOURS,
    root: Path | None = None,
) -> tuple[str, datetime, Operator] | None:
    row = conn.execute(
        """
        SELECT id, username, full_name, company_id, password_hash, is_active, is_demo
        FROM app_users
        WHERE username = %s
        """,
        (username.strip(),),
    ).fetchone()
    if not row or not row["is_active"] or not verify_password(password, row["password_hash"]):
        return None

    return _issue_session_for_user(conn, dict(row), ttl_hours=ttl_hours, root=root)


def _issue_session_for_user(
    conn: Any,
    user_row: dict[str, Any],
    *,
    ttl_hours: int = DEFAULT_SESSION_HOURS,
    root: Path | None = None,
) -> tuple[str, datetime, Operator]:
    raw_token = secrets.token_urlsafe(40)
    token_digest = hash_session_token(raw_token)
    expires_at = datetime.now(UTC) + timedelta(hours=ttl_hours)
    session_id = f"ses_{uuid.uuid4().hex}"
    conn.execute("DELETE FROM user_sessions WHERE expires_at <= NOW()")
    conn.execute(
        """
        INSERT INTO user_sessions (session_id, user_id, token_sha256, expires_at)
        VALUES (%s, %s, %s, %s)
        """,
        (session_id, user_row["id"], token_digest, expires_at),
    )
    return raw_token, expires_at, _load_operator_by_id(conn, user_row, root=root)


def ensure_demo_session(
    conn: Any,
    root: Path,
    role: str,
    *,
    ttl_hours: int = 4,
) -> tuple[str, datetime, Operator]:
    if not is_demo_mode_enabled():
        raise PermissionError("Mode demo tidak diaktifkan pada server ini.")
    if role not in ("cfo", "analyst"):
        raise ValueError("Peran demo harus bernilai cfo atau analyst.")

    company_id = resolve_active_company_id(conn, root)
    if not company_id:
        raise ValueError("Belum ada perusahaan atau unit bisnis terkonfigurasi untuk mode demo.")
    profiles = load_entity_profiles(root, company_id)
    top_units = sorted(eid for eid, p in profiles.items() if get_entity_level(p) == "unit")
    if not top_units:
        raise ValueError("Belum ada unit bisnis terkonfigurasi untuk mode demo.")

    if role == "cfo":
        username = "demo_cfo"
        full_name = "Direktur Keuangan (Demo Baca Saja)"
        entities = top_units
        allow_group = True
    else:
        username = "demo_analis"
        full_name = "Analis Unit (Demo Baca Saja)"
        entities = [top_units[0]]
        allow_group = False

    existing = conn.execute(
        """
        SELECT id, username, full_name, company_id, is_active, is_demo
        FROM app_users
        WHERE username = %s
        """,
        (username,),
    ).fetchone()
    if existing:
        user_id = str(existing["id"])
        conn.execute(
            "UPDATE app_users SET full_name = %s, is_active = TRUE, is_demo = TRUE, updated_at = NOW() WHERE id = %s",
            (full_name, user_id),
        )
    else:
        user_id = f"usr_demo_{role}"
        pw_hash = hash_password(secrets.token_urlsafe(24))
        conn.execute(
            """
            INSERT INTO app_users (id, username, full_name, company_id, password_hash, is_active, is_demo)
            VALUES (%s, %s, %s, %s, %s, TRUE, TRUE)
            """,
            (user_id, username, full_name, company_id, pw_hash),
        )

    conn.execute("DELETE FROM user_scopes WHERE user_id = %s", (user_id,))
    for ent in entities:
        conn.execute(
            """
            INSERT INTO user_scopes (user_id, company_id, entity_id, is_group_scope, permissions)
            VALUES (%s, %s, %s, FALSE, ARRAY['read']::TEXT[])
            """,
            (user_id, company_id, ent),
        )
    if allow_group:
        conn.execute(
            """
            INSERT INTO user_scopes (user_id, company_id, entity_id, is_group_scope, permissions)
            VALUES (%s, %s, %s, TRUE, ARRAY['read']::TEXT[])
            """,
            (user_id, company_id, company_id),
        )

    user_row = conn.execute(
        "SELECT id, username, full_name, company_id, is_active, is_demo FROM app_users WHERE id = %s",
        (user_id,),
    ).fetchone()
    return _issue_session_for_user(conn, dict(user_row), ttl_hours=ttl_hours, root=root)


def resolve_operator(conn: Any, token: str, *, root: Path | None = None) -> Operator | None:
    if not token:
        return None
    token_digest = hash_session_token(token)
    row = conn.execute(
        """
        SELECT u.id, u.username, u.full_name, u.company_id, u.is_active, u.is_demo, s.session_id
        FROM user_sessions s
        JOIN app_users u ON u.id = s.user_id
        WHERE s.token_sha256 = %s
          AND s.revoked_at IS NULL
          AND s.expires_at > NOW()
        """,
        (token_digest,),
    ).fetchone()
    if not row or not row["is_active"]:
        return None
    conn.execute(
        """
        UPDATE user_sessions
        SET last_seen_at = NOW()
        WHERE session_id = %s
          AND (last_seen_at IS NULL OR last_seen_at < NOW() - INTERVAL '5 minutes')
        """,
        (row["session_id"],),
    )
    return _load_operator_by_id(conn, row, root=root)


def revoke_session(conn: Any, token: str) -> bool:
    if not token:
        return False
    token_digest = hash_session_token(token)
    cur = conn.execute(
        """
        UPDATE user_sessions
        SET revoked_at = NOW()
        WHERE token_sha256 = %s AND revoked_at IS NULL
        """,
        (token_digest,),
    )
    return bool(cur.rowcount)


def build_scope_catalog(root: Path, db_path: Path, operator: Operator) -> list[dict[str, Any]]:
    company_id = operator.company_id
    profiles = load_entity_profiles(root, company_id)
    periods_by_entity: dict[str, list[str]] = {}

    if db_path.is_file() and profiles:
        with duckdb.connect(str(db_path), read_only=True) as dconn:
            rows = dconn.execute(
                """
                SELECT DISTINCT e.entity_id, f.period_id
                FROM fact_ledger_monthly f
                JOIN dim_entity e USING (entity_id)
                WHERE e.company_id = ? AND f.basis_type = 'actual'
                ORDER BY e.entity_id ASC, f.period_id DESC
                """,
                [company_id],
            ).fetchall()
            for eid, pid in rows:
                periods_by_entity.setdefault(str(eid), []).append(str(pid))

    item_by_id: dict[str, dict[str, Any]] = {}
    for entity_id, profile in profiles.items():
        perms = operator.permissions_for(company_id, entity_id)
        if "read" not in perms:
            continue
        level = get_entity_level(profile)
        parent_id = get_parent_entity_id(profile)
        rep_scope = get_reporting_scope(profile)
        children = list_child_entities(profiles, entity_id) if level == "unit" else []
        own_periods = set(periods_by_entity.get(entity_id, []))
        for cid in children:
            own_periods.update(periods_by_entity.get(cid, []))
        item_by_id[entity_id] = {
            "company_id": company_id,
            "entity_id": entity_id,
            "entity_name": profile["entity_name"],
            "is_group": False,
            "entity_level": level,
            "parent_entity_id": parent_id,
            "reporting_scope": rep_scope,
            "has_children": bool(children),
            "children_count": len(children),
            "permissions": [p for p in ALL_PERMISSIONS if p in perms],
            "periods": sorted(own_periods, reverse=True),
        }

    # Susun urutan pohon: Grup -> Unit -> Cabang di bawah unit induknya -> Cabang berdiri sendiri (akses langsung kepala cabang).
    ordered: list[dict[str, Any]] = []
    rules = load_group_rules(root)
    members = set(rules.get("group_scope_entity_ids", []))
    group_perms = operator.permissions_for(company_id, company_id)
    if (
        "read" in group_perms
        and rules.get("company_id") == company_id
        and members
        and members <= set(item_by_id)
    ):
        all_periods = {
            p for mid in members for p in item_by_id[mid]["periods"]
        }
        ordered.append(
            {
                "company_id": company_id,
                "entity_id": company_id,
                "entity_name": "Konsolidasi Grup",
                "is_group": True,
                "entity_level": "group",
                "parent_entity_id": None,
                "reporting_scope": "full_5_fat",
                "has_children": True,
                "children_count": len(members),
                "permissions": [p for p in ALL_PERMISSIONS if p in group_perms],
                "periods": sorted(all_periods, reverse=True),
            }
        )

    placed: set[str] = set()
    for uid in sorted(eid for eid, it in item_by_id.items() if it["entity_level"] == "unit"):
        ordered.append(item_by_id[uid])
        placed.add(uid)
        for cid in list_child_entities(profiles, uid):
            if cid in item_by_id:
                ordered.append(item_by_id[cid])
                placed.add(cid)
    for eid in sorted(set(item_by_id) - placed):
        ordered.append(item_by_id[eid])

    return ordered


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Kelola akun operator veriFAT Web pada PostgreSQL.")
    sub = parser.add_subparsers(dest="command", required=True)
    cmd = sub.add_parser("create-user", help="Tambahkan akun operator dan cakupan RBAC.")
    cmd.add_argument("--dsn", default=None, help="DSN PostgreSQL (bawaan VERIFAT_PG_DSN).")
    cmd.add_argument("--username", required=True)
    cmd.add_argument("--full-name", required=True)
    cmd.add_argument("--company", required=True)
    cmd.add_argument("--password", default=None)
    cmd.add_argument("--entities", nargs="+", required=True)
    cmd.add_argument("--permissions", nargs="+", choices=list(ALL_PERMISSIONS), default=["read"])
    cmd.add_argument("--group", action="store_true")

    args = parser.parse_args(argv)
    if args.command == "create-user":
        dsn = get_dsn(args.dsn)
        apply_migrations(dsn)
        password = args.password or getpass("Kata sandi operator: ")
        with transaction(dsn) as conn:
            user_id = create_user(
                conn,
                username=args.username,
                full_name=args.full_name,
                company_id=args.company,
                password=password,
                entities=args.entities,
                permissions=args.permissions,
                allow_group=args.group,
            )
        print(f"Akun operator berhasil dibuat: {args.username} ({user_id})")
        return 0
    return 1


if __name__ == "__main__":
    sys.exit(main())
