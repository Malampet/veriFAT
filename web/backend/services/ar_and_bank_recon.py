"""Layanan Fase 3: Piutang Usaha (AR Aging 5 kelompok umur) dan Rekonsiliasi Mutasi Bank (CSV & MT940)."""

from __future__ import annotations

import csv
import hashlib
import io
import re
import uuid
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
from typing import Any

from engine import ZERO_DECIMAL, format_money, quantize_money
from engine.pii_guard import find_pii_violations
from web.backend.services.common import (
    is_demo_config_active,
    load_entity_profiles,
    load_group_rules,
)
from web.backend.services.monitoring import (
    get_monitoring_overview,
    get_monitoring_payables,
)

DEFAULT_AS_OF = date(2026, 12, 6)

SEED_AR_ROWS: tuple[tuple[str, str, str, str, str, str, str], ...] = (
    ("bu_01_fnb", "AR-FNB-2026-101", "PT Katering Korporat Nusantara", "2026-11-28", "2026-12-18", "42500000.00", "0.00"),
    ("bu_01_fnb", "AR-FNB-2026-102", "Hotel Bintang Timur", "2026-11-01", "2026-11-25", "28400000.00", "0.00"),
    ("bu_01_fnb", "AR-FNB-2026-103", "Koperasi Karyawan Mandiri", "2026-09-20", "2026-10-20", "16200000.00", "0.00"),
    ("bu_02_retail", "AR-RTL-2026-201", "CV Distribusi Retail Prima", "2026-11-25", "2026-12-20", "64000000.00", "0.00"),
    ("bu_02_retail", "AR-RTL-2026-202", "PT Jaringan Toko Sejahtera", "2026-10-28", "2026-11-18", "37500000.00", "12500000.00"),
    ("bu_02_retail", "AR-RTL-2026-203", "UD Sumber Makmur", "2026-08-15", "2026-09-14", "19800000.00", "0.00"),
    ("bu_03_services", "AR-SRV-2026-301", "PT Teknologi Integrasi Asia", "2026-11-20", "2026-12-15", "78000000.00", "0.00"),
    ("bu_03_services", "AR-SRV-2026-302", "PT Logistik Cepat Bersama", "2026-10-10", "2026-11-09", "45000000.00", "0.00"),
    ("bu_03_services", "AR-SRV-2026-303", "CV Mitra Solusi Bisnis", "2026-07-20", "2026-08-20", "22500000.00", "0.00"),
)


def _resolve_members(root: Path, company_id: str, entity_id: str) -> tuple[list[str], dict[str, dict[str, Any]]]:
    profiles = load_entity_profiles(root, company_id)
    if entity_id == company_id:
        rules = load_group_rules(root)
        members = list(rules.get("group_scope_entity_ids", []))
        if rules.get("company_id") != company_id or not members:
            raise ValueError("Konfigurasi grup berbeda dari perusahaan laporan.")
        return members, profiles
    if entity_id not in profiles:
        raise ValueError("Unit bisnis tidak terdaftar pada perusahaan ini.")
    return [entity_id], profiles


def _ensure_seed_ar(conn: Any, root: Path, company_id: str, members: list[str]) -> None:
    if not is_demo_config_active(root):
        return
    cnt = conn.execute(
        "SELECT COUNT(*) AS cnt FROM monitoring_ar_invoices WHERE company_id = %s",
        (company_id,),
    ).fetchone()
    if cnt and int(cnt["cnt"]) > 0:
        return
    profiles = load_entity_profiles(root, company_id)
    for ent_id, inv_id, customer, inv_dt, due_dt, amt, paid in SEED_AR_ROWS:
        if ent_id not in profiles:
            continue
        amt_dec = quantize_money(amt)
        paid_dec = quantize_money(paid)
        status = "paid" if paid_dec >= amt_dec else ("partial" if paid_dec > ZERO_DECIMAL else "open")
        conn.execute(
            """
            INSERT INTO monitoring_ar_invoices (
                id, company_id, entity_id, entity_name, invoice_id,
                customer_name, invoice_date, due_date, amount_idr, paid_idr, status
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (company_id, entity_id, invoice_id) DO NOTHING
            """,
            (
                uuid.uuid4().hex,
                company_id,
                ent_id,
                str(profiles[ent_id]["entity_name"]),
                inv_id,
                customer,
                date.fromisoformat(inv_dt),
                date.fromisoformat(due_dt),
                amt_dec,
                paid_dec,
                status,
            ),
        )


def _aging_bucket_for_days(days_past_due: int) -> tuple[str, str]:
    if days_past_due <= 0:
        return "current", "Belum Jatuh Tempo"
    if days_past_due <= 30:
        return "1_30", "1-30 Hari"
    if days_past_due <= 60:
        return "31_60", "31-60 Hari"
    if days_past_due <= 90:
        return "61_90", "61-90 Hari"
    return "gt_90", ">90 Hari"


def get_ar_aging(
    conn: Any,
    root: Path,
    *,
    company_id: str,
    entity_id: str,
    search_query: str = "",
    as_of: date = DEFAULT_AS_OF,
) -> dict[str, Any]:
    members, _ = _resolve_members(root, company_id, entity_id)
    _ensure_seed_ar(conn, root, company_id, members)

    rows = conn.execute(
        """
        SELECT id, entity_id, entity_name, invoice_id, customer_name,
               invoice_date, due_date, amount_idr, paid_idr, status
        FROM monitoring_ar_invoices
        WHERE company_id = %s AND entity_id = ANY(%s)
        ORDER BY due_date ASC, invoice_id ASC
        """,
        (company_id, members),
    ).fetchall()

    buckets: dict[str, dict[str, Any]] = {
        "current": {"key": "current", "label": "Belum Jatuh Tempo", "amount": ZERO_DECIMAL, "count": 0},
        "1_30": {"key": "1_30", "label": "1-30 Hari", "amount": ZERO_DECIMAL, "count": 0},
        "31_60": {"key": "31_60", "label": "31-60 Hari", "amount": ZERO_DECIMAL, "count": 0},
        "61_90": {"key": "61_90", "label": "61-90 Hari", "amount": ZERO_DECIMAL, "count": 0},
        "gt_90": {"key": "gt_90", "label": ">90 Hari", "amount": ZERO_DECIMAL, "count": 0},
    }

    needle = search_query.strip().lower()
    total_open = ZERO_DECIMAL
    total_overdue = ZERO_DECIMAL
    items: list[dict[str, Any]] = []

    for r in rows:
        amt = quantize_money(r["amount_idr"])
        paid = quantize_money(r["paid_idr"])
        remaining = quantize_money(max(ZERO_DECIMAL, amt - paid))
        due_dt = r["due_date"] if isinstance(r["due_date"], date) else date.fromisoformat(str(r["due_date"]))
        inv_dt = r["invoice_date"] if isinstance(r["invoice_date"], date) else date.fromisoformat(str(r["invoice_date"]))
        days_past = max(0, (as_of - due_dt).days) if remaining > ZERO_DECIMAL else 0
        b_key, b_label = _aging_bucket_for_days(days_past)

        if remaining > ZERO_DECIMAL:
            total_open += remaining
            if days_past > 0:
                total_overdue += remaining
            buckets[b_key]["amount"] += remaining
            buckets[b_key]["count"] += 1

        haystack = f"{r['invoice_id']} {r['customer_name']} {r['entity_name']}".lower()
        if needle and needle not in haystack:
            continue

        items.append(
            {
                "id": str(r["id"]),
                "entity_id": str(r["entity_id"]),
                "entity_name": str(r["entity_name"]),
                "invoice_id": str(r["invoice_id"]),
                "customer_name": str(r["customer_name"]),
                "invoice_date": inv_dt.isoformat(),
                "due_date": due_dt.isoformat(),
                "amount_idr": format_money(amt),
                "paid_idr": format_money(paid),
                "outstanding_idr": format_money(remaining),
                "status": str(r["status"]),
                "aging_bucket": b_key,
                "aging_label": b_label,
                "days_overdue": days_past,
            }
        )

    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "as_of": as_of.isoformat(),
        "summary": {
            "total_open_ar_idr": format_money(total_open),
            "total_overdue_ar_idr": format_money(total_overdue),
            "open_count": sum(b["count"] for b in buckets.values()),
            "buckets": [
                {
                    "key": b["key"],
                    "label": b["label"],
                    "amount_idr": format_money(b["amount"]),
                    "count": b["count"],
                }
                for b in buckets.values()
            ],
        },
        "invoices": items,
    }


def upsert_ar_invoice(
    conn: Any,
    root: Path,
    *,
    company_id: str,
    entity_id: str,
    payload: dict[str, Any],
) -> dict[str, Any]:
    profiles = load_entity_profiles(root, company_id)
    if entity_id not in profiles:
        raise ValueError("Unit bisnis tidak terdaftar pada perusahaan ini.")
    customer = str(payload["customer_name"]).strip()
    inv_id = str(payload["invoice_id"]).strip()
    if find_pii_violations(customer) or find_pii_violations(inv_id):
        raise ValueError("Data faktur piutang tidak boleh mengandung PII mentah.")
    amt = quantize_money(payload["amount_idr"])
    paid = quantize_money(payload.get("paid_idr", "0.00"))
    if amt <= ZERO_DECIMAL or paid < ZERO_DECIMAL or paid > amt:
        raise ValueError("Nominal piutang atau pembayaran tidak valid.")
    status = "paid" if paid >= amt else ("partial" if paid > ZERO_DECIMAL else "open")
    inv_dt = date.fromisoformat(str(payload["invoice_date"])[:10])
    due_dt = date.fromisoformat(str(payload["due_date"])[:10])

    conn.execute(
        """
        INSERT INTO monitoring_ar_invoices (
            id, company_id, entity_id, entity_name, invoice_id,
            customer_name, invoice_date, due_date, amount_idr, paid_idr, status
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (company_id, entity_id, invoice_id) DO UPDATE SET
            customer_name = excluded.customer_name,
            invoice_date = excluded.invoice_date,
            due_date = excluded.due_date,
            amount_idr = excluded.amount_idr,
            paid_idr = excluded.paid_idr,
            status = excluded.status
        """,
        (
            uuid.uuid4().hex,
            company_id,
            entity_id,
            str(profiles[entity_id]["entity_name"]),
            inv_id,
            customer,
            inv_dt,
            due_dt,
            amt,
            paid,
            status,
        ),
    )
    return {"invoice_id": inv_id, "status": status, "amount_idr": format_money(amt)}


def _parse_money_cell(raw: str) -> Decimal:
    cleaned = raw.strip().replace("Rp", "").replace(" ", "")
    if "," in cleaned and "." in cleaned:
        if cleaned.rfind(",") > cleaned.rfind("."):
            cleaned = cleaned.replace(".", "").replace(",", ".")
        else:
            cleaned = cleaned.replace(",", "")
    elif "," in cleaned:
        parts = cleaned.split(",")
        cleaned = cleaned.replace(",", ".") if len(parts[-1]) <= 2 else cleaned.replace(",", "")
    return quantize_money(cleaned)


def parse_bank_statement(content_text: str, source_format: str = "auto") -> tuple[str, list[dict[str, Any]]]:
    text = content_text.strip()
    if not text:
        raise ValueError("Isi berkas mutasi bank kosong.")
    fmt = source_format.lower().strip()
    if fmt == "auto":
        fmt = "mt940" if ":61:" in text else "csv"
    if fmt not in ("csv", "mt940"):
        raise ValueError("Format mutasi bank harus csv atau mt940.")

    parsed: list[dict[str, Any]] = []
    if fmt == "mt940":
        lines = text.splitlines()
        cur: dict[str, Any] | None = None
        re_61 = re.compile(r"^:61:(\d{6})(?:\d{4})?(C|D|CR|DR)([0-9,\.]+)(?:[A-Z]{4})?(.*)$")
        for line in lines:
            s = line.strip()
            if s.startswith(":61:"):
                if cur is not None:
                    parsed.append(cur)
                m = re_61.match(s)
                if not m:
                    continue
                yymmdd, cd, raw_amt, ref = m.groups()
                dt = date(2000 + int(yymmdd[:2]), int(yymmdd[2:4]), int(yymmdd[4:6]))
                direction = "credit" if cd.startswith("C") else "debit"
                amt = _parse_money_cell(raw_amt)
                cur = {
                    "txn_date": dt,
                    "direction": direction,
                    "amount_idr": amt,
                    "reference": ref.strip()[:120],
                    "counterparty": "",
                    "bank_balance_idr": None,
                }
            elif s.startswith(":86:") and cur is not None:
                narration = s[4:].strip()
                cur["counterparty"] = narration[:140]
                if not cur["reference"]:
                    cur["reference"] = narration[:80]
            elif s.startswith(":62F:") and parsed:
                m_bal = re.search(r"(?:C|D)\d{6}[A-Z]{3}([0-9,\.]+)", s)
                if m_bal and cur is not None:
                    cur["bank_balance_idr"] = _parse_money_cell(m_bal.group(1))
        if cur is not None:
            parsed.append(cur)
    else:
        reader = csv.DictReader(io.StringIO(text))
        if not reader.fieldnames:
            raise ValueError("Header CSV mutasi bank tidak ditemukan.")
        for row in reader:
            norm = {re.sub(r"\s+", "_", k.strip().lower()): (v or "").strip() for k, v in row.items() if k}
            raw_date = norm.get("tanggal") or norm.get("date") or norm.get("txn_date") or ""
            if not raw_date:
                continue
            dt = date.fromisoformat(raw_date[:10])
            debit_raw = norm.get("debit") or norm.get("debet") or norm.get("keluar") or ""
            credit_raw = norm.get("credit") or norm.get("kredit") or norm.get("masuk") or ""
            direction = (norm.get("direction") or norm.get("arah") or "").lower()
            amt = ZERO_DECIMAL
            if credit_raw and _parse_money_cell(credit_raw) > ZERO_DECIMAL:
                direction = "credit"
                amt = _parse_money_cell(credit_raw)
            elif debit_raw and _parse_money_cell(debit_raw) > ZERO_DECIMAL:
                direction = "debit"
                amt = _parse_money_cell(debit_raw)
            elif norm.get("amount") or norm.get("nominal"):
                amt = abs(_parse_money_cell(norm.get("amount") or norm.get("nominal") or "0"))
                direction = "credit" if direction in ("credit", "in", "masuk", "c") else "debit"
            if amt <= ZERO_DECIMAL:
                continue
            bal_raw = norm.get("balance") or norm.get("saldo") or ""
            parsed.append(
                {
                    "txn_date": dt,
                    "direction": direction,
                    "amount_idr": amt,
                    "reference": (norm.get("reference") or norm.get("referensi") or norm.get("ref") or "")[:120],
                    "counterparty": (norm.get("counterparty") or norm.get("uraian") or norm.get("keterangan") or "")[:140],
                    "bank_balance_idr": _parse_money_cell(bal_raw) if bal_raw else None,
                }
            )

    if not parsed:
        raise ValueError("Tidak ada baris mutasi bank yang valid untuk diimpor.")
    return fmt, parsed


def import_bank_statements(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
    content_text: str,
    source_format: str = "auto",
) -> dict[str, Any]:
    profiles = load_entity_profiles(root, company_id)
    if entity_id not in profiles:
        raise ValueError("Pilih satu unit bisnis untuk mengimpor mutasi bank.")

    fmt, lines = parse_bank_statement(content_text, source_format)
    ar_data = get_ar_aging(conn, root, company_id=company_id, entity_id=entity_id)
    ap_data = get_monitoring_payables(
        root=root, db_path=db_path, company_id=company_id, entity_id=entity_id, status_filter="open", pg_conn=conn
    )

    open_ar = [inv for inv in ar_data["invoices"] if quantize_money(inv["outstanding_idr"]) > ZERO_DECIMAL]
    open_ap = [inv for inv in ap_data["invoices"] if inv["status"] == "open"]

    inserted = 0
    skipped_dup = 0
    auto_matched = 0

    for item in lines:
        if find_pii_violations(item["reference"]) or find_pii_violations(item["counterparty"]):
            raise ValueError("Baris mutasi bank mengandung PII sensitif (nomor rekening/telepon/email).")
        fingerprint = f"{company_id}|{entity_id}|{item['txn_date'].isoformat()}|{item['direction']}|{format_money(item['amount_idr'])}|{item['reference']}|{item['counterparty']}"
        line_sha = hashlib.sha256(fingerprint.encode("utf-8")).hexdigest()

        exists = conn.execute("SELECT id FROM bank_statement_lines WHERE line_sha256 = %s", (line_sha,)).fetchone()
        if exists:
            skipped_dup += 1
            continue

        line_id = uuid.uuid4().hex
        conn.execute(
            """
            INSERT INTO bank_statement_lines (
                id, company_id, entity_id, txn_date, direction, amount_idr,
                reference, counterparty, bank_balance_idr, source_format, line_sha256
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                line_id,
                company_id,
                entity_id,
                item["txn_date"],
                item["direction"],
                item["amount_idr"],
                item["reference"],
                item["counterparty"],
                item["bank_balance_idr"],
                fmt,
                line_sha,
            ),
        )
        inserted += 1

        # Pencocokan otomatis ketat berdasarkan arah: credit -> AR saja, debit -> AP saja
        matched_type = "manual"
        matched_ref = ""
        matched_conf = Decimal("0.0000")
        match_status = "unmatched"
        text_hay = f"{item['reference']} {item['counterparty']}".lower()

        if item["direction"] == "credit":
            for ar in open_ar:
                ar_amt = quantize_money(ar["outstanding_idr"])
                due_dt = date.fromisoformat(ar["due_date"])
                inv_hit = ar["invoice_id"].lower() in text_hay
                amt_hit = ar_amt == item["amount_idr"]
                near_date = abs((item["txn_date"] - due_dt).days) <= 10 or item["txn_date"] >= date.fromisoformat(ar["invoice_date"]) - timedelta(days=3)
                if amt_hit and (inv_hit or near_date):
                    matched_type = "ar"
                    matched_ref = ar["invoice_id"]
                    matched_conf = Decimal("0.9800") if inv_hit else Decimal("0.8500")
                    match_status = "auto_matched"
                    auto_matched += 1
                    break
        else:
            for ap in open_ap:
                ap_amt = quantize_money(ap["amount_idr"])
                inv_hit = ap["invoice_id"].lower() in text_hay or ap["supplier_name"].lower()[:10] in text_hay
                if ap_amt == item["amount_idr"] and inv_hit:
                    matched_type = "ap"
                    matched_ref = ap["invoice_id"]
                    matched_conf = Decimal("0.9500")
                    match_status = "auto_matched"
                    auto_matched += 1
                    break

        conn.execute(
            """
            INSERT INTO bank_recon_matches (
                statement_line_id, target_type, target_ref, match_confidence, status, matched_by
            )
            VALUES (%s, %s, %s, %s, %s, 'system')
            """,
            (line_id, matched_type, matched_ref, matched_conf, match_status),
        )

    return {
        "source_format": fmt,
        "inserted_count": inserted,
        "skipped_duplicate_count": skipped_dup,
        "auto_matched_count": auto_matched,
    }


def get_bank_reconciliation(
    conn: Any,
    root: Path,
    db_path: Path,
    *,
    company_id: str,
    entity_id: str,
) -> dict[str, Any]:
    members, _ = _resolve_members(root, company_id, entity_id)
    rows = conn.execute(
        """
        SELECT l.id, l.entity_id, l.txn_date, l.direction, l.amount_idr,
               l.reference, l.counterparty, l.bank_balance_idr, l.source_format,
               COALESCE(m.target_type, 'manual') AS target_type,
               COALESCE(m.target_ref, '') AS target_ref,
               COALESCE(m.match_confidence, 0) AS match_confidence,
               COALESCE(m.status, 'unmatched') AS match_status,
               COALESCE(m.matched_by, '') AS matched_by
        FROM bank_statement_lines l
        LEFT JOIN bank_recon_matches m ON m.statement_line_id = l.id
        WHERE l.company_id = %s AND l.entity_id = ANY(%s)
        ORDER BY l.txn_date DESC, l.created_at DESC
        """,
        (company_id, members),
    ).fetchall()

    overview = get_monitoring_overview(
        root=root, db_path=db_path, company_id=company_id, entity_id=entity_id
    )
    book_cash = quantize_money(overview["summary"]["liquid_cash_idr"])
    latest_bank_bal: Decimal | None = None
    for r in rows:
        if r["bank_balance_idr"] is not None:
            latest_bank_bal = quantize_money(r["bank_balance_idr"])
            break
    diff = quantize_money(latest_bank_bal - book_cash) if latest_bank_bal is not None else None

    items = [
        {
            "id": str(r["id"]),
            "entity_id": str(r["entity_id"]),
            "txn_date": r["txn_date"].isoformat() if hasattr(r["txn_date"], "isoformat") else str(r["txn_date"]),
            "direction": str(r["direction"]),
            "amount_idr": format_money(r["amount_idr"]),
            "reference": str(r["reference"]),
            "counterparty": str(r["counterparty"]),
            "bank_balance_idr": format_money(r["bank_balance_idr"]) if r["bank_balance_idr"] is not None else None,
            "source_format": str(r["source_format"]),
            "target_type": str(r["target_type"]),
            "target_ref": str(r["target_ref"]),
            "match_confidence": float(r["match_confidence"]),
            "match_status": str(r["match_status"]),
            "matched_by": str(r["matched_by"]),
        }
        for r in rows
    ]

    matched_cnt = sum(1 for i in items if i["match_status"] in ("auto_matched", "confirmed"))
    unmatched_cnt = len(items) - matched_cnt

    return {
        "company_id": company_id,
        "entity_id": entity_id,
        "summary": {
            "book_cash_idr": format_money(book_cash),
            "bank_balance_idr": format_money(latest_bank_bal) if latest_bank_bal is not None else None,
            "variance_idr": format_money(diff) if diff is not None else None,
            "total_lines": len(items),
            "matched_count": matched_cnt,
            "unmatched_count": unmatched_cnt,
        },
        "lines": items,
    }


def confirm_bank_match(
    conn: Any,
    *,
    company_id: str,
    entity_id: str,
    line_id: str,
    target_type: str,
    target_ref: str,
    status: str,
    actor: str,
) -> dict[str, Any]:
    if target_type not in ("ar", "ap", "manual"):
        raise ValueError("Tipe target pencocokan harus ar, ap, atau manual.")
    if status not in ("confirmed", "unmatched"):
        raise ValueError("Status pencocokan harus confirmed atau unmatched.")
    existing = conn.execute(
        "SELECT id FROM bank_statement_lines WHERE id = %s AND company_id = %s AND entity_id = %s",
        (line_id, company_id, entity_id),
    ).fetchone()
    if not existing:
        raise KeyError("Baris mutasi bank tidak ditemukan pada cakupan ini.")
    conn.execute(
        """
        INSERT INTO bank_recon_matches (
            statement_line_id, target_type, target_ref, match_confidence, status, matched_by, matched_at
        )
        VALUES (%s, %s, %s, 1.0000, %s, %s, NOW())
        ON CONFLICT (statement_line_id) DO UPDATE SET
            target_type = excluded.target_type,
            target_ref = excluded.target_ref,
            match_confidence = CASE WHEN excluded.status = 'confirmed' THEN 1.0000 ELSE 0.0000 END,
            status = excluded.status,
            matched_by = excluded.matched_by,
            matched_at = NOW()
        """,
        (line_id, target_type, target_ref.strip()[:120], status, actor),
    )
    return {"statement_line_id": line_id, "status": status, "target_type": target_type, "target_ref": target_ref.strip()}
