"""Sumber format tunggal (Single Source of Truth) untuk seluruh kartu WhatsApp bot veriFAT."""
from datetime import date
from decimal import Decimal

from .business_chat import _format_invoice_list
from .message_layout import sections
from .report_dates import compact_period, display_period, long_date
from .verifat import _format_idr


def _money(val_str: str, *, signed: bool = False) -> str:
    return _format_idr(Decimal(str(val_str)), signed=signed)


def format_period_label(spec: str) -> str:
    text = str(spec or "").strip()
    try:
        if ".." in text:
            left, right = text.split("..", 1)
            return compact_period(date.fromisoformat(left.strip()), date.fromisoformat(right.strip()))
        if len(text) == 10 and text[4] == "-" and text[7] == "-":
            return long_date(text)
        if len(text) == 7 and text[4] == "-":
            return display_period(text)
    except ValueError:
        pass
    return text


def format_pct_id(pct_str: str | None) -> str:
    if pct_str is None:
        return ""
    val = Decimal(str(pct_str))
    sign = "+" if val > 0 else ""
    return f"{sign}{val:.1f}%".replace(".", ",")


def _hydrate_invoices(invoices) -> tuple[dict, ...]:
    hydrated = []
    for inv in invoices:
        hydrated.append(
            {
                **inv,
                "amount": inv["amount"] if isinstance(inv["amount"], Decimal) else Decimal(str(inv["amount"])),
            }
        )
    return tuple(hydrated)


def format_compare_periods_card(result: dict, *, unit: str) -> str:
    metric_label = {"cash": "Kas", "purchases": "Pembelian tempo", "monthly": "Laporan bulanan"}.get(
        result.get("metric", ""), "Keuangan"
    )
    pa_label = format_period_label(result["period_a"])
    pb_label = format_period_label(result["period_b"])
    header = f"Perbandingan {metric_label} {unit}\n{pa_label} vs {pb_label}"
    field_labels = {
        "revenue": "Pendapatan",
        "net_income": "Laba bersih",
        "total_assets": "Total aset",
        "operating_cashflow": "Arus kas operasi",
        "estimated_cit": "Estimasi PPh badan",
        "cash_in": "Penjualan (kas masuk)",
        "cash_out": "Kas keluar",
        "net_cash": "Arus kas bersih",
        "closing_balance": "Saldo akhir",
        "total": "Total pembelian",
        "paid": "Sudah lunas",
        "open": "Masih terbuka",
        "overdue": "Lewat tempo",
    }
    highlight_fields = {"closing_balance", "net_income", "total"}
    lines = []
    for field, block in result.get("deltas", {}).items():
        label = field_labels.get(field, field)
        delta = Decimal(str(block["delta"]))
        pct = format_pct_id(block.get("pct_change"))
        if delta > 0:
            change_desc = f"naik {_money(str(delta))}" + (f" / {pct}" if pct else "")
        elif delta < 0:
            change_desc = f"turun {_money(str(abs(delta)))}" + (f" / {pct}" if pct else "")
        else:
            change_desc = "tetap"
        row_text = f"{label}: {_money(block['period_a'])} -> {_money(block['period_b'])} ({change_desc})"
        if field in highlight_fields:
            lines.append(f"- *{row_text}*")
        else:
            lines.append(f"- {row_text}")
    return sections(header, "\n".join(lines), "Sumber: " + result["source"])


def format_top_suppliers_card(result: dict, *, unit: str) -> str:
    status_label = {"open": "terbuka", "overdue": "lewat tempo", "all": "seluruhnya"}.get(
        result.get("status", "open"), "terbuka"
    )
    as_of_label = long_date(result["as_of"])
    header = f"Peringkat pemasok tagihan {status_label} {unit}\nPer {as_of_label}"
    total_invoices = sum(int(item["invoice_count"]) for item in result.get("suppliers", ()))
    total_line = f"*Total kategori {_money(result['grand_total'])} ({total_invoices} faktur)*"
    suppliers = result.get("suppliers", ())
    if not suppliers:
        body = "Tidak ada faktur pada kategori ini."
    else:
        blocks = []
        for idx, item in enumerate(suppliers, start=1):
            blocks.append(
                "\n".join(
                    (
                        f"{idx}. {item['supplier_name']}",
                        f"- Nominal {_money(item['total_amount'])}",
                        f"- Jumlah {item['invoice_count']} faktur",
                    )
                )
            )
        body = "\n\n".join(blocks)
    return sections(header, total_line, body, "Sumber: " + result["source"])


def format_filtered_purchases_card(result: dict, *, unit: str) -> str:
    start = date.fromisoformat(result["start_date"])
    end = date.fromisoformat(result["end_date"])
    status_filter = result.get("status_filter", "all")
    status_note = {"open": "belum dibayar", "overdue": "lewat tempo"}.get(status_filter, "")
    suffix = " (Rincian)" if result.get("detail") else ""
    header = f"Pembelian tempo {unit}{suffix}\n{compact_period(start, end)}"
    if status_note:
        header += f"\nFilter status: {status_note}"
    if result.get("supplier_filter"):
        header += f"\nFilter pemasok: {result['supplier_filter']}"

    selected_key = {"all": "total", "open": "open", "overdue": "overdue"}.get(status_filter, "total")
    sel = result[selected_key]
    total_heading = f"Total {status_note}" if status_note else "Total pembelian tempo"
    total_line = f"*{total_heading} {_money(sel['amount'])} ({sel['count']} faktur)*"

    if result.get("detail"):
        as_of = date.fromisoformat(result.get("as_of") or result["end_date"])
        invoice_block = _format_invoice_list(
            _hydrate_invoices(result.get("invoices", ())),
            as_of,
            include_purchase=True,
        )
        return sections(header, total_line, invoice_block, "Sumber: " + result["source"])

    body = "\n".join(
        (
            f"*Total pembelian tempo {_money(result['total']['amount'])} ({result['total']['count']} faktur)*",
            f"- Sudah lunas {_money(result['paid']['amount'])} ({result['paid']['count']} faktur)",
            f"- Masih terbuka {_money(result['open']['amount'])} ({result['open']['count']} faktur)",
            f"- Termasuk lewat tempo {_money(result['overdue']['amount'])} ({result['overdue']['count']} faktur)",
        )
    )
    return sections(
        header,
        body,
        "Sumber: " + result["source"],
        'Ketik "rincian" untuk melihat daftar faktur dan pemasoknya.',
    )


def format_open_ap_card(result: dict, *, unit: str) -> str:
    mode = result.get("mode", "all")
    mode_title = {"overdue": "Tagihan lewat tempo", "urgent": "Tagihan jatuh tempo"}.get(mode, "Tagihan tempo")
    suffix = " (Rincian)" if result.get("detail") else ""
    as_of = date.fromisoformat(result["as_of"])
    header = f"{mode_title} {unit}{suffix}\nPer {long_date(result['as_of'])}"
    selected_key = {"all": "total_open", "overdue": "overdue_total", "urgent": "urgent_total"}.get(mode, "total_open")
    sel = result[selected_key]
    total_label = {
        "all": "Total tagihan terbuka",
        "overdue": "Total lewat tempo",
        "urgent": "Total tagihan mendesak",
    }.get(mode, "Total tagihan terbuka")
    total_line = f"*{total_label} {_money(sel['amount'])} ({sel['count']} faktur)*"

    if result.get("detail"):
        invoice_block = _format_invoice_list(_hydrate_invoices(result.get("invoices", ())), as_of)
        return sections(header, total_line, invoice_block, "Sumber: " + result["source"])

    buckets = result.get("buckets", {})
    overdue_lines = (
        f"- Lewat tempo kurang dari 7 hari {_money(buckets['overdue_lt_7']['amount'])} ({buckets['overdue_lt_7']['count']} faktur)",
        f"- Lewat tempo kurang dari 14 hari {_money(buckets['overdue_lt_14']['amount'])} ({buckets['overdue_lt_14']['count']} faktur)",
        f"- Lewat tempo kurang dari 21 hari {_money(buckets['overdue_lt_21']['amount'])} ({buckets['overdue_lt_21']['count']} faktur)",
        f"- Nota lama lewat 21 hari {_money(buckets['stale_ge_21']['amount'])} ({buckets['stale_ge_21']['count']} faktur)",
    )
    due_lines = (
        f"- Jatuh tempo kurang dari 7 hari {_money(buckets['due_lt_7']['amount'])} ({buckets['due_lt_7']['count']} faktur)",
        f"- Jatuh tempo kurang dari 14 hari {_money(buckets['due_lt_14']['amount'])} ({buckets['due_lt_14']['count']} faktur)",
        f"- Jatuh tempo kurang dari 21 hari {_money(buckets['due_lt_21']['amount'])} ({buckets['due_lt_21']['count']} faktur)",
        f"- Jatuh tempo lebih dari 21 hari {_money(buckets['due_ge_21']['amount'])} ({buckets['due_ge_21']['count']} faktur)",
    )
    if mode == "overdue":
        body = "\n".join((total_line, *overdue_lines))
        return sections(header, body, "Sumber: " + result["source"], 'Ketik "rincian" untuk melihat daftar faktur dan pemasoknya.')
    if mode == "urgent":
        body = "\n".join((total_line, due_lines[0], *overdue_lines))
        return sections(header, body, "Sumber: " + result["source"], 'Ketik "rincian" untuk melihat daftar faktur dan pemasoknya.')
    due_block = "\n".join(("Akan jatuh tempo", *due_lines))
    overdue_block = "\n".join(("Sudah lewat tempo", *overdue_lines))
    return sections(
        header,
        total_line,
        due_block,
        overdue_block,
        "Sumber: " + result["source"],
        'Ketik "rincian" untuk melihat daftar faktur dan pemasoknya.',
    )
