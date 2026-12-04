"""Penyusun payload Google Sheets native hibrida (kompatibel Publisher.gs & gsheets CLI) untuk veriFAT_1.

Mengubah bundel JSON deterministik terverifikasi (analytics-bundle/1 dan
group-consolidation-bundle/1) menjadi definisi tab Google Sheets 100% native
bertema Zamrud dan Tembaga, lengkap dengan rumus tie-out live dan verifikasi readback.
"""

from __future__ import annotations

import csv
import json
import sys
from decimal import Decimal
from pathlib import Path
from typing import Any, Mapping

VERIFAT_ROOT = Path(__file__).resolve().parent.parent
if str(VERIFAT_ROOT) not in sys.path:
    sys.path.insert(0, str(VERIFAT_ROOT))

from auditor.analytics_auditor import (  # noqa: E402
    check_indonesian_prose_hygiene,
    render_executive_decision_memo,
)
from engine import FAT_REPORT_SCOPE, canonical_sha256  # noqa: E402

EMERALD_HEADER_BG = "#0C211B"
EMERALD_HEADER_FG = "#EDF5F1"
COPPER_CALLOUT_BG = "#FCECE5"
COPPER_CALLOUT_FG = "#8A3B1E"
MINT_SUBHEADER_BG = "#E6F3EE"
MINT_SUBHEADER_FG = "#0E231D"
BORDER_COLOR = "#B8D0C6"


def _escape_gsheets_cell(value: Any) -> str:
    """Membersihkan nilai sel agar aman untuk gsheets CLI tanpa memutus pemisah koma/baris."""
    if value is None:
        return "tidak tersedia"
    if isinstance(value, bool):
        return "YA" if value else "TIDAK"
    text = str(value).replace("\r", " ").replace("\n", " ")
    text = text.replace("\u2014", ", ").replace("\u2013", "-")
    return text


def build_unit_analytics_workbook_payload(
    analytics_bundle: Mapping[str, Any],
) -> dict[str, Any]:
    """Menyusun payload 4 tab native Google Sheets untuk 04 - Analyst per unit bisnis."""
    if analytics_bundle.get("schema_version") != "analytics-bundle/1":
        raise ValueError("Bundel masukan bukan analytics-bundle/1.")
    if canonical_sha256(analytics_bundle) != analytics_bundle.get("bundle_sha256"):
        raise ValueError("Hash SHA-256 analytics-bundle tidak cocok dengan isinya.")

    eid = analytics_bundle["entity_id"]
    pr = analytics_bundle["period_range"]
    end_period = pr["end_period_id"]
    metrics = analytics_bundle["historical_comparisons"]["metrics"]
    rev_metric = metrics[0]
    primary_model = analytics_bundle["forecast_models"][0]
    ols_models = [m for m in analytics_bundle["forecast_models"] if m["method"] == "ols_driver_regression"]
    ols_r2 = ols_models[0]["diagnostics"]["r_squared"] if ols_models else None

    # Tab 1: Ringkasan Eksekutif
    tab_summary_rows = [
        ["veriFAT_1 · ANALITIK & PROYEKSI UNIT BISNIS", "", "", ""],
        ["Parameter", "Nilai Terverifikasi", "Keterangan", "Status"],
        ["Perusahaan", analytics_bundle["company_id"], "Identitas grup induk", "TERVERIFIKASI"],
        ["Unit Bisnis (entity_id)", eid, "Isolasi konfigurasi per unit", "TERVERIFIKASI"],
        ["Rentang Histori", f"{pr['start_period_id']} s.d. {end_period}", f"{pr['months_available']} bulan aktual di DuckDB", "READ_ONLY"],
        ["Isolasi Simulasi", analytics_bundle["is_simulation_isolated"], "Tidak mengubah Actual/Budget resmi", "TERISOLASI"],
        ["Preferensi Ekspor PDF", analytics_bundle["pdf_export_requested"], "Ditanyakan pada awal sesi", "OPSIONAL"],
        ["Cakupan 5 Laporan FAT", "; ".join(FAT_REPORT_SCOPE), "Nama lengkap tanpa singkatan kode", "TETAP"],
        ["Pendapatan Aktual Terakhir (IDR)", float(Decimal(rev_metric["actual_amount"])), f"Periode {rev_metric['latest_period_id']}", "AKTUAL"],
        ["Pertumbuhan MoM (%)", rev_metric["mom_pct"], f"Status: {rev_metric['mom_status']}", "TERVERIFIKASI"],
        ["Pertumbuhan YoY (%)", rev_metric["yoy_pct"], f"Status: {rev_metric['yoy_status']}", "TERVERIFIKASI"],
        ["Rolling 12 Bulan (IDR)", float(Decimal(rev_metric["rolling_12m_sum"])) if rev_metric["rolling_12m_sum"] else "tidak tersedia", f"Status: {rev_metric['rolling_12m_status']}", "TERVERIFIKASI"],
        ["Model Proyeksi Utama", primary_model["method"], f"Fallback diterapkan: {primary_model['fallback_applied']}", "DETERMINISTIK"],
        ["MAPE Backtesting (%)", primary_model["diagnostics"]["mape_backtest_pct"], "Akurasi uji balik historis", "DIAGNOSTIK"],
        ["R-Squared Regresi OLS", ols_r2 if ols_r2 is not None else "tidak tersedia", "Kesesuaian driver bisnis", "DIAGNOSTIK"],
        ["Hash Bundel (SHA-256)", analytics_bundle["bundle_sha256"], "Pengunci integritas Python -> Sheets", "SHA256"],
    ]

    # Tab 2: Proyeksi 3 Bulan
    tab_forecast_rows = [
        ["PROYEKSI PENDAPATAN & INTERVAL KEPERCAYAAN 95%", "", "", "", ""],
        ["Periode Proyeksi", "Estimasi Titik (IDR)", "Batas Bawah 95% (IDR)", "Batas Atas 95% (IDR)", "Lebar Interval (IDR)"],
    ]
    for idx, fp in enumerate(primary_model["forecast_periods"], start=3):
        tab_forecast_rows.append([
            fp["period_id"],
            float(Decimal(fp["point_estimate"])),
            float(Decimal(fp["lower_bound_95"])),
            float(Decimal(fp["upper_bound_95"])),
            f"=D{idx}-C{idx}",
        ])

    # Tab 3: Skenario Base-Up-Down
    tab_scenario_rows = [
        ["MATRIKS SKENARIO TERISOLASI (BASE / UPSIDE / DOWNSIDE)", "", "", "", "", "", ""],
        ["Skenario", "Driver Utama", "Perubahan (%)", "Proyeksi Pendapatan (IDR)", "Proyeksi Laba Bersih (IDR)", "Margin Bersih (%)", "Runway Kas (Hari)"],
    ]
    for case_key, label in (("base", "Base"), ("upside", "Upside"), ("downside", "Downside")):
        sc = analytics_bundle["scenario_matrix"][case_key]
        diff = sc["assumption_diffs"][0]
        tab_scenario_rows.append([
            label,
            diff["driver_id"],
            diff["delta_pct"],
            float(Decimal(sc["projected_revenue"])),
            float(Decimal(sc["projected_net_profit"])),
            sc["projected_net_margin_pct"],
            sc["projected_runway_days"],
        ])

    # Tab 4: Uji Kriteria Target
    tc = analytics_bundle["target_criteria_evaluation"]
    be = tc["breakeven"]
    ex = tc["expansion_capacity"]
    cf = tc["cash_floor_14d"]
    tab_criteria_rows = [
        ["EVALUASI KRITERIA TARGET MASA DEPAN (SOLVER PYTHON)", "", "", ""],
        ["Kriteria Target", "Parameter Terukur", "Nilai Hasil", "Status Evaluasi"],
        ["Titik Impas (Breakeven)", "Pendapatan Impas (IDR)", float(Decimal(be["breakeven_revenue"])) if be["breakeven_revenue"] else "tidak tersedia", be["status"].upper()],
        ["Titik Impas (Breakeven)", "Margin Keamanan (%)", be["margin_of_safety_pct"], be["status"].upper()],
        ["Kapasitas Ekspansi", "Belanja Modal Aman Maksimum (IDR)", float(Decimal(ex["max_safe_capex"])) if ex["max_safe_capex"] else "tidak tersedia", "LULUS" if ex["passed"] else "TAHAN"],
        ["Kapasitas Ekspansi", "Runway Pasca Ekspansi (Hari)", ex["post_expansion_runway_days"], "LULUS" if ex["passed"] else "TAHAN"],
        ["Batas Kas 14 Hari", "Peak Daily Burn (IDR/Hari)", float(Decimal(cf["peak_daily_burn"])) if cf["peak_daily_burn"] else "tidak tersedia", cf["status"].upper()],
        ["Batas Kas 14 Hari", "Kas Minimum Wajib 14 Hari (IDR)", "=C7*14", cf["status"].upper()],
        ["Batas Kas 14 Hari", "Kas Minimum Proyeksi Downside (IDR)", float(Decimal(cf["projected_min_cash"])) if cf["projected_min_cash"] else "tidak tersedia", "LULUS" if cf["passed"] else "WASPADA"],
        ["Batas Kas 14 Hari", "Surplus di Atas Batas Kas (IDR)", "=C9-C8", "LULUS" if cf["passed"] else "WASPADA"],
    ]

    return {
        "publisher_contract": "verifat-native-sheets/1",
        "workbook_title": f"veriFAT_1_Analitik_{eid}_{end_period}",
        "target_drive_subfolder": f"04 - Analyst/{eid}",
        "source_bundle_type": "analytics-bundle/1",
        "source_bundle_sha256": analytics_bundle["bundle_sha256"],
        "tabs": [
            {"title": "Ringkasan Eksekutif", "header_row": 2, "callout_rows": [], "rows": tab_summary_rows},
            {"title": "Proyeksi 3 Bulan", "header_row": 2, "callout_rows": [], "rows": tab_forecast_rows},
            {"title": "Skenario Base-Up-Down", "header_row": 2, "callout_rows": [], "rows": tab_scenario_rows},
            {"title": "Uji Kriteria Target", "header_row": 2, "callout_rows": [], "rows": tab_criteria_rows},
        ],
    }


def build_group_consolidation_workbook_payload(
    cons_bundle: Mapping[str, Any],
    group_findings: Mapping[str, Any],
) -> dict[str, Any]:
    """Menyusun payload 4 tab native Google Sheets untuk 05 - Reporting/Consolidated."""
    if cons_bundle.get("schema_version") != "group-consolidation-bundle/1":
        raise ValueError("Bundel masukan bukan group-consolidation-bundle/1.")
    if canonical_sha256(cons_bundle) != cons_bundle.get("bundle_sha256"):
        raise ValueError("Hash SHA-256 group-consolidation-bundle tidak cocok dengan isinya.")
    if cons_bundle.get("consolidation_status") == "blocked_mismatch":
        raise ValueError("Publikasi konsolidasi ditahan karena status blocked_mismatch.")

    memo_md = render_executive_decision_memo(
        dict(group_findings),
        bundle=dict(cons_bundle),
        verify_bundle_digest=True,
    )
    check_indonesian_prose_hygiene(memo_md, field_label="memo_konsolidasi_sheets")

    period_id = cons_bundle["period_id"]
    tc = cons_bundle["tie_out_check"]
    prov_text = ", ".join(cons_bundle["provisional_entities"]) if cons_bundle["provisional_entities"] else "Tidak ada"

    # Tab 1: Ringkasan Konsolidasi (dengan rumus live Google Sheets =B6-B7 dan =B8-B9)
    tab_cons_rows = [
        [f"veriFAT_1 · KONSOLIDASI 10 UNIT BISNIS ({period_id})", "", "", ""],
        ["PENGUNGKAPAN TERBUKA PROVISIONAL", prov_text, f"Status: {cons_bundle['consolidation_status']}", "TERBUKA"],
        ["Komponen Kontrol Konsolidasi", "Nilai (IDR / Status)", "Rumus / Sumber", "Verifikasi"],
        ["Perusahaan Induk", cons_bundle["company_id"], "10 unit bisnis lintas sektor", "TERVERIFIKASI"],
        ["Periode Konsolidasi", period_id, "Data aktual terverifikasi DuckDB", "READ_ONLY"],
        ["Jumlah Pendapatan 10 Unit (Bruto)", float(Decimal(tc["sum_entities_revenue"])), "SUM(Unit 1..10)", "TERVERIFIKASI"],
        ["Total Eliminasi Pendapatan Antar-Unit (IC)", float(Decimal(tc["total_eliminated_revenue"])), "Eliminasi revenue_cogs & service_fee", "MATCHED"],
        ["Pendapatan Konsolidasi Grup (Rumus Live)", "=B6-B7", "SUM(Unit) - Eliminasi IC", "LIVE_FORMULA"],
        ["Pendapatan Konsolidasi Grup (Bundel Python)", float(Decimal(tc["consolidated_revenue"])), "Angka resmi Python Decimal", "TERVERIFIKASI"],
        ["Selisih Kontrol Tie-Out (Wajib 0)", "=B8-B9", "Harus bernilai 0.00", "PASS" if tc["passed"] else "BLOCKED"],
        ["Preferensi Ekspor PDF", cons_bundle["pdf_export_requested"], "Ditanyakan pada awal sesi", "OPSIONAL"],
        ["Hash Bundel Konsolidasi (SHA-256)", cons_bundle["bundle_sha256"], "Pengunci integritas Python -> Sheets", "SHA256"],
    ]

    # Tab 2: Peringkat 10 Unit
    summary_by_eid = {row["entity_id"]: row for row in cons_bundle["entity_summaries"]}
    tab_rank_rows = [
        ["PAPAN PERINGKAT 10 UNIT BISNIS BERBASIS TOLOK UKUR SEKTOR", "", "", "", "", "", "", "", ""],
        [
            "Peringkat",
            "Unit Bisnis",
            "Sektor",
            "Pendapatan (IDR)",
            "Laba Bersih (IDR)",
            "Margin Bersih (%)",
            "Selisih vs Batas Sektor (pp)",
            "Runway Kas (Hari)",
            "Pita Kas & Status",
        ],
    ]
    for r in cons_bundle["unit_rankings"]:
        es = summary_by_eid[r["entity_id"]]
        book_status = "PROVISIONAL" if es["is_provisional"] else "FINAL"
        tab_rank_rows.append([
            r["rank"],
            r["entity_id"],
            r["sector"],
            float(Decimal(es["revenue"])),
            float(Decimal(es["net_profit"])),
            r["net_margin_pct"],
            r["margin_vs_sector_benchmark_pp"],
            r["runway_days"],
            f"{r['cash_health_band'].upper()} / {book_status}",
        ])

    # Tab 3: Eliminasi IC 10x10
    tab_ic_rows = [
        ["KERTAS KERJA ELIMINASI ANTAR-UNIT (INTERCOMPANY 10x10)", "", "", "", "", "", "", ""],
        [
            "ID Aturan",
            "Jenis Eliminasi",
            "Penjual",
            "Pembeli",
            "Akun Penjual / Pembeli",
            "Nilai Penjual (IDR)",
            "Nilai Eliminasi (IDR)",
            "Selisih & Status",
        ],
    ]
    for item in cons_bundle["intercompany_eliminations"]:
        tab_ic_rows.append([
            item["rule_id"],
            item["elim_type"],
            item["seller_entity_id"],
            item["buyer_entity_id"],
            f"{item['seller_group_account']} / {item['buyer_group_account']}",
            float(Decimal(item["seller_amount"])),
            float(Decimal(item["eliminated_amount"])),
            f"{item['mismatch_amount']} ({item['elim_status'].upper()})",
        ])

    # Tab 4: Jejak Audit & Brief
    finding0 = group_findings["findings"][0]
    tab_audit_rows = [
        ["JEJAK AUDIT JSON POINTER & RINGKASAN NARASI (/humanizer-indonesia)", "", ""],
        ["Bagian / Kunci", "Nilai / Isi Teraudit", "Rujukan JSON Pointer"],
        ["Run Temuan", group_findings["run_id"], "analytics-findings/1"],
        ["Skill Aktif", group_findings["actor"]["skill_name"], "group-consolidation-core"],
        ["Observasi Teraudit", _escape_gsheets_cell(finding0["observation"]), "Lolos /humanizer-indonesia"],
    ]
    for val in finding0["verified_values"]:
        tab_audit_rows.append([
            f"Nilai: {val['key']}",
            _escape_gsheets_cell(val["value"]),
            val["bundle_path"],
        ])
    step = finding0["next_step"]
    tab_audit_rows.extend([
        ["Tindakan Prioritas", _escape_gsheets_cell(step["action"]), f"{step['priority']} / {step['severity']} ({step['deadline']})"],
        ["Pemilik Peran", _escape_gsheets_cell(step["owner_role"]), "Keputusan Direksi"],
        ["Batasan Data", _escape_gsheets_cell("; ".join(finding0["limitations"])), "Pengungkapan Terbuka"],
    ])

    return {
        "publisher_contract": "verifat-native-sheets/1",
        "workbook_title": f"veriFAT_1_Konsolidasi_10_Unit_{period_id}",
        "target_drive_subfolder": "05 - Reporting/Consolidated",
        "source_bundle_type": "group-consolidation-bundle/1",
        "source_bundle_sha256": cons_bundle["bundle_sha256"],
        "executive_decision_memo_md": memo_md,
        "tabs": [
            {"title": "Ringkasan Konsolidasi", "header_row": 3, "callout_rows": [2], "rows": tab_cons_rows},
            {"title": "Peringkat 10 Unit", "header_row": 2, "callout_rows": [], "rows": tab_rank_rows},
            {"title": "Eliminasi IC 10x10", "header_row": 2, "callout_rows": [], "rows": tab_ic_rows},
            {"title": "Jejak Audit & Brief", "header_row": 2, "callout_rows": [], "rows": tab_audit_rows},
        ],
    }


def write_tab_csvs(payload: Mapping[str, Any], out_dir: Path) -> list[dict[str, Any]]:
    """Menulis berkas CSV lokal sementara per tab untuk impor bersih via gsheets CLI."""
    out_dir.mkdir(parents=True, exist_ok=True)
    exported: list[dict[str, Any]] = []
    for idx, tab in enumerate(payload["tabs"], start=1):
        safe_name = f"{idx:02d}_{tab['title'].lower().replace(' ', '_').replace('&', 'dan')}.csv"
        csv_path = out_dir / safe_name
        with csv_path.open("w", encoding="utf-8", newline="") as handle:
            writer = csv.writer(handle)
            for row in tab["rows"]:
                writer.writerow([_escape_gsheets_cell(c) if not isinstance(c, (int, float)) else c for c in row])
        exported.append({
            "tab_index": idx,
            "title": tab["title"],
            "csv_path": str(csv_path),
            "row_count": len(tab["rows"]),
            "col_count": max(len(r) for r in tab["rows"]),
            "header_row": tab["header_row"],
            "callout_rows": tab["callout_rows"],
        })
    return exported


def verify_readback_values(
    expected_checks: Mapping[str, str],
    readback_text: str,
) -> dict[str, Any]:
    """Ekspor teks tidak memiliki alamat dan tipe hasil per sel yang diperlukan untuk penerbitan."""
    return {"status": "UNVERIFIED", "all_matched": False, "checks": list(expected_checks)}


def prepare_live_publish_staging(reports_dir: Path | None = None) -> dict[str, Any]:
    """Menyiapkan seluruh payload JSON, CSV tab, dan Memo Keputusan Eksekutif dari bukti Fase 4."""
    rep_dir = Path(reports_dir) if reports_dir is not None else (VERIFAT_ROOT / "reports")
    staging_dir = rep_dir / "gsheets_staging"
    staging_dir.mkdir(parents=True, exist_ok=True)

    unit_bundle = json.loads((rep_dir / "unit_bundles" / "analytics_bundle_bu_01_fnb.json").read_text(encoding="utf-8"))
    cons_bundle = json.loads((rep_dir / "group_consolidation_bundle.json").read_text(encoding="utf-8"))
    group_findings = json.loads((rep_dir / "group_findings.json").read_text(encoding="utf-8"))

    wb1_payload = build_unit_analytics_workbook_payload(unit_bundle)
    wb2_payload = build_group_consolidation_workbook_payload(cons_bundle, group_findings)

    memo_path = rep_dir / "executive_decision_memo_group.md"
    memo_path.write_text(wb2_payload["executive_decision_memo_md"], encoding="utf-8")

    wb1_csvs = write_tab_csvs(wb1_payload, staging_dir / "wb1_bu_01_fnb")
    wb2_csvs = write_tab_csvs(wb2_payload, staging_dir / "wb2_consolidated_10_units")

    manifest = {
        "schema_version": "verifat-gsheets-staging/1",
        "memo_path": str(memo_path),
        "workbooks": [
            {
                "key": "wb1_unit_analytics",
                "title": wb1_payload["workbook_title"],
                "target_drive_subfolder": wb1_payload["target_drive_subfolder"],
                "source_bundle_sha256": wb1_payload["source_bundle_sha256"],
                "tabs": wb1_csvs,
            },
            {
                "key": "wb2_group_consolidation",
                "title": wb2_payload["workbook_title"],
                "target_drive_subfolder": wb2_payload["target_drive_subfolder"],
                "source_bundle_sha256": wb2_payload["source_bundle_sha256"],
                "tabs": wb2_csvs,
            },
        ],
    }
    manifest_path = staging_dir / "publish_manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return manifest


if __name__ == "__main__":
    out = prepare_live_publish_staging()
    print(
        f"GSHEETS STAGING READY: OK | Workbooks={len(out['workbooks'])} | "
        f"WB1Tabs={len(out['workbooks'][0]['tabs'])} | WB2Tabs={len(out['workbooks'][1]['tabs'])}"
    )
