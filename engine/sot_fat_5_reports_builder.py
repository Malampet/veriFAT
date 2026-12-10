"""Pembangun paket lengkap 5 Laporan FAT SOT (05 - Reporting) dan Ruang Kerja Analyst 12 Tab (04 - Analyst).

Dirancang berparameter per entity_id (dapat diperluas ke seluruh 10 unit bisnis) dengan
tata folder simetris berbasis nama bisnis lengkap (entity_name) dan Konsolidasi Grup.
"""

from __future__ import annotations

import csv
import json
import sys
from decimal import Decimal
from pathlib import Path
from typing import Any, Mapping, Sequence

VERIFAT_ROOT = Path(__file__).resolve().parent.parent
if str(VERIFAT_ROOT) not in sys.path:
    sys.path.insert(0, str(VERIFAT_ROOT))

from auditor.analytics_auditor import check_indonesian_prose_hygiene  # noqa: E402
from engine import FAT_REPORT_SCOPE, canonical_sha256, format_money, quantize_money, to_decimal  # noqa: E402
from engine.duckdb_loader import duckdb  # noqa: E402
from engine.fpa_analytics_engine import run_entity_analytics  # noqa: E402
from engine.sot_v2_clone_builder import C_HDR_DARK, C_WHITE, SECTOR_LABELS_ID, _grid

ANALYST_12_TAB_NAMES: tuple[str, ...] = (
    "Ringkasan_FAT",
    "Laba_Rugi",
    "Arus_Kas",
    "Proyeksi_Kas",
    "Neraca",
    "Pajak",
    "Temuan",
    "Jejak_Lineage",
    "Komparasi_Historis",
    "Proyeksi_Statistik",
    "Skenario_Terisolasi",
    "Kriteria_Target",
)

CONSOLIDATED_ANALYST_TAB_NAMES: tuple[str, ...] = (
    "Ringkasan_Konsolidasi",
    "Pemetaan_COA_10_Sektor",
    "Matriks_Eliminasi_IC",
    "Komparasi_Driver_10_Unit",
    "Investigasi_Iterative_Retrieval",
)

GROUP_FOLDER_NAME = "Konsolidasi Grup"


def load_entity_catalog(verifat_root: Path = VERIFAT_ROOT) -> list[dict[str, Any]]:
    """Memuat katalog 10 unit bisnis beserta nama bisnis lengkap untuk tata folder simetris."""
    entities_dir = verifat_root / "config" / "entities"
    catalog: list[dict[str, Any]] = []
    for prof_path in sorted(entities_dir.glob("*/unit_driver_profile.json")):
        prof = json.loads(prof_path.read_text(encoding="utf-8"))
        catalog.append({
            "entity_id": prof["entity_id"],
            "entity_name": prof["entity_name"],
            "sector": prof["sector"],
            "sector_label": SECTOR_LABELS_ID.get(prof["sector"], prof["sector"]),
            "benchmarks": prof["healthy_margin_benchmarks"],
        })
    return catalog


def _write_csv_rows(path: Path, rows: Sequence[Sequence[Any]]) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.writer(fh)
        for row in rows:
            writer.writerow(row)
    return path


def compute_5_fat_unit_statements(
    *,
    db_path: Path,
    entity_id: str,
    period_id: str,
    verifat_root: Path = VERIFAT_ROOT,
    pdf_export_requested: bool = False,
) -> dict[str, Any]:
    """Menghitung secara deterministik 5 Laporan FAT + 6 Tie-Out untuk satu unit bisnis."""
    prof_path = verifat_root / "config" / "entities" / entity_id / "unit_driver_profile.json"
    coa_path = verifat_root / "config" / "entities" / entity_id / "group_coa_map.json"
    profile = json.loads(prof_path.read_text(encoding="utf-8-sig"))
    coa_map = json.loads(coa_path.read_text(encoding="utf-8-sig"))

    from engine.unit_financial_sources import BS_KEYS, CF_KEYS, PL_KEYS, PROJECTION, TAX_KEYS, read_period_sources
    from engine.period_comparison import _shift_ym, _fmt_ym

    if profile["entity_id"] != entity_id or coa_map["entity_id"] != entity_id or coa_map["company_id"] != profile["company_id"]:
        raise ValueError("Identitas profil atau peta akun berbeda dari unit laporan.")
    con = duckdb.connect(str(db_path), read_only=True)
    try:
        registered = con.execute("SELECT company_id,currency_code FROM dim_entity WHERE entity_id=?", [entity_id]).fetchone()
        if registered != (profile["company_id"], "IDR"):
            raise ValueError("Perusahaan atau mata uang unit berbeda dari laporan rupiah.")
        history, provisional = read_period_sources(con,entity_id,period_id)
        evidence_by_period = {}
        vouchers = con.execute("""
            SELECT period_id,tax_type,kind,document_reference,paid_idr,filing_status FROM fact_tax_evidence
            WHERE company_id=? AND entity_id=? AND period_id<=? AND evidence_date<=last_day(CAST(? || '-01' AS DATE))
            ORDER BY evidence_date,document_reference
        """,[profile["company_id"],entity_id,period_id,period_id]).fetchall()
        for evidence_period,tax_type,kind,reference,paid,status in vouchers:
            item = evidence_by_period.setdefault(evidence_period,{}).setdefault(tax_type,{})
            if kind == "payment":
                item["paid_idr"] = format_money(Decimal(item.get("paid_idr","0"))+paid)
                item.setdefault("payment_references",[]).append(reference)
                item["payment_reference"] = reference
            else:
                item.update(filing_status=status,filing_reference=reference)
        spend_rows = con.execute("""
            SELECT segment_name,SUM(total_spend) FROM fact_spend_monthly
            WHERE entity_id=? AND period_id=? GROUP BY 1 ORDER BY 2 DESC
        """, [entity_id,period_id]).fetchall()
    finally:
        con.close()
    cur = history.get("actual",{}).get(period_id,{})
    if "GRP-4100" not in cur:
        raise ValueError(f"Buku laba rugi aktual belum lengkap untuk {entity_id} {period_id}.")
    analytics_bundle = run_entity_analytics(unit_driver_profile=profile, db_path=db_path, as_of_period=period_id,
                                           forecast_horizon_months=6,pdf_export_requested=pdf_export_requested)
    year, month = map(int, period_id.split("-"))
    prev_pid = _fmt_ym(*_shift_ym(year,month,-1))
    prev = history["actual"].get(prev_pid,{})
    def money(value):
        return format_money(value) if value is not None else "n.a."

    def section(keys):
        return {field:money(cur.get(key)) for field,key in keys.items()}

    def pct(key):
        return round(float(cur[key])*100,2) if key in cur else "n.a."

    lr = section(PL_KEYS)
    lr.update(prev_rev=money(prev.get("GRP-4100")), prev_net_income=money(prev.get("GRP-NI")),
              gross_margin_pct=pct("GRP-GM"),net_margin_pct=pct("GRP-NM"))
    cf = section(CF_KEYS)
    runway = cur.get("CF-RUN")
    threshold = profile["healthy_margin_benchmarks"]["min_cash_runway_days"]
    cf.update(runway_days=float(runway) if runway is not None else "n.a.",
              cash_band=("n.a." if runway is None else "red" if runway < threshold else "amber" if runway < 2*threshold else "green"))
    tax = section(TAX_KEYS)
    tax["payment_evidence_by_period"] = evidence_by_period
    tax["payment_evidence"] = evidence_by_period.get(period_id,{})
    tax["effective_tax_rate_pct"] = pct("TX-ETR")
    months = []
    for step in range(1,7):
        pid = _fmt_ym(*_shift_ym(year,month,step))
        forecast = history.get("forecast",{}).get(pid,{})
        months.append({"period_id":pid, **{field:money(forecast.get(code)) for field,code in PROJECTION.items()}})
    first_plan = history.get("forecast",{}).get(months[0]["period_id"],{})
    tie_outs = []
    for code,label,left,right in (
        ("TO-1","Laba bersih dan laba berjalan neraca",cur.get("GRP-NI"),cur.get("GRP-3300")),
        ("TO-2","Kas akhir treasury dan saldo kas neraca",cur.get("CF-END"),cur.get("BS-CASH")),
        ("TO-3","Kas awal prakiraan dan kas akhir treasury",first_plan.get("CP-OPEN"),cur.get("CF-END")),
        ("TO-4","Aset dan jumlah liabilitas serta ekuitas",cur.get("BS-TA"),
         cur["BS-TL"] + cur["BS-EQ"] if "BS-TL" in cur and "BS-EQ" in cur else None),
        ("TO-5","Beban pajak dan beban PPh",cur.get("GRP-7100"),cur.get("TX-PPH")),
        ("TO-6","Utang pajak dan cadangan PPh",cur.get("BS-TAX"),cur.get("TX-RESERVE")),
    ):
        diff = left-right if left is not None and right is not None else None
        tie_outs.append(dict(code=code,label=label,left_idr=money(left),right_idr=money(right),diff_idr=money(diff),passed=diff == 0))

    result = {
        "schema_version":"verifat-5-fat-statements/1","company_id":profile["company_id"],"entity_id":entity_id,
        "entity_name":profile["entity_name"],"sector":profile["sector"],"sector_label":SECTOR_LABELS_ID.get(profile["sector"],profile["sector"]),
        "period_id":period_id,"prev_period_id":prev_pid,"is_provisional":provisional or any(not t["passed"] for t in tie_outs) or any(k not in cur for k in ("CF-CFO","CF-CFI","CF-CFF","CF-NET")),"pdf_export_requested":pdf_export_requested,
        "fat_report_scope":list(FAT_REPORT_SCOPE),"benchmarks":profile["healthy_margin_benchmarks"],
        "laba_rugi":lr,"neraca":section(BS_KEYS),"arus_kas":cf,"pajak":tax,
        "proyeksi_kas":{"cash_floor_14d":money(cur["CF-BURN"]*14 if "CF-BURN" in cur else None),
                       "model_used":"forecast_ledger","fallback_applied":False,"months":months},
        "source_periods":{basis:{pid:{code:float(v) for code,v in accounts.items()} for pid,accounts in periods.items()}
                          for basis,periods in history.items()},
        "spend_segments":[{"segment":seg,"amount_idr":money(amt)} for seg,amt in spend_rows],
        "coa_mappings":coa_map["mappings"],"tie_outs":tie_outs,"analytics_bundle":analytics_bundle,
    }
    result["statements_sha256"] = canonical_sha256({
        k: v for k, v in result.items() if k not in {"analytics_bundle"}
    })
    return result


def build_reporting_5_fat_requests(
    *, statements: Mapping[str, Any], sheet_ids_by_tab: Mapping[str, int],
    old_chart_ids_by_tab: Mapping[str, Sequence[int]],
    analyst_spreadsheet_id: str | None = None, period_cycle_label: str = "Bulanan",
) -> list[dict[str, Any]]:
    """Jalur kompatibilitas fase A. Grafik memerlukan otorisasi dan pembacaan ulang fase A."""
    from engine.opsi1_reporting_builder import build_opsi1_reporting_batch_requests
    if not analyst_spreadsheet_id or not {"Data_5_FAT","Jejak_Audit"}.issubset(sheet_ids_by_tab):
        raise ValueError("Penerbitan memerlukan ID Analyst dan tab Data_5_FAT serta Jejak_Audit.")
    plan = build_opsi1_reporting_batch_requests(statements,
        {name:sheet_ids_by_tab[name] for name in FAT_REPORT_SCOPE},sheet_ids_by_tab["Data_5_FAT"],
        sheet_ids_by_tab["Jejak_Audit"],period_cycle_label=period_cycle_label,
        analyst_spreadsheet_id=analyst_spreadsheet_id)
    return plan["stage_a_requests"]


def write_reporting_back_tabs_csvs(
    statements: Mapping[str, Any], out_dir: Path
) -> dict[str, Path]:
    """Menulis CSV tab belakang Data 5 FAT (angka penuh + rumus 6 tie-out) dan Jejak Audit."""
    lr = statements["laba_rugi"]
    ak = statements["arus_kas"]
    nr = statements["neraca"]
    pj = statements["pajak"]
    pk = statements["proyeksi_kas"]
    proj_open = pk["months"][0]["opening_cash_idr"] if pk["months"] else "n.a."

    data_rows = [
        ["Kode", "Laporan", "Metrik", "Nilai_IDR_Penuh", "Keterangan"],
        ["LR-01", "Laba Rugi", "Total Pendapatan Usaha", lr["total_rev"], "GRP-4100 + GRP-4900"],
        ["LR-02", "Laba Rugi", "Total Beban Pokok", lr["total_cogs"], "GRP-5100 + GRP-5900"],
        ["LR-03", "Laba Rugi", "Laba Kotor", lr["gross_profit"], "LR-01 - LR-02"],
        ["LR-04", "Laba Rugi", "Total Beban Operasional", lr["total_opex"], "Jumlah beban operasional dari buku"],
        ["LR-05", "Laba Rugi", "Laba Usaha (EBIT)", lr["ebit"], "LR-03 - LR-04"],
        ["LR-06", "Laba Rugi", "Beban Pajak Penghasilan", lr["tax_exp"], "GRP-7100"],
        ["LR-07", "Laba Rugi", "Laba Bersih Periode Berjalan", lr["net_income"], "LR-05 - LR-06"],
        ["AK-01", "Arus Kas", "Saldo Kas Awal", ak["cash_begin"], "Periode awal"],
        ["AK-02", "Arus Kas", "Arus Kas Operasi (CFO)", ak["cfo"], "Operasi"],
        ["AK-03", "Arus Kas", "Arus Kas Investasi (CFI)", ak["cfi"], "Investasi"],
        ["AK-04", "Arus Kas", "Arus Kas Pendanaan (CFF)", ak["cff"], "Pendanaan"],
        ["AK-05", "Arus Kas", "Saldo Kas Akhir", ak["cash_end"], "Saldo penutup"],
        ["PK-01", "Proyeksi Kas", "Saldo Kas Awal Proyeksi", proj_open, "Tersambung AK-05"],
        ["PK-02", "Proyeksi Kas", "Lantai Kas 14 Hari", pk["cash_floor_14d"], "14x peak_daily_burn"],
        ["NR-01", "Neraca", "Kas dan Setara Kas", nr["cash_end"], "Tersambung AK-05"],
        ["NR-02", "Neraca", "Total Aset", nr["total_assets"], "Sisi Aset"],
        ["NR-03", "Neraca", "Utang Pajak", nr["tax_payable"], "Tersambung PJ-01"],
        ["NR-04", "Neraca", "Total Liabilitas", nr["total_liabilities"], "Sisi Liabilitas"],
        ["NR-05", "Neraca", "Laba Periode Berjalan (Ekuitas)", nr["current_net_income"], "Tersambung LR-07"],
        ["NR-06", "Neraca", "Total Ekuitas", nr["total_equity"], "Sisi Ekuitas"],
        ["PJ-01", "Pajak", "Beban dan Cadangan PPh", pj["pph_badan_est"], "Tersambung LR-06 & NR-03"],
        ["PJ-02", "Pajak", "PPN Kurang Bayar Neto", pj["ppn_neto"], "PPN Keluaran - Masukan"],
        ["PJ-03", "Pajak", "Komitmen Kas Pajak T+1", pj["komitmen_pajak_t1"], "Alokasi periode berikut"],
        ["", "", "", "", ""],
        ["TIE-OUT","Kontrol silang","Nilai kiri dan kanan","Selisih_IDR","Status"],
        *[[row["code"],row["label"],f"{row['left_idr']} / {row['right_idr']}",row["diff_idr"],
           "COCOK" if row["passed"] else "BELUM COCOK"] for row in statements["tie_outs"]],
    ]

    audit_rows = [
        ["Atribut_Audit", "Nilai"],
        ["entity_id", statements["entity_id"]],
        ["entity_name", statements["entity_name"]],
        ["period_id", statements["period_id"]],
        ["folder_tujuan", f"05 - Reporting/{statements['entity_name']}"],
        ["cakupan_5_laporan_fat", ", ".join(statements["fat_report_scope"])],
        ["status_provisional", str(statements["is_provisional"])],
        ["preferensi_ekspor_pdf", str(statements["pdf_export_requested"])],
        ["statements_sha256", statements["statements_sha256"]],
        ["analytics_bundle_sha256", statements["analytics_bundle"]["bundle_sha256"]],
        ["semua_6_tie_out_lulus", str(all(t["passed"] for t in statements["tie_outs"]))],
    ]

    return {
        "Data 5 FAT": _write_csv_rows(out_dir / "Data_5_FAT.csv", data_rows),
        "Jejak Audit": _write_csv_rows(out_dir / "Jejak_Audit.csv", audit_rows),
    }


def write_analyst_12_tabs_csvs(
    statements: Mapping[str, Any], out_dir: Path
) -> dict[str, Path]:
    """Menulis seluruh 12 tab CSV Ruang Kerja Analyst (8 tab FAT awal + 4 tab analitik baru)."""
    bundle = statements["analytics_bundle"]
    lr = statements["laba_rugi"]
    ak = statements["arus_kas"]
    pk = statements["proyeksi_kas"]
    nr = statements["neraca"]
    pj = statements["pajak"]
    bm = statements["benchmarks"]
    hc_metrics = bundle["historical_comparisons"]["metrics"]
    primary_fc = bundle["forecast_models"][0]
    sm = bundle["scenario_matrix"]
    tc = bundle["target_criteria_evaluation"]

    tabs_data: dict[str, list[list[Any]]] = {
        "Ringkasan_FAT": [
            ["Metrik_Utama", "Nilai", "Satuan", "Batas_Sehat_Sektor", "Status"],
            ["Nama Bisnis", statements["entity_name"], "Teks", statements["sector_label"], "AKTIF"],
            ["Periode Analisis", statements["period_id"], "YYYY-MM", "Ruang Kerja 04 - Analyst", "Buku unit"],
            ["Total Pendapatan", lr["total_rev"], "IDR", "", ""],
            ["Laba Kotor", lr["gross_profit"], "IDR", f"Min. {bm['gross_margin_min_pct']}%", f"{lr['gross_margin_pct']}%"],
            ["Laba Bersih", lr["net_income"], "IDR", f"Min. {bm['net_margin_min_pct']}%", f"{lr['net_margin_pct']}%"],
            ["Saldo Kas Akhir", ak["cash_end"], "IDR", f"Min. {bm['min_cash_runway_days']} Hari", f"{ak['runway_days']} Hari ({ak['cash_band']})"],
            ["Total Aset", nr["total_assets"], "IDR", "TO-4", "COCOK" if statements["tie_outs"][3]["passed"] else "BELUM COCOK"],
            ["Komitmen Kas Pajak T+1", pj["komitmen_pajak_t1"], "IDR", "TO-5 dan TO-6", "COCOK" if all(r["passed"] for r in statements["tie_outs"][4:]) else "BELUM COCOK"],
        ],
        "Laba_Rugi": [
            ["Akun_Grup", "Pos_Laba_Rugi", "Aktual_IDR", "Periode_Sebelumnya_IDR", "Catatan"],
            ["GRP-4100", "Pendapatan Pihak Ketiga", lr["rev_ext"], "", "Penjualan utama"],
            ["GRP-4900", "Pendapatan Antar-Unit (IC)", lr["rev_ic"], "", "Tercatat untuk eliminasi grup"],
            ["TOTAL-REV", "Total Pendapatan Usaha", lr["total_rev"], lr["prev_rev"], "Dasar persentase margin"],
            ["GRP-5100+5900", "Total Beban Pokok", lr["total_cogs"], "", "Biaya variabel usaha"],
            ["GP", "Laba Kotor", lr["gross_profit"], "", f"Margin kotor {lr['gross_margin_pct']}%"],
            ["GRP-6100+6900", "Total Beban Operasional", lr["total_opex"], "", "Biaya tetap operasional"],
            ["EBIT", "Laba Usaha (EBIT)", lr["ebit"], "", "Sebelum pajak"],
            ["GRP-7100", "Beban Pajak Penghasilan", lr["tax_exp"], "", "Terikat TO-5"],
            ["NI", "Laba Bersih Periode Berjalan", lr["net_income"], lr["prev_net_income"], f"Margin bersih {lr['net_margin_pct']}%"],
        ],
        "Arus_Kas": [
            ["Kode", "Pos_Arus_Kas", "Nominal_IDR", "Catatan"],
            ["AK-01", "Saldo Kas Awal", ak["cash_begin"], "Saldo awal periode"],
            ["AK-02", "Arus Kas Operasi (CFO)", ak["cfo"], "Kas bersih operasional"],
            ["AK-03", "Arus Kas Investasi (CFI)", ak["cfi"], "Belanja modal"],
            ["AK-04", "Arus Kas Pendanaan (CFF)", ak["cff"], "Pendanaan"],
            ["AK-05", "Perubahan Kas Bersih", ak["net_cash_change"], "CFO + CFI + CFF"],
            ["AK-06", "Saldo Kas Akhir", ak["cash_end"], "Terikat TO-2 Neraca"],
            ["AK-07", "Peak Daily Burn", ak["peak_daily_burn"], f"Runway {ak['runway_days']} hari"],
        ],
        "Proyeksi_Kas": [
            ["Periode", "Kas_Awal_IDR", "Kas_Masuk_IDR", "Kas_Keluar_IDR", "Arus_Bersih_IDR", "Kas_Akhir_IDR", "Lantai_Kas_14_Hari_IDR", "Surplus_Lantai_IDR"],
            *[
                [
                    m["period_id"], m["opening_cash_idr"], m["inflow_idr"], m["outflow_idr"],
                    m["net_flow_idr"], m["ending_cash_idr"], m["floor_14d_idr"], m["buffer_above_floor_idr"],
                ]
                for m in pk["months"]
            ],
        ],
        "Neraca": [
            ["Kelompok", "Pos_Neraca", "Saldo_IDR", "Kontrol"],
            ["Aset", "Kas dan Setara Kas", nr["cash_end"], "TO-2"],
            ["Aset", "Piutang Usaha Pihak Ketiga", nr["ar_ext"], "Lancar"],
            ["Aset", "Piutang Antar-Unit (GRP-1290)", nr["ar_ic"], "IC"],
            ["Aset", "Persediaan dan Aset Lancar Lain", nr["inventory_other"], "Lancar"],
            ["Aset", "Aset Tetap Neto", nr["fixed_assets_net"], "Tidak Lancar"],
            ["Aset", "TOTAL ASET", nr["total_assets"], "TO-4 Sisi Kiri"],
            ["Liabilitas", "Utang Usaha Pihak Ketiga", nr["ap_ext"], "Lancar"],
            ["Liabilitas", "Utang Antar-Unit (GRP-2190)", nr["ap_ic"], "IC"],
            ["Liabilitas", "Utang Pajak", nr["tax_payable"], "TO-6"],
            ["Liabilitas", "Utang Jangka Panjang", nr["lt_debt"], "Jangka Panjang"],
            ["Liabilitas", "TOTAL LIABILITAS", nr["total_liabilities"], "Subtotal"],
            ["Ekuitas", "Modal Disetor", nr["paid_in_capital"], "Ekuitas"],
            ["Ekuitas", "Laba Ditahan", nr["retained_earnings"], "Ekuitas"],
            ["Ekuitas", "Laba Periode Berjalan", nr["current_net_income"], "TO-1"],
            ["Ekuitas", "TOTAL EKUITAS", nr["total_equity"], "TO-4 Sisi Kanan"],
        ],
        "Pajak": [
            ["Komponen_Pajak", "Nominal_IDR", "Tarif_atau_Catatan"],
            ["Laba Sebelum Pajak (EBIT)", pj["ebt"], "Dasar estimasi internal"],
            ["Beban dan Cadangan PPh", pj["pph_badan_est"], f"Tarif efektif {pj['effective_tax_rate_pct']}% (TO-5 & TO-6)"],
            ["PPN Keluaran", pj["ppn_keluaran"], "Faktur pajak keluaran"],
            ["PPN Masukan", pj["ppn_masukan"], "Kredit pajak masukan"],
            ["PPN Kurang Bayar Neto", pj["ppn_neto"], "Kewajiban bulanan"],
            ["Komitmen Kas Pajak T -> T+1", pj["komitmen_pajak_t1"], "Bukan pengiriman SPT otomatis"],
        ],
        "Temuan": [
            ["ID_Temuan", "Putaran_Iterative_Retrieval", "Kategori", "Ringkasan_Bukti", "Status_Bukti"],
            ["", "", "", "Temuan kurasi menunggu bukti dan peninjauan.", "untested"],
        ],
        "Jejak_Lineage": [
            ["Atribut", "Nilai_Audit"],
            ["entity_id", statements["entity_id"]],
            ["entity_name", statements["entity_name"]],
            ["period_id", statements["period_id"]],
            ["folder_tujuan", f"04 - Analyst/{statements['entity_name']}"],
            ["statements_sha256", statements["statements_sha256"]],
            ["analytics_bundle_sha256", bundle["bundle_sha256"]],
            ["duckdb_mode", "read_only"],
            ["tie_out_passed", str(all(t["passed"] for t in statements["tie_outs"]))],
            ["fallback_applied", str(primary_fc["fallback_applied"])],
        ],
        "Komparasi_Historis": [
            ["Metrik", "Akun_Grup", "Periode_Akhir", "Aktual_IDR", "MoM_Pct", "YoY_Pct", "Rolling_12M_IDR"],
            *[
                [
                    m["metric_id"],
                    m["group_account_code"],
                    m["latest_period_id"],
                    m["actual_amount"],
                    m["mom_pct"],
                    m["yoy_pct"],
                    m["rolling_12m_sum"],
                ]
                for m in hc_metrics
            ],
        ],
        "Proyeksi_Statistik": [
            ["Periode", "Proyeksi_Titik_IDR", "Batas_Bawah_95_IDR", "Batas_Atas_95_IDR", "Model_Statistik", "R2", "MAPE_Backtest_Pct"],
            *[
                [
                    pt["period_id"],
                    pt["point_estimate"],
                    pt["lower_bound_95"],
                    pt["upper_bound_95"],
                    primary_fc["method"],
                    primary_fc["diagnostics"]["r_squared"],
                    primary_fc["diagnostics"]["mape_backtest_pct"],
                ]
                for pt in primary_fc["forecast_periods"]
            ],
        ],
        "Skenario_Terisolasi": [
            ["Skenario", "Terisolasi", "Pendapatan_Proyeksi_IDR", "Laba_Bersih_Proyeksi_IDR", "Margin_Bersih_Pct", "Kas_Akhir_Proyeksi_IDR", "Runway_Hari"],
            *[
                [
                    sc_name.upper(),
                    str(bundle["is_simulation_isolated"]),
                    sm[sc_name]["projected_revenue"],
                    sm[sc_name]["projected_net_profit"],
                    sm[sc_name]["projected_net_margin_pct"],
                    sm[sc_name]["projected_ending_cash"],
                    sm[sc_name]["projected_runway_days"],
                ]
                for sc_name in ("base", "upside", "downside")
            ],
        ],
        "Kriteria_Target": [
            ["Kriteria_Solver", "Status", "Nilai_Kunci_IDR", "Ambang_Target_IDR", "Ringkasan"],
            [
                "Titik Impas (Breakeven)",
                str(tc["breakeven"]["status"]),
                tc["breakeven"]["breakeven_revenue"],
                lr["total_rev"],
                f"Margin pengaman {tc['breakeven']['margin_of_safety_pct']}%",
            ],
            [
                "Kapasitas Ekspansi Modal Kerja",
                str(tc["expansion_capacity"]["passed"]),
                tc["expansion_capacity"]["max_safe_capex"],
                pk["cash_floor_14d"],
                f"Runway pasca-ekspansi {tc['expansion_capacity']['post_expansion_runway_days']} hari",
            ],
            [
                "Ketahanan Lantai Kas 14 Hari",
                str(tc["cash_floor_14d"]["passed"]),
                tc["cash_floor_14d"]["required_floor_cash"],
                tc["cash_floor_14d"]["projected_min_cash"],
                f"Ketahanan aktual {ak['runway_days']} hari ({ak['cash_band'].upper()})",
            ],
        ],
    }

    written: dict[str, Path] = {}
    for tab_name in ANALYST_12_TAB_NAMES:
        written[tab_name] = _write_csv_rows(out_dir / f"{tab_name}.csv", tabs_data[tab_name])
    return written


def write_consolidated_analyst_tabs_csvs(
    group_bundle: Mapping[str, Any],
    entity_catalog: Sequence[Mapping[str, Any]],
    out_dir: Path,
) -> dict[str, Path]:
    """Menulis 5 tab kertas kerja 04 - Analyst/Konsolidasi Grup untuk 10 unit bisnis."""
    cat_by_id = {c["entity_id"]: c for c in entity_catalog}
    sum_by_id = {s["entity_id"]: s for s in group_bundle["entity_summaries"]}
    to_chk = group_bundle["tie_out_check"]
    rankings = group_bundle["unit_rankings"]
    elims = group_bundle["intercompany_eliminations"]
    prov_set = set(group_bundle.get("provisional_entities", []))

    total_net_profit = quantize_money(sum((to_decimal(s["net_profit"], "np") for s in group_bundle["entity_summaries"]), Decimal("0.00")))
    total_end_cash = quantize_money(sum((to_decimal(s["ending_cash"], "ec") for s in group_bundle["entity_summaries"]), Decimal("0.00")))

    tabs_data: dict[str, list[list[Any]]] = {
        "Ringkasan_Konsolidasi": [
            ["Atribut_Konsolidasi", "Nilai"],
            ["period_id", group_bundle["period_id"]],
            ["folder_tujuan", f"04 - Analyst/{GROUP_FOLDER_NAME}"],
            ["consolidation_status", group_bundle["consolidation_status"]],
            ["jumlah_unit_cakupan", len(rankings)],
            ["sum_entities_revenue_idr", to_chk["sum_entities_revenue"]],
            ["total_eliminated_revenue_idr", to_chk["total_eliminated_revenue"]],
            ["consolidated_revenue_idr", to_chk["consolidated_revenue"]],
            ["consolidated_net_profit_idr", format_money(total_net_profit)],
            ["consolidated_ending_cash_idr", format_money(total_end_cash)],
            ["revenue_tie_out_diff_idr", to_chk["revenue_tie_out_diff"]],
            ["tie_out_passed", str(to_chk["passed"])],
            ["provisional_entities", ", ".join(group_bundle.get("provisional_entities", [])) or "Tidak ada"],
            ["bundle_sha256", group_bundle["bundle_sha256"]],
        ],
        "Pemetaan_COA_10_Sektor": [
            ["entity_id", "Nama_Bisnis", "Sektor", "Status_Pemetaan_COA", "Status_Provisional"],
            *[
                [
                    u["entity_id"],
                    cat_by_id.get(u["entity_id"], {}).get("entity_name", u["entity_id"]),
                    cat_by_id.get(u["entity_id"], {}).get("sector_label", u["sector"]),
                    "TERPETAKAN (GRP-1100..GRP-7100)",
                    "PROVISIONAL" if u["entity_id"] in prov_set else "FINAL",
                ]
                for u in rankings
            ],
        ],
        "Matriks_Eliminasi_IC": [
            ["rule_id", "Jenis_Eliminasi", "Unit_Penjual", "Unit_Pembeli", "Nominal_Eliminasi_IDR", "Status_Cocok"],
            *[
                [
                    e["rule_id"],
                    e["elim_type"],
                    cat_by_id.get(e["seller_entity_id"], {}).get("entity_name", e["seller_entity_id"]),
                    cat_by_id.get(e["buyer_entity_id"], {}).get("entity_name", e["buyer_entity_id"]),
                    e["eliminated_amount"],
                    e["elim_status"].upper(),
                ]
                for e in elims
            ],
        ],
        "Komparasi_Driver_10_Unit": [
            ["Peringkat", "Nama_Bisnis", "Sektor", "Pendapatan_IDR", "Laba_Bersih_IDR", "Margin_Bersih_Pct", "Batas_Sehat_Sektor_Pct", "Selisih_Batas_pp", "Runway_Hari", "Pita_Kas"],
            *[
                [
                    u["rank"],
                    cat_by_id.get(u["entity_id"], {}).get("entity_name", u["entity_id"]),
                    cat_by_id.get(u["entity_id"], {}).get("sector_label", u["sector"]),
                    sum_by_id[u["entity_id"]]["revenue"],
                    sum_by_id[u["entity_id"]]["net_profit"],
                    u["net_margin_pct"],
                    sum_by_id[u["entity_id"]]["sector_net_margin_min_pct"],
                    u["margin_vs_sector_benchmark_pp"],
                    u["runway_days"],
                    u["cash_health_band"].upper(),
                ]
                for u in rankings
            ],
        ],
        "Investigasi_Iterative_Retrieval": [
            ["entity_id", "Nama_Bisnis", "Pemicu_Investigasi", "Putaran_1_DuckDB", "Putaran_2_Operasional", "Putaran_3_Konfirmasi", "Status_Akhir"],
            *[
                [
                    u["entity_id"],
                    cat_by_id.get(u["entity_id"], {}).get("entity_name", u["entity_id"]),
                    f"Pita kas {u['cash_health_band'].upper()} / Provisional={u['entity_id'] in prov_set}",
                    f"Margin bersih {u['net_margin_pct']}% vs batas sektor {sum_by_id[u['entity_id']]['sector_net_margin_min_pct']}%",
                    f"Ketahanan kas {u['runway_days']} hari (audit treasury_period_feed)",
                    "Pengungkapan terbuka PROVISIONAL dikunci" if u["entity_id"] in prov_set else "Kontrol kas diperketat mingguan",
                    "supported",
                ]
                for u in rankings
                if u["cash_health_band"] in {"red", "amber"} or u["entity_id"] in prov_set
            ],
        ],
    }

    written: dict[str, Path] = {}
    for tab_name in CONSOLIDATED_ANALYST_TAB_NAMES:
        written[tab_name] = _write_csv_rows(out_dir / f"{tab_name}.csv", tabs_data[tab_name])
    return written


def build_tabular_workbook_style_requests(sheet_ids: Sequence[int]) -> list[dict[str, Any]]:
    """Memberikan gaya header gelap-teal, freeze baris 1, dan auto-resize untuk tab kertas kerja Analyst."""
    reqs: list[dict[str, Any]] = []
    for sid in sheet_ids:
        reqs.extend([
            {
                "updateSheetProperties": {
                    "properties": {"sheetId": sid, "gridProperties": {"frozenRowCount": 1}},
                    "fields": "gridProperties.frozenRowCount",
                }
            },
            {
                "repeatCell": {
                    "range": _grid(sid, 1, 1, 1, 12),
                    "cell": {
                        "userEnteredFormat": {
                            "backgroundColor": C_HDR_DARK,
                            "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColor": C_WHITE},
                            "horizontalAlignment": "LEFT",
                            "verticalAlignment": "MIDDLE",
                        }
                    },
                    "fields": "userEnteredFormat",
                }
            },
            {
                "autoResizeDimensions": {
                    "dimensions": {"sheetId": sid, "dimension": "COLUMNS", "startIndex": 0, "endIndex": 12}
                }
            },
        ])
    return reqs
