"""Konektor sumber data live opsional: Opsi 1 Google Sheets Privat dan Opsi 4 Sinkronisasi Folder Lokal."""

from __future__ import annotations

import base64
import csv
import hashlib
import io
import json
import os
import re
import time
import uuid
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any
from urllib.parse import quote

import duckdb
import httpx
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa

from engine import ZERO_DECIMAL, format_money, quantize_money
from web.backend.services.common import digest, pack, utc_now_iso
from web.backend.services.duckdb_sync_worker import (
    duckdb_read_guard,
    run_serialized_duckdb_write,
)
from web.backend.services.erp_oauth import decrypt_secret, encrypt_secret

GOOGLE_SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets"

_SHEET_URL_RE = re.compile(r"/spreadsheets/d/([A-Za-z0-9_-]{10,128})")
_SHEET_ID_RE = re.compile(r"^[A-Za-z0-9_-]{10,128}$")
_ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

_DAILY_HEADER_ALIASES: dict[str, tuple[str, ...]] = {
    "id": ("id", "tx_id", "transaction_id", "ref", "reference", "nomor_bukti", "no_bukti"),
    "entity_id": ("entity_id", "unit_id", "kode_unit", "unit"),
    "branch_code": ("branch_code", "kode_cabang", "cabang", "outlet", "department", "dept"),
    "date": ("date", "tanggal", "tgl", "transaction_date", "tx_date"),
    "direction": ("direction", "arah", "tipe", "type", "arus", "jenis"),
    "amount": ("amount", "nominal", "jumlah", "nilai", "amount_idr", "amount_decimal"),
    "category": ("category", "kategori", "keterangan", "description", "deskripsi"),
}


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _norm_header(raw: Any) -> str:
    cleaned = re.sub(r"\s+", "_", str(raw or "").strip().lower())
    return cleaned.strip("_")


def extract_google_spreadsheet_id(url_or_id: str) -> str:
    """Mengekstrak ID Google Sheets dari URL penuh atau ID mentah."""
    raw = str(url_or_id or "").strip()
    if not raw:
        raise ValueError("URL atau ID Google Sheets wajib diisi.")
    match = _SHEET_URL_RE.search(raw)
    if match:
        return match.group(1)
    if _SHEET_ID_RE.match(raw):
        return raw
    raise ValueError("Format URL atau ID Google Sheets tidak sah.")


def resolve_allowed_sync_roots(root: Path) -> list[Path]:
    """Menentukan daftar direktori lokal yang diizinkan untuk Opsi 4 sinkronisasi folder."""
    raw_env = os.getenv("VERIFAT_ALLOWED_SYNC_ROOTS", "").strip()
    if raw_env:
        parts = [p.strip() for p in re.split(r"[,;]", raw_env) if p.strip()]
        return [Path(p).resolve() for p in parts]
    default_root = (root / "state" / "sync_inbox").resolve()
    return [default_root]


def validate_local_sync_path(raw_path: str, root: Path) -> Path:
    """Memvalidasi jalur folder/berkas lokal agar bebas path traversal dan berada di dalam root izin."""
    text = str(raw_path or "").strip()
    if not text:
        raise ValueError("Jalur folder atau berkas lokal wajib diisi.")
    normalized_raw = text.replace("\\", "/")
    if ".." in [seg for seg in normalized_raw.split("/") if seg]:
        raise ValueError("Jalur folder lokal tidak boleh mengandung segmen traversal (..).")

    allowed_roots = resolve_allowed_sync_roots(root)
    candidate_raw = Path(text)
    if not candidate_raw.is_absolute():
        candidate = (allowed_roots[0] / candidate_raw).resolve()
    else:
        candidate = candidate_raw.resolve()

    if not any(candidate.is_relative_to(allowed) for allowed in allowed_roots):
        raise ValueError("Jalur folder lokal berada di luar direktori sinkronisasi yang diizinkan.")
    return candidate


def _parse_service_account_json(raw_json: str) -> dict[str, str]:
    try:
        parsed = json.loads(raw_json)
    except json.JSONDecodeError as exc:
        raise ValueError(f"Format JSON Service Account tidak sah: {exc.msg}.") from None
    if type(parsed) is not dict:
        raise ValueError("JSON Service Account harus berupa objek JSON.")
    client_email = str(parsed.get("client_email") or "").strip()
    private_key = str(parsed.get("private_key") or "").strip()
    if not client_email or "@" not in client_email:
        raise ValueError("JSON Service Account wajib memiliki bidang client_email yang sah.")
    if "PRIVATE KEY" not in private_key:
        raise ValueError("JSON Service Account wajib memiliki private_key format PEM yang sah.")
    try:
        key_obj = serialization.load_pem_private_key(private_key.encode("utf-8"), password=None)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Kunci privat RSA Service Account tidak valid: {exc}.") from None
    if not hasattr(key_obj, "sign") or not hasattr(key_obj, "key_size") or not isinstance(key_obj, rsa.RSAPrivateKey):
        raise ValueError("Kunci privat Service Account harus berjenis RSA (RS256).")
    return {
        "client_email": client_email,
        "private_key": private_key,
        "token_uri": str(parsed.get("token_uri") or GOOGLE_TOKEN_URL).strip() or GOOGLE_TOKEN_URL,
    }


def save_live_source_credential(
    conn: Any,
    *,
    company_id: str,
    entity_id: str,
    source_type: str,
    service_account_json: str,
    actor: str,
) -> dict[str, Any]:
    """Menyimpan JSON Service Account terenkripsi Fernet pada live_source_credentials tanpa pernah membocorkan kunci."""
    parsed = _parse_service_account_json(service_account_json)
    encrypted = encrypt_secret(json.dumps(parsed, ensure_ascii=False))
    conn.execute(
        """
        INSERT INTO live_source_credentials (
            company_id, entity_id, source_type, secret_enc, client_email, updated_by, updated_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, NOW())
        ON CONFLICT (company_id, entity_id, source_type)
        DO UPDATE SET
            secret_enc = EXCLUDED.secret_enc,
            client_email = EXCLUDED.client_email,
            updated_by = EXCLUDED.updated_by,
            updated_at = NOW()
        """,
        (company_id, entity_id, source_type, encrypted, parsed["client_email"], actor),
    )
    return {
        "has_credentials": True,
        "client_email": parsed["client_email"],
        "source": "database",
    }


def get_live_source_credential_status(
    conn: Any,
    *,
    company_id: str,
    entity_id: str,
    source_type: str = "google_sheets_live",
) -> dict[str, Any]:
    """Mengembalikan status kredensial sumber live secara aman (tanpa kunci privat polos)."""
    row = conn.execute(
        """
        SELECT client_email, secret_enc
        FROM live_source_credentials
        WHERE company_id = %s AND entity_id = %s AND source_type = %s
        """,
        (company_id, entity_id, source_type),
    ).fetchone()
    if row and row["secret_enc"]:
        return {
            "has_credentials": True,
            "client_email": str(row["client_email"] or ""),
            "source": "database",
        }
    env_path = os.getenv("VERIFAT_GSHEETS_SA_JSON_PATH", "").strip()
    if env_path and Path(env_path).is_file():
        try:
            parsed = _parse_service_account_json(Path(env_path).read_text(encoding="utf-8-sig"))
            return {
                "has_credentials": True,
                "client_email": parsed["client_email"],
                "source": "environment",
            }
        except (OSError, ValueError):
            pass
    return {
        "has_credentials": False,
        "client_email": None,
        "source": "none",
    }


def _load_service_account_dict(
    conn: Any,
    *,
    company_id: str,
    entity_id: str,
    source_type: str = "google_sheets_live",
) -> dict[str, str] | None:
    row = conn.execute(
        """
        SELECT secret_enc
        FROM live_source_credentials
        WHERE company_id = %s AND entity_id = %s AND source_type = %s
        """,
        (company_id, entity_id, source_type),
    ).fetchone()
    if row and row["secret_enc"]:
        raw = decrypt_secret(str(row["secret_enc"]))
        if raw:
            return _parse_service_account_json(raw)
    env_path = os.getenv("VERIFAT_GSHEETS_SA_JSON_PATH", "").strip()
    if env_path and Path(env_path).is_file():
        return _parse_service_account_json(Path(env_path).read_text(encoding="utf-8-sig"))
    return None


class GoogleSheetsLiveConnector:
    """Konektor Opsi 1: tarik data langsung dari Google Sheets Privat melalui Service Account JWT RS256."""

    source_type = "google_sheets_live"

    def check_connection(
        self,
        conn: Any | None = None,
        *,
        company_id: str = "",
        entity_id: str = "",
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        meta = metadata or {}
        cred = (
            get_live_source_credential_status(conn, company_id=company_id, entity_id=entity_id)
            if conn is not None and company_id and entity_id
            else {"has_credentials": False, "client_email": None, "source": "none"}
        )
        has_sheet = bool(meta.get("spreadsheet_id"))
        if cred["has_credentials"] and has_sheet:
            status = "configured"
            msg = f"Terkonfigurasi untuk Google Sheets ({cred['client_email']}). Siap sinkronisasi otomatis."
        elif cred["has_credentials"]:
            status = "configured"
            msg = f"Kredensial Service Account ({cred['client_email']}) tersimpan. Lengkapi tautan Google Sheets."
        else:
            status = "pending_oauth"
            msg = (
                "Unggah JSON Service Account Google dan bagikan akses baca (Viewer) pada berkas Google Sheets Anda."
            )
        return {
            "source_type": self.source_type,
            "label": "Google Sheets Privat (Opsi 1)",
            "connection_status": status,
            "message": msg,
            "has_credentials": cred["has_credentials"],
            "client_email": cred["client_email"],
            "credential_source": cred["source"],
        }

    @staticmethod
    def build_rs256_jwt(
        client_email: str,
        private_key_pem: str,
        *,
        token_uri: str = GOOGLE_TOKEN_URL,
        now_ts: int | None = None,
    ) -> str:
        iat = int(time.time()) if now_ts is None else int(now_ts)
        header = {"alg": "RS256", "typ": "JWT"}
        claims = {
            "iss": client_email,
            "scope": GOOGLE_SHEETS_SCOPE,
            "aud": token_uri,
            "iat": iat,
            "exp": iat + 3600,
        }
        header_b64 = _b64url(json.dumps(header, separators=(",", ":")).encode("utf-8"))
        claims_b64 = _b64url(json.dumps(claims, separators=(",", ":")).encode("utf-8"))
        signing_input = f"{header_b64}.{claims_b64}".encode("ascii")

        key_obj = serialization.load_pem_private_key(private_key_pem.encode("utf-8"), password=None)
        if not hasattr(key_obj, "sign") or not isinstance(key_obj, rsa.RSAPrivateKey):
            raise ValueError("Kunci privat Service Account harus berjenis RSA.")
        signature = key_obj.sign(signing_input, padding.PKCS1v15(), hashes.SHA256())
        return f"{header_b64}.{claims_b64}.{_b64url(signature)}"

    def fetch_access_token(
        self,
        sa_dict: dict[str, str],
        *,
        http_client: httpx.Client | None = None,
        timeout_sec: float = 15.0,
    ) -> str:
        token_uri = sa_dict.get("token_uri") or GOOGLE_TOKEN_URL
        assertion = self.build_rs256_jwt(
            sa_dict["client_email"],
            sa_dict["private_key"],
            token_uri=token_uri,
        )
        form_data = {
            "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
            "assertion": assertion,
        }
        if http_client is not None:
            resp = http_client.post(token_uri, data=form_data, timeout=timeout_sec)
        else:
            with httpx.Client(timeout=timeout_sec) as client:
                resp = client.post(token_uri, data=form_data)
        resp.raise_for_status()
        body = resp.json()
        token = str(body.get("access_token") or "").strip()
        if not token:
            raise ValueError("Google OAuth tidak mengembalikan access_token.")
        return token

    def fetch_sheet_values(
        self,
        spreadsheet_id: str,
        sheet_range: str,
        access_token: str,
        *,
        http_client: httpx.Client | None = None,
        timeout_sec: float = 15.0,
    ) -> list[list[str]]:
        encoded_range = quote(sheet_range, safe="!:$")
        url = f"{GOOGLE_SHEETS_API_BASE}/{spreadsheet_id}/values/{encoded_range}"
        headers = {"Authorization": f"Bearer {access_token}"}
        if http_client is not None:
            resp = http_client.get(url, headers=headers, timeout=timeout_sec)
        else:
            with httpx.Client(timeout=timeout_sec) as client:
                resp = client.get(url, headers=headers)
        resp.raise_for_status()
        payload = resp.json()
        values = payload.get("values") or []
        return [[str(cell) for cell in row] for row in values if isinstance(row, list)]


class LocalFolderSyncConnector:
    """Konektor Opsi 4: pantau folder sinkronisasi lokal (Google Drive/OneDrive Desktop/CSV/XLSX)."""

    source_type = "local_folder_sync"

    def check_connection(self, root: Path, metadata: dict[str, Any] | None = None) -> dict[str, Any]:
        meta = metadata or {}
        allowed = resolve_allowed_sync_roots(root)
        folder_raw = str(meta.get("folder_path") or "").strip()
        if folder_raw:
            try:
                target = validate_local_sync_path(folder_raw, root)
                if target.exists():
                    return {
                        "source_type": self.source_type,
                        "label": "Sinkronisasi Folder Lokal (Opsi 4)",
                        "connection_status": "configured",
                        "message": f"Folder lokal siap dipindai: {target.name}.",
                        "allowed_root": str(allowed[0]),
                    }
                return {
                    "source_type": self.source_type,
                    "label": "Sinkronisasi Folder Lokal (Opsi 4)",
                    "connection_status": "configured",
                    "message": "Jalur folder sah tetapi belum berisi berkas CSV atau XLSX.",
                    "allowed_root": str(allowed[0]),
                }
            except ValueError as exc:
                return {
                    "source_type": self.source_type,
                    "label": "Sinkronisasi Folder Lokal (Opsi 4)",
                    "connection_status": "error",
                    "message": str(exc),
                    "allowed_root": str(allowed[0]),
                }
        return {
            "source_type": self.source_type,
            "label": "Sinkronisasi Folder Lokal (Opsi 4)",
            "connection_status": "configured",
            "message": (
                "Arahkan folder sinkronisasi CSV/XLSX di dalam direktori yang diizinkan "
                "(bawaan state/sync_inbox)."
            ),
            "allowed_root": str(allowed[0]),
        }

    @staticmethod
    def scan_latest_file(target: Path) -> tuple[Path, str]:
        if target.is_file():
            if target.suffix.lower() not in (".csv", ".xlsx"):
                raise ValueError("Berkas sinkronisasi lokal harus berformat .csv atau .xlsx.")
            file_path = target
        elif target.is_dir():
            candidates = [
                p
                for p in target.iterdir()
                if p.is_file() and p.suffix.lower() in (".csv", ".xlsx") and not p.name.startswith("~$")
            ]
            if not candidates:
                raise ValueError("Tidak ditemukan berkas .csv atau .xlsx pada folder sinkronisasi lokal.")
            candidates.sort(key=lambda p: (p.stat().st_mtime_ns, p.name), reverse=True)
            file_path = candidates[0]
        else:
            raise ValueError("Folder atau berkas sinkronisasi lokal tidak ditemukan.")
        sha = hashlib.sha256(file_path.read_bytes()).hexdigest()
        return file_path, sha

    @staticmethod
    def read_tabular_rows(file_path: Path) -> tuple[list[str], list[list[str]]]:
        suffix = file_path.suffix.lower()
        if suffix == ".csv":
            raw_text = file_path.read_text(encoding="utf-8-sig")
            rows = list(csv.reader(io.StringIO(raw_text)))
        elif suffix == ".xlsx":
            import openpyxl

            wb = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
            try:
                ws = wb.active
                rows = []
                for row in ws.iter_rows(values_only=True):
                    cells = ["" if v is None else str(v) for v in row]
                    if any(c.strip() for c in cells):
                        rows.append(cells)
            finally:
                wb.close()
        else:
            raise ValueError("Format berkas tidak didukung. Gunakan .csv atau .xlsx.")
        if not rows:
            raise ValueError("Berkas tidak memiliki baris data.")
        headers = [str(c).strip() for c in rows[0]]
        data_rows = [r for r in rows[1:] if any(str(c).strip() for c in r)]
        return headers, data_rows


def _detect_daily_columns(headers: list[str]) -> dict[str, int]:
    norm_headers = [_norm_header(h) for h in headers]
    mapping: dict[str, int] = {}
    for canonical, aliases in _DAILY_HEADER_ALIASES.items():
        for idx, h in enumerate(norm_headers):
            if h in aliases and canonical not in mapping:
                mapping[canonical] = idx
                break
    return mapping


def _parse_direction(raw: str) -> str | None:
    low = str(raw or "").strip().lower()
    if low in ("in", "masuk", "cash_in", "credit", "kredit", "penerimaan"):
        return "in"
    if low in ("out", "keluar", "cash_out", "debit", "debet", "pengeluaran"):
        return "out"
    return None


def _parse_positive_amount(raw: str) -> Decimal | None:
    text = str(raw or "").strip().replace("Rp", "").replace("IDR", "").replace(" ", "")
    if not text:
        return None
    if "," in text and "." in text:
        if text.rfind(",") > text.rfind("."):
            text = text.replace(".", "").replace(",", ".")
        else:
            text = text.replace(",", "")
    elif "," in text and len(text.split(",")[-1]) <= 2:
        text = text.replace(",", ".")
    elif "," in text:
        text = text.replace(",", "")
    try:
        val = quantize_money(Decimal(text))
    except (InvalidOperation, ValueError):
        return None
    return val if val > ZERO_DECIMAL else None


def _record_sync_warning(
    conn: Any,
    *,
    company_id: str,
    entity_id: str,
    source_label: str,
    error_count: int,
    first_error: str,
) -> None:
    today_iso = date.today().isoformat()
    dedup_key = f"{company_id}:{entity_id}:sync_warning:{digest(source_label)[:10]}:{today_iso}"
    summary = (
        f"Sinkronisasi {source_label} ditahan karena {error_count} baris tidak sah. "
        f"Contoh galat: {first_error}. Data DuckDB tidak diubah."
    )
    conn.execute(
        """
        INSERT INTO web_notifications (
            id, company_id, entity_id, category, severity, title, summary,
            amount_idr, due_date, target_route, status, dedup_key
        )
        VALUES (%s, %s, %s, 'sync_warning', 'warning', %s, %s, NULL, %s, '/sources', 'unread', %s)
        ON CONFLICT (dedup_key) DO UPDATE SET
            summary = EXCLUDED.summary,
            status = 'unread',
            updated_at = NOW()
        """,
        (
            uuid.uuid4().hex,
            company_id,
            entity_id,
            f"Peringatan Sinkronisasi Data ({entity_id})",
            summary,
            date.today(),
            dedup_key,
        ),
    )


def _resolve_target_daily_csv(root: Path, db_path: Path) -> Path:
    local_csv = db_path.parent / "daily_transactions_2026_full.csv"
    if local_csv.is_file():
        return local_csv
    state_csv = root / "state" / "analytics" / "daily_transactions_2026_full.csv"
    # Jika db_path berada di direktori pengujian sementara, salin ke db_path.parent agar data proyek tidak berubah.
    try:
        if db_path.parent.resolve() != state_csv.parent.resolve():
            if state_csv.is_file():
                local_csv.write_bytes(state_csv.read_bytes())
                return local_csv
            return local_csv
    except OSError:
        return local_csv
    return state_csv


def _recompute_weekly_cash_in_duckdb(
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    csv_path: Path,
    source_label: str,
) -> int:
    """Memperbarui fact_cash_weekly unit secara serial dari CSV harian tanpa merusak kontinuitas saldo pembuka."""
    daily_totals: dict[date, tuple[Decimal, Decimal]] = {}
    with csv_path.open(encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            if row.get("entity_id") != entity_id:
                continue
            d = date.fromisoformat(row["date"])
            amt = quantize_money(row["amount"])
            cur_in, cur_out = daily_totals.get(d, (ZERO_DECIMAL, ZERO_DECIMAL))
            if row["direction"] == "in":
                cur_in = quantize_money(cur_in + amt)
            elif row["direction"] == "out":
                cur_out = quantize_money(cur_out + amt)
            daily_totals[d] = (cur_in, cur_out)

    if not daily_totals:
        return 0

    def _write_tx(dconn: duckdb.DuckDBPyConnection) -> int:
        existing_rows = dconn.execute(
            """
            SELECT week_start_date, opening_balance, peak_daily_burn
            FROM fact_cash_weekly
            WHERE entity_id = ? AND data_status = 'actual'
            ORDER BY week_start_date ASC
            """,
            [entity_id],
        ).fetchall()
        first_opening = quantize_money(existing_rows[0][1]) if existing_rows else ZERO_DECIMAL
        base_peak = (
            max((quantize_money(r[2]) for r in existing_rows), default=Decimal("10000000.00"))
            if existing_rows
            else Decimal("10000000.00")
        )
        known_starts = sorted({r[0] if isinstance(r[0], date) else date.fromisoformat(str(r[0])) for r in existing_rows})

        def _bucket_week_start(day_val: date) -> date:
            if known_starts and day_val < known_starts[0]:
                return day_val - timedelta(days=day_val.weekday())
            if known_starts and len(known_starts) >= 2 and known_starts[0] <= day_val < known_starts[1]:
                return known_starts[0]
            return day_val - timedelta(days=day_val.weekday())

        by_week: dict[date, list[tuple[date, Decimal, Decimal]]] = {}
        for day_val in sorted(daily_totals):
            ws = _bucket_week_start(day_val)
            ci, co = daily_totals[day_val]
            by_week.setdefault(ws, []).append((day_val, ci, co))

        peak_by_week = {
            (r[0] if isinstance(r[0], date) else date.fromisoformat(str(r[0]))): quantize_money(r[2])
            for r in existing_rows
        }

        run_id = f"live_sync_{uuid.uuid4().hex[:10]}"
        src_sha = digest(f"{entity_id}:{source_label}:{len(daily_totals)}:{run_id}")
        dconn.execute(
            """
            INSERT INTO meta_ingestion_runs (
                ingestion_run_id, idempotency_key, company_id, entity_id,
                source_domain, period_id, source_uri, source_sha256,
                pandera_status, row_count_loaded, row_count_quarantined, provisional_flag
            )
            VALUES (?, ?, ?, ?, 'treasury', ?, ?, ?, 'passed', ?, 0, FALSE)
            """,
            [
                run_id,
                f"idem_{run_id}",
                company_id,
                entity_id,
                max(daily_totals).strftime("%Y-%m"),
                f"live://{source_label[:80]}",
                src_sha,
                len(by_week),
            ],
        )

        running_bal = first_opening
        updated_weeks = 0
        for ws in sorted(by_week):
            entries = by_week[ws]
            week_in = quantize_money(sum((e[1] for e in entries), ZERO_DECIMAL))
            week_out = quantize_money(sum((e[2] for e in entries), ZERO_DECIMAL))
            week_net = quantize_money(week_in - week_out)
            opening = running_bal
            closing = quantize_money(opening + week_net)
            running_bal = closing
            peak = peak_by_week.get(ws, base_peak)
            runway = (closing / peak).quantize(Decimal("0.01")) if peak > ZERO_DECIMAL and closing > ZERO_DECIMAL else ZERO_DECIMAL
            dconn.execute(
                """
                DELETE FROM fact_cash_weekly
                WHERE entity_id = ? AND week_start_date = ? AND data_status = 'actual'
                """,
                [entity_id, ws],
            )
            dconn.execute(
                """
                INSERT INTO fact_cash_weekly (
                    entity_id, week_start_date, period_id, data_status,
                    opening_balance, cash_in, cash_out, net_cash, closing_balance,
                    peak_daily_burn, runway_days, ingestion_run_id
                )
                VALUES (?, ?, ?, 'actual', ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [entity_id, ws, ws.strftime("%Y-%m"), opening, week_in, week_out, week_net, closing, peak, runway, run_id],
            )
            updated_weeks += 1
        return updated_weeks

    return run_serialized_duckdb_write(db_path, _write_tx, label=f"live_cash_sync:{entity_id}")


def ingest_daily_cash_rows(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    headers: list[str],
    data_rows: list[list[str]],
    source_type: str,
    source_label: str,
    actor: str,
) -> dict[str, Any]:
    """Memvalidasi 100% baris arus kas harian lalu commit atomik ke CSV + fact_cash_weekly DuckDB."""
    _ = actor
    col_map = _detect_daily_columns(headers)
    missing = [k for k in ("date", "direction", "amount") if k not in col_map]
    if missing:
        msg = f"Kolom wajib arus kas tidak ditemukan: {', '.join(missing)}."
        _record_sync_warning(
            conn,
            company_id=company_id,
            entity_id=entity_id,
            source_label=source_label,
            error_count=1,
            first_error=msg,
        )
        return {
            "ok": False,
            "status": "warning",
            "source_type": source_type,
            "data_kind": "daily_cash",
            "inserted_count": 0,
            "skipped_duplicate_count": 0,
            "error_count": 1,
            "errors": [{"row_number": 1, "error": msg}],
            "message": msg,
        }

    if not data_rows:
        msg = "Sumber data arus kas harian tidak memiliki baris transaksi."
        return {
            "ok": True,
            "status": "skipped",
            "source_type": source_type,
            "data_kind": "daily_cash",
            "inserted_count": 0,
            "skipped_duplicate_count": 0,
            "error_count": 0,
            "errors": [],
            "message": msg,
        }

    from engine import list_child_entities, load_entity_profiles
    from web.backend.services.actuals_ingestion import resolve_branch_entity_map

    branch_map = resolve_branch_entity_map(conn, root, company_id)
    profiles = load_entity_profiles(root, company_id)
    allowed_targets = {entity_id, *list_child_entities(profiles, entity_id)}

    parsed_rows: list[dict[str, str]] = []
    errors: list[dict[str, Any]] = []
    for idx, row in enumerate(data_rows, start=2):
        def _cell(key: str, current_row: list[str] = row) -> str:
            pos = col_map.get(key)
            if pos is None or pos >= len(current_row):
                return ""
            return str(current_row[pos]).strip()

        row_entity = _cell("entity_id")
        raw_branch = _cell("branch_code")
        target_eid = entity_id
        if raw_branch:
            mapped_eid = branch_map.get(raw_branch.upper())
            if not mapped_eid:
                errors.append({"row_number": idx, "error": f"Kode cabang tidak terdaftar ({raw_branch!r})."})
                continue
            if mapped_eid not in allowed_targets:
                continue
            target_eid = mapped_eid
        elif row_entity:
            if row_entity not in allowed_targets:
                continue
            target_eid = row_entity

        raw_date = _cell("date")
        if not _ISO_DATE_RE.match(raw_date):
            errors.append({"row_number": idx, "error": f"Format tanggal tidak sah ({raw_date!r}), gunakan YYYY-MM-DD."})
            continue
        try:
            date.fromisoformat(raw_date)
        except ValueError:
            errors.append({"row_number": idx, "error": f"Tanggal tidak valid ({raw_date!r})."})
            continue

        direction = _parse_direction(_cell("direction"))
        if direction is None:
            errors.append({"row_number": idx, "error": f"Arah arus kas harus in atau out ({_cell('direction')!r})."})
            continue

        amount = _parse_positive_amount(_cell("amount"))
        if amount is None:
            errors.append({"row_number": idx, "error": f"Nominal harus angka positif lebih dari 0 ({_cell('amount')!r})."})
            continue

        tx_id = _cell("id") or f"LIVE-{target_eid.upper()}-{raw_date.replace('-', '')}-{digest(f'{idx}:{raw_date}:{direction}:{amount}')[:8]}"
        category = _cell("category") or ("Pendapatan Harian" if direction == "in" else "Pengeluaran Operasional")
        parsed_rows.append(
            {
                "id": tx_id,
                "entity_id": target_eid,
                "date": raw_date,
                "direction": direction,
                "amount": format_money(amount),
                "category": category,
            }
        )

    if errors:
        _record_sync_warning(
            conn,
            company_id=company_id,
            entity_id=entity_id,
            source_label=source_label,
            error_count=len(errors),
            first_error=str(errors[0]["error"]),
        )
        return {
            "ok": False,
            "status": "warning",
            "source_type": source_type,
            "data_kind": "daily_cash",
            "inserted_count": 0,
            "skipped_duplicate_count": 0,
            "error_count": len(errors),
            "errors": errors[:25],
            "message": f"Sinkronisasi ditahan karena ditemukan {len(errors)} baris tidak sah. Data DuckDB tetap aman.",
        }

    csv_path = _resolve_target_daily_csv(root, db_path)
    existing_rows: list[dict[str, str]] = []
    fieldnames = ["id", "entity_id", "date", "direction", "amount", "category"]
    if csv_path.is_file():
        with csv_path.open(encoding="utf-8-sig", newline="") as fh:
            reader = csv.DictReader(fh)
            if reader.fieldnames:
                fieldnames = list(reader.fieldnames)
                for col in ("id", "entity_id", "date", "direction", "amount"):
                    if col not in fieldnames:
                        fieldnames.append(col)
            existing_rows = list(reader)

    seen_ids = {str(r.get("id") or "").strip() for r in existing_rows if str(r.get("id") or "").strip()}
    seen_tuples = {
        (
            str(r.get("entity_id") or "").strip(),
            str(r.get("date") or "").strip(),
            str(r.get("direction") or "").strip(),
            format_money(quantize_money(r.get("amount") or "0")),
        )
        for r in existing_rows
        if r.get("entity_id") in allowed_targets
    }

    inserted = 0
    skipped = 0
    affected_entities: set[str] = set()
    for item in parsed_rows:
        sig = (item["entity_id"], item["date"], item["direction"], item["amount"])
        if item["id"] in seen_ids or sig in seen_tuples:
            skipped += 1
            continue
        seen_ids.add(item["id"])
        seen_tuples.add(sig)
        out_row = {col: item.get(col, "") for col in fieldnames}
        existing_rows.append(out_row)
        affected_entities.add(item["entity_id"])
        inserted += 1

    updated_weeks = 0
    if inserted > 0:
        existing_rows.sort(key=lambda r: (str(r.get("date") or ""), str(r.get("entity_id") or ""), str(r.get("id") or "")))
        csv_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = csv_path.with_suffix(f".tmp_{uuid.uuid4().hex[:8]}")
        with tmp_path.open("w", encoding="utf-8", newline="") as fh:
            writer = csv.DictWriter(fh, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(existing_rows)
        os.replace(tmp_path, csv_path)
        for target_eid in sorted(affected_entities):
            updated_weeks += _recompute_weekly_cash_in_duckdb(
                db_path,
                company_id=company_id,
                entity_id=target_eid,
                csv_path=csv_path,
                source_label=source_label,
            )

    latest_date = max((r["date"] for r in parsed_rows), default=None)
    return {
        "ok": True,
        "status": "committed" if inserted > 0 else "skipped",
        "source_type": source_type,
        "data_kind": "daily_cash",
        "inserted_count": inserted,
        "skipped_duplicate_count": skipped,
        "error_count": 0,
        "errors": [],
        "updated_weeks": updated_weeks,
        "latest_date": latest_date,
        "message": (
            f"Berhasil menyinkronkan {inserted} transaksi harian baru ke DuckDB ({updated_weeks} pekan diperbarui)."
            if inserted > 0
            else f"Tidak ada transaksi baru ({skipped} baris sudah tercatat sebelumnya)."
        ),
    }


def _rows_to_csv_text(headers: list[str], data_rows: list[list[str]]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(headers)
    writer.writerows(data_rows)
    return buf.getvalue()


def run_live_source_sync(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    actor: str,
    source_type: str | None = None,
    test_only: bool = False,
    http_client: httpx.Client | None = None,
) -> dict[str, Any]:
    """Menjalankan uji koneksi atau penarikan data live untuk Opsi 1 (Google Sheets) dan Opsi 4 (Folder Lokal)."""
    from web.backend.services.actuals_ingestion import create_upload_preview

    if entity_id == company_id:
        raise ValueError("Sinkronisasi sumber data live dilakukan pada tingkat unit bisnis.")

    row = conn.execute(
        """
        SELECT source_type, metadata_json
        FROM actuals_data_sources
        WHERE company_id = %s AND entity_id = %s
        """,
        (company_id, entity_id),
    ).fetchone()

    active_type = source_type or (str(row["source_type"]) if row else "")
    if active_type not in ("google_sheets_live", "local_folder_sync"):
        raise ValueError("Sumber data unit belum diatur ke google_sheets_live atau local_folder_sync.")

    meta: dict[str, Any] = {}
    if row and row["metadata_json"]:
        meta = row["metadata_json"] if isinstance(row["metadata_json"], dict) else json.loads(row["metadata_json"])

    data_kind = str(meta.get("data_kind") or "daily_cash").strip().lower()
    if data_kind not in ("daily_cash", "trial_balance"):
        data_kind = "daily_cash"

    headers: list[str]
    data_rows: list[list[str]]
    content_sha: str
    source_label: str
    filename_hint: str

    if active_type == "google_sheets_live":
        sa_dict = _load_service_account_dict(conn, company_id=company_id, entity_id=entity_id)
        if sa_dict is None:
            raise ValueError(
                "Kredensial JSON Service Account Google belum dikonfigurasi untuk unit bisnis ini."
            )
        spreadsheet_id = extract_google_spreadsheet_id(
            str(meta.get("spreadsheet_id") or meta.get("spreadsheet_url") or "")
        )
        sheet_range = str(meta.get("sheet_range") or "KasHarian!A1:F500").strip() or "KasHarian!A1:F500"
        connector = GoogleSheetsLiveConnector()
        try:
            access_token = connector.fetch_access_token(sa_dict, http_client=http_client)
            values = connector.fetch_sheet_values(
                spreadsheet_id,
                sheet_range,
                access_token,
                http_client=http_client,
            )
        except httpx.HTTPError as exc:
            raise ValueError(f"Gagal mengakses Google Sheets API: {exc}") from None

        if test_only:
            return {
                "ok": True,
                "status": "connected",
                "source_type": active_type,
                "data_kind": data_kind,
                "rows_detected": max(0, len(values) - 1),
                "message": (
                    f"Koneksi Google Sheets berhasil ({sa_dict['client_email']}). "
                    f"Terdeteksi {max(0, len(values) - 1)} baris data pada rentang {sheet_range}."
                ),
            }
        if not values:
            return {
                "ok": True,
                "status": "skipped",
                "source_type": active_type,
                "data_kind": data_kind,
                "inserted_count": 0,
                "message": f"Rentang {sheet_range} pada Google Sheets tidak berisi data.",
            }
        headers = [str(c).strip() for c in values[0]]
        data_rows = [r for r in values[1:] if any(str(c).strip() for c in r)]
        content_sha = digest({"spreadsheet_id": spreadsheet_id, "sheet_range": sheet_range, "values": values})
        source_label = f"google_sheets:{spreadsheet_id[:12]}"
        filename_hint = f"gsheets_{entity_id}.csv"
    else:
        folder_raw = str(meta.get("folder_path") or "").strip()
        target = validate_local_sync_path(folder_raw, root)
        connector_local = LocalFolderSyncConnector()
        file_path, content_sha = connector_local.scan_latest_file(target)
        headers, data_rows = connector_local.read_tabular_rows(file_path)
        source_label = f"local_folder:{file_path.name}"
        filename_hint = file_path.name

        if test_only:
            return {
                "ok": True,
                "status": "connected",
                "source_type": active_type,
                "data_kind": data_kind,
                "filename": file_path.name,
                "source_sha256": content_sha,
                "rows_detected": len(data_rows),
                "message": (
                    f"Berkas lokal {file_path.name} terbaca sah ({len(data_rows)} baris data)."
                ),
            }

        if meta.get("last_ingested_sha256") == content_sha:
            return {
                "ok": True,
                "status": "skipped",
                "source_type": active_type,
                "data_kind": data_kind,
                "filename": file_path.name,
                "source_sha256": content_sha,
                "inserted_count": 0,
                "message": f"Berkas {file_path.name} tidak berubah sejak sinkronisasi terakhir (SHA-256 sama).",
            }

    if data_kind == "trial_balance":
        csv_text = _rows_to_csv_text(headers, data_rows)
        preview = create_upload_preview(
            conn,
            root,
            company_id,
            entity_id,
            {
                "filename": filename_hint,
                "source_format": "spreadsheet",
                "default_period_id": meta.get("default_period_id"),
                "content_text": csv_text,
            },
            actor,
            source_type=active_type,
        )
        new_meta = dict(meta)
        new_meta["last_ingested_sha256"] = content_sha
        new_meta["last_sync_status"] = "preview_ready"
        conn.execute(
            """
            UPDATE actuals_data_sources
            SET connection_status = 'active',
                metadata_json = %s::jsonb,
                last_sync_at = NOW(),
                updated_by = %s,
                updated_at = NOW()
            WHERE company_id = %s AND entity_id = %s
            """,
            (pack(new_meta), actor, company_id, entity_id),
        )
        return {
            "ok": True,
            "status": "preview_ready",
            "source_type": active_type,
            "data_kind": "trial_balance",
            "source_sha256": content_sha,
            "batch_id": preview["batch_id"],
            "preview": preview,
            "message": (
                f"Pratinjau neraca saldo siap ditinjau ({preview['valid_row_count']} valid, "
                f"{preview['unmapped_row_count']} belum terpetakan). Lanjutkan persetujuan manual untuk menyimpan ke DuckDB."
            ),
        }

    result = ingest_daily_cash_rows(
        conn,
        root,
        db_path,
        company_id=company_id,
        entity_id=entity_id,
        headers=headers,
        data_rows=data_rows,
        source_type=active_type,
        source_label=source_label,
        actor=actor,
    )
    result["source_sha256"] = content_sha
    if result["ok"]:
        new_meta = dict(meta)
        new_meta["last_ingested_sha256"] = content_sha
        new_meta["last_sync_status"] = result["status"]
        new_meta["last_sync_at"] = utc_now_iso()
        conn.execute(
            """
            UPDATE actuals_data_sources
            SET connection_status = 'active',
                metadata_json = %s::jsonb,
                last_sync_at = NOW(),
                updated_by = %s,
                updated_at = NOW()
            WHERE company_id = %s AND entity_id = %s
            """,
            (pack(new_meta), actor, company_id, entity_id),
        )
    return result


def get_duckdb_latest_cash_date(db_path: Path, entity_id: str) -> str | None:
    """Membantu pengecekan cepat tanggal pekan terakhir di DuckDB."""
    with duckdb_read_guard(db_path), duckdb.connect(str(db_path), read_only=True) as dconn:
        row = dconn.execute(
            "SELECT MAX(week_start_date) FROM fact_cash_weekly WHERE entity_id = ? AND data_status = 'actual'",
            [entity_id],
        ).fetchone()
    if not row or row[0] is None:
        return None
    val = row[0]
    return val.isoformat() if isinstance(val, date) else str(val)
