"""Percakapan berdasarkan buku contoh lokal."""
from datetime import date, timedelta
from decimal import Decimal

from .business_examples import CASH, COMPANY, SPEND, UNITS, check_amounts
from .credit_purchases import payments_in_range, summarize_due_week, summarize_open_ap, summarize_purchases
from .dialogue import NET_DEFINITION, Offer, Reply, TOPICS
from .chat_words import UNIT_NAMES
from .message_layout import sections
from .report_dates import bounds, compact_period, display_period, long_date, range_label
from .verifat import _format_idr


SOURCES = {
    "daily_transactions": "transaksi harian dummy",
    "fact_cash_weekly": "cuplikan kas mingguan DuckDB dummy",
    "fact_spend_monthly": "cuplikan belanja bulanan DuckDB dummy",
    "credit_purchases": "buku pembelian bahan baku tempo uji",
    "monthly_reports": "buku laporan bulanan uji (pilot)",
}
CASH_LABELS = dict(zip(CASH, ("Saldo awal", "Penjualan (kas masuk)", "Kas keluar", "Arus kas bersih", "Saldo akhir")))
SPEND_LABELS = dict(zip(SPEND, ("Total belanja", "Tagihan terbuka", "Tagihan lewat tempo")))
FLOW_FIELDS = {
    "saldo awal": ("opening_balance",),
    "masuk": ("cash_in",),
    "keluar": ("cash_out",),
    "masuk dan kas keluar": ("cash_in", "cash_out"),
}
WEEK = timedelta(days=6)
CASH_EXPLANATIONS = ("movement", "purpose", "net_definition")


def label(first, last):
    start = long_date(first.isoformat())
    return start if first == last else start + " sampai " + long_date(last.isoformat())


def read(q, catalog, cadence, period):
    key = (q.company_id, q.entity_id, cadence, period)
    row = catalog.get(key)
    if row is None:
        return None
    data = row["demo"]
    for layer in (row, data):
        if (tuple(layer[f] for f in ("company_id", "entity_id", "cadence", "period")) != key
                or layer["entity_name"] != UNITS[q.entity_id]):
            raise ValueError("Cakupan berbeda.")
    if cadence == "weekly":
        if date.fromisoformat(period).weekday() != 6:
            raise ValueError("Penutupan pekan berbeda.")
        if data.get("source") not in ("daily_transactions", "fact_cash_weekly"):
            raise ValueError("Asal data berbeda.")
        expected = data["source"]
    elif cadence == "daily":
        date.fromisoformat(period)
        expected = "daily_transactions"
    elif cadence == "spend_monthly":
        date.fromisoformat(period + "-01")
        expected = "fact_spend_monthly"
    elif cadence == "monthly":
        expected = "monthly_reports"
    else:
        raise ValueError("Periode di luar buku.")
    if data["source"] != expected:
        raise ValueError("Asal data berbeda.")
    return dict(source=expected, **check_amounts(data, expected))


def lines(data, q):
    spend = data["source"] == "fact_spend_monthly"
    labels = SPEND_LABELS if spend else CASH_LABELS
    summary = ("opening_balance", "cash_in", "cash_out", "closing_balance")
    fields = labels if q.detail or spend else summary
    if q.flow and not q.detail:
        fields = FLOW_FIELDS[q.flow]
    amounts = [f"- {labels[key]} {_format_idr(data[key])}" for key in fields]
    if not spend and not q.detail and not q.flow:
        amounts[-1] = f"- *{labels['closing_balance']} {_format_idr(data['closing_balance'])}*"
        net = data["net_cash"]
        change = "Saldo naik" if net > 0 else "Saldo turun"
        amounts.insert(-1, f"- {change} {_format_idr(abs(net))}" if net else "- Saldo tetap")
    source = "Sumber: " + SOURCES[data["source"]]
    if data["source"] == "fact_cash_weekly" and not q.detail:
        source = "Angka dari buku kas mingguan uji."
    return sections("\n".join(amounts), source)


def ask(text, question, topic, period, *, detail=False, flow=""):
    return Reply(sections(text, question), Offer(topic, period, detail, question, flow))


def date_list(q, catalog, unit):
    prefix = q.company_id, q.entity_id, "daily"
    periods = tuple(sorted(k[3] for k in catalog if k[:3] == prefix and read(q, catalog, "daily", k[3])))
    if not periods:
        note = unit + "\nBelum ada tanggal kas harian untuk unit ini."
        weekly = q.company_id, q.entity_id, "weekly"
        latest = max((k[3] for k in catalog if k[:3] == weekly), default=None)
        if latest and read(q, catalog, "weekly", latest):
            last = date.fromisoformat(latest)
            first = last - WEEK
            return ask(note, f"Mau lihat kas pekan {label(first, last)}?", "mingguan", range_label(first, last))
        return Reply(note)
    groups = []
    start = last = date.fromisoformat(periods[0])
    for period in periods[1:]:
        day = date.fromisoformat(period)
        if (day - last).days != 1:
            groups.append(label(start, last))
            start = day
        last = day
    groups.append(label(start, last))
    question = "Mau lihat tanggal berapa?"
    return Reply("\n".join([unit, "Data kas harian uji tersedia untuk", *groups, question]),
                 Offer(q.topic, "", question=question, choices=periods, flow="calendar"))


def _credit_book(q, catalog):
    row = catalog.get((q.company_id, q.entity_id, "credit_purchases", "active"))
    if row is None:
        return None
    data = row["demo"]
    if (
        data.get("company_id") != q.company_id
        or data.get("entity_id") != q.entity_id
        or data.get("entity_name") != UNITS[q.entity_id]
        or data.get("source") != "credit_purchases"
    ):
        raise ValueError("Buku pembelian tempo tidak sesuai.")
    return data


def _short_period(start: date, end: date) -> str:
    months = ("", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des")
    if start.year == end.year and start.month == end.month:
        return f"{start.day} sampai {end.day} {months[end.month]}"
    if start.year == end.year:
        return f"{start.day} {months[start.month]} sampai {end.day} {months[end.month]}"
    return f"{start.day} {months[start.month]} {start.year} sampai {end.day} {months[end.month]} {end.year}"


def explain_cash(data, flow, *, payments=(), is_weekly=False):
    source_parts = [SOURCES[data["source"]]]
    if payments:
        source_parts.append(SOURCES["credit_purchases"])
    source = "Sumber data berupa " + " dan ".join(source_parts) + "."
    scope_word = "pekan ini" if is_weekly else "tanggal ini"
    book_word = "buku kas mingguan uji" if is_weekly else "buku kas harian uji"

    if flow == "purpose":
        if not payments:
            return (
                f"Tidak ada pelunasan pembelian bahan baku tempo yang tercatat pada {scope_word}. "
                f"Buku ini belum mencatat tujuan pembayaran atau penerimanya.\n{source}"
            )
        total_paid = sum((p["amount"] for p in payments), Decimal("0.00"))
        out = ["Pelunasan pembelian bahan baku tempo tercatat:"]
        for p in payments:
            when_note = f" (dibayar {long_date(p['paid_date'])})" if is_weekly else ""
            out.append(
                f"- {p['invoice_id']} · {p['supplier_name']} ({p['item_name']}) {_format_idr(p['amount'])}{when_note}"
            )
        out.append(f"Total pelunasan bahan baku tempo {_format_idr(total_paid)}")
        remainder = data["cash_out"] - total_paid
        if remainder > 0:
            out.append(
                f"Sisa kas keluar {_format_idr(remainder)} di luar pelunasan bahan baku tempo belum dirinci pada {book_word}."
            )
        out.append(source)
        return "\n".join(out)

    net = data["net_cash"]
    if net:
        direction = "naik" if net > 0 else "turun"
        change = f"Saldo {direction} {_format_idr(abs(net))} dari saldo awal."
    else:
        change = "Saldo tetap karena kas masuk sama dengan kas keluar."
    result = [NET_DEFINITION] if flow == "net_definition" else []
    result.extend([f"Penjualan (kas masuk) {_format_idr(data['cash_in'])}", f"Kas keluar {_format_idr(data['cash_out'])}", change])
    if flow == "movement":
        if payments:
            total_paid = sum((p["amount"] for p in payments), Decimal("0.00"))
            suppliers = ", ".join(dict.fromkeys(p["supplier_name"] for p in payments))
            remainder = data["cash_out"] - total_paid
            result.append(
                f"Tercatat pelunasan pembelian bahan baku tempo {_format_idr(total_paid)} ({suppliers})."
            )
            if remainder > 0:
                result.append(
                    f"Sisa kas keluar {_format_idr(remainder)} di luar pelunasan tersebut belum dirinci pada {book_word}."
                )
        else:
            result.append("Buku ini belum mencatat tujuan pembayaran atau penerimanya.")
    return "\n".join([*result, source])


def daily(q, catalog, unit):
    if q.flow == "dates":
        return date_list(q, catalog, unit)
    day = date.fromisoformat(q.period)
    day_label = long_date(q.period)
    title = f"Kas harian {unit}\n{day_label}"
    data = read(q, catalog, "daily", q.period)
    if q.flow in CASH_EXPLANATIONS:
        if not data:
            return Reply(sections(title, "Data kas harian untuk menjelaskan transaksi ini belum tersedia."))
        book = _credit_book(q, catalog)
        paid = payments_in_range(book["invoices"], start=day, end=day) if book else ()
        return Reply(sections(title, explain_cash(data, q.flow, payments=paid, is_weekly=False)))
    if data:
        return Reply(sections(title, lines(data, q)))
    subject = "saldo awal" if q.flow == "saldo awal" else f"kas {q.flow}".strip()
    description = f"Data {subject} harian {unit} untuk "
    first = day - timedelta(days=day.weekday())
    if first.toordinal()+6 <= date.max.toordinal():
        last = first+WEEK
        if read(q, catalog, "weekly", last.isoformat()):
            week = compact_period(first, last)
            if first.year == last.year:
                week = week.rsplit(" ", 1)[0]
                day_label = day_label.rsplit(" ", 1)[0]
            note = f"{description}{day_label} belum tersedia."
            return ask(note, f"Ada rekap {week}. Mau lihat {subject} mingguannya?",
                       "mingguan", range_label(first, last), flow=q.flow)
    return Reply(sections(f"{description}{day_label} belum tersedia.",
                          'Ketik "tanggal tersedia" untuk mencari data harian.'))


def _short_day(day: date) -> str:
    months = ("", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des")
    return f"{day.day} {months[day.month]}"


def _is_aligned_weeks(first: date, last: date) -> bool:
    return first.weekday() == 0 and last.weekday() == 6 and (last - first).days % 7 == 6


def _aggregate_daily_segment(segment):
    opening = segment[0][1]["opening_balance"]
    total_in = sum((d["cash_in"] for _, d in segment), Decimal("0.00"))
    total_out = sum((d["cash_out"] for _, d in segment), Decimal("0.00"))
    net = total_in - total_out
    closing = segment[-1][1]["closing_balance"]
    if opening + net != closing:
        raise ValueError("Saldo rentang harian tidak cocok.")
    return {
        "source": "daily_transactions",
        "opening_balance": opening,
        "cash_in": total_in,
        "cash_out": total_out,
        "net_cash": net,
        "closing_balance": closing,
    }


def _custom_range_reply(q, catalog, unit, first: date, last: date):
    total_days = (last - first).days + 1
    daily_rows = []
    for offset in range(total_days):
        day = first + timedelta(days=offset)
        data = read(q, catalog, "daily", day.isoformat())
        if data is not None:
            daily_rows.append((day, data))

    if len(daily_rows) == total_days:
        agg = _aggregate_daily_segment(daily_rows)
        header = f"Kas periode {unit}\n{compact_period(first, last)} ({total_days} hari)"
        if q.flow in CASH_EXPLANATIONS:
            book = _credit_book(q, catalog)
            paid = payments_in_range(book["invoices"], start=first, end=last) if book else ()
            return Reply(sections(header, explain_cash(agg, q.flow, payments=paid, is_weekly=True)))
        if q.detail:
            day_lines = []
            for day, d in daily_rows:
                if q.flow:
                    parts = [f"{CASH_LABELS[k]} {_format_idr(d[k])}" for k in FLOW_FIELDS[q.flow]]
                    day_lines.append(f"- {_short_day(day)}: {', '.join(parts)}")
                else:
                    day_lines.append(
                        f"- {_short_day(day)}: masuk {_format_idr(d['cash_in'])}, keluar {_format_idr(d['cash_out'])}, akhir {_format_idr(d['closing_balance'])}"
                    )
            net = agg["net_cash"]
            change = (
                f"- Saldo naik {_format_idr(net)}"
                if net > 0
                else (f"- Saldo turun {_format_idr(abs(net))}" if net < 0 else "- Saldo tetap")
            )
            totals = "\n".join(
                (
                    f"- Saldo awal periode {_format_idr(agg['opening_balance'])}",
                    f"- Total penjualan (kas masuk) {_format_idr(agg['cash_in'])}",
                    f"- Total kas keluar {_format_idr(agg['cash_out'])}",
                    change,
                    f"- *Saldo akhir periode {_format_idr(agg['closing_balance'])}*",
                )
            )
            title = f"Kas periode {unit} (Rincian)\n{compact_period(first, last)} ({total_days} hari)"
            return Reply(sections(title, "\n".join(day_lines), totals, "Sumber: " + SOURCES["daily_transactions"]))
        return Reply(sections(header, lines(agg, q), 'Ketik "rincian" untuk melihat per hari.'))

    if q.flow in CASH_EXPLANATIONS:
        return Reply(sections(f"Kas periode {unit}", "Data kas lengkap untuk menjelaskan rentang ini belum tersedia."))

    # Partial or empty daily coverage: combine contiguous daily segments, non-overlapping full weeks, and honest gaps.
    segments = []
    if daily_rows:
        seg = [daily_rows[0]]
        for item in daily_rows[1:]:
            if (item[0] - seg[-1][0]).days == 1:
                seg.append(item)
            else:
                segments.append(("daily", seg[0][0], seg[-1][0], seg))
                seg = [item]
        segments.append(("daily", seg[0][0], seg[-1][0], seg))

    covered = {day for day, _ in daily_rows}
    prefix = q.company_id, q.entity_id, "weekly"
    for period in sorted(k[3] for k in catalog if k[:3] == prefix and first.isoformat() <= k[3] <= last.isoformat()):
        end = date.fromisoformat(period)
        start = end - WEEK
        if start < first:
            continue
        if any((start + timedelta(days=i)) in covered for i in range(7)):
            continue
        segments.append(("weekly", start, end, read(q, catalog, "weekly", period)))
    segments.sort(key=lambda item: item[1])

    blocks = []
    cursor = first.toordinal()

    def gap(stop):
        if cursor <= stop:
            missing = label(date.fromordinal(cursor), date.fromordinal(stop))
            blocks.append("Belum ada data kas untuk " + missing + ".")

    for kind, start, end, payload in segments:
        gap(start.toordinal() - 1)
        if kind == "daily":
            agg = _aggregate_daily_segment(payload)
            blocks.append(sections(f"{compact_period(start, end)} ({len(payload)} hari)", lines(agg, q)))
        else:
            blocks.append(sections(compact_period(start, end), lines(payload, q)))
        cursor = end.toordinal() + 1
    gap(last.toordinal())
    return Reply(f"Kas periode {unit}\n" + sections(*blocks))


def weekly(q, catalog, unit):
    first, last = bounds(q.period)
    if not _is_aligned_weeks(first, last):
        return _custom_range_reply(q, catalog, unit, first, last)
    prefix = q.company_id, q.entity_id, "weekly"
    periods = sorted(k[3] for k in catalog if k[:3] == prefix and first.isoformat() <= k[3] <= last.isoformat())
    matched = []
    for period in periods:
        end = date.fromisoformat(period)
        start = end - WEEK
        if start < first:
            continue
        matched.append((start, end, read(q, catalog, "weekly", period)))

    if q.flow in CASH_EXPLANATIONS:
        if len(matched) != 1 or (last - first).days != 6:
            return Reply(
                sections(
                    f"Kas mingguan {unit}",
                    "Rentang ini mencakup beberapa pekan. Pilih satu pekan tertentu agar penjelasannya tepat sasaran.",
                )
            )
        start, end, data = matched[0]
        book = _credit_book(q, catalog)
        paid = payments_in_range(book["invoices"], start=start, end=end) if book else ()
        title = f"Kas mingguan {unit}\n{compact_period(start, end)}"
        return Reply(sections(title, explain_cash(data, q.flow, payments=paid, is_weekly=True)))

    if len(matched) >= 4 and not q.detail:
        header = f"Kas mingguan {unit}\n{compact_period(matched[0][0], matched[-1][1])} ({len(matched)} pekan)"
        rows_text = []
        for start, end, data in matched:
            short = _short_period(start, end)
            if q.flow:
                parts = [f"{CASH_LABELS[k]} {_format_idr(data[k])}" for k in FLOW_FIELDS[q.flow]]
                rows_text.append(f"- {short}: {', '.join(parts)}")
            else:
                net = data["net_cash"]
                move = (
                    f"naik {_format_idr(net)}"
                    if net > 0
                    else (f"turun {_format_idr(abs(net))}" if net < 0 else "tetap")
                )
                rows_text.append(f"- {short}: {move}, akhir {_format_idr(data['closing_balance'])}")

        total_in = sum((d["cash_in"] for _, _, d in matched), Decimal("0.00"))
        total_out = sum((d["cash_out"] for _, _, d in matched), Decimal("0.00"))
        total_net = total_in - total_out
        if q.flow == "masuk":
            totals = [f"- *Total penjualan (kas masuk) {_format_idr(total_in)}*"]
        elif q.flow == "keluar":
            totals = [f"- *Total kas keluar {_format_idr(total_out)}*"]
        elif q.flow == "saldo awal":
            totals = [f"- *Saldo awal periode {_format_idr(matched[0][2]['opening_balance'])}*"]
        elif q.flow == "masuk dan kas keluar":
            totals = [f"- Total penjualan (kas masuk) {_format_idr(total_in)}", f"- Total kas keluar {_format_idr(total_out)}"]
        else:
            change = (
                f"- Saldo naik {_format_idr(total_net)}"
                if total_net > 0
                else (f"- Saldo turun {_format_idr(abs(total_net))}" if total_net < 0 else "- Saldo tetap")
            )
            totals = [
                f"- Saldo awal periode {_format_idr(matched[0][2]['opening_balance'])}",
                f"- Total penjualan (kas masuk) {_format_idr(total_in)}",
                f"- Total kas keluar {_format_idr(total_out)}",
                change,
                f"- *Saldo akhir periode {_format_idr(matched[-1][2]['closing_balance'])}*",
            ]
        sources = {d["source"] for _, _, d in matched}
        if sources == {"fact_cash_weekly"}:
            source_line = "Angka dari buku kas mingguan uji."
        elif sources == {"daily_transactions"}:
            source_line = "Sumber: transaksi harian dummy"
        else:
            source_line = "Sumber: buku kas mingguan uji dan transaksi harian dummy."
        return Reply(
            sections(
                header,
                "\n".join(rows_text),
                "\n".join(totals),
                source_line,
                'Ketik "rincian" atau sebutkan satu pekan untuk melihat detail per pekan.',
            )
        )

    blocks = []
    cursor = first.toordinal()

    def gap(stop):
        if cursor <= stop:
            missing = label(date.fromordinal(cursor),date.fromordinal(stop))
            blocks.append("Belum ada pekan utuh untuk "+missing+".")

    for start, end, data in matched:
        gap(start.toordinal()-1)
        blocks.append(sections(compact_period(start, end), lines(data, q)))
        cursor = end.toordinal()+1
    gap(last.toordinal())
    text = f"Kas mingguan {unit}\n" + sections(*blocks)
    return Reply(text)


def _invoice_status_text(rec, as_of: date) -> str:
    if rec["status"] == "paid":
        return f"Lunas {long_date(rec['paid_date'])}"
    due = date.fromisoformat(rec["due_date"])
    delta = (as_of - due).days
    if delta > 0:
        return f"Jatuh tempo {long_date(rec['due_date'])} (lewat {delta} hari)"
    if delta == 0:
        return f"Jatuh tempo {long_date(rec['due_date'])} (hari ini)"
    return f"Jatuh tempo {long_date(rec['due_date'])} (sisa {-delta} hari)"


def _format_invoice_list(invoices, as_of: date, *, include_purchase=False) -> str:
    if not invoices:
        return "Tidak ada faktur pada cakupan ini."
    blocks = []
    for idx, rec in enumerate(invoices, 1):
        lines_out = [
            f"{idx}. {rec['invoice_id']} · {rec['supplier_name']}",
            f"- Bahan: {rec['item_name']}",
        ]
        if include_purchase:
            lines_out.append(f"- Tanggal beli {long_date(rec['purchase_date'])} (termin {rec['term_days']} hari)")
        lines_out.append(f"- Nominal {_format_idr(rec['amount'])}")
        lines_out.append(f"- {_invoice_status_text(rec, as_of)}")
        blocks.append("\n".join(lines_out))
    return "\n\n".join(blocks)


def _tagihan_reply(q, catalog, unit_short):
    book = _credit_book(q, catalog)
    if book is None:
        unit = UNITS[q.entity_id]
        closing = bounds(q.period)[1].isoformat()
        note = f"{unit}\nRincian jatuh tempo pekan yang berakhir {long_date(closing)} belum tersedia."
        period = "2026-11"
        if read(q, catalog, "spend_monthly", period):
            return ask(
                note,
                "Mau lihat contoh tagihan terbuka bulan November 2026?",
                "belanja",
                period,
                flow="open_ap",
            )
        return Reply(note)

    as_of = date.fromisoformat(book["as_of"])
    invoices = book["invoices"]
    source = "Sumber: " + SOURCES["credit_purchases"]

    if q.flow == "due_week":
        if " sampai " in q.period:
            start, end = bounds(q.period)
        else:
            end = date.fromisoformat(q.period)
            start = end - WEEK
        summary = summarize_due_week(invoices, start=start, end=end, as_of=as_of)
        period_text = compact_period(start, end)
        if q.detail:
            title = f"Tagihan jatuh tempo {unit_short} (Rincian)\nPekan {period_text}\nStatus per {long_date(book['as_of'])}"
            return Reply(sections(title, _format_invoice_list(summary["total"]["invoices"], as_of), source))
        title = f"Tagihan jatuh tempo {unit_short}\nPekan {period_text}"
        body = "\n".join(
            (
                f"*Total jatuh tempo pekan tersebut {_format_idr(summary['total']['amount'])} ({summary['total']['count']} faktur)*",
                f"- Sudah lunas {_format_idr(summary['paid']['amount'])} ({summary['paid']['count']} faktur)",
                f"- Masih terbuka {_format_idr(summary['open']['amount'])} ({summary['open']['count']} faktur)",
                f"Status per {long_date(book['as_of'])}",
            )
        )
        text = sections(title, body, source)
        if summary["total"]["count"] == 0:
            return Reply(text)
        return ask(text, "Mau lihat rincian faktur pada pekan tersebut?", "tagihan", q.period, detail=True, flow="due_week")

    ap = summarize_open_ap(invoices, as_of=as_of)
    overdue_lines = (
        f"- Lewat tempo kurang dari 7 hari {_format_idr(ap['overdue_lt_7']['amount'])} ({ap['overdue_lt_7']['count']} faktur)",
        f"- Lewat tempo kurang dari 14 hari {_format_idr(ap['overdue_lt_14']['amount'])} ({ap['overdue_lt_14']['count']} faktur)",
        f"- Lewat tempo kurang dari 21 hari {_format_idr(ap['overdue_lt_21']['amount'])} ({ap['overdue_lt_21']['count']} faktur)",
        f"- Nota lama lewat 21 hari {_format_idr(ap['stale_ge_21']['amount'])} ({ap['stale_ge_21']['count']} faktur)",
    )
    due_lines = (
        f"- Jatuh tempo kurang dari 7 hari {_format_idr(ap['due_lt_7']['amount'])} ({ap['due_lt_7']['count']} faktur)",
        f"- Jatuh tempo kurang dari 14 hari {_format_idr(ap['due_lt_14']['amount'])} ({ap['due_lt_14']['count']} faktur)",
        f"- Jatuh tempo kurang dari 21 hari {_format_idr(ap['due_lt_21']['amount'])} ({ap['due_lt_21']['count']} faktur)",
        f"- Jatuh tempo lebih dari 21 hari {_format_idr(ap['due_ge_21']['amount'])} ({ap['due_ge_21']['count']} faktur)",
    )

    if q.flow == "overdue":
        if q.detail:
            title = f"Tagihan lewat tempo {unit_short} (Rincian)\nPer {long_date(book['as_of'])}"
            return Reply(sections(title, _format_invoice_list(ap["overdue_total"]["invoices"], as_of), source))
        title = f"Tagihan lewat tempo {unit_short}\nPer {long_date(book['as_of'])}"
        body = "\n".join((f"*Total lewat tempo {_format_idr(ap['overdue_total']['amount'])} ({ap['overdue_total']['count']} faktur)*", *overdue_lines))
        text = sections(title, body, source)
        if ap["overdue_total"]["count"] == 0:
            return Reply(text)
        return ask(text, "Mau lihat rincian faktur lewat temponya?", "tagihan", q.period, detail=True, flow="overdue")

    if q.flow == "urgent":
        if q.detail:
            title = f"Tagihan jatuh tempo {unit_short} (Rincian)\nPer {long_date(book['as_of'])}"
            return Reply(sections(title, _format_invoice_list(ap["urgent_total"]["invoices"], as_of), source))
        title = f"Tagihan jatuh tempo {unit_short}\nPer {long_date(book['as_of'])}"
        body = "\n".join(
            (
                f"*Total tagihan mendesak {_format_idr(ap['urgent_total']['amount'])} ({ap['urgent_total']['count']} faktur)*",
                due_lines[0],
                *overdue_lines,
            )
        )
        text = sections(title, body, source)
        if ap["urgent_total"]["count"] == 0:
            return Reply(text)
        return ask(text, "Mau lihat rincian faktur yang jatuh tempo dan lewat tempo?", "tagihan", q.period, detail=True, flow="urgent")

    if q.detail:
        title = f"Tagihan tempo {unit_short} (Rincian)\nPer {long_date(book['as_of'])}"
        return Reply(sections(title, _format_invoice_list(ap["total_open"]["invoices"], as_of), source))
    title = f"Tagihan tempo {unit_short}\nPer {long_date(book['as_of'])}"
    total_line = f"*Total tagihan terbuka {_format_idr(ap['total_open']['amount'])} ({ap['total_open']['count']} faktur)*"
    due_block = "\n".join(("Akan jatuh tempo", *due_lines))
    overdue_block = "\n".join(("Sudah lewat tempo", *overdue_lines))
    text = sections(title, total_line, due_block, overdue_block, source)
    if ap["total_open"]["count"] == 0:
        return Reply(text)
    return ask(text, "Mau lihat rincian daftar faktur dan pemasoknya?", "tagihan", q.period, detail=True)


def _pembelian_reply(q, catalog, unit_short):
    book = _credit_book(q, catalog)
    if book is None:
        return Reply(f"{UNITS[q.entity_id]}\nBuku pembelian bahan baku tempo belum tersedia.")
    as_of = date.fromisoformat(book["as_of"])
    if q.period:
        start, end = bounds(q.period)
        period_label = compact_period(start, end)
    else:
        start, end = date(2026, 10, 1), as_of
        period_label = f"Oktober sampai {long_date(book['as_of'])}"
    summary = summarize_purchases(book["invoices"], start=start, end=end, as_of=as_of)
    source = "Sumber: " + SOURCES["credit_purchases"]
    if q.detail:
        title = f"Pembelian bahan baku tempo {unit_short} (Rincian)\n{period_label}"
        return Reply(
            sections(title, _format_invoice_list(summary["total"]["invoices"], as_of, include_purchase=True), source)
        )
    title = f"Pembelian bahan baku tempo {unit_short}\n{period_label}"
    body = "\n".join(
        (
            f"*Total pembelian tempo {_format_idr(summary['total']['amount'])} ({summary['total']['count']} faktur)*",
            f"- Sudah lunas {_format_idr(summary['paid']['amount'])} ({summary['paid']['count']} faktur)",
            f"- Masih terbuka {_format_idr(summary['open']['amount'])} ({summary['open']['count']} faktur)",
            f"- Termasuk lewat tempo {_format_idr(summary['overdue']['amount'])} ({summary['overdue']['count']} faktur)",
        )
    )
    text = sections(title, body, source)
    if summary["total"]["count"] == 0:
        return Reply(text)
    return ask(text, "Mau lihat rincian per faktur?", "pembelian", q.period, detail=True)


def business_reply(q, catalog):
    prefix = q.company_id, q.entity_id
    if prefix[0] != COMPANY or prefix[1] not in UNITS:
        return None
    demo_query = q.flow == "dates" or q.flow in CASH_EXPLANATIONS
    if not demo_query and not any(k[:2] == prefix and "demo" in row for k,row in catalog.items()):
        return None
    unit = UNITS[q.entity_id]
    unit_short = UNIT_NAMES[q.entity_id][0].title()
    if (q.entity_name and unit != q.entity_name) or q.cadence != TOPICS[q.topic]:
        raise ValueError("Permintaan berbeda dari buku.")
    if q.topic in ("kas","harian"):
        return daily(q,catalog,unit_short)
    if q.topic == "mingguan":
        return weekly(q,catalog,unit_short)
    if q.topic == "pembelian":
        return _pembelian_reply(q, catalog, unit_short)
    if q.topic == "belanja":
        title = unit + "\nBelanja " + display_period(q.period)
        data = read(q,catalog,q.cadence,q.period)
        if data:
            if q.flow in ("open_ap", "overdue_ap"):
                title = f"Tagihan {unit_short}\n{display_period(q.period)}"
                amounts = f"- Tagihan lewat tempo {_format_idr(data['overdue_ap_amount'])}"
                if q.flow == "open_ap":
                    amounts = f"- *Tagihan terbuka {_format_idr(data['open_ap_amount'])}*\n" + amounts
                return Reply(sections(title, amounts, "Sumber: " + SOURCES[data["source"]]))
            return Reply(sections(title, lines(data, q)))
        return Reply(title+"\nContoh belanja tersedia untuk November 2026. Coba belanja 2026-11.")
    if q.topic == "tagihan":
        return _tagihan_reply(q, catalog, unit_short)
    if q.topic == "bulanan":
        monthly_data = read(q, catalog, "monthly", q.period)
        if monthly_data:
            end_d = date.fromisoformat(q.period + "-01")
            prev_idx = end_d.year * 12 + end_d.month - 2
            py, pm = divmod(prev_idx, 12)
            prev_period = f"{py:04d}-{pm + 1:02d}"
            prev_data = read(q, catalog, "monthly", prev_period)
            if prev_data:
                mom_text = _format_idr(monthly_data["revenue"] - prev_data["revenue"], signed=True)
            else:
                mom_text = "n.a."
            title = f"Laporan bulanan {unit_short}\n{display_period(q.period)}"
            profit = "\n".join(
                (
                    "Laba rugi",
                    f"- Pendapatan {_format_idr(monthly_data['revenue'])}",
                    f"- *Laba bersih {_format_idr(monthly_data['net_income'])}*",
                    f"- Perubahan pendapatan (MoM) {mom_text}",
                )
            )
            source_lines = ["Sumber: " + SOURCES["monthly_reports"]]
            if q.detail:
                if prev_data:
                    source_lines.append(
                        f"Pembanding MoM berasal dari pendapatan {display_period(prev_period)} sebesar {_format_idr(prev_data['revenue'])}."
                    )
                else:
                    source_lines.append("Pembanding MoM belum tersedia untuk bulan ini.")
            return Reply(
                sections(
                    title,
                    profit,
                    f"Neraca\n- Total aset saat penutupan {_format_idr(monthly_data['total_assets'])}",
                    f"Arus kas\n- Kas bersih dari operasi {_format_idr(monthly_data['operating_cashflow'])}",
                    f"Pajak\n- Estimasi PPh badan {_format_idr(monthly_data['estimated_cit'])}",
                    "\n".join(source_lines),
                )
            )
    if (*prefix, q.cadence, q.period) in catalog:
        return None
    note = f"{unit}\nLaporan {q.topic} untuk {display_period(q.period)} belum tersedia pada buku uji."
    if q.topic == "bulanan" and read(q,catalog,"spend_monthly",q.period):
        return ask(note, f"Mau lihat contoh belanja {display_period(q.period)}?", "belanja", q.period)
    return Reply(note)
