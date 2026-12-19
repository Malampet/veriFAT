"""Saldo unit dan versi pembanding yang tersedia pada tanggal penutupan."""

from collections import defaultdict
from decimal import ROUND_HALF_UP, Decimal


def _q2(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _populate_direct_operating_cash_flows(
    m: dict[str, Decimal],
    raw_ledger: dict[str, Decimal],
) -> None:
    """Melengkapi pos arus kas operasi metode langsung secara deterministik agar tepat sama dengan CFO."""
    has_explicit_hpp = "CF-HPP" in raw_ledger
    has_explicit_opex = "CF-OPEX" in raw_ledger
    if not has_explicit_hpp and "GRP-5000" in m and "CF-CFO" in m:
        m["CF-HPP"] = -_q2(abs(m["GRP-5000"]))
    if not has_explicit_opex and "GRP-6100" in m and "CF-CFO" in m:
        raw_depr = raw_ledger.get("GRP-6300")
        if raw_depr is not None:
            depr = max(Decimal("0.00"), _q2(raw_depr))
        elif "GRP-EBITDA" in m and "GRP-EBIT" in m:
            depr = max(Decimal("0.00"), _q2(m["GRP-EBITDA"] - m["GRP-EBIT"]))
        else:
            depr = Decimal("0.00")
        m["CF-OPEX"] = -_q2(max(Decimal("0.00"), m["GRP-6100"] - depr))
    if (
        (not has_explicit_hpp or not has_explicit_opex)
        and all(k in m for k in ("CF-IN", "CF-HPP", "CF-OPEX", "CF-CFO"))
    ):
        m["CF-TAXWC"] = _q2(m["CF-CFO"] - m["CF-IN"] - m["CF-HPP"] - m["CF-OPEX"])


BS_KEYS = {
    "cash_end": "BS-CASH", "ar_ext": "BS-AR-EXT", "ar_ic": "GRP-1290",
    "inventory_other": "BS-INV", "fixed_assets_net": "BS-FA", "total_assets": "BS-TA",
    "ap_ext": "BS-AP-EXT", "ap_ic": "GRP-2190", "tax_payable": "BS-TAX",
    "lt_debt": "BS-LTD", "total_liabilities": "BS-TL", "paid_in_capital": "GRP-3100",
    "retained_earnings": "GRP-3200", "current_net_income": "GRP-3300", "total_equity": "BS-EQ",
}
PL_KEYS = {
    "rev_ext": "REV-EXT", "rev_ic": "GRP-4900", "total_rev": "GRP-4100",
    "cogs_ext": "GRP-5100", "cogs_ic": "GRP-5900", "total_cogs": "GRP-5000",
    "gross_profit": "GRP-GP", "opex_ext": "OPEX-EXT", "opex_ic": "GRP-6900",
    "total_opex": "GRP-6100", "ebit": "GRP-EBIT", "tax_exp": "GRP-7100", "net_income": "GRP-NI",
}
CF_KEYS = {"cash_begin": "CF-BEGIN", "cfo": "CF-CFO", "cfi": "CF-CFI", "cff": "CF-CFF",
           "net_cash_change": "CF-NET", "cash_end": "CF-END", "peak_daily_burn": "CF-BURN"}
TAX_KEYS = {"ebt": "TX-EBT", "pph_badan_est": "TX-PPH", "ppn_keluaran": "TX-PPN-OUT",
            "ppn_masukan": "TX-PPN-IN", "ppn_neto": "TX-PPN-NET", "komitmen_pajak_t1": "TX-TTC"}
PROJECTION = {"opening_cash_idr": "CP-OPEN", "inflow_idr": "CP-IN", "outflow_idr": "CP-OUT",
              "net_flow_idr": "CP-NET", "ending_cash_idr": "CP-END",
              "floor_14d_idr": "CP-FLR", "buffer_above_floor_idr": "CP-BUF"}


TAX_TYPES = ("pph_badan", "pph_25", "ppn_keluaran", "ppn_masukan", "pph_potong")


def tax_evidence_values(records):
    """Gabungkan bukti satu siklus. Setiap masa pajak perlu bukti untuk jenis yang diperiksa."""
    values = []
    for tax_type in TAX_TYPES:
        proofs = [record.get(tax_type, {}) for record in records]
        paid = [Decimal(str(p["paid_idr"])) for p in proofs if p.get("payment_reference") and p.get("paid_idr") is not None]
        statuses = [p["filing_status"] for p in proofs if p.get("filing_reference") and p.get("filing_status")]
        values.append((sum(paid) if proofs and len(paid) == len(proofs) else None,
                       statuses[0] if proofs and len(statuses) == len(proofs) and len(set(statuses)) == 1 else "n.a."))
    return values


def amounts(ledger, basis):
    m = dict(ledger)
    # GRP-1100 di buku unit adalah kas. Kode subtotal neraca pada lembar komparasi berbeda.
    if "GRP-1100" in m:
        m.setdefault("BS-CASH", m.pop("GRP-1100"))
    for target, account in (
        ("BS-CASH","GRP-1110"), ("BS-AR-EXT","GRP-1120"), ("BS-INV","GRP-1130"),
        ("BS-FA","GRP-1200"), ("BS-TA","GRP-1000"), ("BS-AP-EXT","GRP-2110"),
        ("BS-TAX","GRP-2120"), ("BS-LTD","GRP-2200"), ("BS-TL","GRP-2000"), ("BS-EQ","GRP-3000"),
    ):
        if account in ledger:
            m.setdefault(target, ledger[account])

    def add(key, *parts):
        if all(x in m for x in parts):
            m.setdefault(key, sum(m[x] for x in parts))

    def difference(key, a, b):
        if a in m and b in m:
            m.setdefault(key, m[a] - m[b])

    def ratio(key, a, b):
        if a in m and m.get(b):
            m[key] = m[a] / m[b]

    if any(k.startswith(("GRP-4","GRP-5","GRP-6","GRP-7")) for k in ledger):
        for target, prefix, intercompany in (
            ("REV-EXT","GRP-4","GRP-4900"), ("GRP-5100","GRP-5","GRP-5900"),
            ("OPEX-EXT","GRP-6","GRP-6900"),
        ):
            entries = [v for k,v in ledger.items() if k.startswith(prefix) and k != intercompany]
            if entries or basis == "actual":
                m[target] = sum(entries, Decimal(0))
                m.setdefault(intercompany, Decimal(0))
        other_expenses = [v for code,v in ledger.items() if code.startswith("GRP-7") and code != "GRP-7100"]
        if basis == "actual":
            m.setdefault("GRP-7100", Decimal(0))
        for target, ext, ic in (("GRP-4100","REV-EXT","GRP-4900"), ("GRP-5000","GRP-5100","GRP-5900"),
                                ("GRP-6100","OPEX-EXT","GRP-6900")):
            if ext in m and ic in m:
                m[target] = m[ext] + m[ic]
        for key,income,cost in (("GRP-GP","GRP-4100","GRP-5000"),("GRP-EBIT","GRP-GP","GRP-6100")):
            m.pop(key,None)
            if income in m and cost in m:
                m[key] = m[income] - m[cost]
        if "GRP-EBIT" in m:
            m["GRP-EBITDA"] = m["GRP-EBIT"] + ledger.get("GRP-6300", 0)
        if "GRP-EBIT" in m and "GRP-7100" in m:
            m["GRP-NI"] = m["GRP-EBIT"] - m["GRP-7100"] - sum(other_expenses)
        for key, numerator in (("GRP-GM","GRP-GP"),("GRP-EBITDAM","GRP-EBITDA"),("GRP-NM","GRP-NI")):
            ratio(key,numerator,"GRP-4100")
    for target, parts in (
        ("BS-AR",("BS-AR-EXT","GRP-1290")), ("BS-CA",("BS-CASH","BS-AR","BS-INV")),
        ("BS-TA",("BS-CA","BS-FA")), ("BS-AP",("BS-AP-EXT","GRP-2190")),
        ("BS-CL",("BS-AP","BS-TAX")), ("BS-TL",("BS-CL","BS-LTD")),
        ("BS-EQ",("GRP-3100","GRP-3200","GRP-3300")), ("BS-TLE",("BS-TL","BS-EQ")),
        ("CF-FCF",("CF-CFO","CF-CFI")), ("CP-END",("CP-OPEN","CP-NET")),
    ):
        add(target,*parts)
    if "BS-TL" in m and "BS-EQ" in m:
        m["BS-TLE"] = m["BS-TL"] + m["BS-EQ"]
    difference("CP-NET","CP-IN","CP-OUT")
    add("CP-END","CP-OPEN","CP-NET")
    difference("CP-BUF","CP-END","CP-FLR")
    difference("TX-PPN-NET","TX-PPN-OUT","TX-PPN-IN")
    ratio("TX-ETR","TX-PPH","TX-EBT")
    ratio("CF-CONV","CF-CFO","GRP-NI")
    if "BS-CASH" in m:
        m["GRP-1110"] = m["BS-CASH"]
    if "WC-DSO" not in ledger and "BS-AR" in m and m.get("GRP-4100") and abs(m["GRP-4100"]) > Decimal(0):
        m["WC-DSO"] = _q2(max(Decimal("0.00"), m["BS-AR"]) * Decimal(30) / abs(m["GRP-4100"]))
    if "WC-DIO" not in ledger and "BS-INV" in m and m.get("GRP-5000") and abs(m["GRP-5000"]) > Decimal(0):
        m["WC-DIO"] = _q2(max(Decimal("0.00"), m["BS-INV"]) * Decimal(30) / abs(m["GRP-5000"]))
    if "WC-DPO" not in ledger and "BS-AP" in m and m.get("GRP-5000") and abs(m["GRP-5000"]) > Decimal(0):
        m["WC-DPO"] = _q2(max(Decimal("0.00"), m["BS-AP"]) * Decimal(30) / abs(m["GRP-5000"]))
    _populate_direct_operating_cash_flows(m, ledger)
    return m


def read_period_sources(conn, entity_id, cutoff):
    params = [entity_id, cutoff]
    rows = conn.execute("""
        WITH plans AS (
            SELECT * FROM fact_ledger_plan_versions
            WHERE entity_id=? AND effective_from <= last_day(CAST(? || '-01' AS DATE))
            QUALIFY row_number() OVER (
                PARTITION BY period_id,local_account_code,basis_type,counterparty_entity_id
                ORDER BY effective_from DESC
            )=1
        ), available AS (
            SELECT * EXCLUDE(effective_from) FROM plans
            UNION ALL SELECT * FROM fact_ledger_monthly
                WHERE entity_id=? AND period_id<=? AND basis_type='actual'
        )
        SELECT basis_type,period_id,group_account_code,SUM(amount_decimal),
               bool_and(comparator_status='present'),bool_or(is_provisional)
        FROM available WHERE currency_code='IDR' AND regexp_full_match(period_id,'[0-9]{4}-[0-9]{2}') GROUP BY 1,2,3 ORDER BY 1,2,3
    """,params+params).fetchall()
    groups = defaultdict(lambda: defaultdict(dict))
    missing = defaultdict(set)
    provisional = False
    for basis,pid,code,value,present,provisional_row in rows:
        if present:
            groups[basis][pid][code] = value
        else:
            missing[basis,pid].add(code)
        if pid == cutoff and basis == "actual":
            provisional |= provisional_row or not present
    history = {basis:{pid:amounts(rec,basis) for pid,rec in periods.items()}
               for basis,periods in groups.items()}
    for (basis,pid), codes in missing.items():
        metrics = history.get(basis,{}).get(pid,{})
        for code in codes:
            metrics.pop(code,None)
        if any(code.startswith(("GRP-4","GRP-5","GRP-6","GRP-7")) for code in codes):
            for code in (*PL_KEYS.values(),"GRP-GM","GRP-EBITDA","GRP-EBITDAM","GRP-NM"):
                metrics.pop(code,None)
    cash_rows = conn.execute("""
        SELECT period_id,first(opening_balance ORDER BY week_start_date),
               last(closing_balance ORDER BY week_start_date),sum(cash_in),sum(cash_out),
               sum(net_cash),max(peak_daily_burn),last(runway_days ORDER BY week_start_date)
        FROM fact_cash_weekly WHERE entity_id=? AND period_id<=? AND data_status='actual' AND regexp_full_match(period_id,'[0-9]{4}-[0-9]{2}')
        GROUP BY period_id
    """,params).fetchall()
    for pid,*values in cash_rows:
        m = history.setdefault("actual",{}).setdefault(pid,{})
        m.update(zip(("CF-BEGIN","CF-END","CF-IN","CF-OUT","CF-NET","CF-BURN","CF-RUN"),values))
        _populate_direct_operating_cash_flows(m, groups.get("actual",{}).get(pid,{}))
        if m["CF-BEGIN"] + m["CF-NET"] != m["CF-END"] and pid == cutoff:
            provisional = True
    current = history.get("actual",{}).get(cutoff,{})
    if all(code in current for code in ("CF-CFO","CF-CFI","CF-CFF","CF-NET")):
        provisional |= sum(current[code] for code in ("CF-CFO","CF-CFI","CF-CFF")) != current["CF-NET"]
    quality = conn.execute("""
        SELECT bool_or(r.pandera_status <> 'passed' OR r.provisional_flag)
        FROM meta_ingestion_runs r JOIN (
            SELECT ingestion_run_id FROM fact_ledger_monthly WHERE entity_id=? AND period_id=? AND basis_type='actual'
            UNION SELECT ingestion_run_id FROM fact_cash_weekly WHERE entity_id=? AND period_id=? AND data_status='actual'
            UNION SELECT ingestion_run_id FROM fact_spend_monthly WHERE entity_id=? AND period_id=?
        ) used USING(ingestion_run_id)
    """,params*3).fetchone()[0]
    mixed_currency = conn.execute(
        "SELECT count(*) FROM fact_ledger_monthly WHERE entity_id=? AND period_id=? AND currency_code<>'IDR'",params
    ).fetchone()[0]
    return history, bool(provisional or quality or mixed_currency)

