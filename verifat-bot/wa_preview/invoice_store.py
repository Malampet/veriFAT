"""Penyimpanan SQLite terpisah untuk antrean draf faktur pembelian tempo (PENDING_FINANCE_REVIEW)."""
from contextlib import contextmanager
from datetime import datetime, timezone
import json
import sqlite3
from typing import Any, Collection, Iterator
import urllib.error
import urllib.request


class DuplicateInvoiceError(ValueError):
    """Dilempar ketika draf faktur yang sama sudah ada pada antrean aktif."""


class WebDraftBridgeClient:
    """Klien HTTP ringan untuk mendorong draf faktur OCR ke Monitoring Harian veriFAT Web."""

    def __init__(
        self,
        web_api_url: str,
        bridge_token: str,
        *,
        timeout_sec: float = 10.0,
    ) -> None:
        self.endpoint = web_api_url.rstrip("/") + "/api/v1/monitoring/invoices/draft"
        self.bridge_token = bridge_token.strip()
        self.timeout_sec = max(2.0, float(timeout_sec))

    def push_draft(self, draft: dict[str, Any], *, delivery_key: str | None = None) -> bool:
        payload = {
            "company_id": str(draft["company_id"]),
            "entity_id": str(draft["entity_id"]),
            "invoice_number": str(draft["invoice_number"]),
            "supplier_name": str(draft["supplier_name"]),
            "item_name": str(draft["item_name"]),
            "item_category": str(draft.get("item_category") or "Bahan Baku"),
            "purchase_date": str(draft["purchase_date"]),
            "term_days": int(draft.get("term_days", 14)),
            "due_date": str(draft["due_date"]),
            "amount_idr": str(draft["amount"]),
            "confidence": float(draft.get("confidence", 0.0)),
            "source_channel": "whatsapp_ocr",
            "delivery_key": delivery_key,
        }
        body = json.dumps(payload).encode("utf-8")
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-Verifat-Bot-Token": self.bridge_token,
        }
        req = urllib.request.Request(self.endpoint, data=body, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=self.timeout_sec) as resp:
                return 200 <= resp.status < 300
        except (urllib.error.URLError, TimeoutError, OSError):
            return False


class PendingInvoiceStore:
    """Menyimpan draf faktur terkonfirmasi pada pending_invoices.sqlite3 dengan isolasi RBAC dan transaksi atomik."""

    def __init__(self, db_or_path: Any, *, web_bridge: WebDraftBridgeClient | None = None) -> None:
        self._conn = db_or_path if isinstance(db_or_path, sqlite3.Connection) else None
        self._path = None if self._conn is not None else str(db_or_path)
        self._web_bridge = web_bridge
        self._init_table()

    @contextmanager
    def _connection(self) -> Iterator[sqlite3.Connection]:
        if self._conn is not None:
            yield self._conn
            return
        assert self._path is not None
        conn = sqlite3.connect(self._path, timeout=30.0)
        conn.execute("PRAGMA busy_timeout=30000")
        try:
            yield conn
        finally:
            conn.close()

    def _init_table(self) -> None:
        with self._connection() as conn:
            if self._path and self._path != ":memory:":
                conn.execute("PRAGMA journal_mode=WAL")
            with conn:
                conn.execute(
                    """CREATE TABLE IF NOT EXISTS pending_invoices (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        company_id TEXT NOT NULL,
                        entity_id TEXT NOT NULL,
                        entity_name TEXT NOT NULL,
                        invoice_number TEXT NOT NULL,
                        supplier_name TEXT NOT NULL,
                        item_name TEXT NOT NULL,
                        purchase_date TEXT NOT NULL,
                        term_days INTEGER NOT NULL,
                        due_date TEXT NOT NULL,
                        amount TEXT NOT NULL,
                        status TEXT NOT NULL DEFAULT 'PENDING_FINANCE_REVIEW',
                        confidence REAL NOT NULL DEFAULT 0.0,
                        created_at TEXT NOT NULL,
                        delivery_key TEXT UNIQUE
                    )"""
                )
                cols = {row[1] for row in conn.execute("PRAGMA table_info(pending_invoices)")}
                if "delivery_key" not in cols:
                    conn.execute("ALTER TABLE pending_invoices ADD COLUMN delivery_key TEXT")
                    conn.execute(
                        "CREATE UNIQUE INDEX IF NOT EXISTS idx_pending_invoices_delivery_key "
                        "ON pending_invoices(delivery_key) WHERE delivery_key IS NOT NULL"
                    )
                if "web_synced_at" not in cols:
                    conn.execute("ALTER TABLE pending_invoices ADD COLUMN web_synced_at TEXT")

    def add_draft(self, draft: dict[str, Any], *, delivery_key: str | None = None) -> int:
        now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
        company_id = str(draft["company_id"])
        entity_id = str(draft["entity_id"])
        invoice_number = str(draft["invoice_number"])
        supplier_name = str(draft["supplier_name"])
        purchase_date = str(draft["purchase_date"])
        amount = str(draft["amount"])

        with self._connection() as conn:
            with conn:
                conn.execute("BEGIN IMMEDIATE")
                if delivery_key:
                    existing_key = conn.execute(
                        "SELECT id FROM pending_invoices WHERE delivery_key = ?",
                        (delivery_key,),
                    ).fetchone()
                    if existing_key:
                        return int(existing_key[0])

                if invoice_number.upper() != "FAK-DRAFT":
                    dup = conn.execute(
                        """SELECT id FROM pending_invoices
                           WHERE company_id = ? AND entity_id = ?
                             AND LOWER(invoice_number) = LOWER(?) AND LOWER(supplier_name) = LOWER(?)
                             AND status = 'PENDING_FINANCE_REVIEW'""",
                        (company_id, entity_id, invoice_number, supplier_name),
                    ).fetchone()
                else:
                    dup = conn.execute(
                        """SELECT id FROM pending_invoices
                           WHERE company_id = ? AND entity_id = ?
                             AND LOWER(supplier_name) = LOWER(?) AND purchase_date = ? AND amount = ?
                             AND status = 'PENDING_FINANCE_REVIEW'""",
                        (company_id, entity_id, supplier_name, purchase_date, amount),
                    ).fetchone()
                if dup:
                    raise DuplicateInvoiceError("Draf faktur yang sama sudah ada pada antrean verifikasi tim keuangan.")

                cur = conn.execute(
                    """INSERT INTO pending_invoices (
                        company_id, entity_id, entity_name, invoice_number, supplier_name,
                        item_name, purchase_date, term_days, due_date, amount, status, confidence, created_at, delivery_key
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_FINANCE_REVIEW', ?, ?, ?)""",
                    (
                        company_id,
                        entity_id,
                        str(draft["entity_name"]),
                        invoice_number,
                        supplier_name,
                        str(draft["item_name"]),
                        purchase_date,
                        int(draft["term_days"]),
                        str(draft["due_date"]),
                        amount,
                        float(draft.get("confidence", 0.0)),
                        now_iso,
                        delivery_key,
                    ),
                )
                row_id = int(cur.lastrowid or 0)
        if self._web_bridge is not None and row_id > 0:
            key = delivery_key or f"sqlite-draft-{row_id}"
            if self._web_bridge.push_draft(draft, delivery_key=key):
                self._mark_web_synced(row_id)
        return row_id

    def _mark_web_synced(self, row_id: int) -> None:
        synced_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
        with self._connection() as conn:
            with conn:
                conn.execute("UPDATE pending_invoices SET web_synced_at = ? WHERE id = ?", (synced_iso, row_id))

    def sync_pending_to_web(self) -> int:
        """Mengirim ulang seluruh draf lokal yang tertunda ke API Monitoring veriFAT Web."""
        if self._web_bridge is None:
            return 0
        with self._connection() as conn:
            cur = conn.cursor()
            cur.row_factory = sqlite3.Row
            rows = cur.execute(
                """SELECT * FROM pending_invoices
                   WHERE status = 'PENDING_FINANCE_REVIEW' AND web_synced_at IS NULL
                   ORDER BY id ASC"""
            ).fetchall()
        synced = 0
        for row in rows:
            item = dict(row)
            key = item.get("delivery_key") or f"sqlite-draft-{item['id']}"
            if self._web_bridge.push_draft(item, delivery_key=key):
                self._mark_web_synced(int(item["id"]))
                synced += 1
        return synced

    def list_drafts(self, company_id: str, *, entity_ids: Collection[str] | None = None) -> list[dict[str, Any]]:
        if entity_ids is not None and not entity_ids:
            return []
        with self._connection() as conn:
            cur = conn.cursor()
            cur.row_factory = sqlite3.Row
            if entity_ids is not None:
                allowed = sorted(set(entity_ids))
                placeholders = ",".join("?" for _ in allowed)
                rows = cur.execute(
                    f"""SELECT id, company_id, entity_id, entity_name, invoice_number, supplier_name,
                               item_name, purchase_date, term_days, due_date, amount, status, confidence, created_at
                        FROM pending_invoices
                        WHERE company_id = ? AND entity_id IN ({placeholders}) AND status = 'PENDING_FINANCE_REVIEW'
                        ORDER BY id ASC""",
                    (company_id, *allowed),
                ).fetchall()
            else:
                rows = cur.execute(
                    """SELECT id, company_id, entity_id, entity_name, invoice_number, supplier_name,
                              item_name, purchase_date, term_days, due_date, amount, status, confidence, created_at
                       FROM pending_invoices
                       WHERE company_id = ? AND status = 'PENDING_FINANCE_REVIEW'
                       ORDER BY id ASC""",
                    (company_id,),
                ).fetchall()
            return [dict(row) for row in rows]

    def delete_draft_by_index(
        self,
        company_id: str,
        index_1based: int,
        *,
        entity_ids: Collection[str] | None = None,
    ) -> dict[str, Any] | None:
        if index_1based < 1 or (entity_ids is not None and not entity_ids):
            return None
        with self._connection() as conn:
            with conn:
                conn.execute("BEGIN IMMEDIATE")
                cur = conn.cursor()
                cur.row_factory = sqlite3.Row
                if entity_ids is not None:
                    allowed = sorted(set(entity_ids))
                    placeholders = ",".join("?" for _ in allowed)
                    rows = cur.execute(
                        f"""SELECT id, company_id, entity_id, entity_name, invoice_number, supplier_name,
                                   item_name, purchase_date, term_days, due_date, amount, status, confidence, created_at
                            FROM pending_invoices
                            WHERE company_id = ? AND entity_id IN ({placeholders}) AND status = 'PENDING_FINANCE_REVIEW'
                            ORDER BY id ASC""",
                        (company_id, *allowed),
                    ).fetchall()
                else:
                    rows = cur.execute(
                        """SELECT id, company_id, entity_id, entity_name, invoice_number, supplier_name,
                                  item_name, purchase_date, term_days, due_date, amount, status, confidence, created_at
                           FROM pending_invoices
                           WHERE company_id = ? AND status = 'PENDING_FINANCE_REVIEW'
                           ORDER BY id ASC""",
                        (company_id,),
                    ).fetchall()
                if index_1based > len(rows):
                    return None
                target = dict(rows[index_1based - 1])
                del_cur = conn.execute(
                    "DELETE FROM pending_invoices WHERE id = ? AND company_id = ?",
                    (target["id"], company_id),
                )
                return target if del_cur.rowcount == 1 else None
