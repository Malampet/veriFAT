"""Autentikasi operator, hashing sandi scrypt, manajemen sesi, dan RBAC berbasis PostgreSQL."""

from __future__ import annotations

import argparse
import hashlib
import hmac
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
    load_entity_profiles,
    load_group_rules,
)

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

    @property
    def all_permissions(self) -> list[str]:
        merged = {perm for scope in self.scopes for perm in scope.permissions}
        return [p for p in ALL_PERMISSIONS if p in merged]

    def permissions_for(self, company_id: str, entity_id: str) -> frozenset[str]:
        if company_id != self.company_id:
            return frozenset()
        is_group = entity_id == company_id
        granted: set[str] = set()
        for scope in self.scopes:
            if scope.company_id != company_id:
                continue
            if is_group:
                if scope.is_group_scope and scope.entity_id in (company_id, "*"):
                    granted.update(scope.permissions)
            elif not scope.is_group_scope and scope.entity_id in (entity_id, "*"):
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


def _load_operator_by_id(conn: Any, user_row: dict[str, Any]) -> Operator:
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
    return Operator(
        user_id=user_row["id"],
        username=user_row["username"],
        full_name=user_row["full_name"],
        company_id=user_row["company_id"],
        scopes=scopes,
    )


def authenticate_user(
    conn: Any,
    username: str,
    password: str,
    *,
    ttl_hours: int = DEFAULT_SESSION_HOURS,
) -> tuple[str, datetime, Operator] | None:
    row = conn.execute(
        """
        SELECT id, username, full_name, company_id, password_hash, is_active
        FROM app_users
        WHERE username = %s
        """,
        (username.strip(),),
    ).fetchone()
    if not row or not row["is_active"] or not verify_password(password, row["password_hash"]):
        return None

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
        (session_id, row["id"], token_digest, expires_at),
    )
    return raw_token, expires_at, _load_operator_by_id(conn, row)


def resolve_operator(conn: Any, token: str) -> Operator | None:
    if not token:
        return None
    token_digest = hash_session_token(token)
    row = conn.execute(
        """
        SELECT u.id, u.username, u.full_name, u.company_id, u.is_active, s.session_id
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
    return _load_operator_by_id(conn, row)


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
    entries: list[dict[str, Any]] = []

    for entity_id, profile in profiles.items():
        perms = operator.permissions_for(company_id, entity_id)
        if "read" not in perms:
            continue
        entries.append(
            {
                "company_id": company_id,
                "entity_id": entity_id,
                "entity_name": profile["entity_name"],
                "is_group": False,
                "permissions": [p for p in ALL_PERMISSIONS if p in perms],
                "periods": [],
            }
        )

    if db_path.is_file() and entries:
        with duckdb.connect(str(db_path), read_only=True) as dconn:
            for item in entries:
                item["periods"] = [
                    r[0]
                    for r in dconn.execute(
                        """
                        SELECT DISTINCT f.period_id
                        FROM fact_ledger_monthly f
                        JOIN dim_entity e USING (entity_id)
                        WHERE e.company_id = ? AND e.entity_id = ? AND f.basis_type = 'actual'
                        ORDER BY 1 DESC
                        """,
                        [company_id, item["entity_id"]],
                    ).fetchall()
                ]

    rules = load_group_rules(root)
    members = set(rules.get("group_scope_entity_ids", []))
    group_perms = operator.permissions_for(company_id, company_id)
    if (
        "read" in group_perms
        and rules.get("company_id") == company_id
        and members
        and members <= {item["entity_id"] for item in entries}
    ):
        all_periods = {
            p for item in entries if item["entity_id"] in members for p in item["periods"]
        }
        entries.append(
            {
                "company_id": company_id,
                "entity_id": company_id,
                "entity_name": "Konsolidasi Grup",
                "is_group": True,
                "permissions": [p for p in ALL_PERMISSIONS if p in group_perms],
                "periods": sorted(all_periods, reverse=True),
            }
        )

    return entries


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
