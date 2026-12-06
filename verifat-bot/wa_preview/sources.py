import re
from datetime import date, timedelta
from decimal import Decimal, DecimalException
from .dialogue import Query, Reply
from .business_chat import business_reply
from .message_layout import sections
from .simulation import simulation_reply
from .report_dates import bounds, range_label
from .verifat import (_assert_clean_wa_layout, _format_idr, format_daily_digest,
                      format_weekly_finance_digest, numeric, require_delivery_receipt)


def index_sources(rows):
    catalog = {}
    for row in rows:
        key = tuple(row[k] for k in ("company_id", "entity_id", "cadence", "period"))
        if key in catalog:
            raise ValueError("Ada dua paket untuk unit dan periode yang sama.")
        catalog[key] = row
    return catalog


def same_unit(row, package):
    return all(row.get(k) and row[k] == package.get(k) for k in ("company_id", "entity_id", "entity_name"))


def scoped_packages(row, closing):
    treasury, spend = row.get("treasury"), row.get("spend")
    for package in (treasury, spend):
        if package is not None and (not same_unit(row, package) or package.get("as_of") != closing):
            raise ValueError("Cakupan sumber berbeda.")
    return treasury, spend


def opening_line(treasury, cadence):
    value = treasury[cadence].get("opening_balance")
    return "Saldo awal belum tersedia pada paket ini." if value is None else f"Saldo awal {_format_idr(value)}"


def operational(q, row):
    treasury, spend = scoped_packages(row, q.period)
    if q.cadence == "daily":
        full = format_daily_digest(spend, treasury)
        source = "Sumber: paket kas harian"
        text = "- " + opening_line(treasury, "daily") + "\n- *Total kas likuid " + _format_idr(treasury["liquidity"]["total_liquid_cash"]) + "*"
    else:
        full = format_weekly_finance_digest(spend, treasury)
        w = spend["weekly"]
        start = date.fromisoformat(w["period_start"])
        end = date.fromisoformat(q.period)
        if end - start != timedelta(days=6):
            raise ValueError("Rentang paket bukan satu pekan.")
        source = "Sumber: paket tagihan mingguan"
        overdue = Decimal(str(w["ap_active"]["overdue_1_21_days"])) + Decimal(str(w["ap_stale_gt_21"]["total"]))
        text = (f"- *Tagihan terbuka {_format_idr(w['ap_total_recorded'])}*\n"
                f"- Tagihan lewat tempo tercatat {_format_idr(overdue)}\n"
                f"- Tagihan jatuh tempo dalam 7 hari {_format_idr(w['ap_active']['due_0_7_days'])}")
        source += f"\nPekan {start} sampai {end}"
    heading = f"{row['entity_name']}\nTanggal sumber {q.period}"
    if q.detail:
        return sections(heading, opening_line(treasury, "daily") if q.cadence == "daily" else text,
                        spaced_digest(full), source)
    return sections(heading, text, source, "Ketik rincian untuk melihat komponennya.")


def spaced_digest(text):
    return re.sub(r"\bRp(?=[0-9])", "Rp ", text)


def reports_in_range(q, catalog):
    first, last = bounds(q.period)
    weekly = q.topic == "mingguan"
    if not weekly and first != last:
        return "Pilih satu tanggal untuk laporan harian."
    prefix = (q.company_id, q.entity_id, "weekly" if weekly else "daily")
    if q.cadence != prefix[2]:
        raise ValueError("Siklus tidak sesuai permintaan.")
    keys = sorted(k for k in catalog if k[:3] == prefix and first.isoformat() <= k[3] <= last.isoformat())
    sections = [f"Laporan {q.topic} {q.entity_name or q.entity_id}\nPeriode {q.period}"]
    missing = []
    cursor = first.toordinal()
    for key in keys:
        end = date.fromisoformat(key[3])
        start = end - timedelta(days=6) if weekly else end
        if start < first:
            continue
        row = catalog[key]
        if tuple(row[k] for k in ("company_id", "entity_id", "cadence", "period")) != key:
            raise ValueError("Paket berbeda dari indeks.")
        treasury, spend = scoped_packages(row, key[3])
        if weekly:
            digest = format_weekly_finance_digest(spend, treasury)
            for package in (treasury, spend):
                if package is not None and package["weekly"]["period_start"] != start.isoformat():
                    raise ValueError("Tanggal awal paket mingguan berbeda.")
        else:
            digest = format_daily_digest(spend, treasury)
        labels = [name for package, name in ((treasury, "kas"), (spend, "belanja")) if package is not None]
        cash = opening_line(treasury, q.cadence) + "\n" if treasury else ""
        sections.append(f"{range_label(start, end)}\nSumber: paket {' dan '.join(labels)} {q.topic}\n{cash}{spaced_digest(digest)}")
        if cursor < start.toordinal():
            missing.append(range_label(date.fromordinal(cursor), start - timedelta(days=1)))
        cursor = max(cursor, end.toordinal() + 1)
    if cursor <= last.toordinal():
        missing.append(range_label(date.fromordinal(cursor), last))
    if missing:
        message = "Paket mingguan utuh belum tersedia" if weekly else "Laporan harian belum tersedia"
        sections.append(message + " untuk tanggal berikut.\n" + "\n".join(missing))
        if weekly:
            sections.append("Ketik harian untuk memilih satu tanggal.")
    return "\n\n".join(sections)


def checked_amounts(row, company, entity, cadence, period):
    monthly = cadence == "monthly"
    p = row["fpa" if monthly else "summary"]
    registry = row["private_reporting"]
    if (tuple(row[k] for k in ("company_id", "entity_id", "cadence", "period")) != (company, entity, cadence, period)
            or not same_unit(row, p) or p["period_id"] != period or registry["folder"] != "05 - Reporting"):
        raise ValueError("Cakupan laporan berbeda.")
    end = date.fromisoformat(period + "-01")
    if (cadence == "quarterly" and end.month % 3) or (cadence == "annual" and end.month != 12):
        raise ValueError("Periode penutupan salah.")
    receipt = row["receipt"]
    require_delivery_receipt(receipt, company_id=company, entity_id=entity,
                             period_id=period, cadence=cadence, spreadsheet_id=registry["spreadsheet_id"])
    rev = numeric(p["revenue"]["month_actual"] if monthly else p["revenue_actual"])
    net = numeric(p["net_profit"]["month_actual"] if monthly else p["net_income_actual"])
    checked = receipt["checked_amounts"]
    if rev is None or net is None or rev != numeric(checked["Laba Rugi!J30"]) or net != numeric(checked["Laba Rugi!J38"]):
        raise ValueError("Angka berbeda dari bukti.")
    return rev, net


def blocked(row):
    return any(p.get("consolidation_status") == "blocked_mismatch"
               for p in (row, row.get("fpa", {}), row.get("summary", {})))


def comparison_delta(q, row, catalog, rev):
    comp = row.get("comparison", {})
    try:
        if (not same_unit(row, comp) or comp.get("cutoff_period") != q.period or comp.get("cycle") != q.cadence
                or comp.get("plan_sha256") != row["receipt"]["plan_sha256"]
                or (q.entity_id == q.company_id and comp.get("full_group_coverage") is not True)):
            return "n.a."
        end = date.fromisoformat(q.period + "-01")
        months = {"monthly": 1, "quarterly": 3, "annual": 12}[q.cadence]
        year, month = divmod(end.year * 12 + end.month - 1 - months, 12)
        period = f"{year:04d}-{month+1:02d}"
        previous = catalog[(q.company_id, q.entity_id, q.cadence, period)]
        if blocked(previous):
            return "n.a."
        confirmed, _ = checked_amounts(previous, q.company_id, q.entity_id, q.cadence, period)
        prior = numeric(comp.get("flow_prior_by_acc", {}).get("GRP-4100"))
        return _format_idr(rev - prior, signed=True) if prior == confirmed else "n.a."
    except (TypeError, ValueError, KeyError, AttributeError, DecimalException):
        return "n.a."


def context(q):
    return f"{q.entity_name or q.entity_id}\nPeriode {q.period}"


def report_amount(receipt, cell):
    amount = numeric(receipt["checked_amounts"].get(cell))
    return "n.a." if amount is None else _format_idr(amount)


def report(q, row, enabled, catalog):
    if enabled is not True:
        return context(q) + "\nDistribusi laporan periode ini masih ditahan. Anda dapat memilih kas atau tagihan."
    if blocked(row):
        return context(q) + "\nPemeriksaan konsolidasi masih menemukan selisih. Hubungi tim keuangan."
    rev, net = checked_amounts(row, q.company_id, q.entity_id, q.cadence, q.period)
    monthly = q.cadence == "monthly"
    receipt, registry = row["receipt"], row["private_reporting"]
    p = row["fpa" if monthly else "summary"]
    book = registry["spreadsheet_id"]
    label = {"monthly": "MoM", "quarterly": "QoQ", "annual": "FY vs FY lalu"}[q.cadence]
    delta = comparison_delta(q, row, catalog, rev)
    title = f"{row['entity_name']}\n{receipt['cycle']} dengan penutupan {q.period}"
    profit = "\n".join(("Laba rugi", f"- Pendapatan {_format_idr(rev)}", f"- *Laba bersih {_format_idr(net)}*",
                        f"- Perubahan pendapatan ({label}) {delta}"))
    source = ["Sumber: 05 - Reporting, Laba Rugi, Neraca, Arus Kas dan Pajak"]
    if q.detail:
        source += ["Pendapatan dari sel J30.", "Laba bersih dari sel J38."]
        ref = registry.get("folder_id") if monthly else book
        if isinstance(ref, str) and re.fullmatch(r"[A-Za-z0-9_-]+", ref):
            url = ("https://drive.google.com/drive/folders/" if monthly else "https://docs.google.com/spreadsheets/d/") + ref
            candidate = p.get("drive_folder_url" if monthly else "reporting_url", "")
            if candidate in (url, url + ("/" if monthly else "/edit")):
                source.append(candidate)
    return sections(title, profit,
                    f"Neraca\n- Total aset saat penutupan {report_amount(receipt, 'Neraca!W23')}",
                    f"Arus kas\n- Kas bersih dari operasi {report_amount(receipt, 'Arus Kas!M22')}",
                    f"Pajak\n- Estimasi PPh badan {report_amount(receipt, 'Pajak!O19')}",
                    "\n".join(source), "" if q.detail else "Ketik rincian untuk menelusuri sumber angka.")


def answer(query: Query, *, catalog: dict, board_delivery_enabled: bool) -> str:
    return respond(query, catalog=catalog, board_delivery_enabled=board_delivery_enabled).text


def respond(query: Query, *, catalog: dict, board_delivery_enabled: bool) -> Reply:
    q = query
    prefix = (q.company_id, q.entity_id, q.cadence)
    try:
        sample = simulation_reply(q, catalog) if q.topic == "simulasi" else business_reply(q, catalog)
        if q.topic == "simulasi" and sample is None:
            raise ValueError("Buku simulasi belum tersedia.")
        if sample is not None:
            _assert_clean_wa_layout(sample.text, "contoh lokal")
            return sample
        if q.topic in ("harian", "mingguan"):
            result = reports_in_range(q, catalog)
            _assert_clean_wa_layout(result, "laporan rentang lokal")
            return Reply(result)
        row = catalog.get((*prefix, q.period))
        if row is None:
            prior = max((k[3] for k in catalog if k[:3] == prefix and k[3] < q.period), default=None)
            result = context(q) + "\nData untuk periode ini belum tersedia."
            if prior:
                result += f"\nPeriode terakhir sebelum permintaan ini adalah {prior}.\nUntuk membukanya, ketik ganti periode lalu {prior}."
            else:
                result += "\nKetik ganti periode untuk memilih tanggal lain."
        elif tuple(row[k] for k in ("company_id", "entity_id", "cadence", "period")) != (*prefix, q.period):
            raise ValueError("Paket berbeda.")
        elif q.cadence in ("daily", "weekly"):
            result = operational(q, row)
        else:
            result = report(q, row, board_delivery_enabled, catalog)
        _assert_clean_wa_layout(result, "simulasi")
        return Reply(result)
    except (TypeError, ValueError, KeyError, AttributeError, DecimalException, OverflowError):
        return Reply("Sumber belum dapat diverifikasi. Hubungi tim keuangan atau pilih periode lain.")
