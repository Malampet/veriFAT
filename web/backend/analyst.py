"""Kertas kerja Analyst dan simulasi portofolio pada salinan buku yang sama."""

from decimal import Decimal, DecimalException

from engine import format_money, to_decimal
from engine.group_5_fat_aggregator import RATIOS
from engine.opsi1_analyst_builder import METRICS_BY_TAB
from engine.period_comparison import _fmt_ym, _shift_ym


def _month(period, offset):
    year, month = map(int, period.split("-"))
    return _fmt_ym(*_shift_ym(year, month, offset))


def _window(period, length):
    return [_month(period, i) for i in range(1 - length, 1)]


def _amount(value):
    return None if value is None or value == "n.a." else to_decimal(value)


def _display(value):
    return None if value is None else format_money(value)


def _total(values):
    values = list(values)
    if values and all(v is not None for v in values):
        return sum(values, Decimal(0))
    return None


def _diff(left, right):
    return left - right if left is not None and right is not None else None


def _period_value(history, months, account):
    if account in ("CF-BEGIN", "CP-OPEN"):
        return history.get(months[0], {}).get(account)
    if account.startswith("BS-") or account in ("CF-END", "CF-RUN"):
        return history.get(months[-1], {}).get(account)
    if account in RATIOS and account != "CF-RUN":
        top, bottom = RATIOS[account]
        a = _period_value(history, months, top)
        b = _period_value(history, months, bottom)
        return a * 100 / b if a is not None and b else None
    return _total(history.get(pid, {}).get(account) for pid in months)


def _table(title, columns, rows):
    return dict(
        title=title,
        columns=columns,
        rows=[[None if cell is None else str(cell) for cell in row] for row in rows],
    )


def analyst_tables(months, books, profiles, analytics, bundles):
    cutoff = months[-1]
    ops, trend, forecasts, diagnostics, scenarios, targets, variances, contributions, elims = (
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
    )
    for entity, book in books.items():
        name = profiles[entity]["entity_name"]
        current = book.get("actual", {}).get(cutoff, {})
        for tab in ("Modal_Kerja", "Belanja_Modal"):
            for account, label, _, _, nature in METRICS_BY_TAB[tab]:
                values = []
                for basis in ("actual", "budget", "forecast"):
                    h = book.get(basis, {})
                    values.append(
                        _display(
                            h.get(cutoff, {}).get(account)
                            if nature == "stock"
                            else _period_value(h, months, account)
                        )
                    )
                ops.append([name, label, "hari" if tab == "Modal_Kerja" else "Rp", *values])
        bundle = analytics[entity]
        if not bundle:
            continue
        h = book.get("actual", {})
        for metric in bundle["historical_comparisons"]["metrics"]:
            trend.append(
                [
                    name,
                    metric["metric_id"],
                    metric["latest_period_id"],
                    metric["actual_amount"],
                    metric["mom_pct"],
                    metric["yoy_pct"],
                    metric["rolling_12m_sum"],
                ]
            )
        for model in bundle["forecast_models"]:
            fit = model["diagnostics"]
            diagnostics.append(
                [
                    name,
                    model["method"],
                    fit.get("history_months_used"),
                    fit.get("r_squared"),
                    fit.get("mape_backtest_pct"),
                    None,
                    None,
                    None,
                ]
            )
            for f in model["forecast_periods"]:
                forecasts.append(
                    [
                        name,
                        model["target_metric_id"],
                        model["method"],
                        f["period_id"],
                        f["point_estimate"],
                        f["lower_bound_95"],
                        f["upper_bound_95"],
                    ]
                )
        # Mesin memakai titik tengah profil bila rasio biaya aktual kosong. Sembunyikan estimasi yang bergantung padanya.
        observed_cost = not any("titik tengah" in note for note in bundle.get("limitations", []))
        income_inputs = observed_cost and "TX-PPH" in current
        criteria = bundle["target_criteria_evaluation"]
        for key, case in bundle["scenario_matrix"].items():
            shock = case["assumption_diffs"][0]["delta_pct"]
            scenarios.append(
                [
                    name,
                    key,
                    shock,
                    case["projected_revenue"],
                    case["projected_net_profit"] if income_inputs else None,
                    case["projected_ending_cash"] if income_inputs and "CF-END" in current else None,
                ]
            )
        be, exp, floor = (criteria[key] for key in ("breakeven", "expansion_capacity", "cash_floor_14d"))
        measured_cash = "CF-END" in current and bool(current.get("CF-BURN"))
        targets.append(
            [
                name,
                be["breakeven_revenue"] if observed_cost else None,
                exp["max_safe_capex"] if measured_cash else None,
                floor["required_floor_cash"] if measured_cash else None,
                floor["projected_min_cash"] if income_inputs and measured_cash else None,
                profiles[entity]["healthy_margin_benchmarks"]["min_cash_runway_days"],
                _display(current.get("CF-RUN")),
            ]
        )
        for code, label, polarity in (
            ("GRP-4100", "Pendapatan", 1),
            ("GRP-5000", "Harga pokok", -1),
            ("GRP-6100", "Beban operasional", -1),
        ):
            actual = _period_value(h, months, code)
            budget = _period_value(book.get("budget", {}), months, code)
            delta = _diff(actual, budget)
            if delta is not None:
                delta *= polarity
            variances.append([name, label, _display(actual), _display(budget), _display(delta)])
        contributions.append(
            [
                name,
                profiles[entity]["sector"],
                *[_period_value(h, months, code) for code in ("GRP-4100", "GRP-NI", "CF-END")],
            ]
        )
    tables = [
        _table(
            "Modal kerja dan belanja modal",
            ["Unit", "Pos", "Satuan", "Aktual", "Anggaran", "Prakiraan"],
            ops,
        ),
        _table(
            "Tren historis",
            ["Unit", "Metrik", "Periode", "Aktual (Rp)", "MoM (%)", "YoY (%)", "12 bulan (Rp)"],
            trend,
        ),
        _table(
            "Prakiraan statistik",
            [
                "Unit",
                "Metrik",
                "Metode",
                "Periode",
                "Prakiraan (Rp)",
                "Batas bawah 95% (Rp)",
                "Batas atas 95% (Rp)",
            ],
            forecasts,
        ),
        _table(
            "Akurasi prakiraan",
            [
                "Unit",
                "Metode",
                "Bulan histori",
                "R²",
                "MAPE uji balik (%)",
                "WAPE algoritme (%)",
                "WAPE manajer (%)",
                "FVA (poin persentase)",
            ],
            diagnostics,
        ),
        _table(
            "Realisasi terhadap anggaran",
            ["Unit", "Pos", "Aktual (Rp)", "Anggaran (Rp)", "Selisih menguntungkan (Rp)"],
            variances,
        ),
        _table(
            "Skenario model bulan berikutnya",
            [
                "Unit",
                "Skenario",
                "Asumsi perubahan (%)",
                "Pendapatan (Rp)",
                "Laba bersih (Rp)",
                "Kas akhir (Rp)",
            ],
            scenarios,
        ),
        _table(
            "Target dan risiko kas",
            [
                "Unit",
                "Omzet impas (Rp)",
                "Plafon belanja modal (Rp)",
                "Lantai kas (Rp)",
                "Kas minimum skenario (Rp)",
                "Target ketahanan (hari)",
                "Ketahanan aktual (hari)",
            ],
            targets,
        ),
    ]
    if bundles:
        for pid in months:
            for rule in bundles[pid]["intercompany_eliminations"]:
                elims.append(
                    [
                        pid,
                        rule["rule_id"],
                        profiles[rule["seller_entity_id"]]["entity_name"],
                        profiles[rule["buyer_entity_id"]]["entity_name"],
                        rule["seller_amount"],
                        rule["buyer_amount"],
                        rule["eliminated_amount"],
                        rule["mismatch_amount"],
                        rule["elim_status"],
                    ]
                )
        totals = [
            _total(row[i] for row in contributions) if len(contributions) == len(books) else None
            for i in (2, 3, 4)
        ]
        shares = [
            [
                *r[:2],
                *[_display(v) for v in r[2:]],
                *[
                    _display(v * 100 / total) if v is not None and total else None
                    for v, total in zip(r[2:], totals)
                ],
            ]
            for r in contributions
        ]
        tables.append(
            _table(
                "Kontribusi unit sebelum eliminasi",
                [
                    "Unit",
                    "Sektor",
                    "Pendapatan (Rp)",
                    "Laba (Rp)",
                    "Kas (Rp)",
                    "Porsi pendapatan (%)",
                    "Porsi laba (%)",
                    "Porsi kas (%)",
                ],
                shares,
            )
        )
        tables.append(
            _table(
                "Eliminasi antarunit",
                [
                    "Bulan",
                    "Aturan",
                    "Penjual",
                    "Pembeli",
                    "Buku penjual (Rp)",
                    "Buku pembeli (Rp)",
                    "Eliminasi (Rp)",
                    "Selisih (Rp)",
                    "Status",
                ],
                elims,
            )
        )
    else:
        table = _table(
            "Atribusi harga, volume, dan bauran",
            ["Faktor", "Dampak (Rp)", "Bahan yang diperlukan"],
            [
                [label, None, "Harga dan kuantitas aktual serta anggaran per produk"]
                for label in ("Harga", "Volume", "Bauran")
            ],
        )
        tables.append(table)
    return tables


def _quarter_label(pid):
    return f"Q{(int(pid[-2:]) - 1) // 3 + 1}/{pid[2:4]}"


def portfolio_inputs(period, cycle, months, books, profiles, sources, ready):
    current_scope = f"FY/{period[2:4]}" if cycle == "annual" else _quarter_label(period)
    future = [_month(period, 3 * i) for i in (1, 2, 3)]
    scopes = [current_scope, *map(_quarter_label, future)]
    unit_revenues = {e: _period_value(b.get("actual", {}), months, "GRP-4100") for e, b in books.items()}
    runways = {e: b.get("actual", {}).get(period, {}).get("CF-RUN") for e, b in books.items()}
    top = (
        sorted(unit_revenues, key=lambda e: (-unit_revenues[e], e))[:3]
        if ready and all(v is not None for v in unit_revenues.values())
        else []
    )
    recipient = (
        min(runways, key=lambda e: (runways[e], e))
        if ready and all(v is not None for v in runways.values())
        else None
    )
    names = [profiles[e]["entity_name"] for e in top]
    periods = {}
    for i, (scope, end) in enumerate(zip(scopes, [period, *future])):
        basis = "forecast" if i else "actual"
        window = _window(end, 3) if i else months
        data = sources.get(basis, {}) if ready else {}
        source = books[recipient].get(basis, {}).get(end, {}) if recipient else {}
        cash_key = "CP-END" if i else "CF-END"
        periods[scope] = {
            "unit_cash": _display(source.get(cash_key)),
            "group_cash": _display(data.get(end, {}).get(cash_key)),
            "revenue": _display(_period_value(data, window, "GRP-4100")),
            "profit": _display(_period_value(data, window, "GRP-NI")),
            "gross_profit": _display(_period_value(data, window, "GRP-GP")),
            "opex": _display(_period_value(data, window, "GRP-6100")),
            "revenues": [_display(_period_value(books[e].get(basis, {}), window, "GRP-4100")) for e in top],
        }
    return dict(
        kind="portfolio",
        default_scope=current_scope,
        scopes=scopes,
        contributors=names,
        recipient=profiles[recipient]["entity_name"] if recipient else None,
        periods=periods,
        runway=_display(runways[recipient]) if recipient else None,
    )


def simulate_portfolio(inputs, assumptions):
    defaults = dict(talangan_idr=0, omzet_top_pct=-5, efisiensi_opex_pct=3, lantai_hari=14)
    if not isinstance(assumptions, dict) or set(assumptions) - {*defaults, "scope"}:
        raise ValueError("Parameter simulasi portofolio tidak dikenal.")
    scope = assumptions.get("scope", inputs["default_scope"])
    if scope not in inputs["scopes"]:
        raise ValueError("Periode simulasi portofolio tidak tersedia.")
    loan, shock, efficiency, floor = [to_decimal(assumptions.get(k, v), k) for k, v in defaults.items()]
    if (
        loan < 0
        or shock < -100
        or not 0 <= efficiency <= 100
        or floor < 14
        or floor != floor.to_integral_value()
    ):
        raise ValueError("Periksa talangan, perubahan omzet, efisiensi dan lantai kas.")
    initial = inputs["periods"][inputs["default_scope"]]
    base_cash, runway = _amount(initial["unit_cash"]), _amount(inputs["runway"])
    daily_burn = base_cash / runway if base_cash and runway and runway > 0 and base_cash > 0 else None

    def values(pid, top_pct, opex_pct, aid):
        p = inputs["periods"][pid]
        rev, ni, op, gp = [_amount(p[key]) for key in ("revenue", "profit", "opex", "gross_profit")]
        parts = [_amount(value) for value in p["revenues"]]
        impacts = [v * top_pct / 100 if v is not None else None for v in parts]
        rev_delta = _total(impacts)
        sales = _total([rev, rev_delta])
        margin = gp / rev if gp is not None and rev else None
        benefit = op * opex_pct / 100 if op is not None else None
        costed = rev_delta * margin if rev_delta is not None and margin is not None else None
        gross_effect = _total([costed, benefit])
        net = _total([ni, gross_effect * Decimal("0.82") if gross_effect is not None else None])
        cash = _total([_amount(p["unit_cash"]), aid])
        days = cash / daily_burn if cash is not None and daily_burn else None
        return (
            [
                cash,
                days,
                _amount(p["group_cash"]),
                sales,
                net,
                net * 100 / sales if net is not None and sales else None,
            ],
            impacts,
        )

    try:
        base_scope = inputs["default_scope"]
        baseline = [_amount(initial[k]) for k in ("unit_cash", "group_cash", "revenue", "profit")]
        original_margin = (
            baseline[3] * 100 / baseline[2] if baseline[3] is not None and baseline[2] else None
        )
        original = [baseline[0], runway, *baseline[1:], original_margin]
        selected, impacts = values(scope, shock, efficiency, loan)
        projections = [values(pid, shock, efficiency, loan)[0] for pid in inputs["scopes"][1:]]
        cash_status = None if selected[1] is None else "Aman" if selected[1] >= floor else "Di bawah lantai"
        rows = []
        specs = [
            ("UNIT-CASH", "Kas akhir penerima", "IDR"),
            ("UNIT-RUN", "Ketahanan kas penerima", "hari"),
            ("CF-END", "Kas akhir grup", "IDR"),
            ("GRP-4100", "Pendapatan grup", "IDR"),
            ("GRP-NI", "Laba bersih grup", "IDR"),
            ("GRP-NM", "Margin bersih grup", "%"),
        ]
        for i, (code, label, unit) in enumerate(specs):
            difference = _diff(selected[i], original[i])
            pct = (
                difference
                if unit == "%"
                else difference * 100 / abs(original[i])
                if original[i] and difference is not None
                else None
            )
            rows.append(
                dict(
                    key=code,
                    label=label,
                    unit=unit,
                    baseline=_display(original[i]),
                    adjusted=_display(selected[i]),
                    delta=_display(difference),
                    delta_pct=_display(pct),
                    delta_pct_unit="poin persentase" if unit == "%" else "%",
                    projections=[_display(p[i]) for p in projections],
                    status=cash_status if i in (0, 1) else None,
                )
            )
        rates = [-15, -10, -5, 0, 5]
        savings = [0, 2, 5, 8, 10]
        matrix = [[_display(values(base_scope, r, s, 0)[0][4]) for s in savings] for r in rates]
        contributors = [
            dict(name=name, delta_idr=_display(value))
            for name, value in zip(inputs["contributors"], impacts)
        ]
    except DecimalException as exc:
        raise ValueError("Nominal simulasi melampaui ketelitian buku.") from exc
    return dict(
        kind="portfolio",
        scope=scope,
        projection_scopes=inputs["scopes"][1:],
        rows=rows,
        contributors=contributors,
        scenario_tax_pct="18.00",
        portfolio_sensitivity=dict(omzet_top_pct=rates, efisiensi_opex_pct=savings, net_income_idr=matrix),
    )
