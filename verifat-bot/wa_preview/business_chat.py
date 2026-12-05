"""Percakapan berdasarkan buku contoh lokal."""
from datetime import date, timedelta

from .business_examples import CASH, COMPANY, DAYS, SPEND, UNITS, check_amounts
from .dialogue import NET_DEFINITION, Offer, Reply, TOPICS
from .chat_words import UNIT_NAMES
from .message_layout import sections
from .report_dates import bounds, compact_period, display_period, long_date, range_label
from .verifat import _format_idr


SOURCES = {
    "daily_transactions": "transaksi harian dummy",
    "fact_cash_weekly": "cuplikan kas mingguan DuckDB dummy",
    "fact_spend_monthly": "cuplikan belanja bulanan DuckDB dummy",
}
CASH_LABELS = dict(zip(CASH, ("Saldo awal", "Kas masuk", "Kas keluar", "Arus kas bersih", "Saldo akhir")))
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
        expected = "daily_transactions" if period == DAYS[-1] else "fact_cash_weekly"
    elif cadence == "daily" and period in DAYS:
        expected = "daily_transactions"
    elif cadence == "spend_monthly" and period == "2026-11":
        expected = "fact_spend_monthly"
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
    amounts = [f"{labels[key]} {_format_idr(data[key])}" for key in fields]
    if not spend and not q.detail and not q.flow:
        amounts[-1] = f"*{amounts[-1]}*"
        net = data["net_cash"]
        change = "Saldo naik" if net > 0 else "Saldo turun"
        amounts.insert(-1, f"{change} {_format_idr(abs(net))}" if net else "Saldo tetap")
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


def explain_cash(data, flow):
    limit = "Buku ini belum mencatat tujuan pembayaran atau penerimanya."
    source = "Sumber data berupa " + SOURCES[data["source"]] + "."
    if flow == "purpose":
        return limit + "\n" + source
    net = data["net_cash"]
    if net:
        direction = "naik" if net > 0 else "turun"
        change = f"Saldo {direction} {_format_idr(abs(net))} dari saldo awal."
    else:
        change = "Saldo tetap karena kas masuk sama dengan kas keluar."
    lines = [NET_DEFINITION] if flow == "net_definition" else []
    lines.extend([f"Kas masuk {_format_idr(data['cash_in'])}", f"Kas keluar {_format_idr(data['cash_out'])}", change])
    if flow == "movement":
        lines.append(limit)
    return "\n".join([*lines, source])


def daily(q, catalog, unit):
    if q.flow == "dates":
        return date_list(q, catalog, unit)
    day = date.fromisoformat(q.period)
    day_label = long_date(q.period)
    title = f"Kas harian {unit}\n{day_label}"
    data = read(q, catalog, "daily", q.period)
    if q.flow in CASH_EXPLANATIONS:
        note = explain_cash(data, q.flow) if data else "Data kas harian untuk menjelaskan transaksi ini belum tersedia."
        return Reply(sections(title, note))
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


def weekly(q, catalog, unit):
    first, last = bounds(q.period)
    prefix = q.company_id, q.entity_id, "weekly"
    periods = sorted(k[3] for k in catalog if k[:3] == prefix and first.isoformat() <= k[3] <= last.isoformat())
    blocks = []
    cursor = first.toordinal()

    def gap(stop):
        if cursor <= stop:
            missing = label(date.fromordinal(cursor),date.fromordinal(stop))
            blocks.append("Belum ada pekan utuh untuk "+missing+".")

    for period in periods:
        end = date.fromisoformat(period)
        start = end-WEEK
        if start < first:
            continue
        data = read(q,catalog,"weekly",period)
        gap(start.toordinal()-1)
        blocks.append(sections(compact_period(start, end), lines(data, q)))
        cursor = end.toordinal()+1
    gap(last.toordinal())
    text = f"Kas mingguan {unit}\n" + sections(*blocks)
    return Reply(text)


def business_reply(q, catalog):
    prefix = q.company_id, q.entity_id
    if prefix[0] != COMPANY or prefix[1] not in UNITS:
        return None
    demo_query = q.flow == "dates" or q.flow in CASH_EXPLANATIONS
    if not demo_query and not any(k[:2] == prefix and "demo" in row for k,row in catalog.items()):
        return None
    unit = UNITS[q.entity_id]
    if (q.entity_name and unit != q.entity_name) or q.cadence != TOPICS[q.topic]:
        raise ValueError("Permintaan berbeda dari buku.")
    if q.topic in ("kas","harian"):
        return daily(q,catalog,UNIT_NAMES[q.entity_id][0].title())
    if q.topic == "mingguan":
        return weekly(q,catalog,UNIT_NAMES[q.entity_id][0].title())
    if q.topic == "belanja":
        title = unit + "\nBelanja " + display_period(q.period)
        data = read(q,catalog,q.cadence,q.period)
        if data:
            if q.flow in ("open_ap", "overdue_ap"):
                title = f"Tagihan {UNIT_NAMES[q.entity_id][0].title()}\n{display_period(q.period)}"
                amounts = f"Tagihan lewat tempo {_format_idr(data['overdue_ap_amount'])}"
                if q.flow == "open_ap":
                    amounts = f"*Tagihan terbuka {_format_idr(data['open_ap_amount'])}*\n" + amounts
                return Reply(sections(title, amounts, "Sumber: " + SOURCES[data["source"]]))
            return Reply(sections(title, lines(data, q)))
        return Reply(title+"\nContoh belanja tersedia untuk November 2026. Coba belanja 2026-11.")
    if q.topic == "tagihan":
        note = f"{unit}\nRincian jatuh tempo pekan yang berakhir {long_date(q.period)} belum tersedia."
        period = "2026-11"
        if read(q,catalog,"spend_monthly",period):
            return ask(note, "Mau lihat contoh tagihan terbuka bulan November 2026?",
                       "belanja", period, flow="open_ap")
        return Reply(note)
    if (*prefix, q.cadence, q.period) in catalog:
        return None
    note = f"{unit}\nLaporan resmi {q.topic} dengan penutupan {display_period(q.period)} belum tersedia di demo."
    if q.topic == "bulanan" and read(q,catalog,"spend_monthly",q.period):
        return ask(note, f"Mau lihat contoh belanja {display_period(q.period)}?", "belanja", q.period)
    return Reply(note)
