"""Mesin perhitungan deterministik 5 Laporan FAT per unit bisnis untuk veriFAT."""

from __future__ import annotations

import json
import sys
from decimal import Decimal
from pathlib import Path
from typing import Any

VERIFAT_ROOT = Path(__file__).resolve().parent.parent
if str(VERIFAT_ROOT) not in sys.path:
    sys.path.insert(0, str(VERIFAT_ROOT))

from engine import (
    FAT_REPORT_SCOPE,
    canonical_sha256,
    format_money,
    resolve_entities_dir,
    resolve_entity_dir,
)
from engine.duckdb_loader import duckdb
from engine.fpa_analytics_engine import run_entity_analytics

SECTOR_LABELS_ID: dict[str, str] = {
    "fnb_hospitality": "F&B",
    "retail_trading": "Ritel",
    "services_b2b": "Jasa B2B",
    "logistics_distribution": "Logistik",
    "property_leasing": "Properti",
    "manufacturing_light": "Manufaktur",
    "agriculture_processing": "Agro",
    "digital_commerce": "Digital",
    "healthcare_clinic": "Klinik",
    "other_sector": "Perdagangan",
}

METRICS_BY_TAB: dict[str, list[tuple[Any, ...]]] = {
    "Laba_Rugi": [
        ("GRP-4100", "Pendapatan Usaha", "Rp", 1, "flow"),
        ("GRP-5100", "HPP Eksternal", "Rp", -1, "flow"),
        ("GRP-5900", "HPP Antar-Unit", "Rp", -1, "flow"),
        ("GRP-5000", "Total Beban Pokok Pendapatan", "Rp", -1, "flow"),
        ("GRP-GP", "Laba Kotor", "Rp", 1, "flow"),
        ("GRP-6100", "Beban Operasional", "Rp", -1, "flow"),
        ("GRP-EBITDA", "EBITDA", "Rp", 1, "flow"),
        ("GRP-EBIT", "Laba Operasional (EBIT)", "Rp", 1, "flow"),
        ("GRP-7100", "Estimasi PPh Badan", "Rp", -1, "flow"),
        ("GRP-NI", "Laba Bersih", "Rp", 1, "flow"),
        ("GRP-GM", "Margin Kotor (%)", "%", 1, "stock"),
        ("GRP-EBITDAM", "Margin EBITDA (%)", "%", 1, "stock"),
        ("GRP-NM", "Margin Bersih (%)", "%", 1, "stock"),
    ],
    "Neraca": [
        ("BS-CASH", "Kas dan Setara Kas", "Rp", 1, "stock"),
        ("BS-AR", "Piutang Usaha (Neto)", "Rp", 1, "stock"),
        ("BS-INV", "Persediaan & Aset Lancar Lainnya", "Rp", 1, "stock"),
        ("BS-CA", "Total Aset Lancar", "Rp", 1, "stock"),
        ("BS-FA", "Aset Tetap dan Tidak Lancar (Neto)", "Rp", 1, "stock"),
        ("BS-TA", "TOTAL ASET", "Rp", 1, "stock"),
        ("BS-AP", "Utang Usaha (Eksternal & Antar-Unit)", "Rp", -1, "stock"),
        ("BS-TAX", "Utang Pajak Kini", "Rp", -1, "stock"),
        ("BS-CL", "Total Liabilitas Jangka Pendek", "Rp", -1, "stock"),
        ("BS-LTD", "Liabilitas Jangka Panjang", "Rp", -1, "stock"),
        ("BS-TL", "TOTAL LIABILITAS", "Rp", -1, "stock"),
        ("BS-EQ", "Modal Disetor, Saldo Laba & Laba Berjalan", "Rp", 1, "stock"),
        ("BS-TLE", "TOTAL LIABILITAS & EKUITAS", "Rp", 1, "stock"),
    ],
    "Arus_Kas": [
        ("CF-IN", "Penerimaan dari Pelanggan", "Rp", 1, "flow"),
        ("CF-HPP", "Pembayaran Bahan Baku & HPP", "Rp", -1, "flow"),
        ("CF-OPEX", "Pembayaran Gaji & Operasional", "Rp", -1, "flow"),
        ("CF-TAXWC", "Pembayaran Pajak & Penyesuaian Modal Kerja", "Rp", -1, "flow"),
        ("CF-CFO", "Arus Kas Bersih Operasi (CFO)", "Rp", 1, "flow"),
        ("CF-CFI", "Aktivitas Investasi (CapEx & Peralatan)", "Rp", -1, "flow"),
        ("CF-CFF", "Aktivitas Pendanaan (Cicilan & Pinjaman)", "Rp", -1, "flow"),
        ("CF-FCF", "Arus Kas Bebas (FCF = CFO + CFI)", "Rp", 1, "flow"),
        ("CF-NET", "Kenaikan / (Penurunan) Bersih Kas", "Rp", 1, "flow"),
        ("CF-BEGIN", "Saldo Kas dan Bank Awal Periode", "Rp", 1, "stock"),
        ("CF-END", "Saldo Kas dan Bank Akhir Periode", "Rp", 1, "stock"),
        ("CF-CONV", "Rasio Konversi Kas (%)", "%", 1, "stock"),
        ("CF-RUN", "Ketahanan Kas (Hari)", "x", 1, "stock"),
    ],
    "Proyeksi_Kas": [
        ("CP-OPEN", "Saldo Awal Kas Proyeksi", "Rp", 1, "stock"),
        ("CP-IN", "Penerimaan Usaha Proyeksi", "Rp", 1, "flow"),
        ("CP-OUT", "Pengeluaran Operasional & Pajak", "Rp", -1, "flow"),
        ("CP-NET", "Arus Kas Bersih Bulanan", "Rp", 1, "flow"),
        ("CP-END", "Saldo Akhir Kas (Skenario Dasar)", "Rp", 1, "stock"),
        ("CP-BUF", "Buffer di Atas Batas Minimum 14H", "Rp", 1, "stock"),
        ("CP-STR1", "Saldo Akhir (Piutang Mundur)", "Rp", 1, "stock"),
        ("CP-STR2", "Saldo Akhir (Tekanan Ganda)", "Rp", 1, "stock"),
        ("CP-FLR", "Batas Kas Minimum 14H", "Rp", -1, "stock"),
    ],
    "Pajak": [
        ("TX-EBT", "DPP PPh Badan (Laba Sebelum Pajak)", "Rp", 1, "flow"),
        ("TX-PPH", "PPh Badan Kini (Taxes Borne)", "Rp", -1, "flow"),
        ("TX-DPP-PPN", "DPP PPN Keluaran (Penjualan)", "Rp", 1, "flow"),
        ("TX-PPN-OUT", "PPN Keluaran", "Rp", -1, "flow"),
        ("TX-PPN-IN", "Kredit PPN Masukan", "Rp", 1, "flow"),
        ("TX-PPN-NET", "PPN Neto Terutang (Taxes Collected)", "Rp", -1, "flow"),
        ("TX-ETR", "Effective Tax Rate (ETR)", "%", -1, "stock"),
    ],
    "Modal_Kerja": [
        ("WC-DSO", "Days Sales Outstanding", "x", -1, "stock"),
        ("WC-DIO", "Days Inventory Outstanding", "x", -1, "stock"),
        ("WC-DPO", "Days Payable Outstanding", "x", 1, "stock"),
    ],
    "Belanja_Modal": [
        ("CX-KTC", "Peralatan Operasional & Kasir", "Rp", -1, "flow"),
        ("CX-REN", "Peremajaan Gerai & Rak", "Rp", -1, "flow"),
    ],
}


def _derive_12m_series(statements: dict[str, Any], monthly_history: Any = None) -> dict[str, list[Any]]:
    from engine.period_comparison import _derive_month_metrics

    sources = statements.get("source_periods", {})
    cutoff = statements["period_id"]
    actual = sources.get("actual", {}) or {
        r["period_id"]: _derive_month_metrics(r) for r in monthly_history or []
    }
    accounts = {
        "rev": "GRP-4100", "cogs_ext": "GRP-5100", "cogs_ic": "GRP-5900", "cogs_tot": "GRP-5000",
        "gp": "GRP-GP", "opex": "GRP-6100", "ebitda": "GRP-EBITDA", "tax": "GRP-7100", "ni": "GRP-NI",
        "gm": "GRP-GM", "ebitdam": "GRP-EBITDAM", "nm": "GRP-NM", "cfo": "CF-CFO", "cfi": "CF-CFI", "cff": "CF-CFF",
        "fcf": "CF-FCF", "net_cf": "CF-NET", "tax_wc": "CF-TAXWC", "cash_beg": "CF-BEGIN", "cash_end": "CF-END", "conv": "CF-CONV",
        "bs_cash": "BS-CASH", "bs_ar": "BS-AR", "bs_inv": "BS-INV", "bs_ca": "BS-CA", "bs_fa": "BS-FA", "bs_ta": "BS-TA",
        "bs_ap": "BS-AP", "bs_tax": "BS-TAX", "bs_cl": "BS-CL", "bs_ltd": "BS-LTD", "bs_tl": "BS-TL", "bs_eq": "BS-EQ", "bs_tle": "BS-TLE",
    }
    months = [f"{cutoff[:4]}-{n:02d}" for n in range(1, 13)]
    return {
        key: [
            (actual if pid <= cutoff else sources.get("forecast", {})).get(pid, {}).get(acc, "n.a.")
            for pid in months
        ]
        for key, acc in accounts.items()
    }


def load_entity_catalog(verifat_root: Path = VERIFAT_ROOT) -> list[dict[str, Any]]:
    """Memuat katalog unit bisnis beserta nama bisnis lengkap dan parameter sektor."""
    entities_dir = resolve_entities_dir(verifat_root)
    catalog: list[dict[str, Any]] = []
    if not entities_dir.is_dir():
        return catalog
    for prof_path in sorted(entities_dir.glob("*/unit_driver_profile.json")):
        prof = json.loads(prof_path.read_text(encoding="utf-8-sig"))
        catalog.append({
            "entity_id": prof["entity_id"],
            "entity_name": prof["entity_name"],
            "sector": prof["sector"],
            "sector_label": SECTOR_LABELS_ID.get(prof["sector"], prof["sector"]),
            "entity_level": prof.get("entity_level", "unit"),
            "parent_entity_id": prof.get("parent_entity_id"),
            "reporting_scope": prof.get("reporting_scope", "full_5_fat"),
            "benchmarks": prof["healthy_margin_benchmarks"],
        })
    return catalog


def compute_5_fat_unit_statements(
    *,
    db_path: Path,
    entity_id: str,
    period_id: str,
    verifat_root: Path = VERIFAT_ROOT,
    pdf_export_requested: bool = False,
    conn: Any = None,
    preloaded_sources: tuple[dict[str, Any], bool] | None = None,
) -> dict[str, Any]:
    """Menghitung secara deterministik 5 Laporan FAT + 6 Tie-Out untuk satu unit bisnis."""
    ent_dir = resolve_entity_dir(verifat_root, entity_id)
    prof_path = ent_dir / "unit_driver_profile.json"
    coa_path = ent_dir / "group_coa_map.json"
    profile = json.loads(prof_path.read_text(encoding="utf-8-sig"))
    coa_map = json.loads(coa_path.read_text(encoding="utf-8-sig"))

    from engine.period_comparison import _fmt_ym, _shift_ym
    from engine.unit_financial_sources import (
        BS_KEYS,
        CF_KEYS,
        PL_KEYS,
        PROJECTION,
        TAX_KEYS,
        read_period_sources,
    )

    if profile["entity_id"] != entity_id or coa_map["entity_id"] != entity_id or coa_map["company_id"] != profile["company_id"]:
        raise ValueError("Identitas profil atau peta akun berbeda dari unit laporan.")
    owns_conn = conn is None
    con = duckdb.connect(str(db_path), read_only=True) if owns_conn else conn
    try:
        registered = con.execute("SELECT company_id,currency_code FROM dim_entity WHERE entity_id=?", [entity_id]).fetchone()
        if registered != (profile["company_id"], "IDR"):
            raise ValueError("Perusahaan atau mata uang unit berbeda dari laporan rupiah.")
        if preloaded_sources is not None:
            history, provisional = preloaded_sources
        else:
            history, provisional = read_period_sources(con, entity_id, period_id)
        evidence_by_period: dict[str, dict[str, dict[str, Any]]] = {}
        vouchers = con.execute(
            """
            SELECT period_id,tax_type,kind,document_reference,paid_idr,filing_status FROM fact_tax_evidence
            WHERE company_id=? AND entity_id=? AND period_id<=? AND evidence_date<=last_day(CAST(? || '-01' AS DATE))
            ORDER BY evidence_date,document_reference
            """,
            [profile["company_id"], entity_id, period_id, period_id],
        ).fetchall()
        for evidence_period, tax_type, kind, reference, paid, status in vouchers:
            item = evidence_by_period.setdefault(evidence_period, {}).setdefault(tax_type, {})
            if kind == "payment":
                item["paid_idr"] = format_money(Decimal(item.get("paid_idr", "0")) + paid)
                item.setdefault("payment_references", []).append(reference)
                item["payment_reference"] = reference
            else:
                item.update(filing_status=status, filing_reference=reference)
        spend_rows = con.execute(
            """
            SELECT segment_name,SUM(total_spend) FROM fact_spend_monthly
            WHERE entity_id=? AND period_id=? GROUP BY 1 ORDER BY 2 DESC
            """,
            [entity_id, period_id],
        ).fetchall()
    finally:
        if owns_conn:
            con.close()

    cur = history.get("actual", {}).get(period_id, {})
    if "GRP-4100" not in cur:
        raise ValueError(f"Buku laba rugi aktual belum lengkap untuk {entity_id} {period_id}.")
    analytics_bundle = run_entity_analytics(
        unit_driver_profile=profile,
        db_path=db_path,
        as_of_period=period_id,
        forecast_horizon_months=6,
        pdf_export_requested=pdf_export_requested,
    )
    year, month = map(int, period_id.split("-"))
    prev_pid = _fmt_ym(*_shift_ym(year, month, -1))
    prev = history["actual"].get(prev_pid, {})

    def money(value: Any) -> str:
        return format_money(value) if value is not None else "n.a."

    def section(keys: dict[str, str]) -> dict[str, Any]:
        return {field: money(cur.get(key)) for field, key in keys.items()}

    def pct(key: str) -> float | str:
        return round(float(cur[key]) * 100, 2) if key in cur else "n.a."

    lr = section(PL_KEYS)
    lr.update(
        prev_rev=money(prev.get("GRP-4100")),
        prev_net_income=money(prev.get("GRP-NI")),
        gross_margin_pct=pct("GRP-GM"),
        net_margin_pct=pct("GRP-NM"),
    )
    cf = section(CF_KEYS)
    runway = cur.get("CF-RUN")
    threshold = profile["healthy_margin_benchmarks"]["min_cash_runway_days"]
    cf.update(
        runway_days=float(runway) if runway is not None else "n.a.",
        cash_band=(
            "n.a."
            if runway is None
            else "red"
            if runway < threshold
            else "amber"
            if runway < 2 * threshold
            else "green"
        ),
    )
    tax = section(TAX_KEYS)
    tax["payment_evidence_by_period"] = evidence_by_period
    tax["payment_evidence"] = evidence_by_period.get(period_id, {})
    tax["effective_tax_rate_pct"] = pct("TX-ETR")
    months = []
    for step in range(1, 7):
        pid = _fmt_ym(*_shift_ym(year, month, step))
        forecast = history.get("forecast", {}).get(pid, {})
        months.append({"period_id": pid, **{field: money(forecast.get(code)) for field, code in PROJECTION.items()}})
    first_plan = history.get("forecast", {}).get(months[0]["period_id"], {})
    tie_outs = []
    for code, label, left, right in (
        ("TO-1", "Laba bersih dan laba berjalan neraca", cur.get("GRP-NI"), cur.get("GRP-3300")),
        ("TO-2", "Kas akhir treasury dan saldo kas neraca", cur.get("CF-END"), cur.get("BS-CASH")),
        ("TO-3", "Kas awal prakiraan dan kas akhir treasury", first_plan.get("CP-OPEN"), cur.get("CF-END")),
        (
            "TO-4",
            "Aset dan jumlah liabilitas serta ekuitas",
            cur.get("BS-TA"),
            cur["BS-TL"] + cur["BS-EQ"] if "BS-TL" in cur and "BS-EQ" in cur else None,
        ),
        ("TO-5", "Beban pajak dan beban PPh", cur.get("GRP-7100"), cur.get("TX-PPH")),
        ("TO-6", "Utang pajak dan cadangan PPh", cur.get("BS-TAX"), cur.get("TX-RESERVE")),
    ):
        diff = left - right if left is not None and right is not None else None
        tie_outs.append(
            {
                "code": code,
                "label": label,
                "left_idr": money(left),
                "right_idr": money(right),
                "diff_idr": money(diff),
                "passed": diff == 0,
            }
        )

    result = {
        "schema_version": "verifat-5-fat-statements/1",
        "company_id": profile["company_id"],
        "entity_id": entity_id,
        "entity_name": profile["entity_name"],
        "sector": profile["sector"],
        "sector_label": SECTOR_LABELS_ID.get(profile["sector"], profile["sector"]),
        "period_id": period_id,
        "prev_period_id": prev_pid,
        "is_provisional": provisional
        or any(not t["passed"] for t in tie_outs)
        or any(k not in cur for k in ("CF-CFO", "CF-CFI", "CF-CFF", "CF-NET")),
        "pdf_export_requested": pdf_export_requested,
        "fat_report_scope": list(FAT_REPORT_SCOPE),
        "benchmarks": profile["healthy_margin_benchmarks"],
        "laba_rugi": lr,
        "neraca": section(BS_KEYS),
        "arus_kas": cf,
        "pajak": tax,
        "proyeksi_kas": {
            "cash_floor_14d": money(cur["CF-BURN"] * 14 if "CF-BURN" in cur else None),
            "model_used": "forecast_ledger",
            "fallback_applied": False,
            "months": months,
        },
        "source_periods": {
            basis: {pid: {code: float(v) for code, v in accounts.items()} for pid, accounts in periods.items()}
            for basis, periods in history.items()
        },
        "spend_segments": [{"segment": seg, "amount_idr": money(amt)} for seg, amt in spend_rows],
        "coa_mappings": coa_map["mappings"],
        "tie_outs": tie_outs,
        "analytics_bundle": analytics_bundle,
    }
    result["statements_sha256"] = canonical_sha256({
        k: v for k, v in result.items() if k not in {"analytics_bundle"}
    })
    return result
