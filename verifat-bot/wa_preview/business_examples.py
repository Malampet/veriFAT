"""Buku contoh opsi B. DuckDB diperlukan hanya saat mengambil cuplikan."""
import csv
import hashlib
import json
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation
from pathlib import Path

from .credit_purchases import validate_credit_purchases

EXAMPLES = Path(__file__).resolve().parents[1] / "examples"
COMPANY = "induk_group_01"
UNITS = {
    "bu_01_fnb": "Unit 01 Kuliner dan Restoran",
    "bu_02_retail": "Unit 02 Perdagangan Ritel Modern",
    "bu_03_services": "Unit 03 Jasa Konsultasi Korporasi",
}
FIRST_DAY = date(2026, 9, 28)
DAYS = tuple((FIRST_DAY + timedelta(days=n)).isoformat() for n in range(70))
CASH = ("opening_balance", "cash_in", "cash_out", "net_cash", "closing_balance")
SPEND = ("total_spend", "open_ap_amount", "overdue_ap_amount")
MONTHLY = ("revenue", "net_income", "total_assets", "operating_cashflow", "estimated_cit")


def extract_snapshot(path: Path) -> dict:
    import duckdb

    scopes = """JOIN dim_entity e ON e.entity_id = f.entity_id
        JOIN meta_ingestion_runs m ON m.ingestion_run_id = f.ingestion_run_id
        AND m.entity_id = f.entity_id AND m.company_id = e.company_id AND m.period_id = f.period_id
        WHERE e.company_id=? AND e.entity_id IN (?, ?, ?) AND e.is_active AND e.currency_code='IDR'
        AND m.pandera_status='passed'"""
    with duckdb.connect(str(path), read_only=True, config={"enable_external_access":"false"}) as db:
        def select(sql):
            result = db.execute(sql, (COMPANY, *UNITS))
            names = [col[0] for col in result.description]
            return [dict(zip(names, map(str, values))) for values in result.fetchall()]

        weeks = select("""SELECT e.company_id,e.entity_id,e.entity_name,f.week_start_date,
            f.opening_balance,f.cash_in,f.cash_out,f.net_cash,f.closing_balance
            FROM fact_cash_weekly f """ + scopes + """
            AND m.source_domain='treasury' AND f.data_status='actual'
            ORDER BY e.entity_id,f.week_start_date""")
        spend = select("""SELECT e.company_id,e.entity_id,e.entity_name,f.period_id,
            f.total_spend,f.open_ap_amount,f.overdue_ap_amount FROM fact_spend_monthly f """ + scopes + """
            AND m.source_domain='spend_ap' AND f.period_id='2026-11' ORDER BY e.entity_id""")
        return {"database":path.name, "sha256":hashlib.sha256(path.read_bytes()).hexdigest(),
                "weeks":weeks, "spend":spend}


def load_books():
    snap = json.loads((EXAMPLES / "duckdb_snapshot.json").read_text(encoding="utf-8"))
    with (EXAMPLES / "daily_transactions.csv").open(encoding="utf-8", newline="") as src:
        return snap, list(csv.DictReader(src))


def money(value):
    try:
        amount = Decimal(str(value))
        if not amount.is_finite() or amount != amount.quantize(Decimal("0.01")):
            raise ValueError("Nilai uang tidak sah.")
        return amount
    except InvalidOperation as exc:
        raise ValueError("Nilai uang tidak sah.") from exc


def check_amounts(values, source):
    fields = SPEND if source == "fact_spend_monthly" else (MONTHLY if source == "monthly_reports" else CASH)
    amounts = {field: money(values[field]) for field in fields}
    if fields == SPEND:
        if amounts["total_spend"] < 0 or not 0 <= amounts["overdue_ap_amount"] <= amounts["open_ap_amount"]:
            raise ValueError("Jumlah tagihan tidak cocok.")
    elif fields == MONTHLY:
        if amounts["revenue"] <= 0 or amounts["total_assets"] <= 0 or amounts["estimated_cit"] < 0:
            raise ValueError("Angka laporan bulanan tidak cocok.")
    elif (min(amounts["cash_in"], amounts["cash_out"]) < 0
          or amounts["net_cash"] != amounts["cash_in"] - amounts["cash_out"]
          or amounts["closing_balance"] != amounts["opening_balance"] + amounts["net_cash"]):
        raise ValueError("Saldo kas tidak cocok.")
    return amounts


def cash_values(opening, received, paid):
    net = received - paid
    return dict(opening_balance=opening, cash_in=received, cash_out=paid, net_cash=net, closing_balance=opening+net)


def transaction_flows(transactions):
    flows = defaultdict(lambda: {"in": Decimal(0), "out": Decimal(0)})
    seen = set()
    for tx in transactions:
        entity, day, direction = tx["entity_id"], tx["date"], tx["direction"]
        value = money(tx["amount"])
        if (entity not in UNITS or day not in DAYS or direction not in ("in", "out") or value <= 0
                or not tx["id"] or tx["id"] in seen):
            raise ValueError("Periksa transaksi harian.")
        seen.add(tx["id"])
        flows[entity, day][direction] += value
    return flows


def business_rows(snapshot, transactions):
    rows = {}

    def append(unit, cadence, period, source, values):
        key = unit, cadence, period
        if key in rows:
            raise ValueError("Paket contoh ganda.")
        scope = dict(company_id=COMPANY, entity_id=unit, entity_name=UNITS[unit], cadence=cadence, period=period)
        rows[key] = dict(scope, demo=dict(scope, source=source, **check_amounts(values, source)))

    for rec in snapshot["weeks"] + snapshot["spend"]:
        unit = rec["entity_id"]
        if unit not in UNITS or rec["company_id"] != COMPANY or rec["entity_name"] != UNITS[unit]:
            raise ValueError("Unit pada cuplikan tidak sesuai.")
    for rec in snapshot["weeks"]:
        start = date.fromisoformat(rec["week_start_date"])
        if start.weekday() != 0:
            raise ValueError("Periksa pekan pada cuplikan.")
        append(rec["entity_id"], "weekly", (start+timedelta(days=6)).isoformat(), "fact_cash_weekly", rec)
    for rec in snapshot["spend"]:
        if rec["period_id"] != "2026-11":
            raise ValueError("Periode belanja tidak sesuai.")
        append(rec["entity_id"], "spend_monthly", rec["period_id"], "fact_spend_monthly", rec)
    for rec in snapshot.get("monthly_reports", []):
        unit = rec["entity_id"]
        period_id = str(rec.get("period_id", ""))
        if unit not in UNITS or rec["company_id"] != COMPANY or rec["entity_name"] != UNITS[unit]:
            raise ValueError("Unit pada laporan bulanan tidak sesuai.")
        date.fromisoformat(period_id + "-01")
        append(unit, "monthly", period_id, "monthly_reports", rec)
    flows = transaction_flows(transactions)
    daily_cash_out = {}
    for unit in UNITS:
        first_week = rows.get((unit, "weekly", "2026-10-04"))
        following = rows.get((unit, "weekly", "2026-12-13"))
        if first_week is None or following is None:
            raise ValueError("Saldo pembatas belum tersedia.")
        balance = first_week["demo"]["opening_balance"]
        for week_idx in range(10):
            week_days = DAYS[week_idx * 7 : (week_idx + 1) * 7]
            week_opening = balance
            received = paid = Decimal(0)
            for day in week_days:
                flow = flows.get((unit, day))
                if flow is None:
                    raise ValueError("Buku harian tidak lengkap.")
                values = cash_values(balance, flow["in"], flow["out"])
                append(unit, "daily", day, "daily_transactions", values)
                daily_cash_out[(unit, day)] = flow["out"]
                balance = values["closing_balance"]
                received += flow["in"]
                paid += flow["out"]
            closing_day = week_days[-1]
            if week_idx < 9:
                existing_week = rows.get((unit, "weekly", closing_day))
                if (
                    existing_week is None
                    or existing_week["demo"]["cash_in"] != received
                    or existing_week["demo"]["cash_out"] != paid
                    or existing_week["demo"]["closing_balance"] != balance
                ):
                    raise ValueError(f"Saldo harian tidak cocok dengan pekan {closing_day} untuk {unit}.")
            else:
                if balance != following["demo"]["opening_balance"]:
                    raise ValueError(f"Saldo pembatas berbeda untuk {unit}.")
                append(unit, "weekly", closing_day, "daily_transactions", cash_values(week_opening, received, paid))

    weekly_cash_out = {}
    for unit in UNITS:
        unit_weeks = sorted(
            (date.fromisoformat(period), row["demo"])
            for (u, cadence, period), row in rows.items()
            if u == unit and cadence == "weekly"
        )
        for index, (end_day, demo) in enumerate(unit_weeks):
            start_day = end_day - timedelta(days=6)
            weekly_cash_out[(unit, start_day, end_day)] = demo["cash_out"]
            if index > 0:
                prev_end, prev_demo = unit_weeks[index - 1]
                if (end_day - prev_end).days == 7 and prev_demo["closing_balance"] != demo["opening_balance"]:
                    raise ValueError(f"Saldo antarpekan tidak bersambung untuk {unit}.")

    raw_credit = snapshot.get("credit_purchases", [])
    if raw_credit:
        as_of_str = str(snapshot.get("as_of", DAYS[-1]))
        as_of_date = date.fromisoformat(as_of_str)
        grouped = validate_credit_purchases(
            raw_credit, as_of=as_of_date, daily_cash_out=daily_cash_out, weekly_cash_out=weekly_cash_out
        )
        for unit, invoices in grouped.items():
            key = (unit, "credit_purchases", "active")
            scope = dict(
                company_id=COMPANY,
                entity_id=unit,
                entity_name=UNITS[unit],
                cadence="credit_purchases",
                period="active",
            )
            rows[key] = dict(
                scope,
                demo=dict(scope, source="credit_purchases", as_of=as_of_str, invoices=invoices),
            )
    return list(rows.values())
