"""Mesin analitik FP&A deterministik per unit bisnis untuk veriFAT_1.

Menghasilkan bundel analitik yang patuh terhadap kontrak analytics-bundle/1:
komparasi historis MoM/YoY/rolling 12 bulan, pemodelan proyeksi Holt-Winters
dan regresi OLS berbasis driver bisnis, fallback eksplisit untuk histori
kurang dari 12 bulan, matriks skenario Base/Upside/Downside terisolasi,
serta evaluasi kriteria target masa depan berbasis aritmetika Decimal.
"""

from __future__ import annotations

import math
import re
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from typing import Any, Mapping, Sequence

try:
    import numpy as np  # type: ignore[import-not-found]
except ImportError:  # pragma: no cover - runtime tanpa numpy
    np = None  # type: ignore[assignment]

try:
    import statsmodels.api as sm  # type: ignore[import-not-found]
    from statsmodels.tsa.holtwinters import (  # type: ignore[import-not-found]
        ExponentialSmoothing,
        SimpleExpSmoothing,
    )
except ImportError:  # pragma: no cover - fallback ringan tanpa statsmodels
    sm = None  # type: ignore[assignment]
    ExponentialSmoothing = None  # type: ignore[assignment]
    SimpleExpSmoothing = None  # type: ignore[assignment]

from . import (
    FAT_REPORT_SCOPE,
    ZERO_DECIMAL,
    canonical_sha256,
    compute_file_sha256,
    format_money,
    quantize_money,
    quantize_pct,
    to_decimal,
)
from .duckdb_loader import fetch_entity_cash_runway, fetch_entity_monthly_series

PERIOD_MONTH_RE = re.compile(r"^([0-9]{4})-(0[1-9]|1[0-2])$")
ID_SANITIZE_RE = re.compile(r"[^a-z0-9_-]+")
Z_SCORE_95 = Decimal("1.96")


def _utc_now_iso() -> str:
    """Mengembalikan cap waktu UTC dalam format ISO-8601."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _period_to_index(period_id: str) -> int:
    """Mengonversi period_id YYYY-MM menjadi indeks bulan integer."""
    match = PERIOD_MONTH_RE.match(period_id.strip())
    if not match:
        raise ValueError(f"Format period_id bulanan tidak valid: {period_id!r}")
    year = int(match.group(1))
    month = int(match.group(2))
    return year * 12 + (month - 1)


def _index_to_period(month_index: int) -> str:
    """Mengonversi indeks bulan integer kembali ke string YYYY-MM."""
    year, zero_month = divmod(month_index, 12)
    return f"{year:04d}-{zero_month + 1:02d}"


def _next_periods(last_period_id: str, horizon: int) -> list[str]:
    """Menghasilkan daftar period_id bulanan berikutnya sebanyak horizon."""
    base_idx = _period_to_index(last_period_id)
    return [_index_to_period(base_idx + step) for step in range(1, horizon + 1)]


def _sanitize_id(raw_value: str, prefix: str = "id") -> str:
    """Membersihkan pengenal agar mematuhi pola ^[a-z0-9][a-z0-9_-]{1,63}$."""
    cleaned = ID_SANITIZE_RE.sub("_", raw_value.lower()).strip("_-")
    if not cleaned:
        cleaned = f"{prefix}_01"
    if not cleaned[0].isalnum():
        cleaned = f"{prefix}_{cleaned}"
    if len(cleaned) < 2:
        cleaned = f"{cleaned}_0"
    return cleaned[:64]


def _clamp(value: float, lower: float, upper: float) -> float:
    """Membatasi nilai numerik statistik dalam rentang batas skema."""
    return max(lower, min(upper, value))


def _round_stat(value: float, digits: int = 4) -> float:
    """Membulatkan angka diagnostik statistik secara deterministik."""
    if not math.isfinite(value):
        return 0.0
    return round(float(value), digits)


def _aggregate_monthly_accounts(
    rows: Sequence[Mapping[str, Any]],
) -> tuple[list[str], dict[str, dict[str, Decimal]]]:
    """Mengagregasi baris buku besar aktual per periode dan kode akun grup."""
    by_period: dict[str, dict[str, Decimal]] = {}
    for row in rows:
        if str(row.get("basis_type", "actual")) != "actual":
            continue
        if str(row.get("comparator_status", "present")) != "present":
            continue
        period_id = str(row["period_id"]).strip()
        if not PERIOD_MONTH_RE.match(period_id):
            continue
        group_code = str(row["group_account_code"]).strip()
        amount = quantize_money(row["amount_decimal"])
        period_bucket = by_period.setdefault(period_id, {})
        period_bucket[group_code] = quantize_money(
            period_bucket.get(group_code, ZERO_DECIMAL) + amount
        )

    ordered_periods = sorted(by_period.keys(), key=_period_to_index)
    return ordered_periods, by_period


def _build_metric_series(
    ordered_periods: Sequence[str],
    by_period: Mapping[str, Mapping[str, Decimal]],
    account_codes: Sequence[str],
) -> dict[str, Decimal]:
    """Menyusun deret nilai bulanan untuk sekumpulan kode akun grup."""
    series: dict[str, Decimal] = {}
    for period_id in ordered_periods:
        bucket = by_period.get(period_id, {})
        total = ZERO_DECIMAL
        for code in account_codes:
            total = quantize_money(total + bucket.get(code, ZERO_DECIMAL))
        series[period_id] = total
    return series


def _compute_historical_metric_comparison(
    metric_id: str,
    group_account_code: str,
    ordered_periods: Sequence[str],
    series: Mapping[str, Decimal],
) -> dict[str, Any]:
    """Menghitung komparasi MoM, YoY, dan rolling 12 bulan dengan status eksplisit."""
    latest_period_id = ordered_periods[-1]
    latest_idx = _period_to_index(latest_period_id)
    actual_amount = quantize_money(series[latest_period_id])

    prev_month_period = _index_to_period(latest_idx - 1)
    if prev_month_period in series:
        prev_val = quantize_money(series[prev_month_period])
        mom_delta_dec = quantize_money(actual_amount - prev_val)
        if prev_val == ZERO_DECIMAL:
            mom_status = "not_applicable"
            mom_delta: str | None = format_money(mom_delta_dec)
            mom_pct: float | None = None
        else:
            mom_status = "present"
            mom_delta = format_money(mom_delta_dec)
            mom_pct = quantize_pct((mom_delta_dec / abs(prev_val)) * Decimal("100"))
    else:
        mom_status = "unavailable"
        mom_delta = None
        mom_pct = None

    prev_year_period = _index_to_period(latest_idx - 12)
    if prev_year_period in series:
        prev_year_val = quantize_money(series[prev_year_period])
        yoy_delta_dec = quantize_money(actual_amount - prev_year_val)
        if prev_year_val == ZERO_DECIMAL:
            yoy_status = "not_applicable"
            yoy_delta: str | None = format_money(yoy_delta_dec)
            yoy_pct: float | None = None
        else:
            yoy_status = "present"
            yoy_delta = format_money(yoy_delta_dec)
            yoy_pct = quantize_pct((yoy_delta_dec / abs(prev_year_val)) * Decimal("100"))
    else:
        yoy_status = "unavailable"
        yoy_delta = None
        yoy_pct = None

    rolling_keys = [_index_to_period(latest_idx - offset) for offset in range(11, -1, -1)]
    if all(p in series for p in rolling_keys):
        rolling_sum = ZERO_DECIMAL
        for p in rolling_keys:
            rolling_sum = quantize_money(rolling_sum + series[p])
        rolling_12m_status = "present"
        rolling_12m_sum: str | None = format_money(rolling_sum)
    else:
        rolling_12m_status = "unavailable"
        rolling_12m_sum = None

    return {
        "metric_id": _sanitize_id(metric_id, prefix="metric"),
        "group_account_code": group_account_code,
        "latest_period_id": latest_period_id,
        "actual_amount": format_money(actual_amount),
        "mom_status": mom_status,
        "mom_delta": mom_delta,
        "mom_pct": mom_pct,
        "yoy_status": yoy_status,
        "yoy_delta": yoy_delta,
        "yoy_pct": yoy_pct,
        "rolling_12m_status": rolling_12m_status,
        "rolling_12m_sum": rolling_12m_sum,
    }


def _compute_r_squared(actuals: Sequence[float], fitted: Sequence[float]) -> float | None:
    """Menghitung koefisien determinasi R-squared dalam rentang [0, 1]."""
    n = len(actuals)
    if n < 2:
        return None
    mean_y = sum(actuals) / n
    ss_tot = sum((y - mean_y) ** 2 for y in actuals)
    ss_res = sum((y - yhat) ** 2 for y, yhat in zip(actuals, fitted))
    if ss_tot <= 0.0:
        return 1.0 if ss_res == 0.0 else 0.0
    return _round_stat(_clamp(1.0 - (ss_res / ss_tot), 0.0, 1.0), 4)


def _compute_mape_pct(actuals: Sequence[float], fitted: Sequence[float]) -> float | None:
    """Menghitung Mean Absolute Percentage Error dalam satuan persen."""
    errors: list[float] = []
    for y, yhat in zip(actuals, fitted):
        if abs(y) > 0.0:
            errors.append(abs((y - yhat) / y) * 100.0)
    if not errors:
        return None
    return _round_stat(max(0.0, sum(errors) / len(errors)), 2)


def _compute_std_error(actuals: Sequence[float], fitted: Sequence[float], dof_used: int = 2) -> float:
    """Menghitung simpangan baku galat residual secara deterministik."""
    n = len(actuals)
    if n == 0:
        return 0.0
    residuals = [y - yhat for y, yhat in zip(actuals, fitted)]
    denom = max(1, n - dof_used)
    mse = sum(r * r for r in residuals) / denom
    return _round_stat(math.sqrt(max(0.0, mse)), 2)


def _normal_two_sided_p_value(t_stat: float) -> float:
    """Menghitung p-value dua sisi dari nilai statistik t menggunakan erfc."""
    z = abs(t_stat)
    p = math.erfc(z / math.sqrt(2.0))
    return _round_stat(_clamp(p, 0.0, 1.0), 6)


def _solve_linear_system(matrix: list[list[float]], rhs: list[float]) -> list[float]:
    """Menyelesaikan sistem persamaan linear deterministik dengan eliminasi Gauss."""
    n = len(rhs)
    aug = [row[:] + [rhs[i]] for i, row in enumerate(matrix)]

    for col in range(n):
        pivot_row = max(range(col, n), key=lambda r: abs(aug[r][col]))
        pivot_val = aug[pivot_row][col]
        if abs(pivot_val) < 1e-12:
            raise ValueError("Matriks regresi mendekati singular dan tidak dapat diinvers.")
        if pivot_row != col:
            aug[col], aug[pivot_row] = aug[pivot_row], aug[col]

        divisor = aug[col][col]
        for j in range(col, n + 1):
            aug[col][j] /= divisor

        for r in range(n):
            if r != col:
                factor = aug[r][col]
                for j in range(col, n + 1):
                    aug[r][j] -= factor * aug[col][j]

    return [aug[i][n] for i in range(n)]


def _invert_matrix(matrix: list[list[float]]) -> list[list[float]]:
    """Menghitung invers matriks persegi untuk kovarians parameter OLS."""
    n = len(matrix)
    aug = [
        matrix[i][:] + [1.0 if i == j else 0.0 for j in range(n)]
        for i in range(n)
    ]

    for col in range(n):
        pivot_row = max(range(col, n), key=lambda r: abs(aug[r][col]))
        if abs(aug[pivot_row][col]) < 1e-12:
            raise ValueError("Matriks XTX singular sehingga kovarians tidak terdefinisi.")
        if pivot_row != col:
            aug[col], aug[pivot_row] = aug[pivot_row], aug[col]

        divisor = aug[col][col]
        for j in range(2 * n):
            aug[col][j] /= divisor

        for r in range(n):
            if r != col:
                factor = aug[r][col]
                for j in range(2 * n):
                    aug[r][j] -= factor * aug[col][j]

    return [row[n:] for row in aug]


def _build_forecast_period_entries(
    future_periods: Sequence[str],
    point_estimates: Sequence[float],
    std_error: float,
) -> list[dict[str, str]]:
    """Mengonversi titik proyeksi statistik menjadi entri Decimal 2 desimal dengan interval 95%."""
    se_dec = to_decimal(max(0.0, std_error), "std_error")
    entries: list[dict[str, str]] = []
    for step_idx, (period_id, raw_point) in enumerate(zip(future_periods, point_estimates), start=1):
        point_dec = quantize_money(raw_point)
        horizon_scale = to_decimal(math.sqrt(float(step_idx)), "horizon_scale")
        margin = quantize_money(Z_SCORE_95 * se_dec * horizon_scale)
        lower_dec = quantize_money(point_dec - margin)
        upper_dec = quantize_money(point_dec + margin)
        entries.append(
            {
                "period_id": period_id,
                "point_estimate": format_money(point_dec),
                "lower_bound_95": format_money(lower_dec),
                "upper_bound_95": format_money(upper_dec),
            }
        )
    return entries


def _fit_linear_trend(
    values: Sequence[float],
    horizon: int,
) -> tuple[list[float], list[float], dict[str, float]]:
    """Menjalankan model regresi tren linear deterministik untuk fallback histori pendek."""
    n = len(values)
    if n == 1:
        val = values[0]
        return [val], [val] * horizon, {"time_trend": 1.0}

    xs = [float(i) for i in range(n)]
    mean_x = sum(xs) / n
    mean_y = sum(values) / n
    sxx = sum((x - mean_x) ** 2 for x in xs)
    sxy = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, values))

    slope = sxy / sxx if sxx > 0.0 else 0.0
    intercept = mean_y - slope * mean_x
    fitted = [intercept + slope * x for x in xs]
    forecasts = [intercept + slope * float(n + step) for step in range(horizon)]

    se = _compute_std_error(values, fitted, dof_used=2)
    if sxx > 0.0 and se > 0.0:
        se_slope = se / math.sqrt(sxx)
        t_stat = slope / se_slope if se_slope > 0.0 else 0.0
        p_val = _normal_two_sided_p_value(t_stat)
    else:
        p_val = 0.0 if abs(slope) > 0.0 else 1.0

    return fitted, forecasts, {"time_trend": p_val}


def _fit_moving_average_3m(
    values: Sequence[float],
    horizon: int,
) -> tuple[list[float], list[float], dict[str, float]]:
    """Menjalankan rata-rata bergerak 3 bulan deterministik untuk fallback histori pendek."""
    window = min(3, len(values))
    fitted: list[float] = []
    for idx in range(len(values)):
        start = max(0, idx - window + 1)
        slice_vals = values[start : idx + 1]
        fitted.append(sum(slice_vals) / len(slice_vals))

    rolling = list(values)
    forecasts: list[float] = []
    for _ in range(horizon):
        tail = rolling[-window:]
        nxt = sum(tail) / len(tail)
        forecasts.append(nxt)
        rolling.append(nxt)
    return fitted, forecasts, {}


def _fit_simple_exponential_smoothing(
    values: Sequence[float],
    horizon: int,
    alpha: float = 0.4,
) -> tuple[list[float], list[float], dict[str, float]]:
    """Menjalankan pemulusan eksponensial sederhana sebagai fallback histori pendek."""
    if SimpleExpSmoothing is not None and np is not None and len(values) >= 3:
        try:
            model = SimpleExpSmoothing(np.asarray(values, dtype=float), initialization_method="estimated")
            fitted_model = model.fit(optimized=True)
            fitted = [float(v) for v in fitted_model.fittedvalues]
            forecasts = [float(v) for v in fitted_model.forecast(horizon)]
            return fitted, forecasts, {}
        except Exception:
            pass

    level = values[0]
    fitted = [level]
    for actual in values[1:]:
        level = alpha * actual + (1.0 - alpha) * level
        fitted.append(level)
    forecasts = [level] * horizon
    return fitted, forecasts, {}


def _fit_holt_winters_seasonal(
    values: Sequence[float],
    horizon: int,
    preferred_method: str,
    seasonal_periods: int = 12,
) -> tuple[list[float], list[float], str]:
    """Menjalankan model Holt-Winters musiman (statsmodels atau komponen aditif/multiplikatif)."""
    seasonal_mode = "mul" if preferred_method == "holt_winters_multiplicative" else "add"
    if seasonal_mode == "mul" and any(v <= 0.0 for v in values):
        seasonal_mode = "add"
        resolved_method = "holt_winters_additive"
    else:
        resolved_method = preferred_method

    if ExponentialSmoothing is not None and np is not None and len(values) >= seasonal_periods * 2:
        try:
            arr = np.asarray(values, dtype=float)
            hw_model = ExponentialSmoothing(
                arr,
                trend="add",
                seasonal=seasonal_mode,
                seasonal_periods=seasonal_periods,
                initialization_method="estimated",
            )
            fit_res = hw_model.fit(optimized=True)
            fitted = [float(v) for v in fit_res.fittedvalues]
            forecasts = [float(v) for v in fit_res.forecast(horizon)]
            return fitted, forecasts, resolved_method
        except Exception:
            pass

    # Untuk histori 12..23 bulan atau tanpa statsmodels: estimasi tren + indeks musiman 12 bulan.
    trend_fitted, trend_forecasts, _ = _fit_linear_trend(values, horizon)
    n = len(values)
    seasonal_factors: list[float] = []
    for m in range(seasonal_periods):
        idxs = [i for i in range(n) if i % seasonal_periods == m]
        if not idxs:
            seasonal_factors.append(1.0 if seasonal_mode == "mul" else 0.0)
            continue
        if seasonal_mode == "mul":
            ratios = [
                values[i] / trend_fitted[i]
                for i in idxs
                if abs(trend_fitted[i]) > 1e-9
            ]
            seasonal_factors.append(sum(ratios) / len(ratios) if ratios else 1.0)
        else:
            diffs = [values[i] - trend_fitted[i] for i in idxs]
            seasonal_factors.append(sum(diffs) / len(diffs))

    if seasonal_mode == "mul":
        mean_factor = sum(seasonal_factors) / len(seasonal_factors)
        if abs(mean_factor) > 1e-9:
            seasonal_factors = [f / mean_factor for f in seasonal_factors]
        fitted = [trend_fitted[i] * seasonal_factors[i % seasonal_periods] for i in range(n)]
        forecasts = [
            trend_forecasts[step] * seasonal_factors[(n + step) % seasonal_periods]
            for step in range(horizon)
        ]
    else:
        mean_factor = sum(seasonal_factors) / len(seasonal_factors)
        seasonal_factors = [f - mean_factor for f in seasonal_factors]
        fitted = [trend_fitted[i] + seasonal_factors[i % seasonal_periods] for i in range(n)]
        forecasts = [
            trend_forecasts[step] + seasonal_factors[(n + step) % seasonal_periods]
            for step in range(horizon)
        ]

    return fitted, forecasts, resolved_method


def _fit_ols_driver_regression(
    entity_id: str,
    ordered_periods: Sequence[str],
    revenue_series: Mapping[str, Decimal],
    driver_ids: Sequence[str],
    driver_series: Mapping[str, Mapping[str, Any]],
    future_periods: Sequence[str],
) -> dict[str, Any] | None:
    """Menjalankan regresi OLS terhadap driver bisnis utama pada unit_driver_profile."""
    usable_periods = [
        p
        for p in ordered_periods
        if p in driver_series and all(d in driver_series[p] for d in driver_ids)
    ]
    k = len(driver_ids)
    n = len(usable_periods)
    if k == 0 or n < k + 2:
        return None

    y_vals = [float(revenue_series[p]) for p in usable_periods]
    x_rows = [[float(to_decimal(driver_series[p][d], d)) for d in driver_ids] for p in usable_periods]

    # Prediksi driver masa depan dengan tren linear masing-masing driver apabila tidak disediakan.
    future_x_rows: list[list[float]] = []
    driver_forecasts: dict[str, list[float]] = {}
    for col_idx, driver_id in enumerate(driver_ids):
        col_hist = [row[col_idx] for row in x_rows]
        _, col_fc, _ = _fit_linear_trend(col_hist, len(future_periods))
        driver_forecasts[driver_id] = col_fc

    for step_idx, f_period in enumerate(future_periods):
        row_future: list[float] = []
        for driver_id in driver_ids:
            if f_period in driver_series and driver_id in driver_series[f_period]:
                row_future.append(float(to_decimal(driver_series[f_period][driver_id], driver_id)))
            else:
                row_future.append(driver_forecasts[driver_id][step_idx])
        future_x_rows.append(row_future)

    p_values: dict[str, float] = {}
    if sm is not None and np is not None:
        x_mat = sm.add_constant(np.asarray(x_rows, dtype=float), has_constant="add")
        y_vec = np.asarray(y_vals, dtype=float)
        ols_fit = sm.OLS(y_vec, x_mat).fit()
        fitted = [float(v) for v in ols_fit.fittedvalues]
        x_future_mat = sm.add_constant(np.asarray(future_x_rows, dtype=float), has_constant="add")
        forecasts = [float(v) for v in ols_fit.predict(x_future_mat)]
        r_squared = _round_stat(_clamp(float(ols_fit.rsquared), 0.0, 1.0), 4)
        std_error = _round_stat(math.sqrt(max(0.0, float(ols_fit.mse_resid))), 2)
        raw_pvals = list(ols_fit.pvalues)
        for idx, driver_id in enumerate(driver_ids, start=1):
            p_val = float(raw_pvals[idx]) if idx < len(raw_pvals) and math.isfinite(float(raw_pvals[idx])) else 1.0
            p_values[driver_id] = _round_stat(_clamp(p_val, 0.0, 1.0), 6)
    else:
        design = [[1.0] + row for row in x_rows]
        cols = k + 1
        xtx = [
            [sum(design[r][i] * design[r][j] for r in range(n)) for j in range(cols)]
            for i in range(cols)
        ]
        xty = [sum(design[r][i] * y_vals[r] for r in range(n)) for i in range(cols)]
        # Regularisasi sangat kecil hanya bila kolinear sempurna agar tetap stabil.
        try:
            beta = _solve_linear_system(xtx, xty)
            xtx_inv = _invert_matrix(xtx)
        except ValueError:
            ridge = 1e-6
            xtx_reg = [
                [xtx[i][j] + (ridge if i == j and i > 0 else 0.0) for j in range(cols)]
                for i in range(cols)
            ]
            beta = _solve_linear_system(xtx_reg, xty)
            xtx_inv = _invert_matrix(xtx_reg)

        fitted = [sum(design[r][j] * beta[j] for j in range(cols)) for r in range(n)]
        forecasts = [
            beta[0] + sum(future_x_rows[step][j] * beta[j + 1] for j in range(k))
            for step in range(len(future_periods))
        ]
        r_squared = _compute_r_squared(y_vals, fitted)
        std_error = _compute_std_error(y_vals, fitted, dof_used=cols)
        mse = std_error * std_error
        for idx, driver_id in enumerate(driver_ids, start=1):
            var_beta = max(0.0, mse * xtx_inv[idx][idx])
            se_beta = math.sqrt(var_beta)
            if se_beta > 0.0:
                p_values[driver_id] = _normal_two_sided_p_value(beta[idx] / se_beta)
            else:
                p_values[driver_id] = 0.0 if abs(beta[idx]) > 0.0 else 1.0

    mape_pct = _compute_mape_pct(y_vals, fitted)
    return {
        "model_id": _sanitize_id(f"ols_rev_{entity_id}", prefix="ols"),
        "target_metric_id": "net_revenue",
        "method": "ols_driver_regression",
        "fallback_applied": False,
        "fallback_reason": None,
        "diagnostics": {
            "history_months_used": n,
            "r_squared": r_squared,
            "p_values": p_values,
            "std_error": std_error,
            "mape_backtest_pct": mape_pct,
        },
        "forecast_periods": _build_forecast_period_entries(future_periods, forecasts, std_error),
    }


def _extract_cash_metrics(
    cash_weekly_rows: Sequence[Mapping[str, Any]] | None,
    by_period: Mapping[str, Mapping[str, Decimal]],
    latest_period_id: str,
    latest_total_cost: Decimal,
) -> tuple[Decimal, Decimal, Decimal]:
    """Mengambil saldo kas akhir, peak_daily_burn, dan runway_days secara deterministik."""
    current_cash = [r for r in cash_weekly_rows or [] if r.get("period_id",latest_period_id)==latest_period_id]
    if current_cash:
        ordered_cash = sorted(
            current_cash,
            key=lambda r: (str(r.get("week_start_date", "")), str(r.get("data_status", ""))),
        )
        latest_cash_row = ordered_cash[-1]
        ending_cash = quantize_money(latest_cash_row["closing_balance"])
        peak_daily_burn = max(
            (quantize_money(r.get("peak_daily_burn", ZERO_DECIMAL)) for r in ordered_cash),
            default=ZERO_DECIMAL,
        )
        if peak_daily_burn == ZERO_DECIMAL:
            max_weekly_out = max(
                (quantize_money(r.get("cash_out", ZERO_DECIMAL)) for r in ordered_cash),
                default=ZERO_DECIMAL,
            )
            peak_daily_burn = quantize_money(max_weekly_out / Decimal("7"))
        raw_runway = quantize_money(latest_cash_row.get("runway_days", ZERO_DECIMAL))
        if raw_runway == ZERO_DECIMAL and peak_daily_burn > ZERO_DECIMAL and ending_cash > ZERO_DECIMAL:
            raw_runway = quantize_money(ending_cash / peak_daily_burn)
        return ending_cash, peak_daily_burn, max(ZERO_DECIMAL, raw_runway)

    ending_cash = quantize_money(by_period.get(latest_period_id, {}).get("GRP-1100", ZERO_DECIMAL))
    return ending_cash, ZERO_DECIMAL, ZERO_DECIMAL


def run_entity_analytics(
    unit_driver_profile: Mapping[str, Any],
    monthly_ledger_rows: Sequence[Mapping[str, Any]] | None = None,
    cash_weekly_rows: Sequence[Mapping[str, Any]] | None = None,
    driver_series: Mapping[str, Mapping[str, Any]] | None = None,
    db_path: str | Path | None = None,
    run_id: str | None = None,
    forecast_horizon_months: int = 3,
    pdf_export_requested: bool = False,
    scenario_assumptions: Mapping[str, Mapping[str, Any]] | None = None,
    proposed_capex: Decimal | str | int | None = None,
    generated_at_utc: str | None = None,
    duckdb_snapshot_sha256: str | None = None,
    as_of_period: str | None = None,
) -> dict[str, Any]:
    """Menjalankan mesin analitik FP&A deterministik dan mengembalikan analytics-bundle/1."""
    if not isinstance(pdf_export_requested, bool):
        raise TypeError("Parameter pdf_export_requested harus bertipe boolean.")
    if forecast_horizon_months < 1 or forecast_horizon_months > 36:
        raise ValueError("Parameter forecast_horizon_months harus berada pada rentang 1 sampai 36.")

    company_id = str(unit_driver_profile["company_id"]).strip()
    entity_id = str(unit_driver_profile["entity_id"]).strip()

    if monthly_ledger_rows is None:
        if db_path is None:
            raise ValueError("Sediakan monthly_ledger_rows atau db_path untuk memuat data historis.")
        resolved_ledger = fetch_entity_monthly_series(db_path, entity_id, basis_type="actual", end_period_id=as_of_period)
    else:
        resolved_ledger = list(monthly_ledger_rows)

    if cash_weekly_rows is None and db_path is not None:
        resolved_cash = fetch_entity_cash_runway(db_path, entity_id)
    else:
        resolved_cash = list(cash_weekly_rows) if cash_weekly_rows is not None else []

    resolved_ledger = [row for row in resolved_ledger if row.get("entity_id", entity_id) == entity_id
                       and (not as_of_period or row["period_id"] <= as_of_period)
                       and row.get("basis_type", "actual") == "actual"
                       and row.get("comparator_status", "present") == "present"]
    resolved_cash = [row for row in resolved_cash if row.get("entity_id", entity_id) == entity_id
                     and row.get("data_status", "actual") == "actual"
                     and (not as_of_period or row["period_id"] <= as_of_period)]
    ordered_periods, by_period = _aggregate_monthly_accounts(resolved_ledger)
    if not ordered_periods:
        raise ValueError(
            f"Tidak ditemukan data buku besar aktual bulanan yang valid untuk entitas {entity_id}."
        )

    months_available = len(ordered_periods)
    start_period_id = ordered_periods[0]
    end_period_id = ordered_periods[-1]
    future_periods = _next_periods(end_period_id, forecast_horizon_months)

    revenue_drivers = list(unit_driver_profile["revenue_drivers"])
    revenue_accounts: list[str] = []
    for drv in revenue_drivers:
        for acc in drv["mapped_group_accounts"]:
            if acc not in revenue_accounts:
                revenue_accounts.append(acc)
    primary_revenue_account = revenue_accounts[0]

    cost_structure = unit_driver_profile["cost_structure"]
    fixed_cost_accounts = list(cost_structure["fixed_cost_group_accounts"])
    variable_cost_accounts = list(cost_structure["variable_cost_group_accounts"])
    semi_variable_accounts = list(cost_structure.get("semi_variable_group_accounts", []))

    revenue_series = _build_metric_series(ordered_periods, by_period, revenue_accounts)
    variable_cost_series = _build_metric_series(ordered_periods, by_period, variable_cost_accounts)
    fixed_cost_series = _build_metric_series(
        ordered_periods,
        by_period,
        fixed_cost_accounts + semi_variable_accounts,
    )

    historical_metrics = [
        _compute_historical_metric_comparison(
            metric_id="net_revenue",
            group_account_code=primary_revenue_account,
            ordered_periods=ordered_periods,
            series=revenue_series,
        ),
        _compute_historical_metric_comparison(
            metric_id="variable_cost",
            group_account_code=variable_cost_accounts[0],
            ordered_periods=ordered_periods,
            series=variable_cost_series,
        ),
        _compute_historical_metric_comparison(
            metric_id="fixed_operating_cost",
            group_account_code=fixed_cost_accounts[0],
            ordered_periods=ordered_periods,
            series=fixed_cost_series,
        ),
    ]

    limitations: list[str] = []

    # 1. Pemodelan deret waktu utama (Holt-Winters >= min_history atau fallback eksplisit)
    seasonality = unit_driver_profile["seasonality_profile"]
    min_history = max(12, int(seasonality["min_history_months_for_seasonal"]))
    seasonal_periods = int(seasonality.get("seasonal_periods", 12))
    preferred_seasonal_model = str(seasonality["preferred_seasonal_model"])
    fallback_method = str(seasonality["short_history_fallback_method"])

    rev_float_values = [float(revenue_series[p]) for p in ordered_periods]
    fallback_applied = False
    fallback_reason: str | None = None
    ts_p_values: dict[str, float] = {}

    if months_available >= min_history:
        fitted_vals, forecast_vals, chosen_method = _fit_holt_winters_seasonal(
            values=rev_float_values,
            horizon=forecast_horizon_months,
            preferred_method=preferred_seasonal_model,
            seasonal_periods=seasonal_periods,
        )
        if months_available < seasonal_periods * 2:
            limitations.append(
                f"Data histori baru mencakup {months_available} bulan sehingga musiman tahunan belum memiliki siklus pembanding tahun kedua."
            )
    else:
        fallback_applied = True
        chosen_method = fallback_method
        fallback_reason = (
            f"Histori aktual baru tersedia {months_available} bulan (di bawah batas minimum "
            f"{min_history} bulan untuk Holt-Winters), sehingga mesin otomatis beralih ke metode {fallback_method}."
        )
        limitations.append(fallback_reason)
        if fallback_method == "moving_average_3m":
            fitted_vals, forecast_vals, ts_p_values = _fit_moving_average_3m(
                rev_float_values,
                forecast_horizon_months,
            )
        elif fallback_method == "exponential_smoothing_simple":
            fitted_vals, forecast_vals, ts_p_values = _fit_simple_exponential_smoothing(
                rev_float_values,
                forecast_horizon_months,
            )
        else:
            fitted_vals, forecast_vals, ts_p_values = _fit_linear_trend(
                rev_float_values,
                forecast_horizon_months,
            )

    ts_r2 = _compute_r_squared(rev_float_values, fitted_vals)
    ts_std_error = _compute_std_error(rev_float_values, fitted_vals, dof_used=2)
    ts_mape = _compute_mape_pct(rev_float_values, fitted_vals)

    forecast_models: list[dict[str, Any]] = [
        {
            "model_id": _sanitize_id(f"ts_rev_{entity_id}", prefix="ts"),
            "target_metric_id": "net_revenue",
            "method": chosen_method,
            "fallback_applied": fallback_applied,
            "fallback_reason": fallback_reason,
            "diagnostics": {
                "history_months_used": months_available,
                "r_squared": ts_r2,
                "p_values": ts_p_values,
                "std_error": ts_std_error,
                "mape_backtest_pct": ts_mape,
            },
            "forecast_periods": _build_forecast_period_entries(
                future_periods,
                forecast_vals,
                ts_std_error,
            ),
        }
    ]

    # 2. Regresi OLS berbasis driver bisnis utama apabila deret driver tersedia
    primary_driver_ids = [
        str(drv["driver_id"])
        for drv in revenue_drivers
        if bool(drv.get("is_primary_ols_regressor", False))
    ]
    if driver_series and primary_driver_ids:
        ols_model = _fit_ols_driver_regression(
            entity_id=entity_id,
            ordered_periods=ordered_periods,
            revenue_series=revenue_series,
            driver_ids=primary_driver_ids,
            driver_series=driver_series,
            future_periods=future_periods,
        )
        if ols_model is not None:
            forecast_models.append(ols_model)
        else:
            limitations.append(
                "Observasi deret driver operasional belum mencukupi untuk mengestimasi regresi OLS berganda secara valid."
            )
    elif primary_driver_ids:
        limitations.append(
            "Deret historis driver operasional tidak disertakan sehingga regresi OLS berbasis driver tidak dijalankan."
        )

    # 3. Struktur biaya aktual dan metrik kas untuk skenario dan solver target
    latest_revenue = quantize_money(revenue_series[end_period_id])
    latest_var_cost = quantize_money(variable_cost_series[end_period_id])
    latest_fixed_cost = quantize_money(fixed_cost_series[end_period_id])
    latest_tax = quantize_money(by_period.get(end_period_id, {}).get("GRP-7100", ZERO_DECIMAL))

    var_ratio_min = to_decimal(cost_structure["variable_cost_ratio_min"], "variable_cost_ratio_min")
    var_ratio_max = to_decimal(cost_structure["variable_cost_ratio_max"], "variable_cost_ratio_max")

    if latest_revenue > ZERO_DECIMAL and latest_var_cost > ZERO_DECIMAL:
        observed_var_ratio = latest_var_cost / latest_revenue
    else:
        observed_var_ratio = (var_ratio_min + var_ratio_max) / Decimal("2")
        limitations.append(
            "Rasio biaya variabel aktual belum lengkap sehingga digunakan titik tengah rentang profil biaya unit."
        )

    if latest_revenue > ZERO_DECIMAL and latest_tax > ZERO_DECIMAL:
        effective_tax_rate = min(Decimal("0.35"), latest_tax / latest_revenue)
    else:
        effective_tax_rate = ZERO_DECIMAL

    ending_cash, peak_daily_burn, _ = _extract_cash_metrics(
        cash_weekly_rows=resolved_cash,
        by_period=by_period,
        latest_period_id=end_period_id,
        latest_total_cost=quantize_money(latest_var_cost + latest_fixed_cost + latest_tax),
    )

    base_proj_revenue = quantize_money(forecast_models[0]["forecast_periods"][0]["point_estimate"])
    lead_driver_id = _sanitize_id(revenue_drivers[0]["driver_id"], prefix="drv")

    default_scenarios: dict[str, dict[str, Any]] = {
        "base": {
            "delta_pct": 0.0,
            "basis_note": f"Mengikuti proyeksi deterministik berbasis {months_available} bulan historis.",
        },
        "upside": {
            "delta_pct": 10.0,
            "basis_note": "Skenario kenaikan volume driver utama dengan struktur biaya tetap terjaga.",
        },
        "downside": {
            "delta_pct": -12.0,
            "basis_note": "Skenario tekanan permintaan dan kenaikan beban operasional terukur.",
        },
    }
    if scenario_assumptions:
        for case_name in ("base", "upside", "downside"):
            if case_name in scenario_assumptions:
                override = scenario_assumptions[case_name]
                if "delta_pct" in override:
                    default_scenarios[case_name]["delta_pct"] = float(override["delta_pct"])
                if "basis_note" in override:
                    default_scenarios[case_name]["basis_note"] = str(override["basis_note"])[:160]

    scenario_matrix: dict[str, dict[str, Any]] = {}
    for case_name in ("base", "upside", "downside"):
        delta_pct_val = default_scenarios[case_name]["delta_pct"]
        basis_note = default_scenarios[case_name]["basis_note"]
        multiplier = Decimal("1") + (to_decimal(delta_pct_val, "delta_pct") / Decimal("100"))
        case_revenue = quantize_money(max(ZERO_DECIMAL, base_proj_revenue * multiplier))
        case_var_cost = quantize_money(case_revenue * observed_var_ratio)
        case_tax = quantize_money(case_revenue * effective_tax_rate)
        case_net_profit = quantize_money(case_revenue - case_var_cost - latest_fixed_cost - case_tax)
        case_net_margin_pct = (
            quantize_pct((case_net_profit / case_revenue) * Decimal("100"))
            if case_revenue > ZERO_DECIMAL
            else 0.0
        )

        # Proyeksi kas akhir memperhitungkan perubahan laba bersih terhadap posisi kas dasar.
        base_case_var_cost = quantize_money(base_proj_revenue * observed_var_ratio)
        base_case_tax = quantize_money(base_proj_revenue * effective_tax_rate)
        base_case_profit = quantize_money(
            base_proj_revenue - base_case_var_cost - latest_fixed_cost - base_case_tax
        )
        profit_delta = quantize_money(case_net_profit - base_case_profit)
        case_ending_cash = quantize_money(ending_cash + profit_delta)

        if peak_daily_burn > ZERO_DECIMAL and case_ending_cash > ZERO_DECIMAL:
            case_runway = float(
                (case_ending_cash / peak_daily_burn).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
            )
        else:
            case_runway = 0.0

        scenario_matrix[case_name] = {
            "assumption_diffs": [
                {
                    "driver_id": lead_driver_id,
                    "delta_pct": float(round(delta_pct_val, 2)),
                    "basis_note": basis_note[:160],
                }
            ],
            "projected_revenue": format_money(case_revenue),
            "projected_net_profit": format_money(case_net_profit),
            "projected_net_margin_pct": case_net_margin_pct,
            "projected_ending_cash": format_money(case_ending_cash),
            "projected_runway_days": max(0.0, case_runway),
        }

    # 4. Evaluasi Kriteria Target Masa Depan (Breakeven, Kapasitas Ekspansi, Lantai Kas 14 Hari)
    criteria_defaults = unit_driver_profile["target_criteria_defaults"]
    margin_benchmarks = unit_driver_profile["healthy_margin_benchmarks"]
    min_runway_days = int(margin_benchmarks["min_cash_runway_days"])

    # 4a. Breakeven
    contribution_margin_ratio = Decimal("1") - observed_var_ratio
    if not bool(criteria_defaults.get("breakeven_enabled", True)):
        breakeven_eval: dict[str, Any] = {
            "status": "not_applicable",
            "breakeven_revenue": None,
            "breakeven_volume": None,
            "margin_of_safety_pct": None,
        }
    elif contribution_margin_ratio > ZERO_DECIMAL and latest_fixed_cost >= ZERO_DECIMAL:
        be_revenue = quantize_money(latest_fixed_cost / contribution_margin_ratio)
        if latest_revenue > ZERO_DECIMAL:
            mos_pct = quantize_pct(((latest_revenue - be_revenue) / latest_revenue) * Decimal("100"))
        else:
            mos_pct = None

        be_volume: float | None = None
        price_driver = next(
            (d["driver_id"] for d in revenue_drivers if d.get("driver_role") == "price"),
            None,
        )
        if price_driver and driver_series and end_period_id in driver_series:
            raw_price = driver_series[end_period_id].get(price_driver)
            if raw_price is not None:
                unit_price = to_decimal(raw_price, "unit_price")
                if unit_price > ZERO_DECIMAL:
                    be_volume = float(
                        (be_revenue / unit_price).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                    )

        breakeven_eval = {
            "status": "present",
            "breakeven_revenue": format_money(be_revenue),
            "breakeven_volume": be_volume,
            "margin_of_safety_pct": mos_pct,
        }
    else:
        breakeven_eval = {
            "status": "unavailable",
            "breakeven_revenue": None,
            "breakeven_volume": None,
            "margin_of_safety_pct": None,
        }

    # 4b. Kapasitas Ekspansi
    buffer_days = int(criteria_defaults["expansion_working_capital_buffer_days"])
    if peak_daily_burn > ZERO_DECIMAL:
        required_buffer_cash = quantize_money(peak_daily_burn * Decimal(buffer_days))
        max_safe_capex = quantize_money(max(ZERO_DECIMAL, ending_cash - required_buffer_cash))
        evaluated_capex = (
            quantize_money(proposed_capex) if proposed_capex is not None else max_safe_capex
        )
        post_expansion_cash = quantize_money(ending_cash - evaluated_capex)
        if post_expansion_cash > ZERO_DECIMAL:
            post_runway_days = float(
                (post_expansion_cash / peak_daily_burn).quantize(
                    Decimal("0.1"),
                    rounding=ROUND_HALF_UP,
                )
            )
        else:
            post_runway_days = 0.0

        if proposed_capex is not None:
            expansion_passed = (
                evaluated_capex <= max_safe_capex and post_runway_days >= float(min_runway_days)
            )
        else:
            expansion_passed = (
                max_safe_capex > ZERO_DECIMAL and post_runway_days >= float(min_runway_days)
            )

        expansion_eval: dict[str, Any] = {
            "status": "present",
            "max_safe_capex": format_money(max_safe_capex),
            "post_expansion_runway_days": post_runway_days,
            "passed": bool(expansion_passed),
        }
    else:
        expansion_eval = {
            "status": "unavailable",
            "max_safe_capex": None,
            "post_expansion_runway_days": None,
            "passed": None,
        }

    # 4c. Lantai Kas 14 Hari (14 x peak_daily_burn)
    floor_multiplier = max(14, int(criteria_defaults.get("cash_floor_multiplier_peak_daily_burn", 14)))
    projected_cash_values = [
        quantize_money(scenario_matrix[name]["projected_ending_cash"])
        for name in ("base", "upside", "downside")
    ]
    projected_min_cash = min(projected_cash_values)
    if peak_daily_burn > ZERO_DECIMAL:
        required_floor_cash = quantize_money(peak_daily_burn * Decimal(floor_multiplier))
        cash_floor_passed = projected_min_cash >= required_floor_cash
        cash_floor_eval: dict[str, Any] = {
            "status": "present",
            "peak_daily_burn": format_money(peak_daily_burn),
            "required_floor_cash": format_money(required_floor_cash),
            "projected_min_cash": format_money(projected_min_cash),
            "passed": bool(cash_floor_passed),
        }
    else:
        cash_floor_eval = {
            "status": "unavailable",
            "peak_daily_burn": None,
            "required_floor_cash": None,
            "projected_min_cash": format_money(projected_min_cash),
            "passed": None,
        }

    if duckdb_snapshot_sha256 is not None:
        resolved_snapshot_sha = duckdb_snapshot_sha256
    elif not as_of_period and db_path is not None and Path(db_path).exists():
        resolved_snapshot_sha = compute_file_sha256(db_path)
    else:
        resolved_snapshot_sha = canonical_sha256(
            {"ledger": resolved_ledger, "cash": resolved_cash},
            exclude_key=None,
        )

    resolved_run_id = _sanitize_id(
        run_id or f"ana_{entity_id}_{end_period_id.replace('-', '')}_001",
        prefix="ana",
    )

    unique_limitations: list[str] = []
    for note in limitations:
        trimmed = note.strip()[:280]
        if len(trimmed) >= 4 and trimmed not in unique_limitations:
            unique_limitations.append(trimmed)

    bundle: dict[str, Any] = {
        "schema_version": "analytics-bundle/1",
        "run_id": resolved_run_id,
        "company_id": company_id,
        "entity_id": entity_id,
        "period_range": {
            "start_period_id": start_period_id,
            "end_period_id": end_period_id,
            "months_available": months_available,
        },
        "generated_at_utc": generated_at_utc or _utc_now_iso(),
        "duckdb_snapshot_sha256": resolved_snapshot_sha,
        "pdf_export_requested": pdf_export_requested,
        "fat_report_scope": list(FAT_REPORT_SCOPE),
        "is_simulation_isolated": True,
        "historical_comparisons": {
            "metrics": historical_metrics,
        },
        "forecast_models": forecast_models,
        "scenario_matrix": scenario_matrix,
        "target_criteria_evaluation": {
            "breakeven": breakeven_eval,
            "expansion_capacity": expansion_eval,
            "cash_floor_14d": cash_floor_eval,
        },
        "limitations": unique_limitations,
        "bundle_sha256": "0" * 64,
    }
    bundle["bundle_sha256"] = canonical_sha256(bundle, exclude_key="bundle_sha256")
    return bundle


# ---------------------------------------------------------------------------
# Ekstensi Analitik Opsi 1 (Hibrida Dua Lapis Tiga Lensa)
# ---------------------------------------------------------------------------

def compute_period_control_flags(cutoff_period_id: str) -> dict[str, Any]:
    """Menghitung baris kontrol biner Is_Actual_Period (1/0) dan siklus periode."""
    match = PERIOD_MONTH_RE.match(cutoff_period_id.strip())
    if not match:
        raise ValueError(f"Format cutoff_period_id harus YYYY-MM: {cutoff_period_id!r}")
    year = int(match.group(1))
    month = int(match.group(2))
    flags = [1 if m <= month else 0 for m in range(1, 13)]
    if month == 12:
        cycle_type = "annual"
        quarter_label = f"{year}-Q4"
        rolling_horizon_months = 18
        should_lock_history = True
    elif month in (3, 6, 9):
        cycle_type = "quarterly"
        quarter_label = f"{year}-Q{month // 3}"
        rolling_horizon_months = 15
        should_lock_history = True
    else:
        cycle_type = "monthly"
        quarter_label = f"{year}-Q{((month - 1) // 3) + 1}"
        rolling_horizon_months = 12
        should_lock_history = False
    return {
        "cutoff_period_id": cutoff_period_id,
        "fiscal_year": year,
        "cutoff_month": month,
        "cycle_type": cycle_type,
        "quarter_label": quarter_label,
        "annual_label": f"{year}-FY",
        "is_actual_period_flags": flags,
        "actual_months_count": sum(flags),
        "forecast_months_count": 12 - sum(flags),
        "rolling_horizon_months": rolling_horizon_months,
        "should_lock_history": should_lock_history,
    }


def compute_polarity_variance(
    actual: Decimal | str | float | int,
    base: Decimal | str | float | int,
    polarity: int,
    unit: str = "Rp",
    rp_floor: Decimal = Decimal("1000000"),
    ratio_floor: Decimal = Decimal("0.000001"),
) -> dict[str, Any]:
    """Menghitung varians terkalibrasi polaritas (+ selalu Favorable) dan pelindung N/M."""
    if polarity not in (-1, 0, 1):
        raise ValueError(f"Polarity harus -1, 0, atau +1: {polarity!r}")
    act_d = to_decimal(actual)
    base_d = to_decimal(base)
    pol_d = Decimal(polarity)
    var_abs = quantize_money((act_d - base_d) * pol_d)

    if unit in ("%", "x"):
        if abs(base_d) < ratio_floor:
            return {
                "var_abs": format_money(var_abs),
                "var_pct_or_pp": None,
                "is_nm": True,
                "status_tag": "[N/M]",
            }
        pp_diff = float(((act_d - base_d) * pol_d).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
        tag = "[F]" if pp_diff >= 0 else "[U]"
        return {
            "var_abs": format_money(var_abs),
            "var_pct_or_pp": pp_diff,
            "is_nm": False,
            "status_tag": tag,
        }

    if abs(base_d) < rp_floor:
        return {
            "var_abs": format_money(var_abs),
            "var_pct_or_pp": None,
            "is_nm": True,
            "status_tag": "[N/M]",
        }
    pct = float((((act_d - base_d) * pol_d) / abs(base_d) * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    tag = "[F]" if var_abs >= ZERO_DECIMAL else "[U]"
    return {
        "var_abs": format_money(var_abs),
        "var_pct_or_pp": pct,
        "is_nm": False,
        "status_tag": tag,
    }


def compute_wape_and_fva(
    actuals: Sequence[Decimal | str | float | int],
    algo_forecasts: Sequence[Decimal | str | float | int],
    mgr_forecasts: Sequence[Decimal | str | float | int],
) -> dict[str, Any]:
    """Menghitung WAPE algoritmik, WAPE manajer, dan FVA_pp = WAPE_Algo - WAPE_Mgr."""
    if not (len(actuals) == len(algo_forecasts) == len(mgr_forecasts)) or len(actuals) == 0:
        raise ValueError("Panjang deret actuals, algo_forecasts, dan mgr_forecasts harus sama dan tidak kosong.")
    denom = sum((abs(to_decimal(a)) for a in actuals), ZERO_DECIMAL)
    if denom == ZERO_DECIMAL:
        return {
            "wape_algo_pct": None,
            "wape_mgr_pct": None,
            "fva_pp": None,
            "recommendation": "data_aktual_nol",
        }
    err_algo = sum((abs(to_decimal(a) - to_decimal(f)) for a, f in zip(actuals, algo_forecasts)), ZERO_DECIMAL)
    err_mgr = sum((abs(to_decimal(a) - to_decimal(f)) for a, f in zip(actuals, mgr_forecasts)), ZERO_DECIMAL)
    wape_algo = float((err_algo / denom * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    wape_mgr = float((err_mgr / denom * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    fva_pp = round(wape_algo - wape_mgr, 2)
    return {
        "wape_algo_pct": wape_algo,
        "wape_mgr_pct": wape_mgr,
        "fva_pp": fva_pp,
        "recommendation": "pertahankan_penyesuaian_manajer" if fva_pp >= 0 else "kembali_ke_baseline_algoritmik",
    }


def compute_pvm_3factor_orthogonal(
    items: Sequence[Mapping[str, Any]],
) -> dict[str, Any]:
    """Dekomposisi PVM 4 keranjang + 3 faktor ortogonal beresidu nol untuk satuan homogen."""
    new_rev = ZERO_DECIMAL
    disc_rev = ZERO_DECIMAL
    adj_rev = ZERO_DECIMAL
    ongoing: list[tuple[Decimal, Decimal, Decimal, Decimal]] = []

    for it in items:
        q0 = to_decimal(it.get("q0", 0))
        q1 = to_decimal(it.get("q1", 0))
        p0 = to_decimal(it.get("p0", 0))
        p1 = to_decimal(it.get("p1", 0))
        r0 = q0 * p0
        r1 = q1 * p1
        if r0 < ZERO_DECIMAL or r1 < ZERO_DECIMAL:
            adj_rev += r1 - r0
        elif q0 == ZERO_DECIMAL and q1 > ZERO_DECIMAL:
            new_rev += r1
        elif q0 > ZERO_DECIMAL and q1 == ZERO_DECIMAL:
            disc_rev -= r0
        elif q0 > ZERO_DECIMAL and q1 > ZERO_DECIMAL:
            ongoing.append((q0, q1, p0, p1))

    q0_tot = sum((x[0] for x in ongoing), ZERO_DECIMAL)
    q1_tot = sum((x[1] for x in ongoing), ZERO_DECIMAL)
    r0_on = sum((x[0] * x[2] for x in ongoing), ZERO_DECIMAL)
    r1_on = sum((x[1] * x[3] for x in ongoing), ZERO_DECIMAL)

    if q0_tot > ZERO_DECIMAL and q1_tot > ZERO_DECIMAL:
        p0_bar = r0_on / q0_tot
        delta_v = (q1_tot - q0_tot) * p0_bar
        delta_m = q1_tot * sum(
            (((q1 / q1_tot) - (q0 / q0_tot)) * p0 for q0, q1, p0, _ in ongoing),
            ZERO_DECIMAL,
        )
        delta_p = sum((q1 * (p1 - p0) for _, q1, p0, p1 in ongoing), ZERO_DECIMAL)
    else:
        delta_v = ZERO_DECIMAL
        delta_m = ZERO_DECIMAL
        delta_p = ZERO_DECIMAL

    total_delta = (r1_on - r0_on) + new_rev + disc_rev + adj_rev
    reconstructed = delta_v + delta_m + delta_p + new_rev + disc_rev + adj_rev
    residual = quantize_money(total_delta - reconstructed)

    return {
        "produk_baru_idr": format_money(quantize_money(new_rev)),
        "produk_dihentikan_idr": format_money(quantize_money(disc_rev)),
        "diskon_retur_idr": format_money(quantize_money(adj_rev)),
        "volume_effect_idr": format_money(quantize_money(delta_v)),
        "mix_effect_idr": format_money(quantize_money(delta_m)),
        "price_effect_idr": format_money(quantize_money(delta_p)),
        "total_delta_idr": format_money(quantize_money(total_delta)),
        "residual_idr": format_money(residual),
    }


def evaluate_materiality_tier(
    account_tier: int,
    var_abs: Decimal | str | float | int,
    var_pct: float | None,
    unit_revenue: Decimal | str | float | int,
) -> dict[str, Any]:
    """Mengevaluasi Matriks Materialitas Ganda Tier 1-3 (mencakup Favorable & Unfavorable)."""
    abs_val = abs(to_decimal(var_abs))
    abs_pct = abs(float(var_pct)) if var_pct is not None else 0.0
    rev = abs(to_decimal(unit_revenue))

    if account_tier == 1:
        pct_hit = abs_pct >= 3.0
        floor_val = min(rev * Decimal("0.005"), Decimal("1000000000"))
        override_hit = abs_val >= Decimal("1000000000")
        is_material = (pct_hit and abs_val >= floor_val) or override_hit
    elif account_tier == 2:
        pct_hit = abs_pct >= 5.0
        floor_val = min(rev * Decimal("0.0025"), Decimal("500000000"))
        override_hit = abs_val >= Decimal("500000000")
        is_material = (pct_hit and abs_val >= floor_val) or override_hit
    else:
        pct_hit = abs_pct >= 10.0
        floor_val = Decimal("50000000")
        is_material = pct_hit and abs_val >= floor_val

    direction = "Favorable" if to_decimal(var_abs) >= ZERO_DECIMAL else "Unfavorable"
    return {
        "tier": account_tier,
        "direction": direction,
        "is_material": bool(is_material),
        "floor_applied_idr": format_money(quantize_money(floor_val)),
        "requires_root_cause": bool(is_material),
    }

