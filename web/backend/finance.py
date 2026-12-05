"""Perhitungan laporan dan simulasi untuk salinan buku pada satu revisi."""

import json
import re
from decimal import Decimal, DecimalException
from pathlib import Path

from engine import compute_file_sha256, to_decimal
from engine.duckdb_loader import open_readonly_connection
from engine.group_5_fat_aggregator import _group_accounts, _plan_legs
from engine.group_consolidation_engine import run_group_consolidation
from engine.opsi1_analyst_builder import METRICS_BY_TAB
from engine.period_comparison import NR_ACCOUNT_ORDER, build_cycle_comparison_payload
from engine.pii_guard import find_pii_violations
from engine.sot_fat_5_reports_builder import compute_5_fat_unit_statements
from engine.unit_financial_sources import TAX_TYPES, read_period_sources


from .analyst import (
    _amount,
    _diff,
    _display,
    _month,
    _period_value,
    _total,
    _window,
    analyst_tables,
    portfolio_inputs,
    simulate_portfolio,
)


SECTIONS = ("Laba_Rugi", "Arus_Kas", "Proyeksi_Kas", "Neraca", "Pajak")
LENGTHS = {"monthly": 1, "quarterly": 3, "annual": 12}
SIM_ACCOUNTS = ("GRP-4100", "GRP-5000", "GRP-6100", "GRP-7100", "CF-END")


def _check(label, left, right, **context):
    left, right = _amount(left), _amount(right)
    delta = _diff(left, right)
    return dict(
        label=label,
        left_idr=_display(left),
        right_idr=_display(right),
        diff_idr=_display(delta),
        passed=delta == 0,
        **context,
    )


def _row(key, label, unit, value, prior=None, budget=None, polarity=1):
    delta = _diff(value, budget)
    return dict(
        key=key,
        label=label,
        unit=unit,
        value=_display(value),
        prior=_display(prior),
        budget=_display(budget),
        delta=_display(delta * polarity if delta is not None else None),
    )


def _variance(value, reference, polarity, unit, minimum=0, relative_ratio=False, guard_ratio=True):
    delta = _diff(value, reference)
    if delta is None:
        return None, None
    delta *= polarity
    if unit in ("%", "hari") and not relative_ratio:
        floor = Decimal("0.0001") if unit == "%" else Decimal("0.000001")
        relative = None if guard_ratio and abs(reference) < floor else delta
    elif reference and abs(reference) >= minimum:
        relative = delta * 100 / abs(reference)
    else:
        relative = None
    return _display(delta), _display(relative)


def _unit_checks(root, db, entity, months, history, pdf):
    checks = []
    latest_bundle = {}
    prev_cash = None
    for i, pid in enumerate(months):
        context = {"entity_id": entity, "period_id": pid}
        current = history.get(pid, {})
        if "GRP-4100" not in current:
            checks.append(_check("Buku laba rugi aktual belum lengkap", None, None, **context))
            prev_cash = None
            continue
        result = compute_5_fat_unit_statements(
            verifat_root=root, db_path=db, entity_id=entity, period_id=pid, pdf_export_requested=pdf
        )
        if pid == months[-1]:
            latest_bundle = result["analytics_bundle"]
        for check in result["tie_outs"]:
            checks.append(
                _check(check["label"], check["left_idr"], check["right_idr"], code=check["code"], **context)
            )
        if result["is_provisional"] and all(c["passed"] for c in result["tie_outs"]):
            checks.append(
                _check("Sumber data masih sementara atau arus kas belum lengkap", None, None, **context)
            )
        if i:
            checks.append(
                _check(
                    "Kas awal dan kas akhir bulan sebelumnya", current.get("CF-BEGIN"), prev_cash, **context
                )
            )
        prev_cash = current.get("CF-END")
    return checks, latest_bundle


def _group_sources(db, company, period, months, books, rules, profiles, mappings, pdf):
    members = list(books)
    bundles = {}
    snapshot_hash = compute_file_sha256(db)
    actual_periods = set.intersection(*(set(book.get("actual", {})) for book in books.values()))
    for pid in sorted(set(months) | {p for p in actual_periods if p >= _month(period, -35)}):
        bundles[pid] = run_group_consolidation(
            pid,
            rules,
            profiles,
            coa_maps=mappings,
            db_path=db,
            pdf_export_requested=pdf,
            duckdb_snapshot_sha256=snapshot_hash,
        )
    checks = []
    for pid in months:
        bundle = bundles[pid]
        context = dict(entity_id=company, period_id=pid)
        for elim in bundle["intercompany_eliminations"]:
            checks.append(
                _check(
                    f"Eliminasi {elim['rule_id']}", elim["seller_amount"], elim["buyer_amount"], **context
                )
            )
        for issue in bundle["intercompany_mismatches"]:
            if not any(e["rule_id"] == issue["rule_id"] for e in bundle["intercompany_eliminations"]):
                checks.append(_check(issue["reason"], None, None, **context))
        if bundle["consolidation_status"] != "final" and not any(
            c["period_id"] == pid and not c["passed"] for c in checks
        ):
            checks.append(_check("Buku anggota grup belum final", None, None, **context))

    sources = {"actual": {}, "forecast": {}, "budget": {}, "previous_forecast": {}}
    for pid, bundle in bundles.items():
        if bundle["consolidation_status"] == "final" and pid in actual_periods:
            accounts = [books[e]["actual"][pid] for e in members]
            sources["actual"][pid] = _group_accounts(accounts, bundle["intercompany_eliminations"])
    current_legs = _plan_legs(db, members, period)
    previous_legs = _plan_legs(db, members, _month(period, -1))
    for basis in ("budget", "forecast", "previous_forecast"):
        plan_legs = previous_legs if basis == "previous_forecast" else current_legs
        source_basis = "forecast" if basis == "previous_forecast" else basis
        periods = set.intersection(*(set(book.get(basis, {})) for book in books.values()))
        for pid in periods:
            eliminations = []
            for rule in rules["rules"]:
                if not rule.get("is_active", True):
                    continue
                seller, buyer = rule["seller_entity_id"], rule["buyer_entity_id"]
                a = plan_legs.get((source_basis, pid, seller, rule["seller_group_account"], buyer), 0)
                b = plan_legs.get((source_basis, pid, buyer, rule["buyer_group_account"], seller), 0)
                if a is None or a != b:
                    break
                eliminations.append({**rule, "eliminated_amount": a})
            else:
                accounts = [books[e][basis][pid] for e in members]
                sources[basis][pid] = _group_accounts(accounts, eliminations)

    for pid in months:
        month = sources["actual"].get(pid, {})
        if month:
            context = dict(entity_id=company, period_id=pid)
            checks.append(
                _check(
                    "Pendapatan grup setelah eliminasi",
                    month.get("GRP-4100"),
                    bundles[pid]["tie_out_check"]["consolidated_revenue"],
                    **context,
                )
            )
            checks.append(
                _check(
                    "Aset dan jumlah liabilitas serta ekuitas grup",
                    month.get("BS-TA"),
                    month.get("BS-TLE"),
                    **context,
                )
            )
            checks.append(
                _check(
                    "Kas akhir treasury dan saldo kas neraca grup",
                    month.get("CF-END"),
                    month.get("BS-CASH"),
                    **context,
                )
            )
            checks.append(
                _check(
                    "Kontribusi pajak grup",
                    month.get("TX-TTC"),
                    _total([month.get("TX-PPH"), month.get("TX-PPN-NET")]),
                    **context,
                )
            )
    return sources, checks, bundles


def _group_summary(months, books, profiles, bundles, eligible):
    rows = []
    for entity, book in books.items():
        for code, label in (("GRP-4100", "Pendapatan"), ("GRP-NI", "Laba bersih"), ("CF-END", "Kas akhir")):
            rows.append(
                _row(
                    f"{entity}/{code}",
                    f"{profiles[entity]['entity_name']} · {label}",
                    "IDR",
                    _period_value(book.get("actual", {}), months, code),
                )
            )
    for key, label in (
        ("sum_entities_revenue", "Pendapatan sebelum eliminasi"),
        ("total_eliminated_revenue", "Eliminasi pendapatan antarunit"),
        ("consolidated_revenue", "Pendapatan konsolidasian"),
    ):
        value = _total(_amount(bundles[p]["tie_out_check"].get(key)) for p in months) if eligible else None
        rows.append(_row(key, label, "IDR", value))
    return dict(key="Ringkasan_Grup", title="Ringkasan Grup", rows=rows)


def _comparison(history, cycle, period):
    numbers = {p: {code: float(v) for code, v in row.items()} for p, row in history.items()}
    payload = build_cycle_comparison_payload(
        statements={"period_id": period},
        effective_cycle=cycle,
        multi_year_history=numbers,
        s12_current_year={},
    )
    trend = payload["trend_series"]
    for key in ("rev_jt", "ni_jt", "cfo_jt", "ebitda_margin", "conv_pct"):
        factor = 100 if key in ("ebitda_margin", "conv_pct") else 1
        trend[key] = [None if value == "n.a." else round(value * factor, 4) for value in trend[key]]
    balance = payload["neraca_3p"]
    for spec, code in zip(METRICS_BY_TAB["Neraca"], NR_ACCOUNT_ORDER):
        balance["rows"][code] = [_display(history.get(p, {}).get(spec[0])) for p in balance["period_ids"]]
    return {
        key: payload[key] for key in ("flow_prior_label", "flow_prior_short", "neraca_3p", "trend_series")
    }


def _section_data(sources, months, prior_months, evidence, eligible):
    sections = []
    actual, budget = sources.get("actual", {}), sources.get("budget", {})
    forecast = sources.get("forecast", {})
    previous_forecast = sources.get("previous_forecast", {})
    prior_year = [_month(p, -12) for p in months]
    ytd = _window(months[-1], int(months[-1][-2:]))
    ytd_py = [_month(p, -12) for p in ytd]
    year = _window(months[-1][:4] + "-12", 12)
    latest_estimate = {p: (actual if p <= months[-1] else forecast).get(p, {}) for p in year}
    horizon = [_month(months[-1], i) for i in range(1, 7)]
    for section in SECTIONS:
        rows = []
        for code, label, unit, polarity, _nature in METRICS_BY_TAB[section]:
            if section == "Proyeksi_Kas":
                series = [forecast.get(p, {}).get(code) if eligible else None for p in horizon]
                row = _row(
                    code,
                    label,
                    "IDR",
                    series[0],
                    budget=budget.get(horizon[0], {}).get(code),
                    polarity=polarity,
                )
                row["series"] = [_display(v) for v in series]
                previous = [previous_forecast.get(p, {}).get(code) for p in horizon]
                row["prior_forecast_series"] = [_display(v) for v in previous]
                row["fof_series"] = [
                    _variance(v, other, polarity, "IDR")[0] for v, other in zip(series, previous)
                ]
            else:
                raw = _period_value(actual, months, code) if eligible else None
                unit = "IDR" if unit == "Rp" else "hari" if code == "CF-RUN" else unit
                prior = _period_value(actual, prior_months, code)
                plan = _period_value(budget, months, code)
                projection = _period_value(forecast, months, code)
                py = _period_value(actual, prior_year, code)
                row = _row(code, label, unit, raw, prior, plan, polarity)
                aggregated = len(months) > 1 and section != "Neraca"
                minimum = 0 if aggregated else 1_000_000
                pct_unit = {"%": "poin persentase", "hari": "hari"}.get(unit, "%")
                row["bva_pct_unit"] = row["fva_pct_unit"] = "%" if aggregated else pct_unit
                row["forecast"], row["prior_year"] = _display(projection), _display(py)
                _, row["bva_pct"] = _variance(raw, plan, polarity, unit, minimum, relative_ratio=aggregated)
                row["period_delta"], row["period_delta_pct"] = _variance(
                    raw, prior, polarity, unit, minimum
                )
                row["fva"], row["fva_pct"] = _variance(
                    raw, projection, polarity, unit, minimum, relative_ratio=aggregated
                )
                row["yoy"], row["yoy_pct"] = _variance(
                    raw, py, polarity, unit, 1_000_000, guard_ratio=False
                )
                ytd_value = _period_value(actual, ytd, code) if eligible else None
                ytd_plan = _period_value(budget, ytd, code)
                ytd_last_year = _period_value(actual, ytd_py, code)
                row.update(
                    ytd_actual=_display(ytd_value),
                    ytd_budget=_display(ytd_plan),
                    ytd_py=_display(ytd_last_year),
                )
                row["ytd_bva"], row["ytd_bva_pct"] = _variance(
                    ytd_value, ytd_plan, polarity, unit, 1_000_000
                )
                _, row["ytd_yoy_pct"] = _variance(ytd_value, ytd_last_year, polarity, unit, 1_000_000)
                if len(months) > 1:
                    estimate = _period_value(latest_estimate, year, code) if eligible else None
                    prev = _period_value(previous_forecast, year, code)
                    row["fy_estimate"], row["fy_forecast"] = _display(estimate), _display(prev)
                    row["fof"], row["fof_pct"] = _variance(estimate, prev, polarity, unit, 1_000_000)
            rows.append(row)
        if section == "Pajak":
            for code, label in zip(
                TAX_TYPES, ("PPh badan", "PPh 25", "PPN keluaran", "PPN masukan", "PPh potong")
            ):
                paid, filed = evidence.get(code, (None, None)) if eligible else (None, None)
                payment = _row("PAID-" + code, "Setoran " + label, "IDR", paid)
                payment["filing_status"] = filed if filed and not find_pii_violations(filed) else None
                rows.append(payment)
        item = dict(key=section, title=section.replace("_", " "), rows=rows)
        if section == "Proyeksi_Kas":
            item["period_ids"] = horizon
        sections.append(item)
    return sections


def _simulation_inputs(sources, period, cycle):
    monthly = {}
    for i in range(1, 13):
        pid = f"{period[:4]}-{i:02d}"
        basis = "actual" if pid <= period else "forecast"
        data = sources.get(basis, {}).get(pid, {})
        monthly[pid] = {key: _display(data.get(key)) for key in SIM_ACCOUNTS}
        monthly[pid]["budget_ni"] = _display(sources.get("budget", {}).get(pid, {}).get("GRP-NI"))
    default = {"monthly": period, "quarterly": f"Q{int(period[-2:]) // 3}", "annual": "FY"}[cycle]
    return dict(
        default_scope=default,
        cutoff=period,
        monthly=monthly,
        scopes=[*monthly, "YTD", "Q1", "Q2", "Q3", "Q4", "FY"],
    )


def calculate(
    root: Path, db: Path, company: str, entity: str, cycle: str, period: str, pdf: bool = False
) -> dict:
    if not re.fullmatch(r"[0-9]{4}-(0[1-9]|1[0-2])", period) or cycle not in LENGTHS:
        raise ValueError("Periode atau siklus laporan tidak valid.")
    length = LENGTHS[cycle]
    if int(period[-2:]) % length:
        raise ValueError("Pilih bulan penutup siklus laporan.")
    months = _window(period, length)
    prior_months = _window(_month(period, -length), length)
    group = company == entity
    config = Path(root) / "config"

    def read(path):
        return json.loads(path.read_text(encoding="utf-8-sig"))

    rules = read(config / "group" / "intercompany_rules.json") if group else {}
    members = rules["group_scope_entity_ids"] if group else [entity]
    if group and (rules.get("company_id") != company or not members):
        raise ValueError("Konfigurasi grup berbeda dari perusahaan laporan.")
    books, profiles, mappings = {}, {}, {}
    with open_readonly_connection(db) as conn:
        for member in members:
            if not isinstance(member, str) or not re.fullmatch(r"[\w-]+", member):
                raise ValueError("Identitas unit tidak valid.")
            folder = config / "entities" / member
            profile = read(folder / "unit_driver_profile.json")
            mapping = read(folder / "group_coa_map.json")
            registration = conn.execute(
                "SELECT company_id,currency_code FROM dim_entity WHERE entity_id=?", [member]
            ).fetchone()
            if registration != (company, "IDR") or any(
                (doc.get("company_id"), doc.get("entity_id")) != (company, member)
                for doc in (profile, mapping)
            ):
                raise ValueError("Unit atau mata uang berada di luar cakupan laporan.")
            profiles[member], mappings[member] = profile, mapping
            books[member], _ = read_period_sources(conn, member, period)
            previous, _ = read_period_sources(conn, member, _month(period, -1))
            books[member]["previous_forecast"] = previous.get("forecast", {})
        evidence = conn.execute(
            """
            WITH evidence_by_month AS (
                SELECT entity_id,period_id,tax_type,
                       sum(paid_idr) FILTER (WHERE kind='payment') AS paid,
                       last(filing_status ORDER BY evidence_date,document_reference)
                         FILTER (WHERE kind='filing' AND length(trim(filing_status))>0) AS filed
                FROM fact_tax_evidence WHERE company_id=? AND entity_id=ANY(?) AND period_id=ANY(?)
                  AND evidence_date<=last_day(CAST(? || '-01' AS DATE))
                  AND length(trim(document_reference))>0 GROUP BY 1,2,3
            )
            SELECT tax_type, CASE WHEN count(paid)=? THEN sum(paid) END,
                   CASE WHEN count(filed)=? THEN
                       CASE WHEN count(DISTINCT filed)=1 THEN min(filed) ELSE 'Status berbeda' END
                   END
            FROM evidence_by_month GROUP BY tax_type
        """,
            [company, members, months, period, len(members) * length, len(members) * length],
        ).fetchall()
    checks, analytics, bundles = [], {}, {}
    for member in members:
        unit_checks, analytics[member] = _unit_checks(
            root, db, member, months, books[member].get("actual", {}), pdf
        )
        checks.extend(unit_checks)
    if group:
        sources, group_checks, bundles = _group_sources(
            db, company, period, months, books, rules, profiles, mappings, pdf
        )
        checks.extend(group_checks)
        for pid in {check["period_id"] for check in checks if not check["passed"]}:
            sources["actual"].pop(pid, None)
    else:
        sources = books[entity]
    ready = all(check["passed"] for check in checks) and bool(checks)
    eligible = ready or not group
    sections = _section_data(sources, months, prior_months, {k: (v, s) for k, v, s in evidence}, eligible)
    if group:
        sections.insert(0, _group_summary(months, books, profiles, bundles, ready))
        simulation = portfolio_inputs(period, cycle, months, books, profiles, sources, ready)
    else:
        simulation = _simulation_inputs(sources, period, cycle)
    return dict(
        sections=sections,
        checks=checks,
        ready=ready,
        status="ready" if ready else "blocked_mismatch" if group else "incomplete",
        comparison=_comparison(sources.get("actual", {}), cycle, period),
        analyst_tables=analyst_tables(months, books, profiles, analytics, bundles),
        simulation_inputs=simulation,
    )


def _simulation_months(inputs, scope):
    if scope not in inputs["scopes"]:
        raise ValueError("Periode simulasi berada di luar tahun laporan.")
    if scope in inputs["monthly"]:
        return [scope]
    cutoff = inputs["cutoff"]
    if scope == "YTD":
        return _window(cutoff, int(cutoff[-2:]))
    if scope == "FY":
        return _window(cutoff[:4] + "-12", 12)
    return _window(f"{cutoff[:4]}-{int(scope[1]) * 3:02d}", 3)


def simulate(report: dict, assumptions: dict) -> dict:
    if report["simulation_inputs"].get("kind") == "portfolio":
        return simulate_portfolio(report["simulation_inputs"], assumptions)
    keys = ("harga_pct", "volume_pct", "hpp_pct", "opex_pct")
    if not isinstance(assumptions, dict) or set(assumptions) - {*keys, "scope"}:
        raise ValueError("Parameter simulasi tidak dikenal.")
    inputs = report["simulation_inputs"]
    scope = assumptions.get("scope", inputs["default_scope"])
    months = _simulation_months(inputs, scope)
    pct = {key: to_decimal(assumptions.get(key, 0), key) for key in keys}
    if any(value < -100 for value in pct.values()):
        raise ValueError("Penurunan asumsi paling besar 100 persen.")
    data = [inputs["monthly"][pid] for pid in months]

    def flow(account):
        return _total(_amount(m[account]) for m in data)

    rev, cogs, opex, tax = [flow(account) for account in SIM_ACCOUNTS[:4]]
    opening_profit = _diff(_diff(rev, cogs), opex)
    basis_net = _diff(opening_profit, tax)
    end_cash = _amount(data[-1]["CF-END"])

    def scenario(price, volume):
        p = 1 + price / 100
        v = 1 + volume / 100
        adjusted_rev = rev * p * v if rev is not None else None
        adjusted_cogs = cogs * v * (1 + pct["hpp_pct"] / 100) if cogs is not None else None
        adjusted_opex = opex * (1 + pct["opex_pct"] / 100) if opex is not None else None
        gross = _diff(adjusted_rev, adjusted_cogs)
        profit = _diff(gross, adjusted_opex)
        applied_tax = None
        if opening_profit is not None and opening_profit > 0 and profit is not None and tax is not None:
            applied_tax = max(0, profit * tax / opening_profit)
        net = _diff(profit, applied_tax)
        return adjusted_rev, adjusted_cogs, gross, adjusted_opex, profit, applied_tax, net

    def margin(net, revenue):
        if net is None or revenue is None:
            return None
        if revenue == 0:
            return Decimal(0)
        return net * 100 / revenue

    try:
        r, c, gross, o, profit, applied_tax, net = scenario(pct["harga_pct"], pct["volume_pct"])
        cash = _total([end_cash, _diff(net, basis_net)])
        metrics = (
            ("GRP-4100", "Pendapatan usaha", rev, r, 1),
            ("GRP-5000", "Beban pokok pendapatan", cogs, c, -1),
            ("GRP-GP", "Laba kotor", _diff(rev, cogs), gross, 1),
            ("GRP-6100", "Beban operasional", opex, o, -1),
            ("GRP-EBIT", "Laba operasional", opening_profit, profit, 1),
            ("GRP-7100", "Estimasi PPh badan", tax, applied_tax, -1),
            ("GRP-NI", "Laba bersih", basis_net, net, 1),
            ("GRP-NM", "Margin bersih", margin(basis_net, rev), margin(net, r), 1),
            ("CF-END", "Estimasi kas akhir", end_cash, cash, 1),
            ("BUDGET-NI", "Laba bersih dibandingkan dengan anggaran", flow("budget_ni"), net, 1),
        )
        rows = []
        for code, label, baseline, adjusted, polarity in metrics:
            delta = _diff(adjusted, baseline)
            change = None
            if delta is not None:
                delta *= polarity
                if code == "GRP-NM":
                    change = delta
                else:
                    change = delta * 100 / abs(baseline) if baseline else 0
            rows.append(
                dict(
                    key=code,
                    label=label,
                    unit="%" if code == "GRP-NM" else "IDR",
                    baseline=_display(baseline),
                    adjusted=_display(adjusted),
                    delta=_display(delta),
                    delta_pct=_display(change),
                )
            )
        prices, volumes = [-5, 0, 5, 10, 15], [-10, -5, 0, 5, 10]

        def sensitivity_net(price, volume):
            profit = scenario(Decimal(price), Decimal(volume))[4]
            if profit is None or tax is None or not opening_profit:
                return None
            return _display(profit - max(0, profit * tax / opening_profit))

        matrix = [[sensitivity_net(p, v) for v in volumes] for p in prices]
    except DecimalException as exc:
        raise ValueError("Besaran simulasi melampaui ketelitian nominal.") from exc
    return dict(
        scope=scope,
        rows=rows,
        sensitivity=dict(harga_pct=prices, volume_pct=volumes, net_income_idr=matrix),
    )
