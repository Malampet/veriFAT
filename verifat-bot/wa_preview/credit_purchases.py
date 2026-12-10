"""Validasi dan agregasi buku pembelian bahan baku tempo uji."""
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation

from .verifat import find_pii_violations

COMPANY = "induk_group_01"
UNITS = {
    "bu_01_fnb": "Unit 01 Kuliner dan Restoran",
    "bu_02_retail": "Unit 02 Perdagangan Ritel Modern",
    "bu_03_services": "Unit 03 Jasa Konsultasi Korporasi",
}
CATEGORIES = {
    "bu_01_fnb": "bahan_baku",
    "bu_02_retail": "barang_dagangan",
    "bu_03_services": "perlengkapan_proyek",
}
VALID_STATUS = ("open", "paid")


def _money(value):
    try:
        amount = Decimal(str(value))
        if not amount.is_finite() or amount != amount.quantize(Decimal("0.01")) or amount <= 0:
            raise ValueError("Nominal faktur tempo tidak sah.")
        return amount
    except InvalidOperation as exc:
        raise ValueError("Nominal faktur tempo tidak sah.") from exc


def _iso_date(value):
    try:
        return date.fromisoformat(str(value))
    except (TypeError, ValueError) as exc:
        raise ValueError("Tanggal faktur tempo tidak sah.") from exc


def validate_credit_purchases(
    records,
    *,
    as_of: date,
    daily_cash_out: dict,
    weekly_cash_out: dict,
    min_date: date = date(2026, 10, 1),
):
    """Validasi ketat (fail-closed) seluruh catatan pembelian tempo dan batas kas keluar."""
    grouped = defaultdict(list)
    seen = set()
    paid_daily: dict[tuple[str, str], Decimal] = defaultdict(Decimal)
    paid_weekly: dict[tuple[str, date, date], Decimal] = defaultdict(Decimal)

    for rec in records:
        raw_inv = rec.get("invoice_id")
        raw_supplier = rec.get("supplier_name")
        raw_item = rec.get("item_name")
        if not all(isinstance(v, str) for v in (raw_inv, raw_supplier, raw_item)):
            raise ValueError("Data faktur pembelian tempo tidak sesuai kontrak.")
        inv_id = raw_inv.strip()
        company = rec.get("company_id")
        entity = rec.get("entity_id")
        entity_name = rec.get("entity_name")
        category = rec.get("item_category")
        supplier = raw_supplier.strip()
        item_name = raw_item.strip()
        status = rec.get("status")
        term = rec.get("term_days")

        if (
            not inv_id
            or inv_id in seen
            or company != COMPANY
            or entity not in UNITS
            or entity_name != UNITS[entity]
            or category != CATEGORIES[entity]
            or not supplier
            or not item_name
            or status not in VALID_STATUS
            or not isinstance(term, int)
            or isinstance(term, bool)
            or term <= 0
        ):
            raise ValueError("Data faktur pembelian tempo tidak sesuai kontrak.")
        if any(find_pii_violations(text) or "@" in text for text in (inv_id, supplier, item_name)):
            raise ValueError("Faktur tempo mengandung data pribadi.")

        amount = _money(rec.get("amount"))
        purchase_date = _iso_date(rec.get("purchase_date"))
        due_date = _iso_date(rec.get("due_date"))
        if purchase_date < min_date or purchase_date > as_of or due_date != purchase_date + timedelta(days=term):
            raise ValueError("Tanggal jatuh tempo tidak cocok dengan termin.")

        raw_paid = str(rec.get("paid_date", "") or "").strip()
        if status == "open":
            if raw_paid:
                raise ValueError("Faktur terbuka tidak boleh memiliki tanggal pelunasan.")
            paid_date = None
        else:
            if not raw_paid:
                raise ValueError("Faktur lunas wajib memiliki tanggal pelunasan.")
            paid_date = _iso_date(raw_paid)
            if paid_date < purchase_date or paid_date > as_of:
                raise ValueError("Tanggal pelunasan di luar rentang sah.")
            paid_daily[(entity, paid_date.isoformat())] += amount
            week_start = paid_date - timedelta(days=paid_date.weekday())
            week_end = week_start + timedelta(days=6)
            paid_weekly[(entity, week_start, week_end)] += amount

        seen.add(inv_id)
        grouped[entity].append(
            {
                "invoice_id": inv_id,
                "company_id": company,
                "entity_id": entity,
                "entity_name": entity_name,
                "purchase_date": purchase_date.isoformat(),
                "supplier_name": supplier,
                "item_category": category,
                "item_name": item_name,
                "amount": amount,
                "term_days": term,
                "due_date": due_date.isoformat(),
                "status": status,
                "paid_date": paid_date.isoformat() if paid_date else "",
            }
        )

    for daily_key, total_paid in paid_daily.items():
        if daily_key in daily_cash_out and total_paid > daily_cash_out[daily_key]:
            raise ValueError("Pelunasan faktur tempo melebihi kas keluar harian.")
    for weekly_key, total_paid in paid_weekly.items():
        if weekly_cash_out and (weekly_key not in weekly_cash_out or total_paid > weekly_cash_out[weekly_key]):
            raise ValueError("Pelunasan faktur tempo melebihi kas keluar mingguan.")

    return {
        entity: tuple(sorted(items, key=lambda r: (r["due_date"], r["invoice_id"])))
        for entity, items in grouped.items()
    }


def _bucket(items):
    return {
        "count": len(items),
        "amount": sum((r["amount"] for r in items), Decimal("0.00")),
        "invoices": tuple(items),
    }


def summarize_open_ap(records, *, as_of: date) -> dict:
    """Ringkas seluruh faktur terbuka ke 8 kelompok umur (7, 14, 21, dan 21+ hari)."""
    due_lt_7, due_lt_14, due_lt_21, due_ge_21 = [], [], [], []
    over_lt_7, over_lt_14, over_lt_21, stale_ge_21 = [], [], [], []

    for rec in records:
        if rec["status"] != "open":
            continue
        due = date.fromisoformat(rec["due_date"])
        days_past = (as_of - due).days
        if days_past >= 21:
            stale_ge_21.append(rec)
        elif days_past >= 14:
            over_lt_21.append(rec)
        elif days_past >= 7:
            over_lt_14.append(rec)
        elif days_past >= 1:
            over_lt_7.append(rec)
        else:
            days_until = (due - as_of).days
            if days_until < 7:
                due_lt_7.append(rec)
            elif days_until < 14:
                due_lt_14.append(rec)
            elif days_until < 21:
                due_lt_21.append(rec)
            else:
                due_ge_21.append(rec)

    def by_due(rows):
        return sorted(rows, key=lambda r: (r["due_date"], r["invoice_id"]))
    stale_ge_21, over_lt_21, over_lt_14, over_lt_7 = map(by_due, (stale_ge_21, over_lt_21, over_lt_14, over_lt_7))
    due_lt_7, due_lt_14, due_lt_21, due_ge_21 = map(by_due, (due_lt_7, due_lt_14, due_lt_21, due_ge_21))

    all_overdue = stale_ge_21 + over_lt_21 + over_lt_14 + over_lt_7
    all_due = due_lt_7 + due_lt_14 + due_lt_21 + due_ge_21
    all_open = all_overdue + all_due
    all_urgent = all_overdue + due_lt_7
    return {
        "as_of": as_of.isoformat(),
        "total_open": _bucket(all_open),
        "due_total": _bucket(all_due),
        "due_lt_7": _bucket(due_lt_7),
        "due_lt_14": _bucket(due_lt_14),
        "due_lt_21": _bucket(due_lt_21),
        "due_ge_21": _bucket(due_ge_21),
        "overdue_total": _bucket(all_overdue),
        "overdue_lt_7": _bucket(over_lt_7),
        "overdue_lt_14": _bucket(over_lt_14),
        "overdue_lt_21": _bucket(over_lt_21),
        "stale_ge_21": _bucket(stale_ge_21),
        "urgent_total": _bucket(all_urgent),
    }


def summarize_due_week(records, *, start: date, end: date, as_of: date) -> dict:
    """Ringkas faktur yang jatuh tempo pada rentang pekan tertentu dengan status per as_of."""
    matched = sorted(
        (r for r in records if start.isoformat() <= r["due_date"] <= end.isoformat()),
        key=lambda r: (r["due_date"], r["invoice_id"]),
    )
    paid = [r for r in matched if r["status"] == "paid"]
    still_open = [r for r in matched if r["status"] == "open"]
    return {
        "as_of": as_of.isoformat(),
        "start": start.isoformat(),
        "end": end.isoformat(),
        "total": _bucket(matched),
        "paid": _bucket(paid),
        "open": _bucket(still_open),
    }


def summarize_purchases(records, *, start: date, end: date, as_of: date) -> dict:
    """Ringkas pembelian tempo berdasarkan tanggal beli dengan status terkini per as_of."""
    matched = sorted(
        (r for r in records if start.isoformat() <= r["purchase_date"] <= end.isoformat()),
        key=lambda r: (r["purchase_date"], r["invoice_id"]),
    )
    paid = [r for r in matched if r["status"] == "paid"]
    still_open = [r for r in matched if r["status"] == "open"]
    overdue = [r for r in still_open if date.fromisoformat(r["due_date"]) < as_of]
    return {
        "as_of": as_of.isoformat(),
        "start": start.isoformat(),
        "end": end.isoformat(),
        "total": _bucket(matched),
        "paid": _bucket(paid),
        "open": _bucket(still_open),
        "overdue": _bucket(overdue),
    }


def payments_in_range(records, *, start: date, end: date) -> tuple[dict, ...]:
    """Daftar faktur tempo yang dilunasi pada rentang tanggal tertentu."""
    matched = [
        r
        for r in records
        if r["status"] == "paid" and start.isoformat() <= r["paid_date"] <= end.isoformat()
    ]
    return tuple(sorted(matched, key=lambda r: (r["paid_date"], r["invoice_id"])))
