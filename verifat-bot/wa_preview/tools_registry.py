"""Katalog tools deterministik terstandar untuk lapisan Hibrida LLM veriFAT."""
from calendar import monthrange
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from .business_chat import (
    SOURCES,
    UNITS,
    WEEK,
    _aggregate_daily_segment,
    _credit_book,
    read,
)
from .credit_purchases import payments_in_range, summarize_open_ap, summarize_purchases
from .dialogue import Query
from .verifat import _format_idr


TOOL_SCHEMAS = (
    {
        "name": "get_cash_daily",
        "description": (
            "Ambil ringkasan kas harian satu unit bisnis untuk tanggal tertentu (YYYY-MM-DD). "
            "Kolom cash_in merepresentasikan penjualan / omzet kas harian "
            "(pemindahan internal antar rekening bank dan kas kecil tidak masuk ke cash_in)."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "entity_id": {"type": "string", "description": "ID unit bisnis berwenang."},
                "date": {"type": "string", "description": "Tanggal ISO YYYY-MM-DD."},
            },
            "required": ["entity_id", "date"],
        },
    },
    {
        "name": "get_cash_range",
        "description": (
            "Ambil ringkasan atau rincian kas serta total penjualan / omzet kas (cash_in) "
            "untuk rentang tanggal acak atau mingguan."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "entity_id": {"type": "string", "description": "ID unit bisnis berwenang."},
                "start_date": {"type": "string", "description": "Tanggal awal ISO YYYY-MM-DD."},
                "end_date": {"type": "string", "description": "Tanggal akhir ISO YYYY-MM-DD."},
                "granularity": {
                    "type": "string",
                    "enum": ["summary", "weekly", "daily"],
                    "description": "Tingkat rincian keluaran.",
                },
            },
            "required": ["entity_id", "start_date", "end_date"],
        },
    },
    {
        "name": "get_open_ap",
        "description": "Ambil ringkasan tagihan pemasok terbuka dalam 8 kelompok umur (7/14/21/21+ hari).",
        "parameters": {
            "type": "object",
            "properties": {
                "entity_id": {"type": "string", "description": "ID unit bisnis berwenang."},
                "mode": {
                    "type": "string",
                    "enum": ["all", "overdue", "urgent"],
                    "description": "Filter tagihan terbuka.",
                },
                "detail": {
                    "type": "boolean",
                    "description": "Set true jika pengguna meminta rincian atau daftar faktur per pemasok.",
                },
            },
            "required": ["entity_id"],
        },
    },
    {
        "name": "get_credit_purchases",
        "description": (
            "Ambil ringkasan atau rincian daftar faktur pembelian tempo dan tagihan pemasok pada rentang tanggal pembelian tertentu "
            "(gunakan status_filter='open' untuk tagihan bulan tertentu yang belum dibayar, dan detail=true jika pengguna meminta rincian/daftar faktur)."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "entity_id": {"type": "string", "description": "ID unit bisnis berwenang."},
                "start_date": {"type": "string", "description": "Tanggal awal pembelian YYYY-MM-DD."},
                "end_date": {"type": "string", "description": "Tanggal akhir pembelian YYYY-MM-DD."},
                "supplier_filter": {"type": "string", "description": "Filter nama pemasok opsional."},
                "status_filter": {
                    "type": "string",
                    "enum": ["all", "open", "overdue"],
                    "description": "Filter status faktur (default all).",
                },
                "detail": {
                    "type": "boolean",
                    "description": "Set true jika pengguna meminta rincian atau daftar faktur per pemasok.",
                },
            },
            "required": ["entity_id", "start_date", "end_date"],
        },
    },
    {
        "name": "get_top_suppliers_ap",
        "description": "Urutkan pemasok berdasarkan total nominal tagihan terbuka, lewat tempo, atau seluruhnya.",
        "parameters": {
            "type": "object",
            "properties": {
                "entity_id": {"type": "string", "description": "ID unit bisnis berwenang."},
                "status": {
                    "type": "string",
                    "enum": ["open", "overdue", "all"],
                    "description": "Status faktur yang diperingkat.",
                },
                "limit": {"type": "integer", "description": "Jumlah maksimum pemasok (1 sampai 10)."},
            },
            "required": ["entity_id"],
        },
    },
    {
        "name": "get_monthly_report",
        "description": "Ambil ringkasan laporan bulanan (pendapatan, laba bersih, MoM, aset, arus kas, estimasi PPh).",
        "parameters": {
            "type": "object",
            "properties": {
                "entity_id": {"type": "string", "description": "ID unit bisnis berwenang."},
                "period_id": {"type": "string", "description": "Periode bulan YYYY-MM."},
            },
            "required": ["entity_id", "period_id"],
        },
    },
    {
        "name": "compare_periods",
        "description": (
            "Bandingkan dua periode (YYYY-MM, YYYY-MM-DD untuk harian, atau YYYY-MM-DD..YYYY-MM-DD) "
            "untuk penjualan/kas (metric='cash', cash_in=omzet kas), pembelian tempo, atau laporan bulanan."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "entity_id": {"type": "string", "description": "ID unit bisnis berwenang."},
                "metric": {
                    "type": "string",
                    "enum": ["cash", "purchases", "monthly"],
                    "description": "Jenis data yang dibandingkan.",
                },
                "period_a": {"type": "string", "description": "Periode pembanding pertama."},
                "period_b": {"type": "string", "description": "Periode pembanding kedua."},
            },
            "required": ["entity_id", "metric", "period_a", "period_b"],
        },
    },
)


def _dec_str(value: Decimal) -> str:
    return f"{value.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP):.2f}"


def _pct_str(delta: Decimal, base: Decimal) -> str | None:
    if base == 0:
        return None
    pct = (delta / abs(base) * Decimal("100")).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    return f"{pct:.1f}"


def _allowed_money(allowed: set, value: Decimal):
    allowed.add(_format_idr(value))
    allowed.add(_format_idr(abs(value)))
    allowed.add(_format_idr(value, signed=True))


def _allowed_pct(allowed: set, pct_value: str | None):
    if pct_value is None:
        return
    clean = pct_value.lstrip("+")
    abs_clean = clean.lstrip("-")
    for raw in {pct_value, clean, abs_clean}:
        allowed.add(f"{raw}%")
        allowed.add(f"{raw.replace('.', ',')}%")
        if raw.endswith(".0"):
            short = raw[:-2]
            allowed.add(f"{short}%")


def _make_query(turn, entity_id: str, topic: str, cadence: str, period: str = "") -> Query:
    return Query(
        company_id=turn.company_id,
        entity_id=entity_id,
        entity_name=turn.entities[entity_id],
        topic=topic,
        cadence=cadence,
        period=period,
    )


def _serialize_invoice(inv: dict, allowed: set) -> dict:
    _allowed_money(allowed, inv["amount"])
    return {
        "invoice_id": inv["invoice_id"],
        "supplier_name": inv["supplier_name"],
        "item_name": inv["item_name"],
        "purchase_date": inv["purchase_date"],
        "term_days": inv["term_days"],
        "due_date": inv["due_date"],
        "paid_date": inv["paid_date"],
        "status": inv["status"],
        "amount": _dec_str(inv["amount"]),
        "amount_idr": _format_idr(inv["amount"]),
    }


def _parse_period_span(spec: str) -> tuple[date, date]:
    text = str(spec or "").strip()
    if ".." in text:
        left, right = text.split("..", 1)
        start, end = date.fromisoformat(left.strip()), date.fromisoformat(right.strip())
    elif len(text) == 7 and text[4] == "-":
        year, month = int(text[:4]), int(text[5:7])
        start = date(year, month, 1)
        end = date(year, month, monthrange(year, month)[1])
    else:
        day = date.fromisoformat(text)
        start, end = day, day
    if end < start:
        raise ValueError("Tanggal akhir tidak boleh sebelum tanggal awal.")
    return start, end


def _tool_get_cash_daily(args, *, turn, catalog, entity_id: str) -> dict:
    day = date.fromisoformat(str(args["date"]).strip())
    q = _make_query(turn, entity_id, "harian", "daily", day.isoformat())
    data = read(q, catalog, "daily", day.isoformat())
    allowed: set[str] = set()
    if not data:
        return {
            "tool": "get_cash_daily",
            "found": False,
            "entity_id": entity_id,
            "entity_name": turn.entities[entity_id],
            "date": day.isoformat(),
            "allowed_numbers": [],
        }
    book = _credit_book(q, catalog)
    paid = payments_in_range(book["invoices"], start=day, end=day) if book else ()
    for field in ("opening_balance", "cash_in", "cash_out", "net_cash", "closing_balance"):
        _allowed_money(allowed, data[field])
    paid_serialized = [_serialize_invoice(p, allowed) for p in paid]
    return {
        "tool": "get_cash_daily",
        "found": True,
        "entity_id": entity_id,
        "entity_name": turn.entities[entity_id],
        "date": day.isoformat(),
        "opening_balance": _dec_str(data["opening_balance"]),
        "cash_in": _dec_str(data["cash_in"]),
        "cash_out": _dec_str(data["cash_out"]),
        "net_cash": _dec_str(data["net_cash"]),
        "closing_balance": _dec_str(data["closing_balance"]),
        "paid_invoices": paid_serialized,
        "source": SOURCES.get(data["source"], data["source"]),
        "allowed_numbers": sorted(allowed),
    }


def _collect_cash_range(q, catalog, start: date, end: date):
    total_days = (end - start).days + 1
    daily_rows = []
    for offset in range(total_days):
        day = start + timedelta(days=offset)
        data = read(q, catalog, "daily", day.isoformat())
        if data is not None:
            daily_rows.append((day, data))
    covered = {day for day, _ in daily_rows}
    gaps = []
    cursor = start
    while cursor <= end:
        if cursor not in covered:
            gap_start = cursor
            while cursor <= end and cursor not in covered:
                cursor += timedelta(days=1)
            gaps.append({"start_date": gap_start.isoformat(), "end_date": (cursor - timedelta(days=1)).isoformat()})
        else:
            cursor += timedelta(days=1)
    return daily_rows, gaps


def _tool_get_cash_range(args, *, turn, catalog, entity_id: str) -> dict:
    start = date.fromisoformat(str(args["start_date"]).strip())
    end = date.fromisoformat(str(args["end_date"]).strip())
    if end < start:
        raise ValueError("Tanggal akhir tidak boleh sebelum tanggal awal.")
    granularity = str(args.get("granularity") or "summary").strip()
    if granularity not in ("summary", "weekly", "daily"):
        granularity = "summary"
    q = _make_query(turn, entity_id, "mingguan", "weekly", f"{start.isoformat()} sampai {end.isoformat()}")
    daily_rows, gaps = _collect_cash_range(q, catalog, start, end)
    allowed: set[str] = set()
    if not daily_rows:
        return {
            "tool": "get_cash_range",
            "found": False,
            "entity_id": entity_id,
            "entity_name": turn.entities[entity_id],
            "start_date": start.isoformat(),
            "end_date": end.isoformat(),
            "days_requested": (end - start).days + 1,
            "days_covered": 0,
            "gaps": gaps,
            "allowed_numbers": [],
        }

    total_in = sum((d["cash_in"] for _, d in daily_rows), Decimal("0.00"))
    total_out = sum((d["cash_out"] for _, d in daily_rows), Decimal("0.00"))
    net_cash = total_in - total_out
    opening = daily_rows[0][1]["opening_balance"]
    closing = daily_rows[-1][1]["closing_balance"]
    for val in (opening, total_in, total_out, net_cash, closing):
        _allowed_money(allowed, val)

    book = _credit_book(q, catalog)
    paid = payments_in_range(book["invoices"], start=start, end=end) if book else ()
    paid_serialized = [_serialize_invoice(p, allowed) for p in paid]

    out = {
        "tool": "get_cash_range",
        "found": True,
        "entity_id": entity_id,
        "entity_name": turn.entities[entity_id],
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "granularity": granularity,
        "days_requested": (end - start).days + 1,
        "days_covered": len(daily_rows),
        "opening_balance": _dec_str(opening),
        "cash_in": _dec_str(total_in),
        "cash_out": _dec_str(total_out),
        "net_cash": _dec_str(net_cash),
        "closing_balance": _dec_str(closing),
        "paid_invoices": paid_serialized,
        "gaps": gaps,
        "source": SOURCES["daily_transactions"],
    }
    if granularity == "daily":
        rows = []
        for day, d in daily_rows:
            for k in ("opening_balance", "cash_in", "cash_out", "net_cash", "closing_balance"):
                _allowed_money(allowed, d[k])
            rows.append(
                {
                    "date": day.isoformat(),
                    "opening_balance": _dec_str(d["opening_balance"]),
                    "cash_in": _dec_str(d["cash_in"]),
                    "cash_out": _dec_str(d["cash_out"]),
                    "net_cash": _dec_str(d["net_cash"]),
                    "closing_balance": _dec_str(d["closing_balance"]),
                }
            )
        out["daily_rows"] = rows
    elif granularity == "weekly":
        prefix = q.company_id, q.entity_id, "weekly"
        weekly_rows = []
        for period in sorted(k[3] for k in catalog if k[:3] == prefix and start.isoformat() <= k[3] <= end.isoformat()):
            w_end = date.fromisoformat(period)
            w_start = w_end - WEEK
            if w_start < start:
                continue
            w_data = read(q, catalog, "weekly", period)
            if not w_data:
                continue
            for k in ("opening_balance", "cash_in", "cash_out", "net_cash", "closing_balance"):
                _allowed_money(allowed, w_data[k])
            weekly_rows.append(
                {
                    "start_date": w_start.isoformat(),
                    "end_date": w_end.isoformat(),
                    "opening_balance": _dec_str(w_data["opening_balance"]),
                    "cash_in": _dec_str(w_data["cash_in"]),
                    "cash_out": _dec_str(w_data["cash_out"]),
                    "net_cash": _dec_str(w_data["net_cash"]),
                    "closing_balance": _dec_str(w_data["closing_balance"]),
                }
            )
        out["weekly_rows"] = weekly_rows
    out["allowed_numbers"] = sorted(allowed)
    return out


def _tool_get_open_ap(args, *, turn, catalog, entity_id: str) -> dict:
    mode = str(args.get("mode") or "all").strip()
    if mode not in ("all", "overdue", "urgent"):
        mode = "all"
    q = _make_query(turn, entity_id, "tagihan", "weekly", "")
    book = _credit_book(q, catalog)
    allowed: set[str] = set()
    if not book:
        return {
            "tool": "get_open_ap",
            "found": False,
            "entity_id": entity_id,
            "entity_name": turn.entities[entity_id],
            "allowed_numbers": [],
        }
    as_of = date.fromisoformat(book["as_of"])
    summary = summarize_open_ap(book["invoices"], as_of=as_of)
    bucket_keys = (
        "due_lt_7",
        "due_lt_14",
        "due_lt_21",
        "due_ge_21",
        "overdue_lt_7",
        "overdue_lt_14",
        "overdue_lt_21",
        "stale_ge_21",
    )
    buckets = {}
    for key in bucket_keys:
        b = summary[key]
        _allowed_money(allowed, b["amount"])
        buckets[key] = {"count": b["count"], "amount": _dec_str(b["amount"]), "amount_idr": _format_idr(b["amount"])}
    for key in ("total_open", "due_total", "overdue_total", "urgent_total"):
        _allowed_money(allowed, summary[key]["amount"])
    selected_key = {"all": "total_open", "overdue": "overdue_total", "urgent": "urgent_total"}[mode]
    invoices = [_serialize_invoice(inv, allowed) for inv in summary[selected_key]["invoices"]]
    return {
        "tool": "get_open_ap",
        "found": True,
        "entity_id": entity_id,
        "entity_name": turn.entities[entity_id],
        "as_of": summary["as_of"],
        "mode": mode,
        "detail": bool(args.get("detail", False)),
        "total_open": {"count": summary["total_open"]["count"], "amount": _dec_str(summary["total_open"]["amount"])},
        "overdue_total": {"count": summary["overdue_total"]["count"], "amount": _dec_str(summary["overdue_total"]["amount"])},
        "urgent_total": {"count": summary["urgent_total"]["count"], "amount": _dec_str(summary["urgent_total"]["amount"])},
        "buckets": buckets,
        "invoices": invoices,
        "source": SOURCES["credit_purchases"],
        "allowed_numbers": sorted(allowed),
    }


def _tool_get_credit_purchases(args, *, turn, catalog, entity_id: str) -> dict:
    start = date.fromisoformat(str(args["start_date"]).strip())
    end = date.fromisoformat(str(args["end_date"]).strip())
    if end < start:
        raise ValueError("Tanggal akhir tidak boleh sebelum tanggal awal.")
    supplier_filter = str(args.get("supplier_filter") or "").strip().lower()
    status_filter = str(args.get("status_filter") or "all").strip().lower()
    if status_filter not in ("all", "open", "overdue"):
        status_filter = "all"
    q = _make_query(turn, entity_id, "pembelian", "credit_purchases", f"{start.isoformat()} sampai {end.isoformat()}")
    book = _credit_book(q, catalog)
    allowed: set[str] = set()
    if not book:
        return {
            "tool": "get_credit_purchases",
            "found": False,
            "entity_id": entity_id,
            "entity_name": turn.entities[entity_id],
            "allowed_numbers": [],
        }
    as_of = date.fromisoformat(book["as_of"])
    records = book["invoices"]
    if supplier_filter:
        records = tuple(r for r in records if supplier_filter in r["supplier_name"].lower())
    summary = summarize_purchases(records, start=start, end=end, as_of=as_of)
    for key in ("total", "paid", "open", "overdue"):
        _allowed_money(allowed, summary[key]["amount"])
    selected_key = {"all": "total", "open": "open", "overdue": "overdue"}[status_filter]
    selected_invoices = summary[selected_key]["invoices"]
    by_supplier_map: dict[str, dict[str, Any]] = defaultdict(lambda: {"count": 0, "amount": Decimal("0.00")})
    for inv in selected_invoices:
        by_supplier_map[inv["supplier_name"]]["count"] += 1
        by_supplier_map[inv["supplier_name"]]["amount"] += inv["amount"]
    by_supplier = []
    for sup_name, agg in sorted(by_supplier_map.items(), key=lambda x: (-x[1]["amount"], x[0])):
        _allowed_money(allowed, agg["amount"])
        by_supplier.append(
            {
                "supplier_name": sup_name,
                "count": agg["count"],
                "amount": _dec_str(agg["amount"]),
                "amount_idr": _format_idr(agg["amount"]),
            }
        )
    invoices = [_serialize_invoice(inv, allowed) for inv in selected_invoices]
    return {
        "tool": "get_credit_purchases",
        "found": True,
        "entity_id": entity_id,
        "entity_name": turn.entities[entity_id],
        "as_of": book["as_of"],
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "supplier_filter": args.get("supplier_filter") or "",
        "status_filter": status_filter,
        "detail": bool(args.get("detail", False)),
        "total": {"count": summary["total"]["count"], "amount": _dec_str(summary["total"]["amount"])},
        "paid": {"count": summary["paid"]["count"], "amount": _dec_str(summary["paid"]["amount"])},
        "open": {"count": summary["open"]["count"], "amount": _dec_str(summary["open"]["amount"])},
        "overdue": {"count": summary["overdue"]["count"], "amount": _dec_str(summary["overdue"]["amount"])},
        "by_supplier": by_supplier,
        "invoices": invoices,
        "source": SOURCES["credit_purchases"],
        "allowed_numbers": sorted(allowed),
    }


def _tool_get_top_suppliers_ap(args, *, turn, catalog, entity_id: str) -> dict:
    status = str(args.get("status") or "open").strip()
    if status not in ("open", "overdue", "all"):
        status = "open"
    limit = int(args.get("limit") or 5)
    limit = max(1, min(limit, 10))
    q = _make_query(turn, entity_id, "tagihan", "weekly", "")
    book = _credit_book(q, catalog)
    allowed: set[str] = set()
    if not book:
        return {
            "tool": "get_top_suppliers_ap",
            "found": False,
            "entity_id": entity_id,
            "entity_name": turn.entities[entity_id],
            "allowed_numbers": [],
        }
    as_of = date.fromisoformat(book["as_of"])
    if status == "open":
        items = [r for r in book["invoices"] if r["status"] == "open"]
    elif status == "overdue":
        items = [r for r in book["invoices"] if r["status"] == "open" and date.fromisoformat(r["due_date"]) < as_of]
    else:
        items = list(book["invoices"])

    grouped: dict[str, dict[str, Any]] = defaultdict(lambda: {"count": 0, "amount": Decimal("0.00"), "invoice_ids": []})
    for inv in items:
        entry = grouped[inv["supplier_name"]]
        entry["count"] += 1
        entry["amount"] += inv["amount"]
        entry["invoice_ids"].append(inv["invoice_id"])

    ranked = sorted(grouped.items(), key=lambda x: (-x[1]["amount"], x[0]))[:limit]
    suppliers = []
    for sup_name, agg in ranked:
        _allowed_money(allowed, agg["amount"])
        suppliers.append(
            {
                "supplier_name": sup_name,
                "invoice_count": agg["count"],
                "total_amount": _dec_str(agg["amount"]),
                "total_amount_idr": _format_idr(agg["amount"]),
                "invoice_ids": agg["invoice_ids"],
            }
        )
    grand_total = sum((r["amount"] for r in items), Decimal("0.00"))
    _allowed_money(allowed, grand_total)
    return {
        "tool": "get_top_suppliers_ap",
        "found": True,
        "entity_id": entity_id,
        "entity_name": turn.entities[entity_id],
        "as_of": book["as_of"],
        "status": status,
        "grand_total": _dec_str(grand_total),
        "suppliers": suppliers,
        "source": SOURCES["credit_purchases"],
        "allowed_numbers": sorted(allowed),
    }


def _tool_get_monthly_report(args, *, turn, catalog, entity_id: str) -> dict:
    period_id = str(args["period_id"]).strip()
    end_d = date.fromisoformat(period_id + "-01")
    q = _make_query(turn, entity_id, "bulanan", "monthly", period_id)
    data = read(q, catalog, "monthly", period_id)
    allowed: set[str] = set()
    if not data:
        return {
            "tool": "get_monthly_report",
            "found": False,
            "entity_id": entity_id,
            "entity_name": turn.entities[entity_id],
            "period_id": period_id,
            "allowed_numbers": [],
        }
    prev_idx = end_d.year * 12 + end_d.month - 2
    py, pm = divmod(prev_idx, 12)
    prev_period = f"{py:04d}-{pm + 1:02d}"
    prev_data = read(q, catalog, "monthly", prev_period)
    mom_delta = data["revenue"] - prev_data["revenue"] if prev_data else None
    mom_pct = _pct_str(mom_delta, prev_data["revenue"]) if (prev_data and mom_delta is not None) else None

    for field in ("revenue", "net_income", "total_assets", "operating_cashflow", "estimated_cit"):
        _allowed_money(allowed, data[field])
    if mom_delta is not None:
        _allowed_money(allowed, mom_delta)
        _allowed_pct(allowed, mom_pct)
    if prev_data:
        _allowed_money(allowed, prev_data["revenue"])

    return {
        "tool": "get_monthly_report",
        "found": True,
        "entity_id": entity_id,
        "entity_name": turn.entities[entity_id],
        "period_id": period_id,
        "revenue": _dec_str(data["revenue"]),
        "net_income": _dec_str(data["net_income"]),
        "mom_delta": _dec_str(mom_delta) if mom_delta is not None else None,
        "mom_pct": mom_pct,
        "total_assets": _dec_str(data["total_assets"]),
        "operating_cashflow": _dec_str(data["operating_cashflow"]),
        "estimated_cit": _dec_str(data["estimated_cit"]),
        "source": SOURCES["monthly_reports"],
        "allowed_numbers": sorted(allowed),
    }


def _tool_compare_periods(args, *, turn, catalog, entity_id: str) -> dict:
    metric = str(args["metric"]).strip()
    if metric not in ("cash", "purchases", "monthly"):
        raise ValueError("Metrik perbandingan harus cash, purchases, atau monthly.")
    period_a = str(args["period_a"]).strip()
    period_b = str(args["period_b"]).strip()
    allowed: set[str] = set()

    def _delta_block(val_a: Decimal, val_b: Decimal) -> dict:
        diff = val_b - val_a
        pct = _pct_str(diff, val_a)
        _allowed_money(allowed, val_a)
        _allowed_money(allowed, val_b)
        _allowed_money(allowed, diff)
        _allowed_pct(allowed, pct)
        return {
            "period_a": _dec_str(val_a),
            "period_b": _dec_str(val_b),
            "delta": _dec_str(diff),
            "pct_change": pct,
        }

    if metric == "monthly":
        q = _make_query(turn, entity_id, "bulanan", "monthly", period_a)
        a_data = read(q, catalog, "monthly", period_a)
        b_data = read(q, catalog, "monthly", period_b)
        if not a_data or not b_data:
            return {
                "tool": "compare_periods",
                "found": False,
                "entity_id": entity_id,
                "entity_name": turn.entities[entity_id],
                "metric": metric,
                "period_a": period_a,
                "period_b": period_b,
                "allowed_numbers": [],
            }
        deltas = {
            field: _delta_block(a_data[field], b_data[field])
            for field in ("revenue", "net_income", "total_assets", "operating_cashflow", "estimated_cit")
        }
        source = SOURCES["monthly_reports"]
    elif metric == "cash":
        start_a, end_a = _parse_period_span(period_a)
        start_b, end_b = _parse_period_span(period_b)
        q = _make_query(turn, entity_id, "mingguan", "weekly", "")
        rows_a, _ = _collect_cash_range(q, catalog, start_a, end_a)
        rows_b, _ = _collect_cash_range(q, catalog, start_b, end_b)
        if not rows_a or not rows_b:
            return {
                "tool": "compare_periods",
                "found": False,
                "entity_id": entity_id,
                "entity_name": turn.entities[entity_id],
                "metric": metric,
                "period_a": period_a,
                "period_b": period_b,
                "allowed_numbers": [],
            }
        agg_a = _aggregate_daily_segment(rows_a)
        agg_b = _aggregate_daily_segment(rows_b)
        deltas = {
            field: _delta_block(agg_a[field], agg_b[field])
            for field in ("cash_in", "cash_out", "net_cash", "closing_balance")
        }
        source = SOURCES["daily_transactions"]
    else:
        start_a, end_a = _parse_period_span(period_a)
        start_b, end_b = _parse_period_span(period_b)
        q = _make_query(turn, entity_id, "pembelian", "credit_purchases", "")
        book = _credit_book(q, catalog)
        if not book:
            return {
                "tool": "compare_periods",
                "found": False,
                "entity_id": entity_id,
                "entity_name": turn.entities[entity_id],
                "metric": metric,
                "period_a": period_a,
                "period_b": period_b,
                "allowed_numbers": [],
            }
        as_of = date.fromisoformat(book["as_of"])
        sum_a = summarize_purchases(book["invoices"], start=start_a, end=end_a, as_of=as_of)
        sum_b = summarize_purchases(book["invoices"], start=start_b, end=end_b, as_of=as_of)
        deltas = {
            field: _delta_block(sum_a[field]["amount"], sum_b[field]["amount"])
            for field in ("total", "paid", "open", "overdue")
        }
        source = SOURCES["credit_purchases"]

    return {
        "tool": "compare_periods",
        "found": True,
        "entity_id": entity_id,
        "entity_name": turn.entities[entity_id],
        "metric": metric,
        "period_a": period_a,
        "period_b": period_b,
        "deltas": deltas,
        "source": source,
        "allowed_numbers": sorted(allowed),
    }


_DISPATCH = {
    "get_cash_daily": _tool_get_cash_daily,
    "get_cash_range": _tool_get_cash_range,
    "get_open_ap": _tool_get_open_ap,
    "get_credit_purchases": _tool_get_credit_purchases,
    "get_top_suppliers_ap": _tool_get_top_suppliers_ap,
    "get_monthly_report": _tool_get_monthly_report,
    "compare_periods": _tool_compare_periods,
}


def execute_tool(name: str, args: dict, *, turn, catalog) -> dict:
    """Validasi hak akses entity_id di server dan jalankan tool deterministik."""
    if name not in _DISPATCH:
        raise ValueError(f"Tool tidak dikenal: {name}")
    if not isinstance(args, dict):
        raise ValueError("Argumen tool harus berupa objek JSON.")
    entity_id = str(args.get("entity_id") or "").strip()
    if not entity_id or entity_id not in turn.entities:
        raise PermissionError("Unit bisnis tidak termasuk dalam hak akses Anda.")
    if entity_id not in UNITS:
        raise ValueError("Unit bisnis tidak terdaftar pada buku uji.")
    return _DISPATCH[name](args, turn=turn, catalog=catalog, entity_id=entity_id)
