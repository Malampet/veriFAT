"""Buku contoh opsi B. DuckDB diperlukan hanya saat mengambil cuplikan."""
import csv
import hashlib
import json
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation
from pathlib import Path

EXAMPLES = Path(__file__).resolve().parents[1] / "examples"
COMPANY = "induk_group_01"
UNITS = {
    "bu_01_fnb": "Unit 01 Kuliner dan Restoran",
    "bu_02_retail": "Unit 02 Perdagangan Ritel Modern",
    "bu_03_services": "Unit 03 Jasa Konsultasi Korporasi",
}
FIRST_DAY = date(2026, 11, 30)
DAYS = tuple((FIRST_DAY + timedelta(days=n)).isoformat() for n in range(7))
CASH = ("opening_balance", "cash_in", "cash_out", "net_cash", "closing_balance")
SPEND = ("total_spend", "open_ap_amount", "overdue_ap_amount")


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
    fields = SPEND if source == "fact_spend_monthly" else CASH
    amounts = {field: money(values[field]) for field in fields}
    if fields == SPEND:
        if amounts["total_spend"] < 0 or not 0 <= amounts["overdue_ap_amount"] <= amounts["open_ap_amount"]:
            raise ValueError("Jumlah tagihan tidak cocok.")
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
    flows = transaction_flows(transactions)
    for unit in UNITS:
        previous = rows.get((unit, "weekly", "2026-11-29"))
        following = rows.get((unit, "weekly", "2026-12-13"))
        if previous is None or following is None:
            raise ValueError("Saldo pembatas belum tersedia.")
        opening = balance = previous["demo"]["closing_balance"]
        received = paid = Decimal(0)
        for day in DAYS:
            flow = flows.get((unit, day))
            if flow is None:
                raise ValueError("Buku harian tidak lengkap.")
            values = cash_values(balance, flow["in"], flow["out"])
            append(unit, "daily", day, "daily_transactions", values)
            balance = values["closing_balance"]
            received += flow["in"]
            paid += flow["out"]
        if balance != following["demo"]["opening_balance"]:
            raise ValueError(f"Saldo pembatas berbeda untuk {unit}.")
        append(unit, "weekly", DAYS[-1], "daily_transactions", cash_values(opening, received, paid))
    return list(rows.values())
