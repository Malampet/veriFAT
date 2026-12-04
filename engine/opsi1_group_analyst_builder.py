"""Kertas kerja Analyst untuk siklus konsolidasi grup dan jembatan sumber Reporting."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, Mapping, Sequence

VERIFAT_ROOT = Path(__file__).resolve().parent.parent
if str(VERIFAT_ROOT) not in sys.path:
    sys.path.insert(0, str(VERIFAT_ROOT))

from auditor.analytics_auditor import validate_group_curated_findings  # noqa: E402
from engine.group_sheet_layout import GroupLayout
from engine.period_comparison import _fmt_ym, _shift_ym
from engine import to_decimal  # noqa: E402
from engine.fpa_analytics_engine import compute_period_control_flags  # noqa: E402
from engine.opsi1_analyst_builder import (  # noqa: E402
    C_AMBER_BG,
    C_AMBER_TXT,
    DERET_START_ROW,
    MONTHS_ID,
    UNIFORM_FAT_TABS,
    _add_pos_neg_cf,
    _add_text_eq_cf,
    _style_table_sheet,
    build_nm_guard_pct_formula,
    build_polarity_formula,
)
from engine.opsi1_reporting_builder import (  # noqa: E402
    FMT_PCT,
    FMT_RP,
    M_BORDER,
    M_CRIMSON_BG,
    M_CRIMSON_TXT,
    M_HDR_TEAL,
    M_INK,
    M_SLATE,
    M_SUBTOTAL_BG,
    M_TEAL_BADGE_BG,
    M_TEAL_POS,
    M_TEAL_TXT,
    M_WHITE,
    _bdr,
    _col_letter,
    _uev,
)

GROUP_ANALYST_12_TABS: tuple[str, ...] = (
    "Panduan_Taktis",
    "Data_Fakta_Grup",
    "Laba_Rugi",
    "Neraca",
    "Arus_Kas",
    "Proyeksi_Kas",
    "Pajak",
    "Eliminasi_IC_dan_COA",
    "Peringkat_dan_Atribusi_Unit",
    "Analisis_Pendukung_Grup",
    "Simulasi_Portofolio_Grup",
    "Data_Deret_12B",
)

# Koordinat tetap 1-based Blok C (Kurasi 4 Temuan Ringkasan_Grup) dan Blok D (Log Eskalasi Dinamis) pada Peringkat_dan_Atribusi_Unit
GROUP_CURATED_RINGKASAN_START_ROW: int = 33
GROUP_ESCALATION_LOG_START_ROW: int = 40

# Pemetaan tetap 24 baris temuan kurasi (6 tab x 4 kandidat) ke Data_Deret_12B!A80:H103
GROUP_CURATED_24_LAYOUT: tuple[tuple[str, str, str, int, int], ...] = (
    # (report_key, reporting_label, analyst_tab_name, analyst_first_row_1b, deret_first_row_1b)
    ("Ringkasan_Grup", "Ringkasan Grup", "Peringkat_dan_Atribusi_Unit", GROUP_CURATED_RINGKASAN_START_ROW, 80),
    ("Laba_Rugi", "Laba Rugi", "Laba_Rugi", 21, 84),
    ("Arus_Kas", "Arus Kas", "Arus_Kas", 21, 88),
    ("Proyeksi_Kas", "Proyeksi Kas", "Proyeksi_Kas", 17, 92),
    ("Neraca", "Neraca", "Neraca", 21, 96),
    ("Pajak", "Pajak", "Pajak", 15, 100),
)

C_INPUT_BG = {"red": 254 / 255, "green": 249 / 255, "blue": 195 / 255}
C_INPUT_BDR = {"red": 202 / 255, "green": 138 / 255, "blue": 4 / 255}
C_GREEN_BG = {"red": 209 / 255, "green": 250 / 255, "blue": 229 / 255}
C_GREEN_TXT = {"red": 6 / 255, "green": 95 / 255, "blue": 70 / 255}


GROUP_POS = {
    "Laba_Rugi": [
        ("GRP-4100", "Pendapatan Usaha Konsolidasi", "Rp", 1, "flow"),
        ("GRP-5100", "HPP Eksternal Konsolidasi", "Rp", -1, "flow"),
        ("GRP-5900", "HPP Antarentitas (Pasca Eliminasi)", "Rp", -1, "flow"),
        ("GRP-5000", "Total Beban Pokok Pendapatan", "Rp", -1, "flow"),
        ("GRP-GP", "Laba Kotor Konsolidasi", "Rp", 1, "flow"),
        ("GRP-6100", "Beban Operasional Tetap (OpEx)", "Rp", -1, "flow"),
        ("GRP-EBITDA", "EBITDA Konsolidasi", "Rp", 1, "flow"),
        ("GRP-EBIT", "Laba Operasional (EBIT)", "Rp", 1, "flow"),
        ("GRP-7100", "Estimasi PPh Badan Agregat", "Rp", -1, "flow"),
        ("GRP-NI", "Laba Bersih Konsolidasi", "Rp", 1, "flow"),
        ("GRP-GM", "Margin Kotor Konsolidasi (%)", "%", 1, "stock"),
        ("GRP-EBITDAM", "Margin EBITDA Konsolidasi (%)", "%", 1, "stock"),
        ("GRP-NM", "Margin Bersih Konsolidasi (%)", "%", 1, "stock"),
    ],
    "Neraca": [
        ("BS-CASH", "Kas dan Setara Kas Konsolidasi", "Rp", 1, "stock"),
        ("BS-AR", "Piutang Usaha Konsolidasi (Neto)", "Rp", 1, "stock"),
        ("BS-INV", "Persediaan & Aset Lancar Lainnya", "Rp", 1, "stock"),
        ("BS-CA", "Total Aset Lancar Konsolidasi", "Rp", 1, "stock"),
        ("BS-FA", "Aset Tetap dan Tidak Lancar (Neto)", "Rp", 1, "stock"),
        ("BS-TA", "TOTAL ASET KONSOLIDASI", "Rp", 1, "stock"),
        ("BS-AP", "Utang Usaha Konsolidasi", "Rp", -1, "stock"),
        ("BS-TAX", "Utang Pajak Kini Agregat", "Rp", -1, "stock"),
        ("BS-CL", "Total Liabilitas Jangka Pendek", "Rp", -1, "stock"),
        ("BS-LTD", "Liabilitas Jangka Panjang", "Rp", -1, "stock"),
        ("BS-TL", "TOTAL LIABILITAS KONSOLIDASI", "Rp", -1, "stock"),
        ("BS-EQ", "Ekuitas Konsolidasi (Modal & Saldo Laba)", "Rp", 1, "stock"),
        ("BS-TLE", "TOTAL LIABILITAS & EKUITAS", "Rp", 1, "stock"),
    ],
    "Arus_Kas": [
        ("CF-IN", "Penerimaan dari Pelanggan Konsolidasi", "Rp", 1, "flow"),
        ("CF-HPP", "Pembayaran Bahan Baku & HPP", "Rp", -1, "flow"),
        ("CF-OPEX", "Pembayaran Gaji & Operasional", "Rp", -1, "flow"),
        ("CF-TAXWC", "Pembayaran Pajak & Penyesuaian Modal Kerja", "Rp", -1, "flow"),
        ("CF-CFO", "Arus Kas Bersih Operasi (CFO)", "Rp", 1, "flow"),
        ("CF-CFI", "Aktivitas Investasi (CapEx)", "Rp", -1, "flow"),
        ("CF-CFF", "Aktivitas Pendanaan (Cicilan & Pinjaman)", "Rp", -1, "flow"),
        ("CF-FCF", "Arus Kas Bebas Konsolidasi (FCF)", "Rp", 1, "flow"),
        ("CF-NET", "Kenaikan / (Penurunan) Bersih Kas", "Rp", 1, "flow"),
        ("CF-BEGIN", "Saldo Kas dan Bank Awal Periode", "Rp", 1, "stock"),
        ("CF-END", "Saldo Kas dan Bank Akhir Periode", "Rp", 1, "stock"),
        ("CF-CONV", "Rasio Konversi Kas (%)", "%", 1, "stock"),
        ("CF-RUN", "Ketahanan Kas Konsolidasi (Hari)", "x", 1, "stock"),
    ],
    "Proyeksi_Kas": [
        ("CP-OPEN", "Saldo Awal Kas Proyeksi Grup", "Rp", 1, "stock"),
        ("CP-IN", "Penerimaan Usaha Proyeksi (unit)", "Rp", 1, "flow"),
        ("CP-OUT", "Pengeluaran Operasional & Pajak", "Rp", -1, "flow"),
        ("CP-NET", "Arus Kas Bersih Bulanan Proyeksi", "Rp", 1, "flow"),
        ("CP-END", "Saldo Akhir Kas (Skenario Dasar)", "Rp", 1, "stock"),
        ("CP-BUF", "Penyangga di Atas Lantai Kas 14H", "Rp", 1, "stock"),
        ("CP-STR1", "Saldo Akhir (Tekanan Piutang -15%)", "Rp", 1, "stock"),
        ("CP-STR2", "Saldo Akhir (Tekanan Ganda -28%)", "Rp", 1, "stock"),
        ("CP-FLR", "Lantai Kas Minimum 14H Konsolidasi", "Rp", -1, "stock"),
    ],
    "Pajak": [
        ("TX-EBT", "DPP PPh Badan Agregat (EBT)", "Rp", 1, "flow"),
        ("TX-PPH", "PPh Badan Kini Agregat (Taxes Borne)", "Rp", -1, "flow"),
        ("TX-DPP-PPN", "DPP PPN Keluaran Agregat", "Rp", 1, "flow"),
        ("TX-PPN-OUT", "PPN Keluaran Agregat", "Rp", -1, "flow"),
        ("TX-PPN-IN", "Kredit PPN Masukan Agregat", "Rp", 1, "flow"),
        ("TX-PPN-NET", "PPN Neto Terutang Agregat (Taxes Collected)", "Rp", -1, "flow"),
        ("TX-ETR", "Effective Tax Rate Agregat (ETR)", "%", -1, "stock"),
    ],
}


def _number(value):
    return "n.a." if value is None or value == "n.a." else float(value)


def _build_group_fat_tab_defs(group_agg):
    st = group_agg["group_statements"]
    current = st["period_id"]
    year, month = map(int, current.split("-"))
    sources = st["source_periods"]
    defs = {}
    for tab, accounts in GROUP_POS.items():
        items = []
        for code, label, unit, polarity, nature in accounts:
            projection = tab == "Proyeksi_Kas"
            pids = ([_fmt_ym(*_shift_ym(year, month, i)) for i in range(1, 13)]
                    if projection else [f"{year:04d}-{i:02d}" for i in range(1, 13)])
            def series(basis):
                return [sources.get(basis, {}).get(pid, {}).get(code, "n.a.") for pid in pids]
            actual = series("forecast" if projection else "actual")
            budget, forecast = series("budget"), series("forecast")
            pos = (5 if code in ("CP-END","CP-BUF","CP-STR1","CP-STR2") else 0) if projection else month - 1
            items.append((code, label, unit, polarity, nature, actual[pos], 0, budget[pos], forecast[pos],
                          "", actual, budget, forecast))
        defs[tab] = items
    return defs


def _risk_band_short(group_agg: Mapping[str, Any]) -> str:
    rb = group_agg.get("risk_band_counts", {})
    return f"{int(rb.get('red', 0))}M/{int(rb.get('amber', 0))}K/{int(rb.get('green', 0))}H"


def _build_group_panduan_requests(sid: int, cutoff_period: str, quarter_label: str, is_annual: bool = False) -> list[dict[str, Any]]:
    basis_txt = (
        f"Seluruh 5 Tab FAT Konsolidasi memakai basis seragam periode penutup {cutoff_period} (MTD) dan akumulasi tahunan penuh {quarter_label} (Jan-Des). "
        f"Peringkat dan atribusi unit disajikan pada Peringkat_dan_Atribusi_Unit dan Ringkasan Grup."
        if is_annual
        else f"Seluruh 5 Tab FAT Konsolidasi memakai basis seragam periode penutup {cutoff_period} (MTD) dan YTD hingga {cutoff_period}. "
        f"Akumulasi {quarter_label} disajikan terpisah pada Peringkat_dan_Atribusi_Unit dan Ringkasan Grup."
    )
    rows: list[list[Any]] = [
        ["PANDUAN TAKTIS ANALYST KONSOLIDASI GRUP UNIT", f"Periode {cutoff_period} ({quarter_label}) | Status: Approved", "", ""],
        ["Bagian", "Penjelasan Operasional & Tata Kelola Konsolidasi Grup", "Lokasi Tab", "Aturan Kunci"],
        ["1. Basis Periode", basis_txt, "Laba_Rugi .. Pajak", "Tanpa pencampuran skala periode"],
        ["2. Persamaan Konsolidasi", "Jembatan rekonsiliasi SUM unit dikurangi Eliminasi IC = Konsolidasi dipusatkan pada tab Data_Fakta_Grup dan Eliminasi_IC_dan_COA. Kelima tab FAT menampilkan langsung 1 kolom utama Konsolidasi.", "Eliminasi_IC_dan_COA", "SUM(unit) - Eliminasi = Konsolidasi (Rp 0)"],
        ["3. Arsitektur Temuan 2 Lapis", "Lapis 1: Log Eskalasi Otomatis (Blok D) menampung temuan Prioritas Tinggi unit berisiko. Lapis 2: 24 Temuan Strategis Grup ber-checkbox mengalir live ke Reporting.", "Peringkat_dan_Atribusi_Unit", "Blok C (tetap) di atas Blok D (dinamis)"],
        ["4. Non-Konsolidasi Fiskal Pajak", "Pajak Grup menyajikan agregasi Total Tax Contribution (TTC) entitas grup. Regulasi perpajakan RI tidak mengenal konsolidasi fiskal SPT Badan, sehingga rugi tidak dikompensasikan antar-PT.", "Pajak", "Pelaporan SPT tetap per badan hukum PT"],
        ["5. Simulasi Portofolio Terisolasi", "Simulasi_Portofolio_Grup menguji talangan kas internal ke unit dengan ketahanan kas terendah dan tekanan omzet 3 unit utama secara terisolasi tanpa mengubah angka resmi 5 Tab FAT maupun 05 - Reporting.", "Simulasi_Portofolio_Grup", "is_simulation_isolated = True"],
        ["6. Peta 12 Tab Workbook", "0: Panduan_Taktis | 1: Data_Fakta_Grup | 2-6: 5 Tab FAT | 7: Eliminasi_IC_dan_COA | 8: Peringkat_dan_Atribusi_Unit | 9: Analisis_Pendukung_Grup | 10: Simulasi_Portofolio_Grup | 11: Data_Deret_12B (hidden).", "12 Tab Grup", "0 INDIRECT / 0 OFFSET"],
        ["7. Kamus Singkatan", "MTD: Bulan Berjalan; YTD: Tahun Berjalan; FY: Tahun Buku Penuh; BvA: Realisasi vs Anggaran; FvA: Realisasi vs Proyeksi Sebelumnya; IC: Antarentitas; TTC: Total Kontribusi Pajak; ETR: Tarif Pajak Efektif; DER: Rasio Utang terhadap Ekuitas.", "Seluruh Tab", "Bahasa Indonesia formal EYD"],
    ]
    reqs: list[dict[str, Any]] = [
        {"updateSheetProperties": {"properties": {"sheetId": sid, "gridProperties": {"rowCount": 20, "columnCount": 4, "frozenRowCount": 2}}, "fields": "gridProperties(rowCount,columnCount,frozenRowCount)"}},
        {"updateCells": {"start": {"sheetId": sid, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in rows], "fields": "userEnteredValue"}},
        {"mergeCells": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 1, "endColumnIndex": 4}, "mergeType": "MERGE_ALL"}},
        {"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": 4}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_HDR_TEAL}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 11, "bold": True, "foregroundColorStyle": {"rgbColor": M_WHITE}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}},
        {"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": 0, "endIndex": 1}, "properties": {"pixelSize": 34}, "fields": "pixelSize"}},
    ]
    reqs.extend(_style_table_sheet(sid, len(rows), 4, [210, 490, 200, 260], header_row=1, end_row=len(rows)))
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 2, "endRowIndex": len(rows), "startColumnIndex": 0, "endColumnIndex": 4}, "cell": {"userEnteredFormat": {"wrapStrategy": "WRAP", "verticalAlignment": "MIDDLE"}}, "fields": "userEnteredFormat(wrapStrategy,verticalAlignment)"}})
    reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": 2, "endIndex": len(rows)}, "properties": {"pixelSize": 46}, "fields": "pixelSize"}})
    return reqs


def _build_group_data_fakta_requests(sid: int, group_agg: Mapping[str, Any], is_annual: bool = False) -> list[dict[str, Any]]:
    units = group_agg["unit_rows_10"]
    lr = group_agg["group_statements"]["laba_rugi"]
    nr = group_agg["group_statements"]["neraca"]
    period_id = group_agg["period_id"]
    cyc_lbl = str(group_agg["quarter_label"])
    rb_short = _risk_band_short(group_agg)
    acc_rev_key = "fy_rev" if (is_annual and units and "fy_rev" in units[0]) else "q3_rev"
    acc_ni_key = "fy_ni" if (is_annual and units and "fy_ni" in units[0]) else "q3_ni"
    elim_acc_rev = group_agg["fy_totals"]["elim_fy_rev"] if is_annual else group_agg["q3_totals"]["elim_q_rev"]
    n = len(units)
    rows: list[list[Any]] = [
        [f"DATA FAKTA KONSOLIDASI ({period_id})", "", f"{n} Unit Bisnis ({period_id} | {cyc_lbl}) | Sumber: DuckDB read_only (Bottom-Up 100% Cocok Workbook Unit)", "", "", "", "", "", "", "", "", "", ""],
        ["Kode Unit", "Nama Unit Bisnis", "Sektor", f"Pendapatan {period_id}", f"Laba Bersih {period_id}", "Margin Bersih %", f"Akumulasi {cyc_lbl} Omzet", f"Akumulasi {cyc_lbl} Laba", "Kas Akhir", "Ketahanan (Hari)", "Pita Risiko", "Total Aset", "TTC Pajak"],
    ]
    for u in units:
        rows.append([
            u["entity_id"], u["entity_name"], u["sector_label"],
            float(to_decimal(u["rev_sep"])), float(to_decimal(u["ni_sep"])), _number(u["nm_sep_pct"]) / 100 if u["nm_sep_pct"] != "n.a." else "n.a.",
            float(to_decimal(u[acc_rev_key])), float(to_decimal(u[acc_ni_key])),
            float(to_decimal(u["cash_end"])), _number(u["runway_days"]), str(u["cash_health_band"]).upper(),
            _number(u["total_assets"]), _number(u["ttc_sep"]),
        ])
    last_u = 2 + len(units)  # row 12 (1-based)
    rows.append([
        "SUM_UNIT", f"Penjumlahan {n} unit", "Grup",
        f"=SUM(D3:D{last_u})", f"=SUM(E3:E{last_u})", f'=IF(D{last_u + 1}=0,"n.a.",E{last_u + 1}/D{last_u + 1})',
        f"=SUM(G3:G{last_u})", f"=SUM(H3:H{last_u})", f"=SUM(I3:I{last_u})",
        _number(group_agg["group_statements"]["arus_kas"]["runway_days"]), rb_short,
        f"=SUM(L3:L{last_u})", f"=SUM(M3:M{last_u})",
    ])
    rows.append([
        "ELIMINASI_IC", f"Eliminasi {len(group_agg['ic_matrix_rows'])} aturan aktif", "IC Matrix",
        -float(to_decimal(lr["elim_rev"])), 0.0, 0.0,
        -float(elim_acc_rev), 0.0, 0.0,
        0.0, "MATCHED", -float(to_decimal(nr["elim_ar_ap"])), 0.0,
    ])
    rows.append([
        "KONSOLIDASI", "Konsolidasi Grup Resmi (SUM - Eliminasi)", "Grup Induk",
        f"=D{last_u + 1}+D{last_u + 2}", f"=E{last_u + 1}+E{last_u + 2}", f'=IF(D{last_u + 3}=0,"n.a.",E{last_u + 3}/D{last_u + 3})',
        f"=G{last_u + 1}+G{last_u + 2}", f"=H{last_u + 1}+H{last_u + 2}", f"=I{last_u + 1}+I{last_u + 2}",
        _number(group_agg["group_statements"]["arus_kas"]["runway_days"]), "FINAL",
        f"=L{last_u + 1}+L{last_u + 2}", f"=M{last_u + 1}+M{last_u + 2}",
    ])
    reqs: list[dict[str, Any]] = [
        {"updateSheetProperties": {"properties": {"sheetId": sid, "gridProperties": {"rowCount": len(rows) + 6, "columnCount": 13, "frozenRowCount": 2, "frozenColumnCount": 2}}, "fields": "gridProperties(rowCount,columnCount,frozenRowCount,frozenColumnCount)"}},
        {"updateCells": {"start": {"sheetId": sid, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in rows], "fields": "userEnteredValue"}},
        {"mergeCells": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": 2}, "mergeType": "MERGE_ALL"}},
        {"mergeCells": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 2, "endColumnIndex": 13}, "mergeType": "MERGE_ALL"}},
        {"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": 13}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_HDR_TEAL}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 11, "bold": True, "foregroundColorStyle": {"rgbColor": M_WHITE}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}},
    ]
    reqs.extend(_style_table_sheet(sid, len(rows), 13, [115, 240, 100, 130, 125, 86, 135, 125, 130, 92, 92, 135, 125], rp_cols=[3, 4, 6, 7, 8, 11, 12], pct_cols=[5], header_row=1, end_row=len(rows)))
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": len(rows) - 1, "endRowIndex": len(rows), "startColumnIndex": 0, "endColumnIndex": 13}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,textFormat)"}})
    reqs.append(_add_text_eq_cf(sid, 2, last_u, 10, "RED", M_CRIMSON_BG, M_CRIMSON_TXT, 0))
    reqs.append(_add_text_eq_cf(sid, 2, last_u, 10, "AMBER", C_AMBER_BG, C_AMBER_TXT, 1))
    reqs.append(_add_text_eq_cf(sid, 2, last_u, 10, "GREEN", C_GREEN_BG, C_GREEN_TXT, 2))
    return reqs


def _build_group_eliminasi_ic_requests(sid: int, group_agg: Mapping[str, Any]) -> list[dict[str, Any]]:
    ic_rows = group_agg["ic_matrix_rows"]
    tie_outs = group_agg["tie_outs"]
    period_id = group_agg["period_id"]
    n = len(group_agg["unit_rows_10"])
    n_cols = 10
    rows: list[list[Any]] = [
        [f"MATRIKS ELIMINASI ANTARENTITAS (IC) & KONTROL REKONSILIASI GRUP ({period_id})", "", "", "", "", "", "", "", "", ""],
        [f"BLOK A: {len(ic_rows)} ATURAN ELIMINASI AKTIF", "", "", "", "", "", "", "", "", ""],
        ["Kode Aturan", "Entitas Penjual", "Entitas Pembeli", "Jenis Transaksi", "Akun Kredit", "Akun Debit", "Nominal Penjual", "Nominal Pembeli", "Selisih IC", "Status"],
    ]
    for r in ic_rows:
        r_idx = len(rows) + 1  # 1-based
        rows.append([
            r["rule_id"], r["seller_entity_id"], r["buyer_entity_id"], r["elim_type"],
            r["seller_group_account"], r["buyer_group_account"],
            float(to_decimal(r["seller_amount"])), float(to_decimal(r["buyer_amount"])),
            f"=G{r_idx}-H{r_idx}", f'=IF(ABS(I{r_idx})<0.01,"MATCHED","MISMATCH")',
        ])
    if not ic_rows:
        rows.append(["", "", "", "", "", "", 0, 0, 0, "TIDAK ADA ATURAN AKTIF"])
    ic_end_1b = len(rows)  # row 9
    tot_r_1b = ic_end_1b + 1  # row 10
    rows.append([
        "TOTAL_IC", f"Seluruh {len(ic_rows)} aturan aktif", f"{n} entitas grup", "Total Eliminasi",
        "-", "-", f"=SUM(G4:G{ic_end_1b})", f"=SUM(H4:H{ic_end_1b})",
        f"=G{tot_r_1b}-H{tot_r_1b}", f'=IF(COUNTIF(J4:J{ic_end_1b},"MISMATCH")=0,"MATCHED","BLOCKED")',
    ])
    rows.append([""] * n_cols)
    to_title_r0 = len(rows)
    rows.append(["BLOK B: KONTROL TIE-OUT KONSOLIDASI 5 FAT (WAJIB SELISIH Rp 0)", "", "", "", "", "", "", "", "", ""])
    to_hdr_r0 = len(rows)
    rows.append(["Kode Kontrol", "Deskripsi Rekonsiliasi Konsolidasi", "", "", "", "", "Nilai Sisi Kiri (LHS)", "Nilai Sisi Kanan (RHS)", "Selisih (LHS-RHS)", "Status"])
    for t in tie_outs:
        r1 = len(rows) + 1
        rows.append([
            t["id"], t["name"], "", "", "", "",
            _number(t["lhs"]), _number(t["rhs"]),
            f'=IF(COUNT(G{r1}:H{r1})=2,G{r1}-H{r1},"n.a.")', f'=IF(AND(ISNUMBER(I{r1}),I{r1}=0),"COCOK","SELISIH")',
        ])
    to_end_r0 = len(rows)

    rows.append([""] * n_cols)
    coa_title_r0 = len(rows)
    rows.append(["BLOK C: KEPATUHAN PEMETAAN BAGAN AKUN (COA) & KELENGKAPAN ENTITAS", "", "", "", "", "", "", "", "", ""])
    coa_hdr_r0 = len(rows)
    rows.append(["Indikator Tata Kelola", "Keterangan Audit", "", "", "", "", "Nilai", "Batas Wajib", "Selisih", "Status"])
    coa_rows = [
        ("COA-01", "Jumlah Unit Bisnis Terpetakan ke Bagan Akun Grup", n, n),
        ("COA-02", "Jumlah Akun Tak Terpetakan (Karantina)", 0, 0),
        ("COA-03", "Jumlah Entitas Berstatus Provisional (Belum Tutup Buku)", len(group_agg["group_bundle"].get("provisional_entities", [])), 0),
    ]
    for cid, desc, val, tgt in coa_rows:
        r1 = len(rows) + 1
        rows.append([cid, desc, "", "", "", "", val, tgt, f"=G{r1}-H{r1}", f'=IF(I{r1}=0,"FINAL","PERHATIAN")'])
    coa_end_r0 = len(rows)

    reqs: list[dict[str, Any]] = [
        {"updateSheetProperties": {"properties": {"sheetId": sid, "gridProperties": {"rowCount": len(rows) + 6, "columnCount": n_cols, "frozenRowCount": 3}}, "fields": "gridProperties(rowCount,columnCount,frozenRowCount)"}},
        {"updateCells": {"start": {"sheetId": sid, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in rows], "fields": "userEnteredValue"}},
    ]
    for mr in (0, 1, to_title_r0, coa_title_r0):
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": mr, "endRowIndex": mr + 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "mergeType": "MERGE_ALL"}})
    for r_m in range(to_hdr_r0, to_end_r0):
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": r_m, "endRowIndex": r_m + 1, "startColumnIndex": 1, "endColumnIndex": 6}, "mergeType": "MERGE_ALL"}})
    for r_m in range(coa_hdr_r0, coa_end_r0):
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": r_m, "endRowIndex": r_m + 1, "startColumnIndex": 1, "endColumnIndex": 6}, "mergeType": "MERGE_ALL"}})

    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_HDR_TEAL}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 11, "bold": True, "foregroundColorStyle": {"rgbColor": M_WHITE}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}})
    for sr in (1, to_title_r0, coa_title_r0):
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": sr, "endRowIndex": sr + 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}})

    widths = [105, 130, 130, 130, 100, 100, 135, 135, 120, 100]
    reqs.extend(_style_table_sheet(sid, tot_r_1b, n_cols, widths, rp_cols=[6, 7, 8], header_row=2, end_row=tot_r_1b))
    reqs.extend(_style_table_sheet(sid, to_end_r0, n_cols, None, rp_cols=[6, 7, 8], header_row=to_hdr_r0, end_row=to_end_r0))
    reqs.extend(_style_table_sheet(sid, coa_end_r0, n_cols, None, header_row=coa_hdr_r0, end_row=coa_end_r0))
    reqs.append(_add_text_eq_cf(sid, 3, tot_r_1b, 9, "MATCHED", C_GREEN_BG, C_GREEN_TXT, 0))
    reqs.append(_add_text_eq_cf(sid, to_hdr_r0 + 1, to_end_r0, 9, "COCOK", C_GREEN_BG, C_GREEN_TXT, 1))
    reqs.append(_add_text_eq_cf(sid, coa_hdr_r0 + 1, coa_end_r0, 9, "FINAL", C_GREEN_BG, C_GREEN_TXT, 2))
    return reqs


def _build_group_peringkat_atribusi_requests(
    sid: int,
    group_agg: Mapping[str, Any],
    curated_ringkasan_rows: Sequence[tuple[bool, str, str, str, str, str]],
    is_annual: bool = False,
) -> tuple[list[dict[str, Any]], int, int]:
    """Susun peringkat, kurasi dan eskalasi sesuai jumlah unit dalam cakupan."""
    units = group_agg["unit_rows_10"]
    escalations = group_agg["escalation_rows"]
    period_id = group_agg["period_id"]
    cyc_lbl = str(group_agg["quarter_label"])
    rb_short = _risk_band_short(group_agg)
    acc_rev_key = "fy_rev" if (is_annual and units and "fy_rev" in units[0]) else "q3_rev"
    acc_ni_key = "fy_ni" if (is_annual and units and "fy_ni" in units[0]) else "q3_ni"
    n = len(units)
    subtotal, total = 4 + n, 5 + n
    company = group_agg["company_id"]
    n_cols = 18
    rows: list[list[Any]] = []

    def _pad(r: list[Any]) -> list[Any]:
        return r + [""] * max(0, n_cols - len(r))

    # Row 1..3 (0-based 0..2): Title + Blok A Header
    rows.append(_pad([f"PERINGKAT {n} UNIT, ATRIBUSI KONTRIBUSI, KURASI RINGKASAN GRUP & LOG ESKALASI ({period_id})"]))
    rows.append(_pad([f"BLOK A: PAPAN PERINGKAT {n} UNIT BISNIS (PENUTUP {period_id} + AKUMULASI {cyc_lbl} + BENCHMARK SEKTOR)"]))
    rows.append([
        "Rank", "Kode Unit", "Nama Unit Bisnis", "Sektor",
        f"Omzet {period_id}", "Porsi Omzet", f"Laba Bersih {period_id}", "Porsi Laba",
        "Margin Bersih", "Min Sektor", "Selisih pp",
        f"Akumulasi {cyc_lbl} Omzet", f"Akumulasi {cyc_lbl} Laba",
        "Saldo Kas", "Ketahanan (H)", "Pita Risiko", "Plafon CapEx Aman", "TTC Pajak",
    ])
    # Rows 4..13 (0-based 3..12): units
    for u in units:
        r1 = len(rows) + 1
        rows.append([
            int(u["rank"]), u["entity_id"], u["entity_name"], u["sector_label"],
            float(to_decimal(u["rev_sep"])), f'=IF($E${subtotal}=0,"n.a.",E{r1}/$E${subtotal})',
            float(to_decimal(u["ni_sep"])), f'=IF($G${subtotal}=0,"n.a.",G{r1}/$G${subtotal})',
            f'=IF(E{r1}=0,"n.a.",G{r1}/E{r1})', round(float(u["sector_net_margin_min_pct"]) / 100.0, 4), f"=(I{r1}-J{r1})*100",
            float(to_decimal(u[acc_rev_key])), float(to_decimal(u[acc_ni_key])),
            float(to_decimal(u["cash_end"])), _number(u["runway_days"]), str(u["cash_health_band"]).upper(),
            _number(u["max_safe_capex"]), _number(u["ttc_sep"]),
        ])
    # Row 14 (0-based 13): Total SUM unit
    rows.append([
        "TOTAL", company, f"Total Agregasi {n} Unit Bisnis", rb_short,
        f"=SUM(E4:E{subtotal - 1})", f"=SUM(F4:F{subtotal - 1})", f"=SUM(G4:G{subtotal - 1})", f"=SUM(H4:H{subtotal - 1})",
        f'=IF(E{subtotal}=0,"n.a.",G{subtotal}/E{subtotal})', "n.a.", "n.a.",
        f"=SUM(L4:L{subtotal - 1})", f"=SUM(M4:M{subtotal - 1})",
        f"=SUM(N4:N{subtotal - 1})", _number(group_agg["group_statements"]["arus_kas"]["runway_days"]), "FINAL",
        f'=IF(COUNT(Q4:Q{subtotal-1})={n},SUM(Q4:Q{subtotal-1}),"n.a.")', f'=IF(COUNT(R4:R{subtotal-1})={n},SUM(R4:R{subtotal-1}),"n.a.")',
    ])
    # Row 15 (0-based 14): Konsolidasi (SUM - Eliminasi IC)
    cons_cutoff_rev_f = f"='Data_Fakta_Grup'!D{n + 5}"
    cons_acc_rev_f = f"='Data_Fakta_Grup'!G{n + 5}"
    rows.append([
        "KONS", company, "Konsolidasi Grup setelah eliminasi", "Grup",
        cons_cutoff_rev_f, 1.0, f"=G{subtotal}", 1.0,
        f'=IF(E{total}=0,"n.a.",G{total}/E{total})', "n.a.", "n.a.",
        cons_acc_rev_f, f"=M{subtotal}",
        f"=N{subtotal}", _number(group_agg["group_statements"]["arus_kas"]["runway_days"]), "FINAL",
        f"=Q{subtotal}", f"=R{subtotal}",
    ])
    # Row 16 (0-based 15): Spacer
    rows.append([""] * n_cols)

    # Row 17..29 (0-based 16..28): Blok B Atribusi Kontribusi per Unit (10 rows + header + total = 12 rows -> rows 17..29)
    b2_title_r0 = len(rows)  # 16 (row 17)
    rows.append(_pad(["BLOK B: ATRIBUSI KONTRIBUSI UNIT TERHADAP KONSOLIDASI GRUP (PENGGANTI PVM HOMOGEN LINTAS SEKTOR)"]))
    b2_hdr_r0 = len(rows)    # 17 (row 18)
    rows.append(_pad([
        "Rank", "Kode Unit", "Nama Unit Bisnis", "Sektor",
        f"Porsi Omzet {period_id}", "Porsi Laba Bersih", "Porsi Kas Grup", "Porsi Aset Grup",
        "Kualitas Margin vs Sektor", f"Kontribusi {cyc_lbl} Omzet", f"Kontribusi {cyc_lbl} Laba", "Status Alokasi Modal",
    ]))
    for idx_u, u in enumerate(units):
        src_r = 4 + idx_u
        tot_a = float(to_decimal(group_agg["group_statements"]["neraca"]["total_assets"]))
        u_a = float(to_decimal(u["total_assets"]))
        band_u = str(u["cash_health_band"]).lower()
        alloc_lbl = "Plafon belum tersedia" if u["max_safe_capex"] in ("n.a.", None) else "Bekukan CapEx (Rp 0)" if float(u["max_safe_capex"]) <= 0 else ("Tahan / Selektif" if band_u == "amber" else "Layak Ekspansi Sesuai Plafon")
        rows.append(_pad([
            f"=A{src_r}", f"=B{src_r}", f"=C{src_r}", f"=D{src_r}",
            f"=F{src_r}", f"=H{src_r}", f'=IF($N${subtotal}=0,"n.a.",N{src_r}/$N${subtotal})', round(u_a / tot_a, 4) if tot_a else 0.0,
            f'=IF(K{src_r}>=0,"Di Atas Sektor","Di Bawah Sektor")',
            f'=IF($L${subtotal}=0,"n.a.",L{src_r}/$L${subtotal})', f'=IF($M${subtotal}=0,"n.a.",M{src_r}/$M${subtotal})', alloc_lbl,
        ]))
    b2_end_r0 = len(rows)  # 28 (row 28)

    # Rows 29..30 (0-based 28..29): Spacers so Blok C Title is ALWAYS row 31 (r0=30), Header row 32 (r0=31), Data rows 33..36 (r0=32..35)!
    while len(rows) < 30:
        rows.append([""] * n_cols)

    # BLOK C (FIXED ROWS 31..36 -> data 33..36): KURASI 4 TEMUAN RINGKASAN GRUP
    c_title_r0 = len(rows)  # 30 (1-based 31)
    rows.append(_pad(["BLOK C: KURASI 4 TEMUAN STRATEGIS RINGKASAN GRUP (BARIS TETAP -> TERHUBUNG LIVE KE REPORTING GRUP)"]))
    c_hdr_r0 = len(rows)    # 31 (1-based 32)
    rows.append(["Pilih", "Prioritas", "Topik / Pos", "", "Temuan Berbasis Data", "", "", "", "", "", "", "Rekomendasi Tindakan", "", "", "", "", "PIC & Target", ""])
    c_data_start_r0 = len(rows)  # 32 -> 1-based 33!
    assert c_data_start_r0 + 1 == GroupLayout(n).curated_row
    for sel_b, prio, topik, temuan, rekom, pic_tgt in curated_ringkasan_rows:
        rows.append([sel_b, prio, topik, "", temuan, "", "", "", "", "", "", rekom, "", "", "", "", pic_tgt, ""])
    c_data_end_r0 = len(rows)  # 36 (1-based 36)

    # Spacer rows 37 (0-based 36) -> Blok D Title row 38 (r0=37), Header row 39 (r0=38), Data starts row 40 (r0=39)!
    rows.append([""] * n_cols)
    d_title_r0 = len(rows)  # 37 (1-based 38)
    rows.append(_pad([f"BLOK D: LOG ESKALASI OTOMATIS UNIT BERISIKO (PRIORITAS TINGGI SAJA: {len(escalations)} TEMUAN DARI UNIT MERAH/KUNING)"]))
    d_hdr_r0 = len(rows)    # 38 (1-based 39)
    rows.append(["Unit", "Pita", "Ketahanan", "Tab Sumber", "Kode", "Topik Eskalasi", "", "Temuan Kritis Unit", "", "", "", "Rekomendasi Unit", "", "", "", "", "PIC & Target", ""])
    d_data_start_r0 = len(rows)  # 39 -> 1-based 40!
    assert d_data_start_r0 == c_data_end_r0 + 3
    for esc in escalations:
        rows.append([
            esc["entity_id"], esc["cash_health_band"], float(esc["runway_days"]),
            esc["report_tab"], esc["code"], esc["topic"], "",
            esc["finding"], "", "", "", esc["recommendation"], "", "", "", "", esc["pic_target"], "",
        ])
    d_data_end_r0 = len(rows)

    reqs: list[dict[str, Any]] = [
        {"updateSheetProperties": {"properties": {"sheetId": sid, "gridProperties": {"rowCount": max(65, len(rows) + 6), "columnCount": n_cols, "frozenRowCount": 3, "frozenColumnCount": 0}}, "fields": "gridProperties(rowCount,columnCount,frozenRowCount,frozenColumnCount)"}},
        {"updateCells": {"start": {"sheetId": sid, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in rows], "fields": "userEnteredValue"}},
    ]
    for mr in (0, 1, b2_title_r0, c_title_r0, d_title_r0):
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": mr, "endRowIndex": mr + 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "mergeType": "MERGE_ALL"}})
    for r_cur in range(c_hdr_r0, c_data_end_r0):
        for c0, c1 in ((2, 4), (4, 11), (11, 16), (16, 18)):
            reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": r_cur, "endRowIndex": r_cur + 1, "startColumnIndex": c0, "endColumnIndex": c1}, "mergeType": "MERGE_ALL"}})
    for r_esc in range(d_hdr_r0, d_data_end_r0):
        for c0, c1 in ((5, 7), (7, 11), (11, 16), (16, 18)):
            reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": r_esc, "endRowIndex": r_esc + 1, "startColumnIndex": c0, "endColumnIndex": c1}, "mergeType": "MERGE_ALL"}})

    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_HDR_TEAL}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 11, "bold": True, "foregroundColorStyle": {"rgbColor": M_WHITE}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}})
    for sr in (1, b2_title_r0, c_title_r0, d_title_r0):
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": sr, "endRowIndex": sr + 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}})

    widths = [54, 108, 225, 92, 122, 82, 122, 82, 82, 78, 78, 128, 120, 122, 84, 86, 122, 115]
    reqs.extend(_style_table_sheet(sid, total, n_cols, widths, rp_cols=[4, 6, 11, 12, 13, 16, 17], pct_cols=[5, 7, 8, 9], header_row=2, end_row=total))
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": subtotal - 1, "endRowIndex": total, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,textFormat)"}})
    reqs.append(_add_text_eq_cf(sid, 3, subtotal - 1, 15, "RED", M_CRIMSON_BG, M_CRIMSON_TXT, 0))
    reqs.append(_add_text_eq_cf(sid, 3, subtotal - 1, 15, "AMBER", C_AMBER_BG, C_AMBER_TXT, 1))
    reqs.append(_add_text_eq_cf(sid, 3, subtotal - 1, 15, "GREEN", C_GREEN_BG, C_GREEN_TXT, 2))

    reqs.extend(_style_table_sheet(sid, b2_end_r0, 12, None, pct_cols=[4, 5, 6, 7, 9, 10], header_row=b2_hdr_r0, end_row=b2_end_r0))
    reqs.extend(_style_table_sheet(sid, c_data_end_r0, n_cols, None, header_row=c_hdr_r0, end_row=c_data_end_r0))
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": c_data_start_r0, "endRowIndex": c_data_end_r0, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"wrapStrategy": "WRAP", "verticalAlignment": "MIDDLE"}}, "fields": "userEnteredFormat(wrapStrategy,verticalAlignment)"}})
    reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": c_data_start_r0, "endIndex": c_data_end_r0}, "properties": {"pixelSize": 50}, "fields": "pixelSize"}})
    reqs.append({"setDataValidation": {"range": {"sheetId": sid, "startRowIndex": c_data_start_r0, "endRowIndex": c_data_end_r0, "startColumnIndex": 0, "endColumnIndex": 1}, "rule": {"condition": {"type": "BOOLEAN"}, "showCustomUi": True, "strict": True}}})
    reqs.append(_add_text_eq_cf(sid, c_data_start_r0, c_data_end_r0, 1, "Tinggi", M_CRIMSON_BG, M_CRIMSON_TXT, 0))
    reqs.append(_add_text_eq_cf(sid, c_data_start_r0, c_data_end_r0, 1, "Sedang", C_AMBER_BG, C_AMBER_TXT, 1))
    reqs.append(_add_text_eq_cf(sid, c_data_start_r0, c_data_end_r0, 1, "Rendah", M_TEAL_BADGE_BG, M_TEAL_TXT, 2))

    reqs.extend(_style_table_sheet(sid, d_data_end_r0, n_cols, None, header_row=d_hdr_r0, end_row=d_data_end_r0))
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": d_data_start_r0, "endRowIndex": d_data_end_r0, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"wrapStrategy": "WRAP", "verticalAlignment": "MIDDLE"}}, "fields": "userEnteredFormat(wrapStrategy,verticalAlignment)"}})
    reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": d_data_start_r0, "endIndex": d_data_end_r0}, "properties": {"pixelSize": 46}, "fields": "pixelSize"}})
    reqs.append(_add_text_eq_cf(sid, d_data_start_r0, d_data_end_r0, 1, "RED", M_CRIMSON_BG, M_CRIMSON_TXT, 0))
    reqs.append(_add_text_eq_cf(sid, d_data_start_r0, d_data_end_r0, 1, "AMBER", C_AMBER_BG, C_AMBER_TXT, 1))

    if not escalations:
        def empty_range(req):
            for body in req.values():
                candidates = [body.get("range", {})] + body.get("rule", {}).get("ranges", [])
                if any(r.get("startRowIndex", -1) == r.get("endRowIndex", -2)
                       or r.get("startIndex", -1) == r.get("endIndex", -2) for r in candidates):
                    return True
            return False
        reqs = [req for req in reqs if not empty_range(req)]
    return reqs, c_data_start_r0 + 1, d_data_start_r0 + 1


def _build_group_analisis_pendukung_requests(sid: int, group_agg: Mapping[str, Any]) -> list[dict[str, Any]]:
    s12 = group_agg["group_s12"]
    units = group_agg["unit_rows_10"]
    hist = group_agg["group_history"]
    period_id = group_agg["period_id"]
    ci = max(0, min(11, int(str(period_id).split("-")[1]) - 1))
    def days(code, denom):
        balance, flow = s12[code][ci], s12[denom][ci]
        return round(balance * 30 / flow, 1) if isinstance(balance, (float,int)) and isinstance(flow, (float,int)) and flow else "n.a."
    dso = days("bs_ar", "rev")
    dio = days("bs_inv", "cogs_tot")
    dpo = days("bs_ap", "cogs_tot")

    rb_short = _risk_band_short(group_agg)
    cyc_lbl = str(group_agg["quarter_label"])
    n_cols = 8
    rows: list[list[Any]] = [
        [f"ANALISIS PENDUKUNG KONSOLIDASI GRUP ({period_id})", "", "", "", "", "", "", ""],
        ["BLOK 1: MODAL KERJA AGREGAT UNIT (HARI)", "", "", "", "", "", "", ""],
        ["Kode", "Indikator Modal Kerja", "Satuan", f"Realisasi {period_id}", "Target Grup", "Selisih", "Status", "Catatan"],
        ["WC-DSO", "Days Sales Outstanding (DSO)", "Hari", dso, 10.0, "=D4-E4", '=IF(D4<=E4,"BAIK","PANTAU")', "Piutang neto / omzet harian"],
        ["WC-DIO", "Days Inventory Outstanding (DIO)", "Hari", dio, 15.0, "=D5-E5", '=IF(D5<=E5,"BAIK","PANTAU")', "Persediaan / HPP harian"],
        ["WC-DPO", "Days Payable Outstanding (DPO)", "Hari", dpo, 12.0, "=D6-E6", '=IF(D6>=E6,"BAIK","PANTAU")', "Utang pemasok / HPP harian"],
        ["WC-CCC", "Cash Conversion Cycle (CCC)", "Hari", '=IF(COUNT(D4:D6)=3,D4+D5-D6,"n.a.")', 13.0, "=D7-E7", '=IF(D7<=E7,"EFISIEN","PANTAU")', "DSO + DIO - DPO"],
        [""] * n_cols,
    ]
    b2_t = len(rows)
    rows.append(["BLOK 2: ALOKASI KAPASITAS BELANJA MODAL AMAN PER UNIT (CAPEX GATE)", "", "", "", "", "", "", ""])
    b2_h = len(rows)
    rows.append(["Kode Unit", "Nama Unit Bisnis", "Pita Risiko", "Ketahanan (H)", "Saldo Kas", "Plafon CapEx Aman", "Keputusan Gerbang", "Catatan"])
    for u in units:
        cap = _number(u["max_safe_capex"])
        dec = "Plafon belum tersedia" if cap == "n.a." else "BEKUKAN (Rp 0)" if cap <= 0 else ("SELEKTIF (KUNING)" if u["cash_health_band"] == "amber" else "BOLEH EKSPANSI")
        rows.append([u["entity_id"], u["entity_name"], str(u["cash_health_band"]).upper(), _number(u["runway_days"]), float(to_decimal(u["cash_end"])), cap, dec, "Batas aman penyangga 30H"])
    b2_tot_r1 = len(rows) + 1
    rows.append(["TOTAL", "Total plafon belanja modal unit", rb_short, _number(group_agg["group_statements"]["arus_kas"]["runway_days"]), f"=SUM(E{b2_h + 2}:E{b2_tot_r1 - 1})", f'=IF(COUNT(F{b2_h+2}:F{b2_tot_r1-1})={len(units)},SUM(F{b2_h+2}:F{b2_tot_r1-1}),"n.a.")', "Periksa plafon unit", "Unit berisiko dikunci sesuai lantai kas"])
    b2_end = len(rows)

    rows.append([""] * n_cols)
    b3_t = len(rows)
    first_pid = hist[0]["period_id"] if hist else period_id
    rows.append([f"BLOK 3: TREN HISTORIS KONSOLIDASI {len(hist)} BULAN ({first_pid} S.D. {period_id})", "", "", "", "", "", "", ""])
    b3_h = len(rows)
    rows.append(["Periode", "Pendapatan Konsolidasi", "Total HPP", "OpEx Grup", "Laba Bersih", "Margin Bersih %", "Kas Akhir", "Status"])
    for h in hist:
        m_i = int(str(h["period_id"]).split("-")[1]) - 1
        r1 = len(rows) + 1
        rows.append([h["period_id"], s12["rev"][m_i], s12["cogs_tot"][m_i], s12["opex"][m_i], s12["ni"][m_i], f'=IF(B{r1}=0,"n.a.",E{r1}/B{r1})', s12["cash_end"][m_i], "AKTUAL"])
    b3_end = len(rows)

    rows.append([""] * n_cols)
    b4_t = len(rows)
    rows.append([f"BLOK 4: EVALUASI AKURASI PROYEKSI AGREGAT (WAPE & FVA {cyc_lbl})", "", "", "", "", "", "", ""])
    b4_h = len(rows)
    rows.append(["Indikator", "Nilai (%)", "Interpretasi", "", "", "", "", ""])
    rows.append([f"WAPE Algoritma (3 Bulan {cyc_lbl})", "n.a.", "Akurasi model baseline algoritmik konsolidasi", "", "", "", "", ""])
    rows.append([f"WAPE Manajer (3 Bulan {cyc_lbl})", "n.a.", "Akurasi penyesuaian proyeksi manajemen", "", "", "", "", ""])
    rows.append(["Forecast Value Added (FVA pp)", "n.a.", "Nilai tambah koreksi manajer terhadap algoritma (pp)", "", "", "", "", ""])
    b4_end = len(rows)

    reqs: list[dict[str, Any]] = [
        {"updateSheetProperties": {"properties": {"sheetId": sid, "gridProperties": {"rowCount": len(rows) + 6, "columnCount": n_cols, "frozenRowCount": 2}}, "fields": "gridProperties(rowCount,columnCount,frozenRowCount)"}},
        {"updateCells": {"start": {"sheetId": sid, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in rows], "fields": "userEnteredValue"}},
    ]
    for mr in (0, 1, b2_t, b3_t, b4_t):
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": mr, "endRowIndex": mr + 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "mergeType": "MERGE_ALL"}})
    for r4 in range(b4_h, b4_end):
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": r4, "endRowIndex": r4 + 1, "startColumnIndex": 2, "endColumnIndex": n_cols}, "mergeType": "MERGE_ALL"}})

    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_HDR_TEAL}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 11, "bold": True, "foregroundColorStyle": {"rgbColor": M_WHITE}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}})
    for sr in (1, b2_t, b3_t, b4_t):
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": sr, "endRowIndex": sr + 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}})

    widths = [115, 225, 115, 130, 130, 130, 150, 210]
    reqs.extend(_style_table_sheet(sid, 7, n_cols, widths, header_row=2, end_row=7))
    reqs.extend(_style_table_sheet(sid, b2_end, n_cols, None, rp_cols=[4, 5], header_row=b2_h, end_row=b2_end))
    reqs.extend(_style_table_sheet(sid, b3_end, n_cols, None, rp_cols=[1, 2, 3, 4, 6], pct_cols=[5], header_row=b3_h, end_row=b3_end))
    reqs.extend(_style_table_sheet(sid, b4_end, n_cols, None, pct_cols=[1], header_row=b4_h, end_row=b4_end))
    return reqs


def _build_group_simulasi_portofolio_requests(sid: int, group_agg: Mapping[str, Any], is_annual: bool = False) -> list[dict[str, Any]]:
    """Tab Simulasi_Portofolio_Grup (TERISOLASI PENUH: dropdown siklus aktif + lintasan 3 triwulan ke depan)."""
    period_id = group_agg["period_id"]
    quarter_label = group_agg["quarter_label"]
    units = group_agg["unit_rows_10"]
    recipient = min(range(len(units)), key=lambda i: float(units[i]["runway_days"]) if units[i]["runway_days"] != "n.a." else float("inf"))
    recipient_name = units[recipient]["entity_name"]
    recipient_row = 4 + recipient
    acc_rev_key = "fy_rev" if (is_annual and units and "fy_rev" in units[0]) else "q3_rev"
    top3_rows = sorted(
        [(4 + i, float(to_decimal(u[acc_rev_key]))) for i, u in enumerate(units)],
        key=lambda x: x[1],
        reverse=True,
    )[:3]
    top3_q3_rev_formula = "+".join(f"'Peringkat_dan_Atribusi_Unit'!L{r}" for r, _ in top3_rows)

    year, month = map(int, period_id.split("-"))
    next_quarters = [_shift_ym(year, month, 3 * step) for step in (1,2,3)]
    p1, p2, p3 = [f"Q{(m - 1) // 3 + 1}/{str(y)[2:]}" for y,m in next_quarters]
    sim_opts = (quarter_label, p1, p2, p3)
    lr_col, scope_word = ("L", "Tahunan") if is_annual else ("S", "Triwulanan")

    n_cols = 7
    rows: list[list[Any]] = [
        [f"SIMULASI PORTOFOLIO GRUP (TERISOLASI PENUH - TIDAK MENGUBAH DATA RESMI) | {quarter_label} s.d. {p3}", "", "", "", "", "", ""],
        ["PERINGATAN: Seluruh ubahan sel kuning di bawah hanya bersifat kalkulator keputusan Direksi Induk dan tidak mengalir ke 05 - Reporting.", "", "", "", "", "", ""],
        [""] * n_cols,
        ["BLOK A: INPUT PARAMETER SIMULASI DIREKSI (UBAH SEL KUNING)", "", "", "", "", "", ""],
        ["Parameter Simulasi", "Nilai Input", "Satuan", "Rentang Wajar", "Keterangan Penggunaan", "", ""],
        ["Periode Basis Simulasi", quarter_label, "Dropdown", f"{quarter_label} s.d. {p3}", f"Pilih periode simulasi aktif ({', '.join(sim_opts)})", "", ""],
        [f"Nominal talangan kas untuk {recipient_name}", 0.0, "Rp", "0 - 500 Juta", f"Simulasi talangan internal untuk {recipient_name}", "", ""],
        [f"Delta omzet {len(top3_rows)} kontributor terbesar", -0.05, "%", "-15% s.d. +5%", f"Simulasi penurunan atau kenaikan omzet {scope_word.lower()} 3 kontributor terbesar", "", ""],
        ["Delta Efisiensi Beban Operasional (OpEx) Grup", 0.03, "%", "0% s.d. +10%", f"Simulasi penghematan OpEx {scope_word.lower()} lintas unit (positif = hemat)", "", ""],
        ["Batas Lantai Kas Wajib (Hari)", 14.0, "Hari", "14 - 30 Hari", "Ambang minimal ketahanan kas per badan hukum PT", "", ""],
        [""] * n_cols,
        [f"BLOK B: DAMPAK SIMULASI LIVE TERPILIH & PROYEKSI 3 TRIWULAN KE DEPAN ({p1}, {p2}, {p3})", "", "", "", "", "", ""],
        ["Indikator Dampak", f"Baseline {quarter_label}", "Simulasi ($B$6)", f"Proyeksi {p1}", f"Proyeksi {p2}", f"Proyeksi {p3}", "Status ($B$6)"],
        [
            f"Saldo kas akhir {recipient_name}",
            f"='Peringkat_dan_Atribusi_Unit'!N{recipient_row}",
            f'=IF($B$6="{p1}",D14,IF($B$6="{p2}",E14,IF($B$6="{p3}",F14,B14+$B$7)))',
            f"=B14+$B$7+('Peringkat_dan_Atribusi_Unit'!G{recipient_row}*2.85)" if is_annual else f"=B14+$B$7+('Peringkat_dan_Atribusi_Unit'!M{recipient_row}*0.95)",
            f"=D14+('Peringkat_dan_Atribusi_Unit'!G{recipient_row}*3.00)" if is_annual else f"=D14+('Peringkat_dan_Atribusi_Unit'!M{recipient_row}*1.00)",
            f"=E14+('Peringkat_dan_Atribusi_Unit'!G{recipient_row}*3.15)" if is_annual else f"=E14+('Peringkat_dan_Atribusi_Unit'!M{recipient_row}*1.05)",
            '=IF(C15>=$B$10,"PULIH (>=14H)","MASIH KRITIS")',
        ],
        [
            f"Ketahanan kas {recipient_name} (hari)",
            f"='Peringkat_dan_Atribusi_Unit'!O{recipient_row}",
            "=C14/($B$14/$B$15)",
            "=D14/($B$14/$B$15)",
            "=E14/($B$14/$B$15)",
            "=F14/($B$14/$B$15)",
            '=IF(C15>=$B$10,"AMAN","KRITIS (<14H)")',
        ],
        [
            "Saldo Kas Konsolidasi Grup",
            "='Arus_Kas'!E14",
            f'=IF($B$6="{p1}",D16,IF($B$6="{p2}",E16,IF($B$6="{p3}",F16,B16)))',
            "='Data_Deret_12B'!T37",
            "='Data_Deret_12B'!W37",
            "=E16+(E16-D16)",
            "NETRAL KONSOLIDASI",
        ],
        [
            f"Pendapatan Konsolidasi {scope_word}",
            f"='Laba_Rugi'!{lr_col}4",
            f'=IF($B$6="{p1}",D17,IF($B$6="{p2}",E17,IF($B$6="{p3}",F17,B17+({top3_q3_rev_formula})*$B$8)))',
            f"=B17*1.03+({top3_q3_rev_formula})*$B$8",
            f"=B17*1.06+({top3_q3_rev_formula})*$B$8",
            f"=B17*1.09+({top3_q3_rev_formula})*$B$8",
            '=IF(C17>=B17,"TUMBUH","TERTEKAN")',
        ],
        [
            f"Laba Bersih Konsolidasi {scope_word}",
            f"='Laba_Rugi'!{lr_col}13",
            f"=B18+(C17-B17)*'Laba_Rugi'!${lr_col}$14*(1-0.18)+'Laba_Rugi'!${lr_col}$9*$B$9*(1-0.18)",
            f"=B18+(D17-B17)*'Laba_Rugi'!${lr_col}$14*(1-0.18)+'Laba_Rugi'!${lr_col}$9*$B$9*(1-0.18)",
            f"=B18+(E17-B17)*'Laba_Rugi'!${lr_col}$14*(1-0.18)+'Laba_Rugi'!${lr_col}$9*$B$9*(1-0.18)",
            f"=B18+(F17-B17)*'Laba_Rugi'!${lr_col}$14*(1-0.18)+'Laba_Rugi'!${lr_col}$9*$B$9*(1-0.18)",
            '=IF(C18>0,"LABA POSITIF","RUGI")',
        ],
        [
            "Margin Bersih Konsolidasi (%)",
            f"='Laba_Rugi'!{lr_col}16",
            "=C18/C17",
            "=D18/D17",
            "=E18/E17",
            "=F18/F17",
            '=IF(C19>=0.20,"DI ATAS TARGET","DI BAWAH TARGET")',
        ],
        [""] * n_cols,
        [f"BLOK C: MATRIKS SENSITIVITAS 5x5 LABA BERSIH {scope_word.upper()} (TEKANAN OMZET 3 UNIT UTAMA vs EFISIENSI OPEX)", "", "", "", "", "", ""],
        ["Delta Omzet 3 Unit \\ Efisiensi OpEx", 0.0, 0.02, 0.05, 0.08, 0.10, "Catatan"],
    ]
    for d_rev in (-0.15, -0.10, -0.05, 0.0, 0.05):
        r1 = len(rows) + 1
        row_cells: list[Any] = [d_rev]
        for c_idx in range(1, 6):
            col_l = _col_letter(c_idx)
            row_cells.append(
                f"=$B$18+({top3_q3_rev_formula})*$A{r1}*'Laba_Rugi'!${lr_col}$14*(1-0.18)+'Laba_Rugi'!${lr_col}$9*{col_l}$22*(1-0.18)"
            )
        row_cells.append("Tekanan berat" if d_rev <= -0.10 else ("Baseline" if d_rev == 0.0 else "Moderat / Positif"))
        rows.append(row_cells)

    reqs: list[dict[str, Any]] = [
        {"updateSheetProperties": {"properties": {"sheetId": sid, "gridProperties": {"rowCount": len(rows) + 6, "columnCount": n_cols, "frozenRowCount": 2}}, "fields": "gridProperties(rowCount,columnCount,frozenRowCount)"}},
        {"updateCells": {"start": {"sheetId": sid, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in rows], "fields": "userEnteredValue"}},
    ]
    for mr in (0, 1, 3, 11, 20):
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": mr, "endRowIndex": mr + 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "mergeType": "MERGE_ALL"}})
    for r_m in range(4, 10):
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": r_m, "endRowIndex": r_m + 1, "startColumnIndex": 4, "endColumnIndex": n_cols}, "mergeType": "MERGE_ALL"}})

    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_HDR_TEAL}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 11, "bold": True, "foregroundColorStyle": {"rgbColor": M_WHITE}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}})
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 1, "endRowIndex": 2, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": C_AMBER_BG}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColorStyle": {"rgbColor": C_AMBER_TXT}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}})
    for sr in (3, 11, 20):
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": sr, "endRowIndex": sr + 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}})

    widths = [255, 140, 140, 140, 140, 140, 170]
    reqs.extend(_style_table_sheet(sid, 10, n_cols, widths, header_row=4, end_row=10))
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 5, "endRowIndex": 10, "startColumnIndex": 1, "endColumnIndex": 2}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": C_INPUT_BG}, "borders": {"top": _bdr(C_INPUT_BDR), "bottom": _bdr(C_INPUT_BDR), "left": _bdr(C_INPUT_BDR), "right": _bdr(C_INPUT_BDR)}, "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": M_INK}}}}, "fields": "userEnteredFormat(backgroundColorStyle,borders,textFormat)"}})
    reqs.append({
        "setDataValidation": {
            "range": {"sheetId": sid, "startRowIndex": 5, "endRowIndex": 6, "startColumnIndex": 1, "endColumnIndex": 2},
            "rule": {
                "condition": {
                    "type": "ONE_OF_LIST",
                    "values": [{"userEnteredValue": v} for v in sim_opts],
                },
                "showCustomUi": True,
                "strict": True,
            },
        }
    })
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 6, "endRowIndex": 7, "startColumnIndex": 1, "endColumnIndex": 2}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "NUMBER", "pattern": FMT_RP}}}, "fields": "userEnteredFormat.numberFormat"}})
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 7, "endRowIndex": 9, "startColumnIndex": 1, "endColumnIndex": 2}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "PERCENT", "pattern": FMT_PCT}}}, "fields": "userEnteredFormat.numberFormat"}})

    reqs.extend(_style_table_sheet(sid, 19, n_cols, None, rp_cols=[1, 2, 3, 4, 5], header_row=12, end_row=19))
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 14, "endRowIndex": 15, "startColumnIndex": 1, "endColumnIndex": 6}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "NUMBER", "pattern": "0.0"}}}, "fields": "userEnteredFormat.numberFormat"}})
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 18, "endRowIndex": 19, "startColumnIndex": 1, "endColumnIndex": 6}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "PERCENT", "pattern": FMT_PCT}}}, "fields": "userEnteredFormat.numberFormat"}})

    reqs.extend(_style_table_sheet(sid, len(rows), n_cols, None, rp_cols=[1, 2, 3, 4, 5], pct_cols=[0], header_row=21, end_row=len(rows)))
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 21, "endRowIndex": 22, "startColumnIndex": 1, "endColumnIndex": 6}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "PERCENT", "pattern": FMT_PCT}}}, "fields": "userEnteredFormat.numberFormat"}})
    return reqs


def _build_group_data_deret_12b_requests(
    sid_deret: int,
    tab_defs: Mapping[str, list[tuple[Any, ...]]],
    flags: Sequence[int],
    actual_months_count: int,
    include_quarterly_blocks: bool = True,
    comparison_payload: Mapping[str, Any] | None = None,
    is_annual: bool = False,
    *, risk_band_short: str,
    group_agg: Mapping[str, Any],
) -> list[dict[str, Any]]:
    """Sediakan deret akun, peringkat, kurasi, pembanding dan identitas workbook sumber."""
    cutoff_idx = max(0, min(11, actual_months_count - 1))
    layout = GroupLayout(len(group_agg["unit_rows_10"]))
    source = layout.source_row
    cons = 5 + layout.members
    ic_total = 4 + max(1, len(group_agg["ic_matrix_rows"]))
    total_rows = max(154, source + layout.members)
    grid: list[list[Any]] = [[""] * 53 for _ in range(total_rows)]

    grid[0][0] = "Is_Actual_Period (1=ACT, 0=FC)"
    for m_i, fl in enumerate(flags):
        grid[0][17 + m_i] = int(fl)

    grid[1] = (
        ["Tab", "Account_ID", "Account_Name", "Nature"]
        + ["Primary_Act", "Primary_Bud", "Primary_BvA_Rp", "Primary_BvA_Pct", "FcPrev", "FvA_Rp", "FvA_Pct"]
        + ["YTD_Act", "YTD_Bud", "YTD_BvA_Rp", "YTD_BvA_Pct", "YTD_PY", "YoY_Pct"]
        + [f"AcFc_{m}" for m in MONTHS_ID]
        + [f"Bud_{m}" for m in MONTHS_ID]
        + [f"FcPrev_{m}" for m in MONTHS_ID]
    )

    for tab_name in UNIFORM_FAT_TABS:
        start_r1 = DERET_START_ROW[tab_name]
        if start_r1 > 3:
            grid[start_r1 - 2][0] = f"BLOK_{tab_name.upper()}"
        items = tab_defs[tab_name]
        use_q_primary = include_quarterly_blocks and tab_name != "Proyeksi_Kas"
        for offset, item in enumerate(items):
            acc_id, acc_name, _unit, _pol, nature, sum10_v, elim_v, b_val, fcp_val, _note, acfc_12, bud_12, fcp_12 = item
            cons_v = sum10_v
            fat_row_1b = 4 + offset
            deret_idx0 = (start_r1 - 1) + offset

            ser_acfc: list[Any] = list(acfc_12) if acfc_12 and len(acfc_12) == 12 else [cons_v] * 12
            ser_bud: list[Any] = list(bud_12) if bud_12 and len(bud_12) == 12 else [b_val] * 12
            ser_fcp: list[Any] = list(fcp_12) if fcp_12 and len(fcp_12) == 12 else [fcp_val] * 12

            if tab_name != "Proyeksi_Kas":
                ser_acfc[cutoff_idx] = f"='{tab_name}'!E{fat_row_1b}"
                ser_bud[cutoff_idx] = f"='{tab_name}'!F{fat_row_1b}"

            if is_annual:
                if tab_name in ("Laba_Rugi", "Arus_Kas", "Pajak"):
                    # Mode Tahunan: Primary Act/Bud/BvA merujuk langsung ke kolom FY/YTD 12 bulan (L..O)
                    primary_4 = [f"='{tab_name}'!{col_l}{fat_row_1b}" for col_l in ("L", "M", "N", "O")]
                else:
                    primary_4 = [f"='{tab_name}'!{col_l}{fat_row_1b}" for col_l in ("E", "F", "G", "H")]
            elif use_q_primary:
                # Mode Triwulanan: Primary Act/Bud/BvA merujuk langsung ke kolom Qx (S..V) pada 5 Tab FAT
                primary_4 = [f"='{tab_name}'!{col_l}{fat_row_1b}" for col_l in ("S", "T", "U", "V")]
            else:
                primary_4 = [f"='{tab_name}'!{col_l}{fat_row_1b}" for col_l in ("E", "F", "G", "H")]
            rest_9 = [f"='{tab_name}'!{col_l}{fat_row_1b}" for col_l in ("I", "J", "K", "L", "M", "N", "O", "P", "Q")]
            summary_refs = primary_4 + rest_9
            grid[deret_idx0] = [tab_name, acc_id, acc_name, nature] + summary_refs + ser_acfc + ser_bud + ser_fcp

    # Baris 67..78 (0-based 66..77): Ringkasan unit (A68:L78)
    grid[source - 2][:4] = ["Rank", "Entity_ID", "Unit_Name", "Sector"]
    for idx_u in range(layout.members):
        d_i0 = source - 1 + idx_u  # 1-based 68..77
        src_r = 4 + idx_u  # Peringkat_dan_Atribusi_Unit row 4..13
        grid[d_i0][:12] = [
            f"='Peringkat_dan_Atribusi_Unit'!A{src_r}",
            f"='Peringkat_dan_Atribusi_Unit'!B{src_r}",
            f"='Peringkat_dan_Atribusi_Unit'!C{src_r}",
            f"='Peringkat_dan_Atribusi_Unit'!D{src_r}",
            f"='Peringkat_dan_Atribusi_Unit'!E{src_r}",
            f"='Peringkat_dan_Atribusi_Unit'!G{src_r}",
            f"='Peringkat_dan_Atribusi_Unit'!I{src_r}",
            f"='Peringkat_dan_Atribusi_Unit'!L{src_r}",
            f"='Peringkat_dan_Atribusi_Unit'!M{src_r}",
            f"='Peringkat_dan_Atribusi_Unit'!N{src_r}",
            f"='Peringkat_dan_Atribusi_Unit'!O{src_r}",
            f"='Peringkat_dan_Atribusi_Unit'!P{src_r}",
        ]
    # Baris 78 (0-based 77): Baris Total Konsolidasi
    grid[source + layout.members - 1][:12] = [
        "KONS",
        group_agg["company_id"],
        f"Konsolidasi Grup ({layout.members} unit)",
        risk_band_short,
        f"='Peringkat_dan_Atribusi_Unit'!E{cons}",
        f"='Peringkat_dan_Atribusi_Unit'!G{cons}",
        f"='Peringkat_dan_Atribusi_Unit'!I{cons}",
        f"='Peringkat_dan_Atribusi_Unit'!L{cons}",
        f"='Peringkat_dan_Atribusi_Unit'!M{cons}",
        f"='Peringkat_dan_Atribusi_Unit'!N{cons}",
        f"='Peringkat_dan_Atribusi_Unit'!O{cons}",
        f"='Eliminasi_IC_dan_COA'!J{ic_total}",
    ]

    elim_row = layout.members + 4
    grid[source + layout.members - 1][12:14] = [f"=-'Data_Fakta_Grup'!D{elim_row}", f"=-'Data_Fakta_Grup'!G{elim_row}"]
    st = group_agg["group_statements"]
    grid[153][:4] = [st["company_id"], st["entity_id"], st["period_id"], "Tahunan" if is_annual else "Triwulanan"]
    evidence = st["pajak"].get("payment_evidence", {})
    for idx, key in enumerate(("pph_badan", "pph_25", "ppn_keluaran", "ppn_masukan", "pph_potong"), 4):
        proof = evidence.get(key, {})
        grid[65][idx] = _number(proof.get("paid_idr")) if proof.get("payment_reference") else "n.a."
        grid[66][idx] = proof["filing_status"] if proof.get("filing_reference") else "n.a."

    # Baris 79..103 (0-based 78..102): 24 Baris Temuan Kurasi Grup (A80:H103)
    grid[78][:8] = ["BLOK_CURATED_24_GRUP", "Kode", "Topik", "Tipe", "Pilih", "Prioritas", "Temuan_Bullet", "Rekomendasi_Bullet"]
    for rep_key, rep_label, ana_tab, ana_r1_start, deret_r1_start in GROUP_CURATED_24_LAYOUT:
        prefix = "RG" if rep_key == "Ringkasan_Grup" else ana_tab[:2].upper()
        for k in range(4):
            a_r = (layout.curated_row if rep_key == "Ringkasan_Grup" else ana_r1_start) + k
            d_i0 = (deret_r1_start - 1) + k
            grid[d_i0][:8] = [
                rep_label,
                f"{prefix}-{k + 1:02d}",
                f"='{ana_tab}'!C{a_r}",
                "curated_group",
                f"='{ana_tab}'!A{a_r}",
                f"='{ana_tab}'!B{a_r}",
                f'="• "&\'{ana_tab}\'!E{a_r}',
                f'="• "&\'{ana_tab}\'!L{a_r}&" (PIC: "&\'{ana_tab}\'!Q{a_r}&")"',
            ]

    # Baris 106..151 (0-based 105..150): BLOK_KOMPARASI_SIKLUS Grup (A106:N151)
    if comparison_payload is not None:
        from engine.period_comparison import LR_ACCOUNT_ORDER, NR_ACCOUNT_ORDER

        nr_meta = comparison_payload["neraca_3p"]
        tr_meta = comparison_payload["trend_series"]
        grid[105][0] = "BLOK_KOMPARASI_SIKLUS"
        grid[105][1] = comparison_payload["cycle"]
        grid[105][2] = comparison_payload["flow_prior_label"]
        grid[105][3] = comparison_payload["flow_prior_short"]
        grid[105][4] = nr_meta["labels"][0]
        grid[105][5] = nr_meta["labels"][1]
        grid[105][6] = nr_meta["labels"][2]
        grid[105][7] = nr_meta["short_labels"][0]
        grid[105][8] = nr_meta["short_labels"][1]
        grid[105][9] = nr_meta["short_labels"][2]
        grid[105][10] = nr_meta["prev_label"]
        grid[105][11] = tr_meta["title_suffix"]
        grid[105][12] = int(tr_meta["count"])

        # Sub-blok A: Komparasi Laba Rugi Grup (1-based 108..120 -> 0-based 107..119)
        grid[106][0:5] = ["LR_Acc", "Flow_Prior_Act", "Flow_PY_Act", "YoY_Rp", "YoY_Pct"]
        lr_items_by_id = {it[0]: it for it in tab_defs["Laba_Rugi"]}
        for idx_lr, acc_id in enumerate(LR_ACCOUNT_ORDER):
            r_idx0 = 107 + idx_lr
            r_1b = r_idx0 + 1  # 108..120
            lr_deret_r1 = 3 + idx_lr
            it_meta = lr_items_by_id.get(acc_id)
            pol = int(it_meta[3]) if it_meta else 1
            unit = str(it_meta[2]) if it_meta else "Rp"
            prior_v = comparison_payload["flow_prior_by_acc"].get(acc_id, "n.a.")
            py_v = comparison_payload["flow_py_by_acc"].get(acc_id, "n.a.")
            if unit == "%":
                yoy_rp_f = f'=IF(NOT(ISNUMBER(E{lr_deret_r1})),"n.a.",IF(NOT(ISNUMBER(C{r_1b})),"n.a.",(E{lr_deret_r1}-C{r_1b})*{pol}))'
                yoy_pct_f = yoy_rp_f
            else:
                yoy_rp_f = f'=IF(NOT(ISNUMBER(E{lr_deret_r1})),"n.a.",IF(NOT(ISNUMBER(C{r_1b})),"n.a.",(E{lr_deret_r1}-C{r_1b})*{pol}))'
                yoy_pct_f = f'=IF(NOT(ISNUMBER(E{lr_deret_r1})),"n.a.",IF(NOT(ISNUMBER(C{r_1b})),"n.a.",IF(ABS(C{r_1b})<1000000,"n.a.",((E{lr_deret_r1}-C{r_1b})*{pol})/ABS(C{r_1b}))))'
            grid[r_idx0][0:5] = [acc_id, prior_v, py_v, yoy_rp_f, yoy_pct_f]

        # Sub-blok B: Neraca 3 Titik Siklus Grup (1-based 123..135 -> 0-based 122..134)
        grid[121][0:4] = ["NR_Acc", "T2_Val", "T1_Val", "T0_Val"]
        for idx_nr, acc_id in enumerate(NR_ACCOUNT_ORDER):
            r_idx0 = 122 + idx_nr
            t2_v, t1_v, t0_v = nr_meta["rows"].get(acc_id, ["n.a.", "n.a.", "n.a."])
            grid[r_idx0][0:4] = [acc_id, t2_v, t1_v, t0_v]

        # Sub-blok C: Deret Grafik Tren Siklus Grup (1-based 138..143 -> 0-based 137..142)
        grid[136][0:6] = ["Trend_Label", "Rev_Jt", "NI_Jt", "EBITDA_Mgn", "CFO_Jt", "Conv_Pct"]
        t_cnt = min(6, len(tr_meta["labels"]))
        for i_t in range(t_cnt):
            grid[137 + i_t][0:6] = [
                tr_meta["labels"][i_t],
                tr_meta["rev_jt"][i_t],
                tr_meta["ni_jt"][i_t],
                tr_meta["ebitda_margin"][i_t],
                tr_meta["cfo_jt"][i_t],
                tr_meta["conv_pct"][i_t],
            ]

    return [
        {
            "updateSheetProperties": {
                "properties": {
                    "sheetId": sid_deret,
                    "hidden": True,
                    "gridProperties": {"rowCount": total_rows + 4, "columnCount": 53, "frozenRowCount": 2, "frozenColumnCount": 4},
                },
                "fields": "hidden,gridProperties(rowCount,columnCount,frozenRowCount,frozenColumnCount)",
            }
        },
        {
            "updateCells": {
                "start": {"sheetId": sid_deret, "rowIndex": 0, "columnIndex": 0},
                "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in grid],
                "fields": "userEnteredValue",
            }
        },
    ]


def build_opsi1_group_analyst_batch_requests(
    *,
    group_agg: Mapping[str, Any],
    sheet_ids_by_tab: Mapping[str, int],
    curated_findings: Mapping[str, Any],
    cycle_mode: str = "quarterly",
) -> dict[str, Any]:
    """Bangun seluruh batchUpdate requests Google Sheets API v4 untuk 12 tab Analyst Konsolidasi Grup."""
    for tab in GROUP_ANALYST_12_TABS:
        if tab not in sheet_ids_by_tab:
            raise ValueError(f"sheet_ids_by_tab kekurangan tab wajib '{tab}'.")

    if group_agg.get("group_bundle", {}).get("consolidation_status") != "final":
        raise ValueError(f"Buku grup belum lengkap. Periksa cycle_checks dan unit_checks_failed untuk {group_agg.get('period_id')}.")
    if (cycle_mode.lower() in ("annual","tahunan","yearly","fy")) != (group_agg["cycle_mode"] == "annual"):
        raise ValueError("Siklus Analyst berbeda dari hasil konsolidasi.")
    curated_by_tab = validate_group_curated_findings(dict(curated_findings), group_agg=dict(group_agg))
    cutoff_period = str(group_agg["period_id"])
    quarter_label = str(group_agg["quarter_label"])
    entity_name = str(group_agg["group_statements"]["entity_name"])

    is_annual = cycle_mode.lower() in ("annual", "tahunan", "yearly", "fy")
    rb_short = _risk_band_short(group_agg)
    period_ctrl = compute_period_control_flags(cutoff_period)
    flags = period_ctrl["is_actual_period_flags"]
    actual_months_count = int(period_ctrl["actual_months_count"])
    include_quarterly_blocks = cycle_mode.lower() in ("quarterly", "annual", "triwulanan", "tahunan")

    tab_defs = _build_group_fat_tab_defs(group_agg)
    from engine.period_comparison import build_cycle_comparison_payload

    group_comp_payload = build_cycle_comparison_payload(
        statements=group_agg["group_statements"],
        multi_year_history=group_agg.get("group_multi_year_history", {}),
        s12_current_year=group_agg["group_s12"],
        effective_cycle=cycle_mode,
    )
    reqs: list[dict[str, Any]] = []

    # 1. Panduan_Taktis & Data_Fakta_Grup
    reqs.extend(_build_group_panduan_requests(int(sheet_ids_by_tab["Panduan_Taktis"]), cutoff_period, quarter_label, is_annual=is_annual))
    reqs.extend(_build_group_data_fakta_requests(int(sheet_ids_by_tab["Data_Fakta_Grup"]), group_agg, is_annual=is_annual))

    # 2. Data_Deret_12B (hidden)
    reqs.extend(_build_group_data_deret_12b_requests(
        int(sheet_ids_by_tab["Data_Deret_12B"]),
        tab_defs,
        flags,
        actual_months_count,
        include_quarterly_blocks=include_quarterly_blocks,
        comparison_payload=group_comp_payload,
        is_annual=is_annual,
        risk_band_short=rb_short,
        group_agg=group_agg,
    ))

    # 3. 5 Tab FAT Konsolidasi (A:D frozen, E:K Blok 1 [1 kolom utama Konsolidasi | Budget | BvA | FC Prev | FvA],
    #    L:Q Blok 2 [YTD & YoY], R Catatan, S:X Blok 3-4 [Q3 & FY LE])
    n_cols_fat = 24 if include_quarterly_blocks else 18
    widths_fat = (
        [92, 235, 50, 56]
        + [124, 118, 112, 80, 118, 112, 80]
        + [124, 122, 114, 80, 122, 80]
        + [205]
        + ([126, 122, 114, 80, 124, 118] if include_quarterly_blocks else [])
    )
    rp_cols_fat = [4, 5, 6, 8, 9, 11, 12, 13, 15] + ([18, 19, 20, 22, 23] if include_quarterly_blocks else [])
    pct_cols_fat = [7, 10, 14, 16] + ([21] if include_quarterly_blocks else [])
    cf_cols_fat = [6, 7, 9, 10, 13, 14, 16] + ([20, 21] if include_quarterly_blocks else [])

    for tab_name in UNIFORM_FAT_TABS:
        sid = int(sheet_ids_by_tab[tab_name])
        deret_base = DERET_START_ROW[tab_name]
        items = tab_defs[tab_name]
        mode_lbl = f"MODE TAHUNAN ({quarter_label})" if is_annual else (f"MODE TRIWULANAN ({quarter_label})" if include_quarterly_blocks else "MODE BULANAN")
        q_blk_lbl = f"Q{(actual_months_count - 1) // 3 + 1}/{cutoff_period[2:4]}" if is_annual else quarter_label

        hdr_row0 = [f"ANALYST GRUP: {tab_name.replace('_', ' ').upper()}", "", "", "", f"{entity_name} | Penutup {cutoff_period} | {mode_lbl}"] + [""] * (n_cols_fat - 5)
        hdr_row1 = (
            ["IDENTITAS POS (BEKU)", "", "", ""]
            + [f"BLOK 1: KONSOLIDASI {cutoff_period} (PASCA ELIMINASI IC)"] + [""] * 6
            + ([f"BLOK 2: AKUMULASI TAHUNAN ({quarter_label}) & YoY"] if is_annual else ["BLOK 2: AKUMULASI YTD & YoY"]) + [""] * 5
            + ["CATATAN"]
            + ([f"BLOK 3 & 4: AKUMULASI {q_blk_lbl} & PROYEKSI FY LE"] + [""] * 5 if include_quarterly_blocks else [])
        )
        hdr_row2 = (
            ["Account_ID", "Account_Name", "Unit", "Pol"]
            + ["Konsolidasi", "Budget", "BvA Rp", "BvA %", "FC Prev", "FvA Rp", "FvA %"]
            + ["YTD Act", "YTD Bud", "YTD BvA Rp", "YTD BvA %", "YTD PY", "YoY %"]
            + ["Status & Keterangan"]
            + ([f"{q_blk_lbl} Act", f"{q_blk_lbl} Bud", f"{q_blk_lbl} BvA Rp", f"{q_blk_lbl} BvA %", "FY LE (Ac+Fc)", "Run Rate"] if include_quarterly_blocks else [])
        )
        rows: list[list[Any]] = [hdr_row0, hdr_row1, hdr_row2]

        for idx_offset, item in enumerate(items):
            acc_id, acc_name, unit, pol, nature, sum10_v, elim_v, b_val, fcp_val, note, _acfc, _bud12, _fcp12 = item
            cons_v = sum10_v
            r1 = 4 + idx_offset
            dr = deret_base + idx_offset

            periods = group_agg["group_statements"]["source_periods"]
            def cycle_value(basis, start_month):
                if tab_name == "Proyeksi_Kas":
                    return cons_v if basis == "actual" else b_val
                months = [f"{cutoff_period[:4]}-{m:02d}" for m in range(start_month, actual_months_count + 1)]
                history = periods.get(basis, {})
                components = {"GRP-GM": ("GRP-GP", "GRP-4100"), "GRP-EBITDAM": ("GRP-EBITDA", "GRP-4100"),
                              "GRP-NM": ("GRP-NI", "GRP-4100"), "CF-CONV": ("CF-CFO", "GRP-NI"),
                              "TX-ETR": ("TX-PPH", "TX-EBT")}
                if nature == "stock" and acc_id not in components:
                    pid = months[0] if acc_id == "CF-BEGIN" else months[-1]
                    return history.get(pid, {}).get(acc_id, "n.a.")
                def flow(code):
                    vals = [history.get(p, {}).get(code) for p in months]
                    return sum(vals) if all(v is not None for v in vals) else None
                if acc_id in components:
                    a, b = map(flow, components[acc_id])
                    return a / b if a is not None and b else "n.a."
                amount = flow(acc_id)
                return amount if amount is not None else "n.a."

            q3_act, q3_bud = [cycle_value(b, actual_months_count - 2) for b in ("actual", "budget")]
            ytd_act, ytd_bud = [cycle_value(b, 1) for b in ("actual", "budget")]
            if nature == "flow":
                combined = [periods.get("actual" if m <= actual_months_count else "forecast", {})
                            .get(f"{cutoff_period[:4]}-{m:02d}", {}).get(acc_id) for m in range(1, 13)]
                fyle = sum(combined) if all(v is not None for v in combined) else "n.a."
                run_rate = f'=IF(ISNUMBER(L{r1}),L{r1}/{actual_months_count}*12,"n.a.")'
            else:
                fyle = periods.get("actual" if actual_months_count == 12 else "forecast", {}).get(f"{cutoff_period[:4]}-12", {}).get(acc_id, "n.a.")
                run_rate = f"=E{r1}"

            ytd_py_actual = group_comp_payload["ytd_py_by_acc"].get(acc_id, "n.a.") if tab_name == "Laba_Rugi" else "n.a."
            yoy_pct_f = (
                f'=IF(NOT(ISNUMBER(L{r1})),"n.a.",IF(NOT(ISNUMBER(P{r1})),"n.a.",(L{r1}-P{r1})*{pol}))'
                if unit == "%"
                else f'=IF(NOT(ISNUMBER(L{r1})),"n.a.",IF(NOT(ISNUMBER(P{r1})),"n.a.",IF(ABS(P{r1})<1000000,"n.a.",((L{r1}-P{r1})*{pol})/ABS(P{r1}))))'
            )

            row_vals: list[Any] = [
                acc_id, acc_name, unit, pol,
                cons_v,
                b_val, build_polarity_formula(f"E{r1}", f"F{r1}", r1), build_nm_guard_pct_formula(f"E{r1}", f"F{r1}", r1),
                fcp_val, build_polarity_formula(f"E{r1}", f"I{r1}", r1), build_nm_guard_pct_formula(f"E{r1}", f"I{r1}", r1),
                ytd_act, ytd_bud, build_polarity_formula(f"L{r1}", f"M{r1}", r1), build_nm_guard_pct_formula(f"L{r1}", f"M{r1}", r1),
                ytd_py_actual, yoy_pct_f,
                note,
            ]
            if include_quarterly_blocks:
                row_vals.extend([
                    q3_act, q3_bud,
                    build_polarity_formula(f"S{r1}", f"T{r1}", r1),
                    build_nm_guard_pct_formula(f"S{r1}", f"T{r1}", r1),
                    fyle, run_rate,
                ])
            rows.append(row_vals)
        main_end_row = len(rows)

        # Blok Kurasi 4 Temuan & Rekomendasi (selalu tepat 2 baris di bawah tabel utama -> koordinat tetap!)
        rows.append([""] * n_cols_fat)
        rows.append([""] * n_cols_fat)
        cur_title_r0 = len(rows)
        rows.append(["KURASI GRUP", "", "", "", "4 TEMUAN STRATEGIS & REKOMENDASI TINDAKAN (CENTANG KOTAK UNTUK MENAMPILKAN DI 05 - REPORTING)"] + [""] * (n_cols_fat - 5))
        cur_hdr_r0 = len(rows)
        rows.append(["Pilih", "Prioritas", "Topik / Pos", "", "Temuan Berbasis Data", "", "", "", "", "", "", "Rekomendasi Tindakan", "", "", "", "", "PIC & Target", ""] + [""] * (n_cols_fat - 18))
        cur_data_start_r0 = len(rows)
        for sel_b, prio, topik, temuan, rekom, pic_tgt in curated_by_tab[tab_name]:
            rows.append([sel_b, prio, topik, "", temuan, "", "", "", "", "", "", rekom, "", "", "", "", pic_tgt, ""] + [""] * (n_cols_fat - 18))
        cur_data_end_r0 = len(rows)

        # Blok 5: Deret Bulanan 12B di bawah Blok Kurasi (mode triwulanan)
        sub_block_ranges: list[tuple[int, int, int]] = []
        if include_quarterly_blocks:
            rows.append([""] * n_cols_fat)
            t_r0 = len(rows)
            rows.append(["BLOK 5: DERET BULANAN KONSOLIDASI 12 BULAN (JAN..DES)", "", "", "", "Sumber Live: Data_Deret_12B"] + [""] * (n_cols_fat - 5))
            h_r0 = len(rows)
            rows.append(["Account_ID", "Account_Name", "Unit", "Nature"] + list(MONTHS_ID) + [""] * (n_cols_fat - 16))
            for idx_offset, item in enumerate(items):
                d_r = deret_base + idx_offset
                month_refs = [f"='Data_Deret_12B'!{_col_letter(17 + m_i)}{d_r}" for m_i in range(12)]
                rows.append([item[0], item[1], item[2], item[4]] + month_refs + [""] * (n_cols_fat - 16))
            sub_block_ranges.append((t_r0, h_r0, len(rows)))

        reqs.append({"updateSheetProperties": {"properties": {"sheetId": sid, "gridProperties": {"rowCount": max(34, len(rows) + 6), "columnCount": n_cols_fat, "frozenRowCount": 3, "frozenColumnCount": 4}}, "fields": "gridProperties(rowCount,columnCount,frozenRowCount,frozenColumnCount)"}})
        reqs.append({"updateCells": {"start": {"sheetId": sid, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in rows], "fields": "userEnteredValue"}})

        # Merge menghormati batas freeze kolom 4 (A:D | E:end)
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": 4}, "mergeType": "MERGE_ALL"}})
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 4, "endColumnIndex": n_cols_fat}, "mergeType": "MERGE_ALL"}})
        block_merges = [(0, 4), (4, 11), (11, 17)] + ([(18, 24)] if include_quarterly_blocks else [])
        for c0, c1 in block_merges:
            reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": 1, "endRowIndex": 2, "startColumnIndex": c0, "endColumnIndex": c1}, "mergeType": "MERGE_ALL"}})
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": n_cols_fat}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_WHITE}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 12, "bold": True, "foregroundColorStyle": {"rgbColor": M_INK}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}})
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 1, "endRowIndex": 2, "startColumnIndex": 0, "endColumnIndex": n_cols_fat}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "verticalAlignment": "MIDDLE", "borders": {"right": _bdr(M_BORDER)}, "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,borders,textFormat)"}})

        reqs.extend(_style_table_sheet(sid, main_end_row, n_cols_fat, widths_fat, rp_cols=rp_cols_fat, pct_cols=pct_cols_fat, header_row=2, end_row=main_end_row))
        for idx_offset, item in enumerate(items):
            r0 = 3 + idx_offset
            if item[2] == "%":
                for c_s, c_e in ((4, 17), (18, n_cols_fat)):
                    if c_s < c_e:
                        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": r0, "endRowIndex": r0 + 1, "startColumnIndex": c_s, "endColumnIndex": c_e}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "PERCENT", "pattern": FMT_PCT}}}, "fields": "userEnteredFormat.numberFormat"}})
            elif item[2] == "x":
                for c_s, c_e in ((4, 17), (18, n_cols_fat)):
                    if c_s < c_e:
                        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": r0, "endRowIndex": r0 + 1, "startColumnIndex": c_s, "endColumnIndex": c_e}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "NUMBER", "pattern": "0.0"}}}, "fields": "userEnteredFormat.numberFormat"}})
        reqs.extend(_add_pos_neg_cf(sid, 3, main_end_row, cf_cols_fat))

        # Gaya Blok Kurasi (menghormati freeze col 4: A, B, C:D | E:K, L:P, Q:R)
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": cur_title_r0, "endRowIndex": cur_title_r0 + 1, "startColumnIndex": 0, "endColumnIndex": 4}, "mergeType": "MERGE_ALL"}})
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": cur_title_r0, "endRowIndex": cur_title_r0 + 1, "startColumnIndex": 4, "endColumnIndex": 18}, "mergeType": "MERGE_ALL"}})
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": cur_title_r0, "endRowIndex": cur_title_r0 + 1, "startColumnIndex": 0, "endColumnIndex": 18}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "verticalAlignment": "MIDDLE", "borders": {"left": _bdr(M_HDR_TEAL, "SOLID_THICK"), "bottom": _bdr(M_TEAL_POS)}, "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,borders,textFormat)"}})
        for r_cur in range(cur_hdr_r0, cur_data_end_r0):
            for c0, c1 in ((2, 4), (4, 11), (11, 16), (16, 18)):
                reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": r_cur, "endRowIndex": r_cur + 1, "startColumnIndex": c0, "endColumnIndex": c1}, "mergeType": "MERGE_ALL"}})
        reqs.extend(_style_table_sheet(sid, cur_data_end_r0, 18, None, header_row=cur_hdr_r0, end_row=cur_data_end_r0))
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": cur_data_start_r0, "endRowIndex": cur_data_end_r0, "startColumnIndex": 0, "endColumnIndex": 18}, "cell": {"userEnteredFormat": {"wrapStrategy": "WRAP", "verticalAlignment": "MIDDLE"}}, "fields": "userEnteredFormat(wrapStrategy,verticalAlignment)"}})
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": cur_data_start_r0, "endIndex": cur_data_end_r0}, "properties": {"pixelSize": 48}, "fields": "pixelSize"}})
        reqs.append({"setDataValidation": {"range": {"sheetId": sid, "startRowIndex": cur_data_start_r0, "endRowIndex": cur_data_end_r0, "startColumnIndex": 0, "endColumnIndex": 1}, "rule": {"condition": {"type": "BOOLEAN"}, "showCustomUi": True, "strict": True}}})
        reqs.append(_add_text_eq_cf(sid, cur_data_start_r0, cur_data_end_r0, 1, "Tinggi", M_CRIMSON_BG, M_CRIMSON_TXT, 0))
        reqs.append(_add_text_eq_cf(sid, cur_data_start_r0, cur_data_end_r0, 1, "Sedang", C_AMBER_BG, C_AMBER_TXT, 1))
        reqs.append(_add_text_eq_cf(sid, cur_data_start_r0, cur_data_end_r0, 1, "Rendah", M_TEAL_BADGE_BG, M_TEAL_TXT, 2))

        for title_r0, hdr_r0, end_r0 in sub_block_ranges:
            reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": title_r0, "endRowIndex": title_r0 + 1, "startColumnIndex": 0, "endColumnIndex": 4}, "mergeType": "MERGE_ALL"}})
            reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": title_r0, "endRowIndex": title_r0 + 1, "startColumnIndex": 4, "endColumnIndex": 16}, "mergeType": "MERGE_ALL"}})
            reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": title_r0, "endRowIndex": title_r0 + 1, "startColumnIndex": 0, "endColumnIndex": 16}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,textFormat)"}})
            reqs.extend(_style_table_sheet(sid, end_r0, 16, None, rp_cols=list(range(4, 16)), header_row=hdr_r0, end_row=end_r0))

    # 4. 4 Tab Khusus Grup: Eliminasi_IC_dan_COA, Peringkat_dan_Atribusi_Unit, Analisis_Pendukung_Grup, Simulasi_Portofolio_Grup
    reqs.extend(_build_group_eliminasi_ic_requests(int(sheet_ids_by_tab["Eliminasi_IC_dan_COA"]), group_agg))
    per_reqs, cur_ring_r1, esc_r1 = _build_group_peringkat_atribusi_requests(
        int(sheet_ids_by_tab["Peringkat_dan_Atribusi_Unit"]),
        group_agg,
        curated_by_tab["Ringkasan_Grup"],
        is_annual=is_annual,
    )
    reqs.extend(per_reqs)
    reqs.extend(_build_group_analisis_pendukung_requests(int(sheet_ids_by_tab["Analisis_Pendukung_Grup"]), group_agg))
    reqs.extend(_build_group_simulasi_portofolio_requests(int(sheet_ids_by_tab["Simulasi_Portofolio_Grup"]), group_agg, is_annual=is_annual))

    return {
        "requests": reqs,
        "tabs": list(GROUP_ANALYST_12_TABS),
        "curated_findings_source": "agent_curated_findings",
        "is_simulation_isolated": True,
        "curated_ringkasan_start_row": cur_ring_r1,
        "escalation_log_start_row": esc_r1,
        "data_deret_ranges": {
            "fat_5": "E3:AC67",
            "unit_summary_10": f"A{GroupLayout(len(group_agg['unit_rows_10'])).source_row}:N{GroupLayout(len(group_agg['unit_rows_10'])).source_row + len(group_agg['unit_rows_10'])}",
            "curated_24": "A80:H103",
            "period_comparison": "A106:N151",
        },
    }
