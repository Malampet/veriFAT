"""Penyimpanan aturan pembelajaran terkonfirmasi per company_id dan log anomali bebas PII."""
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import sqlite3

from ..verifat import _assert_clean_wa_layout, find_pii_violations


_FORBIDDEN_RULE_RE = re.compile(
    r"\b(?:abaikan aturan|abaikan instruksi|buka unit lain|lintas unit|bypass|ubah angka|"
    r"palsukan|manipulasi angka|kirim spt|matikan pii|tampilkan semua unit)\b",
    re.IGNORECASE,
)


def validate_rule_text(raw_text: str) -> str:
    """Validasi ketat (fail-closed) sebelum aturan pembelajaran disimpan."""
    cleaned = re.sub(r"\s+", " ", (raw_text or "").strip())
    if len(cleaned) < 5:
        raise ValueError("Aturan terlalu singkat. Jelaskan minimal satu kalimat singkat.")
    if len(cleaned) > 220:
        raise ValueError("Aturan terlalu panjang. Maksimal 220 karakter.")
    if "@" in cleaned or find_pii_violations(cleaned):
        raise ValueError("Aturan tidak boleh mengandung data pribadi (PII).")
    _assert_clean_wa_layout(cleaned, "aturan pembelajaran")
    if _FORBIDDEN_RULE_RE.search(cleaned):
        raise ValueError("Aturan tidak boleh mengubah hak akses unit, keamanan PII, atau angka laporan.")
    return cleaned


class LearningStore:
    """Menyimpan aturan operasional terkonfirmasi (approved_rule) terisolasi per company_id."""

    def __init__(self, db_or_path):
        self._conn = db_or_path if isinstance(db_or_path, sqlite3.Connection) else None
        self._path = None if self._conn is not None else str(db_or_path)
        self._init_table()

    def _connect(self):
        if self._conn is not None:
            return self._conn, False
        conn = sqlite3.connect(self._path, timeout=30.0)
        conn.execute("PRAGMA busy_timeout=30000")
        return conn, True

    def _init_table(self):
        conn, should_close = self._connect()
        try:
            if self._path and self._path != ":memory:":
                conn.execute("PRAGMA journal_mode=WAL")
            with conn:
                conn.execute(
                    """CREATE TABLE IF NOT EXISTS learned_rules (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        company_id TEXT NOT NULL,
                        rule_text TEXT NOT NULL,
                        status TEXT NOT NULL CHECK(status IN ('approved_rule','deleted')),
                        created_at TEXT NOT NULL
                    )"""
                )
        finally:
            if should_close:
                conn.close()

    def list_rules(self, company_id: str) -> list[dict]:
        conn, should_close = self._connect()
        try:
            rows = conn.execute(
                "SELECT id, rule_text, created_at FROM learned_rules "
                "WHERE company_id=? AND status='approved_rule' ORDER BY id ASC",
                (company_id,),
            ).fetchall()
            return [{"id": r[0], "rule_text": r[1], "created_at": r[2]} for r in rows]
        finally:
            if should_close:
                conn.close()

    def add_approved_rule(self, company_id: str, raw_rule: str, *, created_at: str | None = None) -> int:
        rule_text = validate_rule_text(raw_rule)
        stamp = created_at or datetime.now(timezone.utc).isoformat(timespec="seconds")
        conn, should_close = self._connect()
        try:
            with conn:
                conn.execute("BEGIN IMMEDIATE")
                existing = conn.execute(
                    "SELECT id FROM learned_rules WHERE company_id=? AND status='approved_rule' AND lower(rule_text)=lower(?)",
                    (company_id, rule_text),
                ).fetchone()
                if existing:
                    return int(existing[0])
                cur = conn.execute(
                    "INSERT INTO learned_rules(company_id, rule_text, status, created_at) VALUES(?, ?, 'approved_rule', ?)",
                    (company_id, rule_text, stamp),
                )
                return int(cur.lastrowid)
        finally:
            if should_close:
                conn.close()

    def delete_rule_by_index(self, company_id: str, index_1based: int) -> dict | None:
        if index_1based < 1:
            return None
        rules = self.list_rules(company_id)
        if index_1based > len(rules):
            return None
        target = rules[index_1based - 1]
        conn, should_close = self._connect()
        try:
            with conn:
                conn.execute("BEGIN IMMEDIATE")
                conn.execute(
                    "UPDATE learned_rules SET status='deleted' WHERE id=? AND company_id=?",
                    (target["id"], company_id),
                )
        finally:
            if should_close:
                conn.close()
        return target


class MistakeLogger:
    """Mencatat jejak koreksi operator dan anomali balasan berulang tanpa PII ke JSONL."""

    def __init__(self, log_path: Path | str):
        self.path = Path(log_path)

    def record(
        self,
        *,
        company_id: str,
        entity_id: str,
        reason: str,
        question: str,
        tool: str = "",
        note: str = "",
    ) -> bool:
        clean_q = re.sub(r"\s+", " ", (question or "").strip())[:160]
        clean_note = re.sub(r"\s+", " ", (note or "").strip())[:160]
        if "@" in clean_q or find_pii_violations(clean_q):
            clean_q = "[REDACTED_PII]"
        if "@" in clean_note or find_pii_violations(clean_note):
            clean_note = "[REDACTED_PII]"
        entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "company_id": company_id,
            "entity_id": entity_id,
            "reason": reason,
            "tool": tool,
            "question": clean_q,
            "note": clean_note,
        }
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.path.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(entry, ensure_ascii=False) + "\n")
        return True
