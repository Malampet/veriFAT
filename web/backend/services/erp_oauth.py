"""Layanan OAuth 2.0 ERP (Accurate Online & Mekari Jurnal) dengan enkripsi Fernet dan Mode Sandbox."""

from __future__ import annotations

import base64
import hashlib
import os
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import urlencode

import httpx
from cryptography.fernet import Fernet, InvalidToken

ERP_OAUTH_PROVIDERS: dict[str, dict[str, str]] = {
    "accurate_online": {
        "label": "Accurate Online",
        "env_prefix": "VERIFAT_ACCURATE",
        "authorize_url": "https://accurate.id/oauth/authorize",
        "token_url": "https://account.accurate.id/oauth/token",
        "api_base": "https://zeus.accurate.id/accurate/api",
        "scope": "glaccount_view sales_invoice_view purchase_invoice_view",
    },
    "mekari_jurnal": {
        "label": "Mekari Jurnal",
        "env_prefix": "VERIFAT_JURNAL",
        "authorize_url": "https://account.mekari.com/auth/oauth2/authorize",
        "token_url": "https://account.mekari.com/auth/oauth2/token",
        "api_base": "https://api.jurnal.id/core/api/v1",
        "scope": "read:accounts read:reports read:sales_invoices read:purchase_invoices",
    },
}


def _fernet_client() -> Fernet:
    raw_key = os.getenv("VERIFAT_OAUTH_ENCRYPTION_KEY", "").strip()
    if raw_key:
        try:
            return Fernet(raw_key.encode("utf-8"))
        except ValueError:
            derived = base64.urlsafe_b64encode(hashlib.sha256(raw_key.encode("utf-8")).digest())
            return Fernet(derived)
    fallback_seed = os.getenv("VERIFAT_SESSION_SECRET", "verifat-local-oauth-dev-key-2026").encode("utf-8")
    derived = base64.urlsafe_b64encode(hashlib.sha256(fallback_seed).digest())
    return Fernet(derived)


def encrypt_secret(plaintext: str) -> str:
    if not plaintext:
        return ""
    return _fernet_client().encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_secret(ciphertext: str) -> str:
    if not ciphertext:
        return ""
    try:
        return _fernet_client().decrypt(ciphertext.encode("utf-8")).decode("utf-8")
    except InvalidToken:
        return ""


def start_oauth_flow(
    conn: Any,
    *,
    company_id: str,
    entity_id: str,
    provider: str,
    mode: str,
    user_id: str,
    redirect_uri: str,
) -> dict[str, Any]:
    if provider not in ERP_OAUTH_PROVIDERS:
        raise ValueError("Penyedia ERP harus accurate_online atau mekari_jurnal.")
    if mode not in ("live", "sandbox"):
        raise ValueError("Mode OAuth harus live atau sandbox.")

    cfg = ERP_OAUTH_PROVIDERS[provider]
    state_token = secrets.token_urlsafe(32)
    expires_at = datetime.now(UTC) + timedelta(minutes=15)
    conn.execute("DELETE FROM erp_oauth_states WHERE expires_at <= NOW()")
    conn.execute(
        """
        INSERT INTO erp_oauth_states (state, company_id, entity_id, provider, mode, user_id, expires_at)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        """,
        (state_token, company_id, entity_id, provider, mode, user_id, expires_at),
    )

    if mode == "sandbox":
        return {
            "provider": provider,
            "provider_label": cfg["label"],
            "mode": "sandbox",
            "state": state_token,
            "authorize_url": None,
            "expires_at": expires_at.isoformat(),
            "message": f"Sesi otorisasi Sandbox {cfg['label']} siap diselesaikan secara lokal.",
        }

    prefix = cfg["env_prefix"]
    client_id = os.getenv(f"{prefix}_CLIENT_ID", "").strip()
    if not client_id:
        raise ValueError(
            f"Kredensial {prefix}_CLIENT_ID belum diatur di server. Gunakan Mode Sandbox ERP atau atur variabel lingkungan."
        )
    params = urlencode(
        {
            "client_id": client_id,
            "response_type": "code",
            "redirect_uri": redirect_uri,
            "scope": cfg["scope"],
            "state": state_token,
        }
    )
    return {
        "provider": provider,
        "provider_label": cfg["label"],
        "mode": "live",
        "state": state_token,
        "authorize_url": f"{cfg['authorize_url']}?{params}",
        "expires_at": expires_at.isoformat(),
        "message": f"Lanjutkan persetujuan akses pada halaman resmi {cfg['label']}.",
    }


def complete_oauth_flow(
    conn: Any,
    *,
    provider: str,
    state_token: str,
    code: str,
    actor: str,
    redirect_uri: str = "",
    http_client: httpx.Client | None = None,
) -> dict[str, Any]:
    if provider not in ERP_OAUTH_PROVIDERS:
        raise ValueError("Penyedia ERP tidak dikenal.")
    row = conn.execute(
        """
        SELECT state, company_id, entity_id, provider, mode, expires_at
        FROM erp_oauth_states
        WHERE state = %s
        """,
        (state_token.strip(),),
    ).fetchone()
    if not row:
        raise ValueError("State OAuth tidak ditemukan atau sudah digunakan.")
    conn.execute("DELETE FROM erp_oauth_states WHERE state = %s", (state_token.strip(),))

    exp = row["expires_at"]
    if hasattr(exp, "tzinfo") and exp.tzinfo is None:
        exp = exp.replace(tzinfo=UTC)
    if str(row["provider"]) != provider or exp <= datetime.now(UTC):
        raise ValueError("State OAuth kedaluwarsa atau tidak cocok dengan penyedia ERP.")

    cfg = ERP_OAUTH_PROVIDERS[provider]
    mode = str(row["mode"])
    company_id = str(row["company_id"])
    entity_id = str(row["entity_id"])

    if mode == "sandbox":
        access_token = f"sbx_{provider}_{secrets.token_hex(12)}"
        refresh_token = f"sbx_ref_{provider}_{secrets.token_hex(12)}"
        session_id = f"sbx_ses_{secrets.token_hex(6)}" if provider == "accurate_online" else ""
        token_expires = datetime.now(UTC) + timedelta(days=30)
        api_base = f"sandbox://{provider}"
    else:
        prefix = cfg["env_prefix"]
        client_id = os.getenv(f"{prefix}_CLIENT_ID", "").strip()
        client_secret = os.getenv(f"{prefix}_CLIENT_SECRET", "").strip()
        if not client_id or not client_secret:
            raise ValueError(f"Kredensial {prefix}_CLIENT_ID atau {prefix}_CLIENT_SECRET belum diatur.")
        token_payload = {
            "grant_type": "authorization_code",
            "code": code.strip(),
            "client_id": client_id,
            "client_secret": client_secret,
            "redirect_uri": redirect_uri,
        }
        if http_client is not None:
            resp = http_client.post(cfg["token_url"], data=token_payload, timeout=15.0)
        else:
            with httpx.Client(timeout=15.0) as client:
                resp = client.post(cfg["token_url"], data=token_payload)
        resp.raise_for_status()
        tok = resp.json()
        access_token = str(tok.get("access_token") or "").strip()
        if not access_token:
            raise ValueError("Respons token OAuth tidak menyertakan access_token.")
        refresh_token = str(tok.get("refresh_token") or "").strip()
        session_id = str(tok.get("session") or tok.get("session_id") or "").strip()
        expires_in = int(tok.get("expires_in") or 3600)
        token_expires = datetime.now(UTC) + timedelta(seconds=expires_in)
        api_base = str(tok.get("host") or cfg["api_base"]).rstrip("/")

    conn.execute(
        """
        INSERT INTO erp_oauth_tokens (
            company_id, entity_id, provider, mode,
            access_token_enc, refresh_token_enc, session_id_enc,
            api_base_url, token_expires_at, connected_by, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
        ON CONFLICT (company_id, entity_id, provider) DO UPDATE SET
            mode = excluded.mode,
            access_token_enc = excluded.access_token_enc,
            refresh_token_enc = excluded.refresh_token_enc,
            session_id_enc = excluded.session_id_enc,
            api_base_url = excluded.api_base_url,
            token_expires_at = excluded.token_expires_at,
            connected_by = excluded.connected_by,
            updated_at = NOW()
        """,
        (
            company_id,
            entity_id,
            provider,
            mode,
            encrypt_secret(access_token),
            encrypt_secret(refresh_token),
            encrypt_secret(session_id),
            api_base,
            token_expires,
            actor,
        ),
    )

    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "provider": provider,
        "provider_label": cfg["label"],
        "mode": mode,
        "connected": True,
        "token_expires_at": token_expires.isoformat(),
        "message": f"Koneksi OAuth {cfg['label']} ({'Sandbox' if mode == 'sandbox' else 'Produksi'}) aktif.",
    }


def disconnect_oauth(conn: Any, *, company_id: str, entity_id: str, provider: str) -> dict[str, Any]:
    if provider not in ERP_OAUTH_PROVIDERS:
        raise ValueError("Penyedia ERP tidak dikenal.")
    cur = conn.execute(
        "DELETE FROM erp_oauth_tokens WHERE company_id = %s AND entity_id = %s AND provider = %s",
        (company_id, entity_id, provider),
    )
    return {"provider": provider, "disconnected": cur.rowcount > 0}


def get_oauth_status_map(conn: Any, *, company_id: str, entity_id: str) -> dict[str, dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT provider, mode, api_base_url, token_expires_at, connected_by, updated_at
        FROM erp_oauth_tokens
        WHERE company_id = %s AND entity_id = %s
        """,
        (company_id, entity_id),
    ).fetchall()
    result: dict[str, dict[str, Any]] = {}
    for key, cfg in ERP_OAUTH_PROVIDERS.items():
        result[key] = {
            "provider": key,
            "provider_label": cfg["label"],
            "connected": False,
            "mode": None,
            "token_expires_at": None,
            "connected_by": None,
        }
    for r in rows:
        prov = str(r["provider"])
        result[prov] = {
            "provider": prov,
            "provider_label": ERP_OAUTH_PROVIDERS[prov]["label"],
            "connected": True,
            "mode": str(r["mode"]),
            "token_expires_at": r["token_expires_at"].isoformat()
            if r.get("token_expires_at") and hasattr(r["token_expires_at"], "isoformat")
            else None,
            "connected_by": str(r["connected_by"]),
        }
    return result


def get_decrypted_oauth_token(conn: Any, *, company_id: str, entity_id: str, provider: str) -> dict[str, Any] | None:
    row = conn.execute(
        """
        SELECT mode, access_token_enc, refresh_token_enc, session_id_enc, api_base_url, token_expires_at
        FROM erp_oauth_tokens
        WHERE company_id = %s AND entity_id = %s AND provider = %s
        """,
        (company_id, entity_id, provider),
    ).fetchone()
    if not row:
        return None
    return {
        "mode": str(row["mode"]),
        "access_token": decrypt_secret(str(row["access_token_enc"])),
        "refresh_token": decrypt_secret(str(row["refresh_token_enc"])),
        "session_id": decrypt_secret(str(row["session_id_enc"])),
        "api_base_url": str(row["api_base_url"]),
    }


def sandbox_erp_coa(provider: str) -> list[dict[str, str]]:
    prefix = "ACC" if provider == "accurate_online" else "JRN"
    return [
        {"local_account_code": f"{prefix}-1100", "local_account_name": "Kas dan Bank Operasional"},
        {"local_account_code": f"{prefix}-1120", "local_account_name": "Piutang Usaha Pelanggan"},
        {"local_account_code": f"{prefix}-2110", "local_account_name": "Utang Usaha Pemasok"},
        {"local_account_code": f"{prefix}-4100", "local_account_name": "Pendapatan Penjualan Utama"},
        {"local_account_code": f"{prefix}-5100", "local_account_name": "Beban Pokok Penjualan"},
        {"local_account_code": f"{prefix}-6100", "local_account_name": "Beban Gaji dan Operasional"},
    ]


def sandbox_erp_trial_balance(provider: str, period_id: str) -> list[dict[str, Any]]:
    prefix = "ACC" if provider == "accurate_online" else "JRN"
    return [
        {
            "period_id": period_id,
            "local_account_code": f"{prefix}-4100",
            "local_account_name": "Pendapatan Penjualan Utama",
            "amount": "485000000.00",
            "debit": None,
            "credit": "485000000.00",
            "counterparty_entity_id": "EXTERNAL",
        },
        {
            "period_id": period_id,
            "local_account_code": f"{prefix}-5100",
            "local_account_name": "Beban Pokok Penjualan",
            "amount": "238000000.00",
            "debit": "238000000.00",
            "credit": None,
            "counterparty_entity_id": "EXTERNAL",
        },
        {
            "period_id": period_id,
            "local_account_code": f"{prefix}-6100",
            "local_account_name": "Beban Gaji dan Operasional",
            "amount": "142000000.00",
            "debit": "142000000.00",
            "credit": None,
            "counterparty_entity_id": "EXTERNAL",
        },
    ]
