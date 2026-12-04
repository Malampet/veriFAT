"""Pembangun Google Sheets API v4 Opsi 1 (Hibrida Dua Lapis Tiga Lensa) untuk 04 - Analyst.

Struktur ringkas 11 sheet per unit bisnis:
- Panduan_Taktis (indeks 0): panduan taktis cara baca, peta sheet, dan kamus singkatan.
- Data_Fakta_Terpadu (indeks 1): tabel fakta baku terstruktur.
- 5 Tab Utama FAT (Laba_Rugi, Neraca, Arus_Kas, Proyeksi_Kas, Pajak):
  * Mode Bulanan: ringkas 18 kolom (A:R) dengan FvA Rp & FvA % berwarna otomatis.
  * Mode Kuartalan / Tahunan: menambahkan Blok 3 & 4 di kanan serta Blok 5 & 6 di bawah tabel utama.
- Analisis_Pendukung: gabungan vertikal 4 blok identik (Modal_Kerja, Belanja_Modal, Hist_Trend, Stat_Proj_FVA).
- Skenario_dan_Target: gabungan vertikal 2 blok identik (Target_Mat di atas, Scenario_RO di bawah) dengan deskripsi jelas.
- Simulasi_WhatIf (Opsi 3): kalkulator 1 skenario per periode pilihan + matriks sensitivitas 5x5 Harga vs Volume.
- Data_Deret_12B (tersembunyi): jembatan permanen 100% rumus live ke 05 - Reporting dan rumus YTD.
"""

from __future__ import annotations

import json
import sys
from decimal import Decimal
from pathlib import Path
from typing import Any, Mapping, Sequence

VERIFAT_ROOT = Path(__file__).resolve().parent.parent
if str(VERIFAT_ROOT) not in sys.path:
    sys.path.insert(0, str(VERIFAT_ROOT))

from auditor.analytics_auditor import (  # noqa: E402
    check_indonesian_prose_hygiene,
    validate_curated_findings,
)
from engine import to_decimal  # noqa: E402
from engine.fpa_analytics_engine import compute_period_control_flags
from engine.opsi1_reporting_builder import (  # noqa: E402
    FMT_JT,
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
    M_ZEBRA,
    _bdr,
    _col_letter,
    _uev,
)

C_AMBER_BG = {"red": 254 / 255, "green": 243 / 255, "blue": 199 / 255}
C_AMBER_TXT = {"red": 146 / 255, "green": 64 / 255, "blue": 14 / 255}
C_AMBER_BDR = {"red": 217 / 255, "green": 119 / 255, "blue": 6 / 255}

OPSI1_ANALYST_12_TABS: tuple[str, ...] = (
    "Data_Fakta_Terpadu",
    "Laba_Rugi",
    "Neraca",
    "Arus_Kas",
    "Proyeksi_Kas",
    "Pajak",
    "Modal_Kerja",
    "Belanja_Modal",
    "Hist_Trend",
    "Stat_Proj_FVA",
    "Scenario_RO",
    "Target_Mat",
)

OPSI1_ANALYST_CORE_TABS: tuple[str, ...] = (
    "Data_Fakta_Terpadu",
    "Laba_Rugi",
    "Neraca",
    "Arus_Kas",
    "Proyeksi_Kas",
    "Pajak",
    "Analisis_Pendukung",
    "Skenario_dan_Target",
    "Simulasi_WhatIf",
)

OPSI1_ANALYST_ALL_TABS: tuple[str, ...] = (
    ("Panduan_Taktis",) + OPSI1_ANALYST_CORE_TABS + ("Data_Deret_12B",)
)

UNIFORM_FAT_TABS: tuple[str, ...] = (
    "Laba_Rugi",
    "Neraca",
    "Arus_Kas",
    "Proyeksi_Kas",
    "Pajak",
)

# Baris awal (1-based) tetap pada tab tersembunyi Data_Deret_12B (baris 3..65 terikat live ke 05 - Reporting)
DERET_START_ROW: dict[str, int] = {
    "Laba_Rugi": 3,
    "Arus_Kas": 18,
    "Proyeksi_Kas": 33,
    "Neraca": 44,
    "Pajak": 59,
    "Modal_Kerja": 68,
    "Belanja_Modal": 73,
}

# Posisi baris 1-based data pada sheet Analisis_Pendukung untuk Modal_Kerja dan Belanja_Modal
ANALISIS_PENDUKUNG_ROW_MAP: dict[str, int] = {
    "Modal_Kerja": 4,     # Baris 4..6 (0-based 3..5)
    "Belanja_Modal": 12,  # Baris 12..13 (0-based 11..12)
}

# Posisi baris 1-based 4 kandidat Temuan & Rekomendasi ber-checkbox di bawah 5 tab utama FAT
# (tetap konstan di siklus Bulanan, Kuartalan, maupun Tahunan karena Blok 5 & 6 berada di bawahnya)
CURATED_FINDINGS_LAYOUT: tuple[tuple[str, str, int, int], ...] = (
    # (reporting_tab_label, analyst_tab_name, analyst_first_row_1b, deret_first_row_1b)
    ("Laba Rugi", "Laba_Rugi", 21, 78),
    ("Arus Kas", "Arus_Kas", 21, 82),
    ("Proyeksi Kas", "Proyeksi_Kas", 17, 86),
    ("Neraca", "Neraca", 21, 90),
    ("Pajak", "Pajak", 15, 94),
)

MONTHS_ID: tuple[str, ...] = ("Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des")


def build_polarity_formula(act_cell: str, base_cell: str, row_num: int) -> str:
    """Rumus varians nominal terkalibrasi polaritas (+ selalu Favorable)."""
    return f'=IF(OR(NOT(ISNUMBER({act_cell})),NOT(ISNUMBER({base_cell}))),"n.a.",({act_cell}-{base_cell})*$D{row_num})' 


def build_nm_guard_pct_formula(act_cell: str, base_cell: str, row_num: int) -> str:
    """Rumus varians % bercabang menurut Unit ($C{row}) agar rasio %/x bebas bug N/M dan aman saat 'n.a.'."""
    return (
        f'=IF(OR(NOT(ISNUMBER({act_cell})),NOT(ISNUMBER({base_cell}))),"n.a.",'
        f'IF(OR($C{row_num}="%",$C{row_num}="x"),'
        f'IF(ABS({base_cell})<0.000001,"N/M",({act_cell}-{base_cell})*$D{row_num}),'
        f'IF(ABS({base_cell})<1000000,"N/M",( ({act_cell}-{base_cell})*$D{row_num} )/ABS({base_cell}))))'
    )


def _window_formula(start, end, row, count, stock=False, ytd=False):
    prefix = "'Data_Deret_12B'!"
    first, last = f"{prefix}{start}{row}", f"{end}{row}"
    if ytd:
        count = f"SUM({prefix}$R$1:$AC$1)"
        last = f"INDEX({first}:{last},1,{count})"
    if stock:
        final = last if ytd else prefix + last
        return f'=IF(ISNUMBER({final}),{final},"n.a.")'
    cells = f"{first}:{last}"
    return f'=IF(COUNT({cells})={count},SUM({cells}),"n.a.")'


def build_ytd_fyle_formulas(row_num: int, account_nature: str) -> tuple[str,str]:
    stock = account_nature == "stock"
    return (_window_formula("R","AC",row_num,12,stock,True),
            _window_formula("R","AC",row_num,12,stock))


def _build_deret_summary_formulas(deret_row, account_nature, tab_name):
    stock = account_nature == "stock"
    if tab_name == "Proyeksi_Kas":
        actual,budget,forecast = (_window_formula(a,b,deret_row,6,stock)
                                  for a,b in (("R","W"),("AD","AI"),("AP","AU")))
        return actual,budget,actual,budget,forecast
    actual,fy_actual = build_ytd_fyle_formulas(deret_row,account_nature)
    return (actual,_window_formula("AD","AO",deret_row,12,stock,True),fy_actual,
            _window_formula("AD","AO",deret_row,12,stock),_window_formula("AP","BA",deret_row,12,stock))


def _add_pos_neg_cf(sid: int, r0: int, r1: int, col_indices: Sequence[int]) -> list[dict[str, Any]]:
    reqs: list[dict[str, Any]] = []
    for vc in col_indices:
        v_range = {"sheetId": sid, "startRowIndex": r0, "endRowIndex": r1, "startColumnIndex": vc, "endColumnIndex": vc + 1}
        reqs.append({
            "addConditionalFormatRule": {
                "rule": {
                    "ranges": [v_range],
                    "booleanRule": {
                        "condition": {"type": "NUMBER_GREATER", "values": [{"userEnteredValue": "0"}]},
                        "format": {"backgroundColorStyle": {"rgbColor": M_TEAL_BADGE_BG}, "textFormat": {"bold": True, "foregroundColorStyle": {"rgbColor": M_TEAL_TXT}}},
                    },
                },
                "index": 0,
            }
        })
        reqs.append({
            "addConditionalFormatRule": {
                "rule": {
                    "ranges": [v_range],
                    "booleanRule": {
                        "condition": {"type": "NUMBER_LESS", "values": [{"userEnteredValue": "0"}]},
                        "format": {"backgroundColorStyle": {"rgbColor": M_CRIMSON_BG}, "textFormat": {"bold": True, "foregroundColorStyle": {"rgbColor": M_CRIMSON_TXT}}},
                    },
                },
                "index": 1,
            }
        })
    return reqs


def _add_text_eq_cf(
    sid: int,
    r0: int,
    r1: int,
    c0: int,
    text_val: str,
    bg: dict[str, float],
    fg: dict[str, float],
    idx: int = 0,
) -> dict[str, Any]:
    return {
        "addConditionalFormatRule": {
            "rule": {
                "ranges": [{"sheetId": sid, "startRowIndex": r0, "endRowIndex": r1, "startColumnIndex": c0, "endColumnIndex": c0 + 1}],
                "booleanRule": {
                    "condition": {"type": "TEXT_EQ", "values": [{"userEnteredValue": text_val}]},
                    "format": {"backgroundColorStyle": {"rgbColor": bg}, "textFormat": {"bold": True, "foregroundColorStyle": {"rgbColor": fg}}},
                },
            },
            "index": idx,
        }
    }


def _style_table_sheet(
    sid: int,
    n_rows: int,
    n_cols: int,
    col_widths: Sequence[int] | None,
    rp_cols: Sequence[int] = (),
    pct_cols: Sequence[int] = (),
    header_row: int = 0,
    end_row: int | None = None,
) -> list[dict[str, Any]]:
    data_end = end_row if end_row is not None else n_rows
    reqs: list[dict[str, Any]] = [
        {
            "repeatCell": {
                "range": {"sheetId": sid, "startRowIndex": header_row, "endRowIndex": header_row + 1, "startColumnIndex": 0, "endColumnIndex": n_cols},
                "cell": {
                    "userEnteredFormat": {
                        "backgroundColorStyle": {"rgbColor": M_HDR_TEAL},
                        "horizontalAlignment": "LEFT",
                        "verticalAlignment": "MIDDLE",
                        "wrapStrategy": "WRAP",
                        "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColorStyle": {"rgbColor": M_WHITE}},
                    }
                },
                "fields": "userEnteredFormat(backgroundColorStyle,horizontalAlignment,verticalAlignment,wrapStrategy,textFormat)",
            }
        },
        {
            "repeatCell": {
                "range": {"sheetId": sid, "startRowIndex": header_row + 1, "endRowIndex": data_end, "startColumnIndex": 0, "endColumnIndex": n_cols},
                "cell": {
                    "userEnteredFormat": {
                        "backgroundColorStyle": {"rgbColor": M_WHITE},
                        "verticalAlignment": "MIDDLE",
                        "borders": {"bottom": _bdr(M_BORDER)},
                        "textFormat": {"fontFamily": "Arial", "fontSize": 9, "foregroundColorStyle": {"rgbColor": M_SLATE}},
                    }
                },
                "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,borders,textFormat)",
            }
        },
        {
            "updateDimensionProperties": {
                "range": {"sheetId": sid, "dimension": "ROWS", "startIndex": header_row, "endIndex": header_row + 1},
                "properties": {"pixelSize": 30},
                "fields": "pixelSize",
            }
        },
        {
            "updateDimensionProperties": {
                "range": {"sheetId": sid, "dimension": "ROWS", "startIndex": header_row + 1, "endIndex": data_end},
                "properties": {"pixelSize": 25},
                "fields": "pixelSize",
            }
        },
    ]
    for r_i in range(header_row + 1, data_end):
        if (r_i - header_row) % 2 == 0:
            reqs.append({
                "repeatCell": {
                    "range": {"sheetId": sid, "startRowIndex": r_i, "endRowIndex": r_i + 1, "startColumnIndex": 0, "endColumnIndex": n_cols},
                    "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_ZEBRA}}},
                    "fields": "userEnteredFormat.backgroundColorStyle",
                }
            })
    for c_idx in rp_cols:
        if c_idx >= n_cols:
            continue
        reqs.append({
            "repeatCell": {
                "range": {"sheetId": sid, "startRowIndex": header_row + 1, "endRowIndex": data_end, "startColumnIndex": c_idx, "endColumnIndex": c_idx + 1},
                "cell": {"userEnteredFormat": {"horizontalAlignment": "RIGHT", "numberFormat": {"type": "NUMBER", "pattern": FMT_RP}}},
                "fields": "userEnteredFormat(horizontalAlignment,numberFormat)",
            }
        })
    for c_idx in pct_cols:
        if c_idx >= n_cols:
            continue
        reqs.append({
            "repeatCell": {
                "range": {"sheetId": sid, "startRowIndex": header_row + 1, "endRowIndex": data_end, "startColumnIndex": c_idx, "endColumnIndex": c_idx + 1},
                "cell": {"userEnteredFormat": {"horizontalAlignment": "RIGHT", "numberFormat": {"type": "PERCENT", "pattern": FMT_PCT}}},
                "fields": "userEnteredFormat(horizontalAlignment,numberFormat)",
            }
        })
    if col_widths:
        for idx, px in enumerate(col_widths[:n_cols]):
            reqs.append({
                "updateDimensionProperties": {
                    "range": {"sheetId": sid, "dimension": "COLUMNS", "startIndex": idx, "endIndex": idx + 1},
                    "properties": {"pixelSize": int(px)},
                    "fields": "pixelSize",
                }
            })
    return reqs


def _style_analytical_banner_at(sid: int, start_row0: int, n_cols: int, desc_height_px: int = 30) -> list[dict[str, Any]]:
    return [
        {"mergeCells": {"range": {"sheetId": sid, "startRowIndex": start_row0, "endRowIndex": start_row0 + 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "mergeType": "MERGE_ALL"}},
        {"mergeCells": {"range": {"sheetId": sid, "startRowIndex": start_row0 + 1, "endRowIndex": start_row0 + 2, "startColumnIndex": 0, "endColumnIndex": n_cols}, "mergeType": "MERGE_ALL"}},
        {
            "repeatCell": {
                "range": {"sheetId": sid, "startRowIndex": start_row0, "endRowIndex": start_row0 + 1, "startColumnIndex": 0, "endColumnIndex": n_cols},
                "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_WHITE}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 12, "bold": True, "foregroundColorStyle": {"rgbColor": M_INK}}}},
                "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)",
            }
        },
        {
            "repeatCell": {
                "range": {"sheetId": sid, "startRowIndex": start_row0 + 1, "endRowIndex": start_row0 + 2, "startColumnIndex": 0, "endColumnIndex": n_cols},
                "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "verticalAlignment": "MIDDLE", "wrapStrategy": "WRAP", "borders": {"bottom": _bdr(M_TEAL_POS)}, "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}},
                "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,wrapStrategy,borders,textFormat)",
            }
        },
        {"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": start_row0, "endIndex": start_row0 + 1}, "properties": {"pixelSize": 32}, "fields": "pixelSize"}},
        {"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": start_row0 + 1, "endIndex": start_row0 + 2}, "properties": {"pixelSize": desc_height_px}, "fields": "pixelSize"}},
    ]


def _uniform_header_rows(
    tab_name: str,
    entity_name: str,
    cutoff_period: str,
    include_quarterly_blocks: bool,
    split_title_at_freeze: bool = True,
) -> list[list[Any]]:
    siklus_lbl = "KUARTALAN / TAHUNAN" if include_quarterly_blocks else "BULANAN"
    n_cols = 27 if include_quarterly_blocks else 18
    if split_title_at_freeze:
        row1 = [entity_name.upper(), "", "", "", f"ANALYST {tab_name.upper()} | CUTOFF {cutoff_period} | SIKLUS: {siklus_lbl}"] + [""] * (n_cols - 5)
    else:
        row1 = [f"{entity_name.upper()} | ANALYST {tab_name.upper()} | CUTOFF {cutoff_period} | SIKLUS: {siklus_lbl}"] + [""] * (n_cols - 1)
    row2 = (
        ["Identitas & Kontrol (A:D)", "", "", ""]
        + ["Blok 1: MTD (E:K)", "", "", "", "", "", ""]
        + ["Blok 2: YTD (L:Q)", "", "", "", "", ""]
        + ["Catatan (R)"]
    )
    row3 = (
        ["Account_ID", "Account_Name", "Unit", "Polarity"]
        + ["MTD Act", "MTD Bud", "BvA Rp", "BvA %", "MTD Fc Prev", "FvA Rp", "FvA %"]
        + ["YTD Act", "YTD Bud", "BvA Rp", "BvA %", "YTD PY", "YoY %"]
        + ["Catatan / R&O"]
    )
    if include_quarterly_blocks:
        row2 += ["Blok 3: FY LE & FoF (S:X)", "", "", "", "", ""] + ["Blok 4: Rolling 12M (Y:AA)", "", ""]
        row3 += ["FY LE (Ac+Fc)", "FY Bud", "FY BvA Rp", "FY BvA %", "FY Fc Prev", "FoF Rp"] + ["FC12 Cur", "FC12 Prior", "FC12 FoF %"]
    return [row1, row2, row3]


def _make_uniform_data_row(
    row_num: int,
    deret_row: int,
    tab_name: str,
    acc_id: str,
    acc_name: str,
    unit: str,
    polarity: int,
    nature: str,
    monthly_val: float,
    bud_val: float,
    fc_prev_val: float,
    note: str = "",
    acfc_12: Sequence[float] | None = None,
    fcp_12: Sequence[float] | None = None,
    include_quarterly_blocks: bool = False,
    actual_months_count: int = 11,
    ytd_py_val: float | str | None = None,
) -> list[Any]:
    ytd_act_f, ytd_bud_f, fy_le_f, fy_bud_f, fy_fcp_f = _build_deret_summary_formulas(deret_row, nature, tab_name)
    ser_acfc = list(acfc_12) if acfc_12 and len(acfc_12) == 12 else [monthly_val] * 12
    ser_fcp = list(fcp_12) if fcp_12 and len(fcp_12) == 12 else [fc_prev_val] * 12
    ytd_py: float | str = ytd_py_val if ytd_py_val is not None else "n.a."

    base_row: list[Any] = (
        [acc_id, acc_name, unit, polarity]
        + [
            monthly_val,
            bud_val,
            build_polarity_formula(f"E{row_num}", f"F{row_num}", row_num),
            build_nm_guard_pct_formula(f"E{row_num}", f"F{row_num}", row_num),
            fc_prev_val,
            build_polarity_formula(f"E{row_num}", f"I{row_num}", row_num),
            build_nm_guard_pct_formula(f"E{row_num}", f"I{row_num}", row_num),
        ]
        + [
            ytd_act_f,
            ytd_bud_f,
            build_polarity_formula(f"L{row_num}", f"M{row_num}", row_num),
            build_nm_guard_pct_formula(f"L{row_num}", f"M{row_num}", row_num),
            ytd_py,
            build_nm_guard_pct_formula(f"L{row_num}", f"P{row_num}", row_num),
        ]
        + [note]
    )
    if include_quarterly_blocks:
        fc12_cur = (sum(ser_acfc) if all(isinstance(v,(int,float)) for v in ser_acfc) else "n.a.") if nature == "flow" else ser_acfc[-1]
        fc12_prior = (sum(ser_fcp) if all(isinstance(v,(int,float)) for v in ser_fcp) else "n.a.") if nature == "flow" else ser_fcp[-1]
        base_row += [
            fy_le_f,
            fy_bud_f,
            build_polarity_formula(f"S{row_num}", f"T{row_num}", row_num),
            build_nm_guard_pct_formula(f"S{row_num}", f"T{row_num}", row_num),
            fy_fcp_f,
            build_polarity_formula(f"S{row_num}", f"W{row_num}", row_num),
            fc12_cur,
            fc12_prior,
            build_nm_guard_pct_formula(f"Y{row_num}", f"Z{row_num}", row_num),
        ]
    return base_row


METRICS_BY_TAB = {
    'Laba_Rugi': [
        ('GRP-4100', 'Pendapatan Usaha', 'Rp', 1, 'flow'),
        ('GRP-5100', 'HPP Eksternal', 'Rp', -1, 'flow'),
        ('GRP-5900', 'HPP Antar-Unit', 'Rp', -1, 'flow'),
        ('GRP-5000', 'Total Beban Pokok Pendapatan', 'Rp', -1, 'flow'),
        ('GRP-GP', 'Laba Kotor', 'Rp', 1, 'flow'),
        ('GRP-6100', 'Beban Operasional', 'Rp', -1, 'flow'),
        ('GRP-EBITDA', 'EBITDA', 'Rp', 1, 'flow'),
        ('GRP-EBIT', 'Laba Operasional (EBIT)', 'Rp', 1, 'flow'),
        ('GRP-7100', 'Estimasi PPh Badan', 'Rp', -1, 'flow'),
        ('GRP-NI', 'Laba Bersih', 'Rp', 1, 'flow'),
        ('GRP-GM', 'Margin Kotor (%)', '%', 1, 'stock'),
        ('GRP-EBITDAM', 'Margin EBITDA (%)', '%', 1, 'stock'),
        ('GRP-NM', 'Margin Bersih (%)', '%', 1, 'stock'),
    ],
    'Neraca': [
        ('BS-CASH', 'Kas dan Setara Kas', 'Rp', 1, 'stock'),
        ('BS-AR', 'Piutang Usaha (Neto)', 'Rp', 1, 'stock'),
        ('BS-INV', 'Persediaan & Aset Lancar Lainnya', 'Rp', 1, 'stock'),
        ('BS-CA', 'Total Aset Lancar', 'Rp', 1, 'stock'),
        ('BS-FA', 'Aset Tetap dan Tidak Lancar (Neto)', 'Rp', 1, 'stock'),
        ('BS-TA', 'TOTAL ASET', 'Rp', 1, 'stock'),
        ('BS-AP', 'Utang Usaha (Eksternal & Antar-Unit)', 'Rp', -1, 'stock'),
        ('BS-TAX', 'Utang Pajak Kini', 'Rp', -1, 'stock'),
        ('BS-CL', 'Total Liabilitas Jangka Pendek', 'Rp', -1, 'stock'),
        ('BS-LTD', 'Liabilitas Jangka Panjang', 'Rp', -1, 'stock'),
        ('BS-TL', 'TOTAL LIABILITAS', 'Rp', -1, 'stock'),
        ('BS-EQ', 'Modal Disetor, Saldo Laba & Laba Berjalan', 'Rp', 1, 'stock'),
        ('BS-TLE', 'TOTAL LIABILITAS & EKUITAS', 'Rp', 1, 'stock'),
    ],
    'Arus_Kas': [
        ('CF-IN', 'Penerimaan dari Pelanggan', 'Rp', 1, 'flow'),
        ('CF-HPP', 'Pembayaran Bahan Baku & HPP', 'Rp', -1, 'flow'),
        ('CF-OPEX', 'Pembayaran Gaji & Operasional', 'Rp', -1, 'flow'),
        ('CF-TAXWC', 'Pembayaran Pajak & Penyesuaian Modal Kerja', 'Rp', -1, 'flow'),
        ('CF-CFO', 'Arus Kas Bersih Operasi (CFO)', 'Rp', 1, 'flow'),
        ('CF-CFI', 'Aktivitas Investasi (CapEx & Peralatan)', 'Rp', -1, 'flow'),
        ('CF-CFF', 'Aktivitas Pendanaan (Cicilan & Pinjaman)', 'Rp', -1, 'flow'),
        ('CF-FCF', 'Arus Kas Bebas (FCF = CFO + CFI)', 'Rp', 1, 'flow'),
        ('CF-NET', 'Kenaikan / (Penurunan) Bersih Kas', 'Rp', 1, 'flow'),
        ('CF-BEGIN', 'Saldo Kas dan Bank Awal Periode', 'Rp', 1, 'stock'),
        ('CF-END', 'Saldo Kas dan Bank Akhir Periode', 'Rp', 1, 'stock'),
        ('CF-CONV', 'Rasio Konversi Kas (%)', '%', 1, 'stock'),
        ('CF-RUN', 'Ketahanan Kas (Hari)', 'x', 1, 'stock'),
    ],
    'Proyeksi_Kas': [
        ('CP-OPEN', 'Saldo Awal Kas Proyeksi', 'Rp', 1, 'stock'),
        ('CP-IN', 'Penerimaan Usaha Proyeksi', 'Rp', 1, 'flow'),
        ('CP-OUT', 'Pengeluaran Operasional & Pajak', 'Rp', -1, 'flow'),
        ('CP-NET', 'Arus Kas Bersih Bulanan', 'Rp', 1, 'flow'),
        ('CP-END', 'Saldo Akhir Kas (Skenario Dasar)', 'Rp', 1, 'stock'),
        ('CP-BUF', 'Buffer di Atas Batas Minimum 14H', 'Rp', 1, 'stock'),
        ('CP-STR1', 'Saldo Akhir (Piutang Mundur)', 'Rp', 1, 'stock'),
        ('CP-STR2', 'Saldo Akhir (Tekanan Ganda)', 'Rp', 1, 'stock'),
        ('CP-FLR', 'Batas Kas Minimum 14H', 'Rp', -1, 'stock'),
    ],
    'Pajak': [
        ('TX-EBT', 'DPP PPh Badan (Laba Sebelum Pajak)', 'Rp', 1, 'flow'),
        ('TX-PPH', 'PPh Badan Kini (Taxes Borne)', 'Rp', -1, 'flow'),
        ('TX-DPP-PPN', 'DPP PPN Keluaran (Penjualan)', 'Rp', 1, 'flow'),
        ('TX-PPN-OUT', 'PPN Keluaran', 'Rp', -1, 'flow'),
        ('TX-PPN-IN', 'Kredit PPN Masukan', 'Rp', 1, 'flow'),
        ('TX-PPN-NET', 'PPN Neto Terutang (Taxes Collected)', 'Rp', -1, 'flow'),
        ('TX-ETR', 'Effective Tax Rate (ETR)', '%', -1, 'stock'),
    ],
    'Modal_Kerja': [
        ('WC-DSO', 'Days Sales Outstanding', 'x', -1, 'stock'),
        ('WC-DIO', 'Days Inventory Outstanding', 'x', -1, 'stock'),
        ('WC-DPO', 'Days Payable Outstanding', 'x', 1, 'stock'),
    ],
    'Belanja_Modal': [
        ('CX-KTC', 'Peralatan Operasional & Kasir', 'Rp', -1, 'flow'),
        ('CX-REN', 'Peremajaan Gerai & Rak', 'Rp', -1, 'flow'),
    ],
}


def _derive_12m_series(statements, monthly_history=None):
    from engine.period_comparison import _derive_month_metrics
    sources = statements.get("source_periods",{})
    cutoff = statements["period_id"]
    actual = sources.get("actual",{}) or {r["period_id"]:_derive_month_metrics(r) for r in monthly_history or []}
    accounts = {
        "rev":"GRP-4100","cogs_ext":"GRP-5100","cogs_ic":"GRP-5900","cogs_tot":"GRP-5000",
        "gp":"GRP-GP","opex":"GRP-6100","ebitda":"GRP-EBITDA","tax":"GRP-7100","ni":"GRP-NI",
        "gm":"GRP-GM","ebitdam":"GRP-EBITDAM","nm":"GRP-NM","cfo":"CF-CFO","cfi":"CF-CFI","cff":"CF-CFF",
        "fcf":"CF-FCF","net_cf":"CF-NET","tax_wc":"CF-TAXWC","cash_beg":"CF-BEGIN","cash_end":"CF-END","conv":"CF-CONV",
        "bs_cash":"BS-CASH","bs_ar":"BS-AR","bs_inv":"BS-INV","bs_ca":"BS-CA","bs_fa":"BS-FA","bs_ta":"BS-TA",
        "bs_ap":"BS-AP","bs_tax":"BS-TAX","bs_cl":"BS-CL","bs_ltd":"BS-LTD","bs_tl":"BS-TL","bs_eq":"BS-EQ","bs_tle":"BS-TLE",
    }
    months = [f"{cutoff[:4]}-{n:02d}" for n in range(1,13)]
    return {key:[(actual if pid<=cutoff else sources.get("forecast",{})).get(pid,{}).get(acc,"n.a.")
                 for pid in months] for key,acc in accounts.items()}


def _build_data_deret_12b_requests(
    sid_deret: int,
    tab_defs: Mapping[str, list[tuple[Any, ...]]],
    flags: Sequence[int],
    actual_months_count: int,
    use_analisis_pendukung: bool = True,
    effective_cycle: str = "monthly",
    comparison_payload: Mapping[str, Any] | None = None,
    statements: Mapping[str, Any] | None = None,
) -> list[dict[str, Any]]:
    """Membangun sheet tersembunyi Data_Deret_12B (jembatan permanen ke 05 - Reporting, YTD, Simulasi_WhatIf, Temuan Live, dan Komparasi 3 Siklus)."""
    cutoff_idx = max(0, min(11, actual_months_count - 1))
    q_start_col = _col_letter(17 + max(0, actual_months_count - 3))
    q_end_col = _col_letter(17 + max(0, actual_months_count - 1))
    q_bud_start = _col_letter(29 + max(0, actual_months_count - 3))
    q_bud_end = _col_letter(29 + max(0, actual_months_count - 1))
    cyc = effective_cycle.strip().lower()
    total_rows = 152
    grid: list[list[Any]] = [[""] * 53 for _ in range(total_rows)]

    grid[0][0] = "Is_Actual_Period (1=ACT, 0=FC)"
    for m_i, fl in enumerate(flags):
        grid[0][17 + m_i] = int(fl)

    grid[1] = (
        ["Tab", "Account_ID", "Account_Name", "Nature"]
        + ["MTD_Act", "MTD_Bud", "MTD_BvA_Rp", "MTD_BvA_Pct", "MTD_FcPrev", "MTD_FvA_Rp", "MTD_FvA_Pct"]
        + ["YTD_Act", "YTD_Bud", "YTD_BvA_Rp", "YTD_BvA_Pct", "YTD_PY", "YoY_Pct"]
        + [f"AcFc_{m}" for m in MONTHS_ID]
        + [f"Bud_{m}" for m in MONTHS_ID]
        + [f"FcPrev_{m}" for m in MONTHS_ID]
    )

    for tab_name, start_r1 in DERET_START_ROW.items():
        if start_r1 > 3:
            grid[start_r1 - 2][0] = f"BLOK_{tab_name.upper()}"
        items = tab_defs[tab_name]
        if use_analisis_pendukung and tab_name in ANALISIS_PENDUKUNG_ROW_MAP:
            src_sheet = "Analisis_Pendukung"
            src_start_r1 = ANALISIS_PENDUKUNG_ROW_MAP[tab_name]
        else:
            src_sheet = tab_name
            src_start_r1 = 4

        is_flow_tab = tab_name in ("Laba_Rugi", "Arus_Kas", "Pajak")
        for offset, item in enumerate(items):
            acc_id, acc_name, unit, pol, nature, m_val, b_val, fcp_val, _note, acfc_12, bud_12, fcp_12 = item
            fat_row_1b = src_start_r1 + offset
            deret_idx0 = (start_r1 - 1) + offset
            dr1 = start_r1 + offset

            ser_acfc: list[Any] = list(acfc_12) if acfc_12 and len(acfc_12) == 12 else [m_val] * 12
            ser_bud: list[Any] = list(bud_12) if bud_12 and len(bud_12) == 12 else [b_val] * 12
            ser_fcp: list[Any] = list(fcp_12) if fcp_12 and len(fcp_12) == 12 else [fcp_val] * 12

            if tab_name != "Proyeksi_Kas":
                ser_acfc[cutoff_idx] = f"='{src_sheet}'!E{fat_row_1b}"
                ser_bud[cutoff_idx] = f"='{src_sheet}'!F{fat_row_1b}"

            summary_refs = [f"='{src_sheet}'!{_col_letter(4 + k)}{fat_row_1b}" for k in range(13)]
            # Pada siklus Triwulanan (3B) atau Tahunan (FY 12B), kolom utama E..H pada tab arus (Laba_Rugi, Arus_Kas, Pajak)
            # menyajikan akumulasi kuartal/tahunan penuh agar 05 - Reporting selaras 100% dengan nama siklusnya.
            if is_flow_tab and cyc in ("quarterly","annual"):
                length = 3 if cyc == "quarterly" else 12
                start = cutoff_idx - length + 1
                for index,base in ((0,17),(1,29),(4,41)):
                    if nature == "flow":
                        if start < 0:
                            summary_refs[index] = "n.a."
                        else:
                            a = _col_letter(base+start)
                            b = _col_letter(base+cutoff_idx)
                            cells = f"{a}{dr1}:{b}{dr1}"
                            summary_refs[index] = f'=IF(COUNT({cells})={length},SUM({cells}),"n.a.")'
                ratios = {"GRP-GM":(7,3),"GRP-EBITDAM":(9,3),"GRP-NM":(12,3),"CF-CONV":(22,12),"TX-ETR":(60,59)}
                for index,col in ((0,"E"),(1,"F"),(4,"I")):
                    if acc_id in ratios:
                        numerator,denominator = ratios[acc_id]
                        summary_refs[index] = f'=IFERROR({col}{numerator}/{col}{denominator},"n.a.")'
                    elif acc_id == "CF-BEGIN" and start >= 0:
                        col_begin = _col_letter({0:17,1:29,4:41}[index]+start)
                        summary_refs[index] = f"={col_begin}{dr1}"
                for delta,percent,other in ((2,3,"F"),(5,6,"I")):
                    summary_refs[delta] = f'=IF(COUNT(E{dr1},{other}{dr1})=2,(E{dr1}-{other}{dr1})*{pol},"n.a.")'
                    summary_refs[percent] = f'=IFERROR((E{dr1}-{other}{dr1})*{pol}/ABS({other}{dr1}),"n.a.")'

            grid[deret_idx0] = [tab_name, acc_id, acc_name, nature] + summary_refs + ser_acfc + ser_bud + ser_fcp

    # Baris 77..97 (0-based 76..96): Cermin live 20 baris Temuan & Rekomendasi ber-checkbox dari 5 tab utama FAT
    grid[76][0] = "BLOK_TEMUAN_REKOMENDASI"
    grid[76][4] = "Pilih"
    grid[76][5] = "Prioritas"
    grid[76][6] = "Temuan_Bullet"
    grid[76][7] = "Rekomendasi_Bullet"
    for rep_label, ana_tab, ana_r1_start, deret_r1_start in CURATED_FINDINGS_LAYOUT:
        for k in range(4):
            a_r = ana_r1_start + k
            d_i0 = (deret_r1_start - 1) + k
            grid[d_i0][0] = rep_label
            grid[d_i0][1] = f"{ana_tab[:2].upper()}-{k + 1:02d}"
            grid[d_i0][2] = f"='{ana_tab}'!C{a_r}"
            grid[d_i0][3] = "curated"
            grid[d_i0][4] = f"='{ana_tab}'!A{a_r}"
            grid[d_i0][5] = f"='{ana_tab}'!B{a_r}"
            grid[d_i0][6] = f'="• "&\'{ana_tab}\'!E{a_r}'
            grid[d_i0][7] = f'="• "&\'{ana_tab}\'!L{a_r}&" (PIC: "&\'{ana_tab}\'!Q{a_r}&")"'

    # Baris 100..145 (0-based 99..144): BLOK_KOMPARASI_SIKLUS (data aktual lintas tahun untuk Reporting 3 Siklus)
    if comparison_payload is not None:
        from engine.period_comparison import LR_ACCOUNT_ORDER, NR_ACCOUNT_ORDER

        nr_meta = comparison_payload["neraca_3p"]
        tr_meta = comparison_payload["trend_series"]
        grid[99][0] = "BLOK_KOMPARASI_SIKLUS"
        grid[99][1] = comparison_payload["cycle"]
        grid[99][2] = comparison_payload["flow_prior_label"]
        grid[99][3] = comparison_payload["flow_prior_short"]
        grid[99][4] = nr_meta["labels"][0]
        grid[99][5] = nr_meta["labels"][1]
        grid[99][6] = nr_meta["labels"][2]
        grid[99][7] = nr_meta["short_labels"][0]
        grid[99][8] = nr_meta["short_labels"][1]
        grid[99][9] = nr_meta["short_labels"][2]
        grid[99][10] = nr_meta["prev_label"]
        grid[99][11] = tr_meta["title_suffix"]
        grid[99][12] = int(tr_meta["count"])

        # Sub-blok A: Komparasi Laba Rugi (baris 102..114 -> 0-based 101..113)
        grid[100][0:5] = ["LR_Acc", "Flow_Prior_Act", "Flow_PY_Act", "YoY_Rp", "YoY_Pct"]
        lr_items_by_id = {it[0]: it for it in tab_defs["Laba_Rugi"]}
        for idx_lr, acc_id in enumerate(LR_ACCOUNT_ORDER):
            r_idx0 = 101 + idx_lr
            r_1b = r_idx0 + 1  # 102..114
            lr_deret_r1 = 3 + idx_lr  # 3..15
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

        # Sub-blok B: Neraca 3 Titik Siklus (baris 117..129 -> 0-based 116..128)
        grid[115][0:4] = ["NR_Acc", "T2_Val", "T1_Val", "T0_Val"]
        for idx_nr, acc_id in enumerate(NR_ACCOUNT_ORDER):
            r_idx0 = 116 + idx_nr
            t2_v, t1_v, t0_v = nr_meta["rows"].get(acc_id, ["n.a.", "n.a.", "n.a."])
            grid[r_idx0][0:4] = [acc_id, t2_v, t1_v, t0_v]

        # Sub-blok C: Deret Grafik Tren Siklus (baris 132..137 -> 0-based 131..136, max 6 slot)
        grid[130][0:6] = ["Trend_Label", "Rev_Jt", "NI_Jt", "EBITDA_Mgn", "CFO_Jt", "Conv_Pct"]
        t_cnt = min(6, len(tr_meta["labels"]))
        for i_t in range(t_cnt):
            grid[131 + i_t][0:6] = [
                tr_meta["labels"][i_t],
                tr_meta["rev_jt"][i_t],
                tr_meta["ni_jt"][i_t],
                tr_meta["ebitda_margin"][i_t],
                tr_meta["cfo_jt"][i_t],
                tr_meta["conv_pct"][i_t],
            ]

    if statements:
        grid[150][:4] = [statements["company_id"],statements["entity_id"],statements["period_id"],
                         {"monthly":"Bulanan","quarterly":"Triwulanan","annual":"Tahunan"}[cyc]]
        checks = {c["code"]:c.get("diff_idr") for c in statements.get("tie_outs",[])}
        for idx in range(6):
            value = checks.get(f"TO-{idx+1}")
            grid[151][idx] = float(value) if value not in (None,"","n.a.") else "n.a."
        tax = statements.get("pajak", {})
        cutoff = statements["period_id"]
        length = {"monthly":1,"quarterly":3,"annual":12}[cyc]
        end_month = int(cutoff[-2:])
        periods = [f"{cutoff[:4]}-{n:02d}" for n in range(end_month-length+1,end_month+1)]
        evidence = tax.get("payment_evidence_by_period", {cutoff:tax.get("payment_evidence",{})})
        from engine.unit_financial_sources import tax_evidence_values
        for idx, (paid, filed) in enumerate(tax_evidence_values([evidence.get(pid,{}) for pid in periods]),4):
            grid[65][idx] = float(paid) if paid is not None else "n.a."
            grid[66][idx] = filed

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


def _build_analisis_pendukung_requests(
    sid: int,
    entity_name: str,
    cutoff_period: str,
    tab_defs: Mapping[str, list[tuple[Any, ...]]],
    analytics_bundle: Mapping[str, Any],
    fva_res: Mapping[str, Any],
    include_quarterly_blocks: bool,
) -> list[dict[str, Any]]:
    """Menggabungkan Modal_Kerja, Belanja_Modal, Hist_Trend, dan Stat_Proj_FVA secara vertikal dengan visual identik."""
    n_cols = 27 if include_quarterly_blocks else 18
    rows: list[list[Any]] = []
    reqs: list[dict[str, Any]] = []

    def _pad(r: list[Any]) -> list[Any]:
        return r + [""] * max(0, n_cols - len(r))

    # --- BLOK 1: MODAL_KERJA (baris 0..5 -> 1-based 1..6; data di baris 4..6) ---
    b1_start = len(rows)
    for hr in _uniform_header_rows("Modal_Kerja", entity_name, cutoff_period, include_quarterly_blocks, split_title_at_freeze=False):
        rows.append(_pad(hr))
    mk_items = tab_defs["Modal_Kerja"]
    for idx_o, item in enumerate(mk_items):
        acc_id, acc_name, unit, pol, nature, m_val, b_val, fcp_val, note, acfc_12, _b12, fcp_12 = item
        rows.append(_pad(_make_uniform_data_row(
            row_num=b1_start + 4 + idx_o,
            deret_row=DERET_START_ROW["Modal_Kerja"] + idx_o,
            tab_name="Modal_Kerja",
            acc_id=acc_id, acc_name=acc_name, unit=unit, polarity=pol, nature=nature,
            monthly_val=m_val, bud_val=b_val, fc_prev_val=fcp_val, note=note,
            acfc_12=acfc_12, fcp_12=fcp_12, include_quarterly_blocks=include_quarterly_blocks,
        )))
    b1_end = len(rows)

    rows.append([""] * n_cols)
    rows.append([""] * n_cols)

    # --- BLOK 2: BELANJA_MODAL (baris 8..12 -> 1-based 9..13; data di baris 12..13) ---
    b2_start = len(rows)
    for hr in _uniform_header_rows("Belanja_Modal", entity_name, cutoff_period, include_quarterly_blocks, split_title_at_freeze=False):
        rows.append(_pad(hr))
    bm_items = tab_defs["Belanja_Modal"]
    for idx_o, item in enumerate(bm_items):
        acc_id, acc_name, unit, pol, nature, m_val, b_val, fcp_val, note, acfc_12, _b12, fcp_12 = item
        rows.append(_pad(_make_uniform_data_row(
            row_num=b2_start + 4 + idx_o,
            deret_row=DERET_START_ROW["Belanja_Modal"] + idx_o,
            tab_name="Belanja_Modal",
            acc_id=acc_id, acc_name=acc_name, unit=unit, polarity=pol, nature=nature,
            monthly_val=m_val, bud_val=b_val, fc_prev_val=fcp_val, note=note,
            acfc_12=acfc_12, fcp_12=fcp_12, include_quarterly_blocks=include_quarterly_blocks,
        )))
    b2_end = len(rows)

    rows.append([""] * n_cols)
    rows.append([""] * n_cols)

    # --- BLOK 3: HIST_TREND (baris 15..20 -> 1-based 16..21; A:H) ---
    b3_start = len(rows)
    rows.append(_pad([f"{entity_name.upper()} | ANALYST HIST_TREND | CUTOFF {cutoff_period}"]))
    rows.append(_pad(["Cara Baca: Memisahkan pertumbuhan struktural dari anomali biaya melalui perbandingan MoM %, YoY %, dan akumulasi Rolling 12M."]))
    rows.append(_pad(["Account", "Group_Code", "Latest_Period", "Actual_IDR", "MoM_%", "YoY_%", "Rolling_12M_IDR", "Tag_Persistensi"]))
    for hm in analytics_bundle["historical_comparisons"]["metrics"]:
        mom_val = round(float(hm["mom_pct"]) / 100.0, 4) if hm.get("mom_pct") is not None else "n.a."
        yoy_val = round(float(hm["yoy_pct"]) / 100.0, 4) if hm.get("yoy_pct") is not None else "n.a."
        rows.append(_pad([
            hm["metric_id"], hm["group_account_code"], hm["latest_period_id"],
            float(to_decimal(hm["actual_amount"])), mom_val, yoy_val,
            float(to_decimal(hm["rolling_12m_sum"])) if hm.get("rolling_12m_sum") else "n.a.",
            "Struktural" if hm["metric_id"] == "net_revenue" else "Pantau_Bahan_Baku",
        ]))
    b3_end = len(rows)

    rows.append([""] * n_cols)
    rows.append([""] * n_cols)

    # --- BLOK 4: STAT_PROJ_FVA (baris 23..27 -> 1-based 24..28; A:K) ---
    b4_start = len(rows)
    rows.append(_pad([f"{entity_name.upper()} | ANALYST STAT_PROJ_FVA | CUTOFF {cutoff_period}"]))
    rows.append(_pad(["Cara Baca: Bandingkan WAPE Algoritma vs Manajer (makin kecil makin akurat). Jika FVA_pp negatif (merah), ikuti baseline algoritmik."]))
    rows.append(_pad(["Model_ID", "Target_Metric", "Method", "Next_Period", "Algo_P10", "Algo_P50", "Algo_P90", "WAPE_Algo", "WAPE_Mgr", "FVA_pp", "Rekomendasi"]))
    for fm in analytics_bundle["forecast_models"]:
        fp0 = fm["forecast_periods"][0]
        rows.append(_pad([
            fm["model_id"], fm["target_metric_id"], fm["method"], fp0["period_id"],
            float(to_decimal(fp0["lower_bound_95"])), float(to_decimal(fp0["point_estimate"])), float(to_decimal(fp0["upper_bound_95"])),
            fva_res["wape_algo_pct"], fva_res["wape_mgr_pct"], fva_res["fva_pp"], fva_res["recommendation"],
        ]))
    b4_end = len(rows)

    # Set grid & write all rows
    reqs.append({
        "updateSheetProperties": {
            "properties": {"sheetId": sid, "gridProperties": {"rowCount": len(rows) + 8, "columnCount": n_cols, "frozenRowCount": 0, "frozenColumnCount": 0}},
            "fields": "gridProperties(rowCount,columnCount,frozenRowCount,frozenColumnCount)",
        }
    })
    reqs.append({
        "updateCells": {
            "start": {"sheetId": sid, "rowIndex": 0, "columnIndex": 0},
            "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in rows],
            "fields": "userEnteredValue",
        }
    })

    # Lebar kolom nyaman bagi keempat blok sekaligus
    widths_ap = (
        [155, 225, 165, 130, 128, 128, 135, 155, 118, 112, 225, 124, 124, 116, 82, 124, 82, 200]
        + ([126, 126, 116, 82, 122, 112, 116, 116, 86] if include_quarterly_blocks else [])
    )
    for c_i, px in enumerate(widths_ap[:n_cols]):
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "COLUMNS", "startIndex": c_i, "endIndex": c_i + 1}, "properties": {"pixelSize": px}, "fields": "pixelSize"}})

    rp_cols_fat = [4, 5, 6, 8, 9, 11, 12, 13, 15] + ([18, 19, 20, 22, 23, 24, 25] if include_quarterly_blocks else [])
    pct_cols_fat = [7, 10, 14, 16] + ([21, 26] if include_quarterly_blocks else [])
    cf_cols_fat = [6, 7, 9, 10, 13, 14, 16] + ([20, 21, 23, 26] if include_quarterly_blocks else [])
    block_merges = [(0, 4), (4, 11), (11, 17)] + ([(18, 24), (24, 27)] if include_quarterly_blocks else [])

    # Gaya Blok 1 (Modal_Kerja) & Blok 2 (Belanja_Modal) identik dengan tab FAT
    for b_start, b_end, items in ((b1_start, b1_end, mk_items), (b2_start, b2_end, bm_items)):
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": b_start, "endRowIndex": b_start + 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "mergeType": "MERGE_ALL"}})
        for c0, c1 in block_merges:
            reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": b_start + 1, "endRowIndex": b_start + 2, "startColumnIndex": c0, "endColumnIndex": c1}, "mergeType": "MERGE_ALL"}})
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": b_start, "endRowIndex": b_start + 1, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_WHITE}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 12, "bold": True, "foregroundColorStyle": {"rgbColor": M_INK}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}})
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": b_start + 1, "endRowIndex": b_start + 2, "startColumnIndex": 0, "endColumnIndex": n_cols}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "verticalAlignment": "MIDDLE", "borders": {"right": _bdr(M_BORDER)}, "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,borders,textFormat)"}})
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": b_start, "endIndex": b_start + 1}, "properties": {"pixelSize": 32}, "fields": "pixelSize"}})
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": b_start + 1, "endIndex": b_start + 2}, "properties": {"pixelSize": 24}, "fields": "pixelSize"}})
        reqs.extend(_style_table_sheet(sid, b_end, n_cols, None, rp_cols=rp_cols_fat, pct_cols=pct_cols_fat, header_row=b_start + 2, end_row=b_end))
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": b_start + 3, "endRowIndex": b_end, "startColumnIndex": 17, "endColumnIndex": 18}, "cell": {"userEnteredFormat": {"wrapStrategy": "WRAP"}}, "fields": "userEnteredFormat.wrapStrategy"}})
        for idx_o, item in enumerate(items):
            r0 = b_start + 3 + idx_o
            if item[2] == "x":
                for c_start, c_end in ((4, 17), (18, n_cols)):
                    if c_start < c_end:
                        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": r0, "endRowIndex": r0 + 1, "startColumnIndex": c_start, "endColumnIndex": c_end}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "NUMBER", "pattern": "0.0"}}}, "fields": "userEnteredFormat.numberFormat"}})
        reqs.extend(_add_pos_neg_cf(sid, b_start + 3, b_end, cf_cols_fat))

    # Gaya Blok 3 (Hist_Trend)
    reqs.extend(_style_analytical_banner_at(sid, b3_start, 8, desc_height_px=28))
    reqs.extend(_style_table_sheet(sid, b3_end, 8, None, rp_cols=[3, 6], pct_cols=[4, 5], header_row=b3_start + 2, end_row=b3_end))
    reqs.append(_add_text_eq_cf(sid, b3_start + 3, b3_end, 7, "Struktural", M_TEAL_BADGE_BG, M_TEAL_TXT, 0))
    reqs.append(_add_text_eq_cf(sid, b3_start + 3, b3_end, 7, "Pantau_Bahan_Baku", C_AMBER_BG, C_AMBER_TXT, 1))

    # Gaya Blok 4 (Stat_Proj_FVA)
    reqs.extend(_style_analytical_banner_at(sid, b4_start, 11, desc_height_px=28))
    reqs.extend(_style_table_sheet(sid, b4_end, 11, None, rp_cols=[4, 5, 6], pct_cols=[7, 8], header_row=b4_start + 2, end_row=b4_end))
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": b4_start + 3, "endRowIndex": b4_end, "startColumnIndex": 9, "endColumnIndex": 10}, "cell": {"userEnteredFormat": {"horizontalAlignment": "RIGHT", "numberFormat": {"type": "NUMBER", "pattern": "0.00"}}}, "fields": "userEnteredFormat(horizontalAlignment,numberFormat)"}})
    reqs.extend(_add_pos_neg_cf(sid, b4_start + 3, b4_end, [9]))
    reqs.append(_add_text_eq_cf(sid, b4_start + 3, b4_end, 10, "kembali_ke_baseline_algoritmik", C_AMBER_BG, C_AMBER_TXT, 2))

    # Baris pemisah 16 px
    for sp_r in (b1_end, b1_end + 1, b2_end, b2_end + 1, b3_end, b3_end + 1):
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": sp_r, "endIndex": sp_r + 1}, "properties": {"pixelSize": 16}, "fields": "pixelSize"}})

    return reqs


def _build_skenario_dan_target_requests(
    sid: int,
    entity_name: str,
    cutoff_period: str,
    lr: Mapping[str, Any],
    pvm: Mapping[str, Any],
    *,
    entity_id: str = "bu_01_fnb",
) -> list[dict[str, Any]]:
    """Menggabungkan Target_Mat (atas) dan Scenario_RO (bawah) dengan visual & warna identik serta deskripsi diperjelas."""
    rows = [
        [f"{entity_name} | Target dan materialitas | {cutoff_period}"],
        ["Periksa selisih terhadap anggaran yang berlaku pada penutupan."],
        ["Jenjang","Akun","Arah","Lantai_IDR","Material?","Wajib_Akar_Masalah",""],
    ]
    for tier, row, label in ((1,4,"Pendapatan"),(2,7,"Harga pokok"),(3,9,"Beban operasional")):
        variance = f"'Laba_Rugi'!G{row}"
        rows.append([tier,label,f'=IF(ISNUMBER({variance}),IF({variance}>=0,"Favorable","Unfavorable"),"n.a.")',
                     "n.a.","n.a.","n.a.",""])
    rows.extend([[],[],[f"{entity_name} | Skenario | {cutoff_period}"],["Isi sumber volume, bauran, harga serta risiko dan peluang."],
                 ["Blok","Kode","Deskripsi","Nilai bruto","Probabilitas","Nilai harapan","Status"]])
    for key,label in (("volume_effect_idr","Volume"),("mix_effect_idr","Bauran"),("price_effect_idr","Harga")):
        rows.append(["PVM",key,label,pvm[key],"","",""])
    for n in (1,2):
        rows.append(["R&O",n,"","n.a.","n.a.","n.a.",""])
    check_indonesian_prose_hygiene(rows[1][0] + "\n" + rows[9][0], field_label="Skenario_dan_Target")

    reqs: list[dict[str, Any]] = [
        {"updateSheetProperties": {"properties": {"sheetId": sid, "gridProperties": {"rowCount": 24, "columnCount": 7, "frozenRowCount": 0, "frozenColumnCount": 0}}, "fields": "gridProperties(rowCount,columnCount,frozenRowCount,frozenColumnCount)"}},
        {"updateCells": {"start": {"sheetId": sid, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in rows], "fields": "userEnteredValue"}},
    ]
    for c_i, px in enumerate([165, 210, 275, 145, 95, 165, 130]):
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "COLUMNS", "startIndex": c_i, "endIndex": c_i + 1}, "properties": {"pixelSize": px}, "fields": "pixelSize"}})

    # Gaya Blok 1 (Target_Mat: baris 0..5, A:F)
    reqs.extend(_style_analytical_banner_at(sid, 0, 7, desc_height_px=40))
    reqs.extend(_style_table_sheet(sid, 6, 6, None, rp_cols=[3], header_row=2, end_row=6))
    reqs.append(_add_text_eq_cf(sid, 3, 6, 2, "Favorable", M_TEAL_BADGE_BG, M_TEAL_TXT, 0))
    reqs.append(_add_text_eq_cf(sid, 3, 6, 2, "Unfavorable", M_CRIMSON_BG, M_CRIMSON_TXT, 1))
    reqs.append(_add_text_eq_cf(sid, 3, 6, 5, "True", M_CRIMSON_BG, M_CRIMSON_TXT, 2))
    reqs.append(_add_text_eq_cf(sid, 3, 6, 5, "False", M_ZEBRA, M_SLATE, 3))

    # Spasi baris 6..7
    reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": 6, "endIndex": 8}, "properties": {"pixelSize": 16}, "fields": "pixelSize"}})

    # Gaya Blok 2 (Scenario_RO: baris 8..15, A:G), tanpa warna hijau/merah pada kolom nominal non-versus
    reqs.extend(_style_analytical_banner_at(sid, 8, 7, desc_height_px=46))
    reqs.extend(_style_table_sheet(sid, 16, 7, None, rp_cols=[3, 5], pct_cols=[4], header_row=10, end_row=16))
    reqs.append(_add_text_eq_cf(sid, 11, 16, 6, "Committed", M_TEAL_BADGE_BG, M_TEAL_TXT, 2))
    reqs.append(_add_text_eq_cf(sid, 11, 16, 6, "Residu=0", M_SUBTOTAL_BG, M_HDR_TEAL, 3))
    reqs.append(_add_text_eq_cf(sid, 11, 16, 6, "Watch", C_AMBER_BG, C_AMBER_TXT, 4))

    return reqs


def _build_simulasi_whatif_requests(
    sid: int,
    entity_name: str,
    cutoff_period: str,
    effective_cycle: str = "monthly",
    quarter_label: str = "2026-Q4",
    *,
    entity_id: str = "bu_01_fnb",
) -> list[dict[str, Any]]:
    """Membangun sheet Simulasi_WhatIf (Opsi 3: Kalkulator Bulanan/Triwulan/Tahunan + Pembanding Budget + Matriks 5x5)."""
    year = cutoff_period[:4]
    is_fnb = entity_id == "bu_01_fnb"
    period_choices = [f"{year}-{m:02d}" for m in range(1, 13)] + ["YTD", "Q1", "Q2", "Q3", "Q4", "FY"]
    if effective_cycle == "annual":
        default_period = "FY"
    elif effective_cycle == "quarterly":
        default_period = quarter_label[-2:] if quarter_label[-2:] in ("Q1", "Q2", "Q3", "Q4") else "Q3"
    else:
        default_period = cutoff_period

    def _lkp_flow(dr: int) -> str:
        return (
            f'=IF($B$6="YTD",\'Data_Deret_12B\'!L{dr},'
            f'IF($B$6="FY",IF(COUNT(\'Data_Deret_12B\'!R{dr}:AC{dr})=12,SUM(\'Data_Deret_12B\'!R{dr}:AC{dr}),"n.a."),'
            f'IF($B$6="Q1",IF(COUNT(\'Data_Deret_12B\'!R{dr}:T{dr})=3,SUM(\'Data_Deret_12B\'!R{dr}:T{dr}),"n.a."),'
            f'IF($B$6="Q2",IF(COUNT(\'Data_Deret_12B\'!U{dr}:W{dr})=3,SUM(\'Data_Deret_12B\'!U{dr}:W{dr}),"n.a."),'
            f'IF($B$6="Q3",IF(COUNT(\'Data_Deret_12B\'!X{dr}:Z{dr})=3,SUM(\'Data_Deret_12B\'!X{dr}:Z{dr}),"n.a."),'
            f'IF($B$6="Q4",IF(COUNT(\'Data_Deret_12B\'!AA{dr}:AC{dr})=3,SUM(\'Data_Deret_12B\'!AA{dr}:AC{dr}),"n.a."),'
            f'INDEX(\'Data_Deret_12B\'!R{dr}:AC{dr},1,VALUE(RIGHT($B$6,2)))))))))'
        )

    def _lkp_stock(dr: int) -> str:
        return (
            f'=IF($B$6="YTD",\'Data_Deret_12B\'!L{dr},'
            f'IF($B$6="FY",\'Data_Deret_12B\'!AC{dr},'
            f'IF($B$6="Q1",\'Data_Deret_12B\'!T{dr},'
            f'IF($B$6="Q2",\'Data_Deret_12B\'!W{dr},'
            f'IF($B$6="Q3",\'Data_Deret_12B\'!Z{dr},'
            f'IF($B$6="Q4",\'Data_Deret_12B\'!AC{dr},'
            f'INDEX(\'Data_Deret_12B\'!R{dr}:AC{dr},1,VALUE(RIGHT($B$6,2)))))))))'
        )

    def _lkp_budget_flow(dr: int) -> str:
        return (
            f'=IF($B$6="YTD",\'Data_Deret_12B\'!M{dr},'
            f'IF($B$6="FY",IF(COUNT(\'Data_Deret_12B\'!AD{dr}:AO{dr})=12,SUM(\'Data_Deret_12B\'!AD{dr}:AO{dr}),"n.a."),'
            f'IF($B$6="Q1",IF(COUNT(\'Data_Deret_12B\'!AD{dr}:AF{dr})=3,SUM(\'Data_Deret_12B\'!AD{dr}:AF{dr}),"n.a."),'
            f'IF($B$6="Q2",IF(COUNT(\'Data_Deret_12B\'!AG{dr}:AI{dr})=3,SUM(\'Data_Deret_12B\'!AG{dr}:AI{dr}),"n.a."),'
            f'IF($B$6="Q3",IF(COUNT(\'Data_Deret_12B\'!AJ{dr}:AL{dr})=3,SUM(\'Data_Deret_12B\'!AJ{dr}:AL{dr}),"n.a."),'
            f'IF($B$6="Q4",IF(COUNT(\'Data_Deret_12B\'!AM{dr}:AO{dr})=3,SUM(\'Data_Deret_12B\'!AM{dr}:AO{dr}),"n.a."),'
            f'INDEX(\'Data_Deret_12B\'!AD{dr}:AO{dr},1,VALUE(RIGHT($B$6,2)))))))))'
        )

    rows: list[list[Any]] = [
        # Row 1 (0): Title
        [f"{entity_name.upper()} | ANALYST SIMULASI_WHATIF | CUTOFF {cutoff_period}", "", "", "", "", ""],
        # Row 2 (1): Cara Baca
        ["Cara Baca: Pilih periode basis di B6 (Bulan, YTD, Triwulan Q1..Q4, atau Tahunan FY) lalu ubah persentase di sel kuning (B7:B10). Blok B menghitung dampak Laba Rugi, Kas, serta perbandingan terhadap Anggaran periode terpilih; Blok C memetakan sensitivitas Harga vs Volume.", "", "", "", "", ""],
        # Row 3 (2): Spacer
        ["", "", "", "", "", ""],
        # Row 4 (3): Section A
        ["BLOK A: PANEL INPUT ASUMSI (UBAH SEL KUNING SAJA)", "", "", "", "", ""],
        # Row 5 (4): Header A
        ["Parameter Simulasi", "Nilai Input", "Satuan", "Keterangan Pengaruh Rumus", "", ""],
        # Rows 6..10 (5..9): Inputs
        ["Periode Basis Simulasi", default_period, "Dropdown", "Pilih bulan aktual, YTD, Q1..Q4, atau Tahunan (FY) dari Data_Deret_12B", "", ""],
        ["Perubahan Harga Jual Rata-Rata", 0.05, "%", "Menaikkan atau menurunkan Pendapatan Usaha tanpa mengubah kuantitas unit" if not is_fnb else "Menaikkan atau menurunkan Pendapatan Usaha tanpa mengubah kuantitas bahan baku", "", ""],
        ["Perubahan Volume Porsi Terjual" if is_fnb else "Perubahan Volume Transaksi Terjual", 0.0, "%", "Mengubah Pendapatan Usaha sekaligus Total HPP proporsional terhadap jumlah porsi" if is_fnb else "Mengubah Pendapatan Usaha sekaligus Total HPP proporsional terhadap jumlah transaksi", "", ""],
        ["Perubahan Harga Bahan Baku (HPP)" if is_fnb else "Perubahan Biaya Pokok (HPP)", 0.0, "%", "Mengukur kenaikan atau efisiensi biaya bahan baku per porsi di luar efek volume" if is_fnb else "Mengukur kenaikan atau efisiensi biaya pokok per unit di luar efek volume", "", ""],
        ["Perubahan Beban Operasional (OpEx)", 0.0, "%", "Mengukur efisiensi atau penambahan beban operasional tetap unit", "", ""],
        # Row 11 (10): Spacer
        ["", "", "", "", "", ""],
        # Row 12 (11): Section B
        ["BLOK B: DAMPAK SIMULASI TERHADAP LABA RUGI, KAS & ANGGARAN (100% RUMUS OTOMATIS)", "", "", "", "", ""],
        # Row 13 (12): Header B
        ["Pos Keuangan", "Aktual / Basis (Rp)", "Hasil Simulasi (Rp)", "Selisih (Rp)", "Selisih (%)", "Keterangan"],
        # Rows 14..23 (13..22): Impact rows
        ["Pendapatan Usaha", _lkp_flow(3), "=B14*(1+$B$7)*(1+$B$8)", "=C14-B14", "=IF(B14=0,0,D14/ABS(B14))", "Dampak Harga x Volume"],
        ["Total Beban Pokok Pendapatan (HPP)", _lkp_flow(6), "=B15*(1+$B$8)*(1+$B$9)", "=(C15-B15)*-1", "=IF(B15=0,0,D15/ABS(B15))", "Volume x Bahan Baku (+ = Hemat)"],
        ["Laba Kotor", "=B14-B15", "=C14-C15", "=C16-B16", "=IF(B16=0,0,D16/ABS(B16))", "Pendapatan dikurangi HPP"],
        ["Beban Operasional Tetap (OpEx)", _lkp_flow(8), "=B17*(1+$B$10)", "=(C17-B17)*-1", "=IF(B17=0,0,D17/ABS(B17))", "Beban tetap (+ = Hemat)"],
        ["EBITDA / EBIT", "=B16-B17", "=C16-C17", "=C18-B18", "=IF(B18=0,0,D18/ABS(B18))", "Laba operasional"],
        ["Estimasi PPh Badan (ETR Basis)", _lkp_flow(11), "=IF(B18>0,MAX(0,C18*B19/B18),\"n.a.\")", "=(C19-B19)*-1", "=IF(B19=0,0,D19/ABS(B19))", "Tarif efektif basis (+ = Hemat)"],
        ["Laba Bersih", "=B18-B19", "=C18-C19", "=C20-B20", "=IF(B20=0,0,D20/ABS(B20))", "Dampak bersih ke laba"],
        ["Margin Bersih (%)", "=IF(B14=0,0,B20/B14)", "=IF(C14=0,0,C20/C14)", "=C21-B21", "=C21-B21", "Selisih poin persentase (pp)"],
        ["Estimasi Saldo Kas Akhir Periode", _lkp_stock(28), "=B22+(C20-B20)", "=C22-B22", "=IF(B22=0,0,D22/ABS(B22))", "Tambahan kas bersih periode"],
        ["Laba Bersih Simulasi vs Anggaran Periode", _lkp_budget_flow(12), "=C20", "=C23-B23", "=IF(B23=0,0,D23/ABS(B23))", "Uji tembus Anggaran periode terpilih"],
        # Row 24 (23): Spacer
        ["", "", "", "", "", ""],
        # Row 25 (24): Section C
        ["BLOK C: MATRIKS SENSITIVITAS LABA BERSIH (RP JUTA) | HARGA JUAL (BARIS) vs VOLUME PORSI (KOLOM)" if is_fnb else "BLOK C: MATRIKS SENSITIVITAS LABA BERSIH (RP JUTA) | HARGA JUAL (BARIS) vs VOLUME TRANSAKSI (KOLOM)", "", "", "", "", ""],
        # Row 26 (25): Header C (B26:F26 = angka persentase volume)
        ["Harga \\ Volume", -0.10, -0.05, 0.0, 0.05, 0.10],
    ]

    # Rows 27..31 (26..30): 5x5 Sensitivity Matrix
    price_steps = [-0.05, 0.0, 0.05, 0.10, 0.15]
    for r_offset, p_delta in enumerate(price_steps):
        r_1b = 27 + r_offset
        m_row: list[Any] = [p_delta]
        for c_offset in range(5):
            v_col = _col_letter(1 + c_offset)
            eb_expr = f"($B$14*(1+$A{r_1b})*(1+{v_col}$26)-$B$15*(1+{v_col}$26)*(1+$B$9)-$B$17*(1+$B$10))"
            formula = f"=({eb_expr}-MAX(0,{eb_expr}*($B$19/$B$18)))/1000000"
            m_row.append(formula)
        rows.append(m_row)

    rows = [[f'=IFERROR({cell[1:]},"n.a.")' if isinstance(cell,str) and cell.startswith("=") else cell
             for cell in row] for row in rows]
    check_indonesian_prose_hygiene(rows[1][0], field_label="Simulasi_WhatIf")

    reqs: list[dict[str, Any]] = [
        {"updateSheetProperties": {"properties": {"sheetId": sid, "gridProperties": {"rowCount": 38, "columnCount": 6, "frozenRowCount": 2, "frozenColumnCount": 0}}, "fields": "gridProperties(rowCount,columnCount,frozenRowCount,frozenColumnCount)"}},
        {"updateCells": {"start": {"sheetId": sid, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in rows], "fields": "userEnteredValue"}},
    ]
    for c_i, px in enumerate([275, 145, 145, 145, 130, 270]):
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "COLUMNS", "startIndex": c_i, "endIndex": c_i + 1}, "properties": {"pixelSize": px}, "fields": "pixelSize"}})

    reqs.extend(_style_analytical_banner_at(sid, 0, 6, desc_height_px=46))

    for sec_r0 in (3, 11, 24):
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": sec_r0, "endRowIndex": sec_r0 + 1, "startColumnIndex": 0, "endColumnIndex": 6}, "mergeType": "MERGE_ALL"}})
        reqs.append({
            "repeatCell": {
                "range": {"sheetId": sid, "startRowIndex": sec_r0, "endRowIndex": sec_r0 + 1, "startColumnIndex": 0, "endColumnIndex": 6},
                "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "verticalAlignment": "MIDDLE", "borders": {"left": _bdr(M_HDR_TEAL, "SOLID_THICK"), "bottom": _bdr(M_TEAL_POS)}, "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}},
                "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,borders,textFormat)",
            }
        })
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": sec_r0, "endIndex": sec_r0 + 1}, "properties": {"pixelSize": 28}, "fields": "pixelSize"}})

    for sp_r0 in (2, 10, 23):
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": sp_r0, "endIndex": sp_r0 + 1}, "properties": {"pixelSize": 14}, "fields": "pixelSize"}})

    # Blok A (r0=4..9)
    reqs.extend(_style_table_sheet(sid, 10, 6, None, header_row=4, end_row=10))
    for r0 in range(4, 10):
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": r0, "endRowIndex": r0 + 1, "startColumnIndex": 3, "endColumnIndex": 6}, "mergeType": "MERGE_ALL"}})
    reqs.append({
        "repeatCell": {
            "range": {"sheetId": sid, "startRowIndex": 5, "endRowIndex": 10, "startColumnIndex": 1, "endColumnIndex": 2},
            "cell": {
                "userEnteredFormat": {
                    "backgroundColorStyle": {"rgbColor": C_AMBER_BG},
                    "horizontalAlignment": "RIGHT",
                    "borders": {"top": _bdr(C_AMBER_BDR), "bottom": _bdr(C_AMBER_BDR), "left": _bdr(C_AMBER_BDR), "right": _bdr(C_AMBER_BDR)},
                    "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": C_AMBER_TXT}},
                }
            },
            "fields": "userEnteredFormat(backgroundColorStyle,horizontalAlignment,borders,textFormat)",
        }
    })
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 5, "endRowIndex": 6, "startColumnIndex": 1, "endColumnIndex": 2}, "cell": {"userEnteredFormat": {"horizontalAlignment": "CENTER"}}, "fields": "userEnteredFormat.horizontalAlignment"}})
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 6, "endRowIndex": 10, "startColumnIndex": 1, "endColumnIndex": 2}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "PERCENT", "pattern": "+0.0%;-0.0%;0.0%"}}}, "fields": "userEnteredFormat.numberFormat"}})
    reqs.append({
        "setDataValidation": {
            "range": {"sheetId": sid, "startRowIndex": 5, "endRowIndex": 6, "startColumnIndex": 1, "endColumnIndex": 2},
            "rule": {
                "condition": {"type": "ONE_OF_LIST", "values": [{"userEnteredValue": v} for v in period_choices]},
                "showCustomUi": True,
                "strict": True,
            },
        }
    })

    # Blok B (header r0=12, data r0=13..22)
    reqs.extend(_style_table_sheet(sid, 23, 6, None, rp_cols=[1, 2, 3], pct_cols=[4], header_row=12, end_row=23))
    for sub_r0 in (15, 17, 19, 21, 22):
        reqs.append({
            "repeatCell": {
                "range": {"sheetId": sid, "startRowIndex": sub_r0, "endRowIndex": sub_r0 + 1, "startColumnIndex": 0, "endColumnIndex": 6},
                "cell": {
                    "userEnteredFormat": {
                        "backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG},
                        "borders": {"top": _bdr(M_HDR_TEAL), "bottom": _bdr(M_HDR_TEAL)},
                        "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColorStyle": {"rgbColor": M_INK}},
                    }
                },
                "fields": "userEnteredFormat(backgroundColorStyle,borders,textFormat)",
            }
        })
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 20, "endRowIndex": 21, "startColumnIndex": 1, "endColumnIndex": 5}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "PERCENT", "pattern": FMT_PCT}}}, "fields": "userEnteredFormat.numberFormat"}})
    reqs.extend(_add_pos_neg_cf(sid, 13, 23, [3, 4]))

    # Blok C Sensitivity Matrix 5x5 (header r0=25, data r0=26..30), nominal Laba Bersih non-versus tanpa hijau/merah
    reqs.extend(_style_table_sheet(sid, 31, 6, None, header_row=25, end_row=31))
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 25, "endRowIndex": 26, "startColumnIndex": 1, "endColumnIndex": 6}, "cell": {"userEnteredFormat": {"horizontalAlignment": "RIGHT", "numberFormat": {"type": "PERCENT", "pattern": '"Vol "+0%;"Vol "-0%;"Vol 0%"'}}}, "fields": "userEnteredFormat(horizontalAlignment,numberFormat)"}})
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 26, "endRowIndex": 31, "startColumnIndex": 0, "endColumnIndex": 1}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}, "numberFormat": {"type": "PERCENT", "pattern": '"Harga "+0%;"Harga "-0%;"Harga 0%"'}}}, "fields": "userEnteredFormat(backgroundColorStyle,textFormat,numberFormat)"}})
    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 26, "endRowIndex": 31, "startColumnIndex": 1, "endColumnIndex": 6}, "cell": {"userEnteredFormat": {"horizontalAlignment": "RIGHT", "numberFormat": {"type": "NUMBER", "pattern": FMT_JT}}}, "fields": "userEnteredFormat(horizontalAlignment,numberFormat)"}})

    return reqs


def _build_panduan_taktis_requests(
    sid_panduan: int,
    entity_name: str,
    cutoff_period: str,
) -> list[dict[str, Any]]:
    """Membangun sheet Panduan_Taktis (tab paling kiri) sesuai struktur 9 tab kerja + Simulasi_WhatIf."""
    rows: list[list[str]] = []
    row_styles: list[tuple[int, str]] = []

    def add_row(b: str = "", c: str = "", d: str = "", e: str = "", kind: str = "body") -> None:
        row_styles.append((len(rows), kind))
        rows.append(["", b, c, d, e, ""])

    add_row(kind="spacer")
    add_row("PANDUAN TAKTIS WORKBOOK ANALYST", "", "", "", kind="banner_title")
    add_row(
        f"{entity_name} | Cutoff: {cutoff_period} | 11 Sheet Standar (Panduan + 9 Tab Kerja + Data_Deret_12B) & Sumber Live 05 - Reporting",
        "", "", "", kind="banner_sub",
    )
    add_row(kind="spacer")

    add_row("1. ALUR BACA CEPAT 5 MENIT (URUTAN KERJA BULANAN)", "", "", "", kind="sec_hdr")
    add_row("Langkah", "Tab Tujuan", "Fokus Pemeriksaan", "Keputusan Taktis", kind="tbl_hdr")
    add_row("Langkah 1 (Cek Kinerja)", "Laba_Rugi (A:R)", "Lihat warna hijau/merah pada Blok 1 MTD (BvA Rp/% dan FvA Rp/%) serta Blok 2 YTD (BvA dan YoY %), lalu centang Temuan & Rekomendasi di bawah tabel.", "Identifikasi cepat penyimpangan dan pilih 2 hingga 3 poin terbaik untuk otomatis tampil di 05 - Reporting.", kind="body")
    add_row("Langkah 2 (Saring & Bedah)", "Skenario_dan_Target", "Cek akun Wajib_Akar_Masalah = True (Blok atas), lalu baca penyebab omzet PVM dan daftar R&O (Blok bawah).", "Fokuskan waktu rapat hanya pada pos material lalu siapkan mitigasi untuk risiko berstatus Watch.", kind="body")
    add_row("Langkah 3 (Cek Detail & Kas)", "Analisis_Pendukung, Arus_Kas & Proyeksi_Kas", "Lihat DSO/DIO/DPO, CapEx, tren MoM/YoY, akurasi proyeksi (WAPE & FVA), serta ketahanan kas 6 bulan.", "Pastikan kas aman di atas batas 14H dan proyeksi mengikuti baseline algoritmik bila FVA negatif.", kind="body")
    add_row("Langkah 4 (Uji Skenario)", "Simulasi_WhatIf", "Pilih periode basis (Bulan, YTD, Q1..Q4, atau FY), ubah sel kuning (Harga, Volume, HPP, OpEx), lalu baca dampak Anggaran & Matriks 5x5.", "Uji dampak kenaikan harga atau efisiensi biaya lintas siklus secara instan tanpa mengubah angka aktual maupun Reporting.", kind="body")
    add_row(kind="spacer")

    add_row("2. CARA MEMBACA GRID SERAGAM 5 TAB UTAMA FAT (BULANAN A:R vs KUARTALAN)", "", "", "", kind="sec_hdr")
    add_row("Rentang Kolom / Lokasi", "Nama Blok", "Isi & Logika Rumus", "Cara Pakai & Kegunaan Taktis", kind="tbl_hdr")
    add_row("Kolom A:D (Beku)", "Identitas & Polaritas", "Account_ID, Account_Name, Unit (Rp, %, x), dan Polarity (+1 atau -1). Baris 1-3 dan kolom A:D dibekukan serta dilindungi peringatan (A1:D10).", "Polarity +1 berarti makin besar makin baik (Pendapatan, Laba, Kas); -1 berarti makin kecil makin baik (HPP, OpEx, Utang).", kind="body")
    add_row("Kolom E:K", "Blok 1: MTD (Bulan Berjalan)", "MTD Act (E), MTD Bud (F), BvA Rp (G), BvA % (H), MTD Fc Prev (I), FvA Rp (J), FvA % (K). Pada tutup buku bulanan, MTD = 1 bulan penuh.", "Membandingkan realisasi bulan berjalan terhadap anggaran (BvA) dan proyeksi bulan lalu (FvA). Seluruh kolom varians (G, H, J, K) berwarna hijau/merah otomatis.", kind="body")
    add_row("Kolom L:Q", "Blok 2: YTD (Jan s.d. Cutoff)", "YTD Act (L), YTD Bud (M), BvA Rp (N), BvA % (O), YTD PY (P), YoY % (Q). Dihitung otomatis via SUMPRODUCT/INDEX dari Data_Deret_12B.", "Menilai kinerja kumulatif awal tahun hingga bulan berjalan terhadap anggaran YTD dan realisasi tahun lalu (PY).", kind="body")
    add_row("Kolom R", "Catatan / R&O", "Kolom catatan singkat analis untuk menjelaskan penyebab varians atau tindak lanjut.", "Memudahkan tim keuangan membaca konteks angka tanpa membuka dokumen terpisah.", kind="body")
    add_row("Khusus Siklus Kuartalan", "Blok 3, 4 (Kanan) & Blok 5, 6 (Bawah)", "Blok 3 (FY LE & FoF, S:X) dan Blok 4 (Rolling 12M, Y:AA) tampil di kanan Catatan; Blok 5 (Deret Ac+Fc 12B) & Blok 6 (Budget & FC Prev 12B) tampil di bawah tabel utama.", "Tidak ditampilkan pada siklus Bulanan agar layar tetap ringkas 18 kolom. Seluruh data bulanan tetap hidup di tab tersembunyi Data_Deret_12B.", kind="body")
    add_row(kind="spacer")

    add_row("3. ATURAN WARNA, PENGAMAN N/M, DAN KONEKSI LIVE KE 05 - REPORTING", "", "", "", kind="sec_hdr")
    add_row("Indikator / Aturan", "Tampilan di Sheet", "Arti Teknis", "Hal yang Harus Diperhatikan", kind="tbl_hdr")
    add_row("Positif / Favorable [F]", "Hijau Teal, angka positif (+)", "Rumus =(Aktual - Pembanding) * Polarity bernilai > 0.", "Selalu menguntungkan: pendapatan di atas target atau biaya lebih hemat dari anggaran/proyeksi.", kind="green_row")
    add_row("Negatif / Unfavorable [U]", "Merah Crimson, angka negatif (-)", "Rumus =(Aktual - Pembanding) * Polarity bernilai < 0.", "Selalu merugikan: pendapatan di bawah target atau biaya melebihi anggaran/proyeksi.", kind="red_row")
    add_row("Sel Input & Pengaman N/M", "Kuning Amber / Teks N/M", "Sel kuning di Simulasi_WhatIf bebas diubah; N/M muncul otomatis bila basis nominal < Rp 1.000.000.", "Mengubah sel kuning di Simulasi_WhatIf 100% terisolasi dan tidak mengubah laporan aktual.", kind="amber_row")
    add_row("Koneksi Live Reporting", "Data_Deret_12B -> Data_5_FAT", "Tab tersembunyi Data_Deret_12B menyalurkan ringkasan MTD/YTD, deret 12 bulan, serta 20 baris Temuan & Rekomendasi ber-checkbox ke 05 - Reporting melalui 7 blok IMPORTRANGE.", "Suntingan MTD Act (E) atau centang kotak Pilih di bawah 5 tab utama otomatis memperbarui KPI, tabel, grafik, dan kotak Temuan utama di 05 - Reporting.", kind="body")
    add_row(kind="spacer")

    add_row("4. PETA FUNGSI SELURUH SHEET WORKBOOK ANALYST", "", "", "", kind="sec_hdr")
    add_row("Nama Sheet", "Kelompok", "Informasi Utama di Dalam Sheet", "Kegunaan Taktis & Koneksi", kind="tbl_hdr")
    sheets_info = [
        ("Data_Fakta_Terpadu", "Fondasi Data", "Tabel terstruktur fakta baku per akun (Entity, Statement, Account, Unit, Polarity, Period, Version, Amount, Driver_Tag).", "Rujukan audit cepat kode akun dan polaritas sumber."),
        ("Laba_Rugi", "Tab Utama FAT (A:R)", "13 pos Laba Rugi (Pendapatan, HPP Eksternal/IC, Laba Kotor, OpEx, EBITDA, EBIT, Pajak, Laba Bersih, 3 Margin %).", "Sumber live tab Laba Rugi di 05 - Reporting."),
        ("Neraca", "Tab Utama FAT (A:R)", "13 pos Neraca seimbang A = L + E (Kas, Piutang, Persediaan, Aset Tetap, Utang Usaha, Utang Pajak, Liabilitas, Ekuitas).", "Sumber live Neraca 3 periode dan 4 Rasio Kesehatan di 05 - Reporting."),
        ("Arus_Kas", "Tab Utama FAT (A:R)", "13 pos arus kas langsung (Penerimaan, HPP, OpEx, Pajak/WC, CFO, CFI, CFF, FCF, Saldo Kas, Konversi Kas %, Ketahanan Hari).", "Sumber live Arus Kas, Waterfall, dan COMBO Kualitas Laba vs Kas di Reporting."),
        ("Proyeksi_Kas", "Tab Utama FAT (A:R)", "9 pos proyeksi kas 6 bulan (Saldo Awal, Kas Masuk, Kas Keluar, Arus Bersih, Skenario Dasar, Buffer 14H, 2 Stres, Batas 14H).", "Sumber live tab Proyeksi Kas 6 bulan di 05 - Reporting."),
        ("Pajak", "Tab Utama FAT (A:R)", "7 pos pajak (DPP PPh Badan, PPh Badan Kini, DPP PPN, PPN Keluaran 11%, Kredit PPN Masukan, PPN Neto, ETR %).", "Sumber live tab Pajak dan Rincian Utang Pajak Buku di 05 - Reporting."),
        ("Analisis_Pendukung", "Gabungan 4 Blok", "Susunan vertikal: (1) Modal_Kerja (DSO/DIO/DPO), (2) Belanja_Modal (CapEx), (3) Hist_Trend (MoM/YoY/R12M), (4) Stat_Proj_FVA (WAPE/FVA).", "Rincian operasional, tren historis, dan akurasi proyeksi statistik dalam satu tab ringkas."),
        ("Skenario_dan_Target", "Gabungan 2 Blok", "Susunan vertikal: (1) Target_Mat (saringan prioritas Wajib_Akar_Masalah), (2) Scenario_RO (bedah PVM 3 faktor & daftar Risiko/Peluang R&O).", "Panduan rapat evaluasi: menyaring akun material, membedah penyebab omzet, dan menilai risiko bulan depan."),
        ("Simulasi_WhatIf", "Kalkulator Interaktif", "Blok A Input (dropdown periode + 4 tuas %), Blok B Dampak Laba Rugi & Kas otomatis, Blok C Matriks Sensitivitas 5x5 Harga vs Volume.", "Uji cepat skenario kenaikan harga, penurunan volume, atau efisiensi biaya secara terisolasi."),
        ("Data_Deret_12B (Tersembunyi)", "Penyangga Live", "Menyimpan sakelar Is_Actual_Period, cermin MTD/YTD, serta deret bulanan 12 bulan (Ac+Fc, Budget, FC Prev).", "Menjaga tab bulanan tetap bersih sekaligus memasok rumus YTD, Simulasi_WhatIf, dan 05 - Reporting."),
    ]
    for s_name, grp, isi, keg in sheets_info:
        add_row(s_name, grp, isi, keg, kind="body")
    add_row(kind="spacer")

    add_row("5. KAMUS SINGKATAN DAN ISTILAH WORKBOOK ANALYST", "", "", "", kind="sec_hdr")
    add_row("Singkatan", "Kepanjangan", "Arti Singkat", "Lokasi Pemakaian Utama", kind="tbl_hdr")
    abbrs = [
        ("MTD", "Month to Date", "Akumulasi tanggal 1 s.d. batas bulan berjalan (tutup buku bulanan = 1 bulan penuh).", "Blok 1 (E:K) di 5 tab utama"),
        ("YTD", "Year to Date", "Akumulasi dari 1 Januari sampai bulan cutoff periode berjalan.", "Blok 2 (L:Q) di 5 tab utama"),
        ("PY", "Prior Year", "Realisasi periode yang sama pada tahun sebelumnya.", "Kolom P (YTD PY)"),
        ("BvA / FvA", "Budget vs Actual / Forecast vs Actual", "Selisih realisasi aktual terhadap anggaran (BvA) dan proyeksi siklus bulan lalu (FvA) dalam Rp & %.", "Kolom G:H, J:K, N:O"),
        ("FY LE / FoF", "Full Year Latest Estimate / Forecast on Forecast", "Perkiraan setahun penuh (Ac+Fc) dan pergeseran antar-proyeksi (tampil pada siklus Kuartalan).", "Blok 3 (siklus Kuartalan)"),
        ("R12M / MoM / YoY", "Rolling 12M / Bulanan / Tahunan", "Akumulasi 12 bulan bergulir, pertumbuhan dibanding bulan lalu (MoM), dan tahun lalu (YoY).", "Kolom Q & Analisis_Pendukung"),
        ("N/M & [F] / [U]", "Not Meaningful & Favorable / Unfavorable", "N/M jika basis nominal < Rp 1 Juta; [F] menguntungkan (hijau, +); [U] merugikan (merah, -).", "Seluruh kolom varians"),
        ("HPP / OpEx / EBITDA / EBIT", "Pos Laba Rugi Utama", "Biaya langsung (HPP), biaya tetap outlet (OpEx), laba operasi sebelum/sesudah D&A (EBITDA/EBIT).", "Tab Laba_Rugi & Simulasi_WhatIf"),
        ("CFO / CFI / CFF / FCF", "Arus Kas Operasi / Investasi / Pendanaan / Bebas", "Pecahan arus kas bersih menurut aktivitas serta kas bebas setelah belanja modal (FCF).", "Tab Arus_Kas"),
        ("DSO / DIO / DPO", "Days Sales / Inventory / Payable Outstanding", "Rata-rata hari penagihan piutang (DSO), perputaran stok (DIO), dan pembayaran utang (DPO).", "Tab Analisis_Pendukung"),
        ("DPP / ETR / TTC", "Dasar Pengenaan / Tarif Efektif / Total Kontribusi Pajak", "Basis hitung pajak (DPP), tarif pajak efektif (ETR), dan total kontribusi pajak (TTC).", "Tab Pajak"),
        ("PVM / R&O", "Price-Volume-Mix / Risks & Opportunities", "Dekomposisi perubahan omzet (Volume, Bauran, Harga) dan daftar risiko/peluang berbobot peluang.", "Tab Skenario_dan_Target"),
        ("WAPE / FVA / P10-P90 / OLS", "Akurasi Proyeksi & Pita Probabilitas", "Kesalahan proyeksi (WAPE), nilai tambah manajer (FVA), rentang konservatif-optimistis, dan regresi OLS.", "Tab Analisis_Pendukung"),
        ("What-If / Sensitivitas", "Simulasi Asumsi & Matriks 5x5", "Uji dampak perubahan harga, volume, HPP, dan OpEx terhadap laba bersih dan kas secara terisolasi.", "Tab Simulasi_WhatIf"),
    ]
    for ab, kep, arti, lok in abbrs:
        add_row(ab, kep, arti, lok, kind="body")

    check_indonesian_prose_hygiene("\n".join(" ".join(r) for r in rows), field_label="Panduan_Taktis")

    reqs: list[dict[str, Any]] = [
        {"updateSheetProperties": {"properties": {"sheetId": sid_panduan, "tabColorStyle": {"rgbColor": M_HDR_TEAL}, "gridProperties": {"hideGridlines": True, "frozenRowCount": 3, "rowCount": len(rows) + 4, "columnCount": 6}}, "fields": "tabColorStyle,gridProperties(hideGridlines,frozenRowCount,rowCount,columnCount)"}},
        {"updateCells": {"start": {"sheetId": sid_panduan, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": {"stringValue": cell}} for cell in r]} for r in rows], "fields": "userEnteredValue"}},
        {"repeatCell": {"range": {"sheetId": sid_panduan, "startRowIndex": 0, "endRowIndex": len(rows), "startColumnIndex": 0, "endColumnIndex": 6}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_WHITE}, "wrapStrategy": "WRAP", "verticalAlignment": "MIDDLE", "horizontalAlignment": "LEFT", "textFormat": {"fontFamily": "Arial", "fontSize": 10, "foregroundColorStyle": {"rgbColor": M_SLATE}}}}, "fields": "userEnteredFormat(backgroundColorStyle,wrapStrategy,verticalAlignment,horizontalAlignment,textFormat)"}},
    ]
    for c_idx, px in enumerate([24, 185, 195, 390, 380, 24]):
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid_panduan, "dimension": "COLUMNS", "startIndex": c_idx, "endIndex": c_idx + 1}, "properties": {"pixelSize": px}, "fields": "pixelSize"}})

    zebra = 0
    for r_idx, kind in row_styles:
        if kind == "spacer":
            reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid_panduan, "dimension": "ROWS", "startIndex": r_idx, "endIndex": r_idx + 1}, "properties": {"pixelSize": 14}, "fields": "pixelSize"}})
            zebra = 0
        elif kind == "banner_title":
            reqs.append({"mergeCells": {"range": {"sheetId": sid_panduan, "startRowIndex": r_idx, "endRowIndex": r_idx + 1, "startColumnIndex": 1, "endColumnIndex": 5}, "mergeType": "MERGE_ALL"}})
            reqs.append({"repeatCell": {"range": {"sheetId": sid_panduan, "startRowIndex": r_idx, "endRowIndex": r_idx + 1, "startColumnIndex": 1, "endColumnIndex": 5}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_HDR_TEAL}, "textFormat": {"fontFamily": "Arial", "fontSize": 14, "bold": True, "foregroundColorStyle": {"rgbColor": M_WHITE}}, "padding": {"top": 6, "bottom": 4, "left": 10, "right": 10}}}, "fields": "userEnteredFormat(backgroundColorStyle,textFormat,padding)"}})
            reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid_panduan, "dimension": "ROWS", "startIndex": r_idx, "endIndex": r_idx + 1}, "properties": {"pixelSize": 36}, "fields": "pixelSize"}})
        elif kind == "banner_sub":
            reqs.append({"mergeCells": {"range": {"sheetId": sid_panduan, "startRowIndex": r_idx, "endRowIndex": r_idx + 1, "startColumnIndex": 1, "endColumnIndex": 5}, "mergeType": "MERGE_ALL"}})
            reqs.append({"repeatCell": {"range": {"sheetId": sid_panduan, "startRowIndex": r_idx, "endRowIndex": r_idx + 1, "startColumnIndex": 1, "endColumnIndex": 5}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "borders": {"bottom": _bdr(M_TEAL_POS, "SOLID_MEDIUM")}, "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}, "padding": {"top": 4, "bottom": 4, "left": 10, "right": 10}}}, "fields": "userEnteredFormat(backgroundColorStyle,borders,textFormat,padding)"}})
            reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid_panduan, "dimension": "ROWS", "startIndex": r_idx, "endIndex": r_idx + 1}, "properties": {"pixelSize": 28}, "fields": "pixelSize"}})
        elif kind == "sec_hdr":
            reqs.append({"mergeCells": {"range": {"sheetId": sid_panduan, "startRowIndex": r_idx, "endRowIndex": r_idx + 1, "startColumnIndex": 1, "endColumnIndex": 5}, "mergeType": "MERGE_ALL"}})
            reqs.append({"repeatCell": {"range": {"sheetId": sid_panduan, "startRowIndex": r_idx, "endRowIndex": r_idx + 1, "startColumnIndex": 1, "endColumnIndex": 5}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "borders": {"left": _bdr(M_HDR_TEAL, "SOLID_THICK"), "bottom": _bdr(M_TEAL_POS)}, "textFormat": {"fontFamily": "Arial", "fontSize": 11, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}, "padding": {"left": 8}}}, "fields": "userEnteredFormat(backgroundColorStyle,borders,textFormat,padding)"}})
            reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid_panduan, "dimension": "ROWS", "startIndex": r_idx, "endIndex": r_idx + 1}, "properties": {"pixelSize": 30}, "fields": "pixelSize"}})
            zebra = 0
        elif kind == "tbl_hdr":
            reqs.append({"repeatCell": {"range": {"sheetId": sid_panduan, "startRowIndex": r_idx, "endRowIndex": r_idx + 1, "startColumnIndex": 1, "endColumnIndex": 5}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_HDR_TEAL}, "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": M_WHITE}}, "padding": {"top": 4, "bottom": 4, "left": 6, "right": 6}}}, "fields": "userEnteredFormat(backgroundColorStyle,textFormat,padding)"}})
            reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid_panduan, "dimension": "ROWS", "startIndex": r_idx, "endIndex": r_idx + 1}, "properties": {"pixelSize": 28}, "fields": "pixelSize"}})
            zebra = 0
        else:
            bg = M_ZEBRA if zebra % 2 == 1 else M_WHITE
            txt_col = M_INK
            if kind == "green_row":
                bg, txt_col = M_TEAL_BADGE_BG, M_TEAL_TXT
            elif kind == "red_row":
                bg, txt_col = M_CRIMSON_BG, M_CRIMSON_TXT
            elif kind == "amber_row":
                bg, txt_col = C_AMBER_BG, C_AMBER_TXT
            zebra += 1
            reqs.append({"repeatCell": {"range": {"sheetId": sid_panduan, "startRowIndex": r_idx, "endRowIndex": r_idx + 1, "startColumnIndex": 1, "endColumnIndex": 5}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": bg}, "borders": {"bottom": _bdr(M_BORDER), "left": _bdr(M_BORDER), "right": _bdr(M_BORDER)}, "padding": {"top": 5, "bottom": 5, "left": 6, "right": 6}}}, "fields": "userEnteredFormat(backgroundColorStyle,borders,padding)"}})
            reqs.append({"repeatCell": {"range": {"sheetId": sid_panduan, "startRowIndex": r_idx, "endRowIndex": r_idx + 1, "startColumnIndex": 1, "endColumnIndex": 2}, "cell": {"userEnteredFormat": {"textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": txt_col}}}}, "fields": "userEnteredFormat.textFormat"}})
            max_len = max(len(rows[r_idx][3]), len(rows[r_idx][4]), int(len(rows[r_idx][2]) * 1.6))
            px_h = max(32, min(72, max(2, (max_len // 46) + 1) * 18 + 10))
            reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid_panduan, "dimension": "ROWS", "startIndex": r_idx, "endIndex": r_idx + 1}, "properties": {"pixelSize": px_h}, "fields": "pixelSize"}})

    return reqs


def build_opsi1_analyst_batch_requests(
    statements: Mapping[str, Any],
    analytics_bundle: Mapping[str, Any],
    sheet_ids_by_tab: Mapping[str, int],
    monthly_history: Sequence[Mapping[str, Any]] | None = None,
    cycle_mode: str | None = None,
    curated_findings: Mapping[str, Any] | None = None,
    unit_driver_profile: Mapping[str, Any] | None = None,
    multi_year_history: Mapping[str, Mapping[str, float]] | None = None,
) -> dict[str, Any]:
    """Menyusun batchUpdate lengkap workbook 04 - Analyst (11 sheet: Panduan, 5 FAT, Analisis_Pendukung, Skenario_dan_Target, Simulasi_WhatIf, Data_Deret_12B)."""
    from engine.period_comparison import build_cycle_comparison_payload, load_duckdb_multi_year_history

    entity_id = statements["entity_id"]
    entity_name = statements["entity_name"]
    cutoff_period = statements["period_id"]
    period_ctrl = compute_period_control_flags(cutoff_period)
    flags = period_ctrl["is_actual_period_flags"]
    from engine.reporting_release import cycle_name
    effective_cycle = {"Bulanan":"monthly","Triwulanan":"quarterly","Tahunan":"annual"}[cycle_name(cycle_mode or period_ctrl["cycle_type"])]
    include_quarterly_blocks = effective_cycle in ("quarterly", "annual")
    s12 = _derive_12m_series(statements, monthly_history)

    resolved_myh = multi_year_history if multi_year_history is not None else statements.get("source_periods",{}).get("actual")
    if resolved_myh is None:
        db_default = VERIFAT_ROOT / "state" / "analytics" / "verifat_history.duckdb"
        resolved_myh = load_duckdb_multi_year_history(db_default, str(entity_id), str(cutoff_period)) if db_default.exists() else {}
    comparison_payload = build_cycle_comparison_payload(
        statements=statements,
        multi_year_history=resolved_myh,
        s12_current_year=s12,
        effective_cycle=effective_cycle,
    )

    resolved_profile: Mapping[str, Any] | None = unit_driver_profile
    if resolved_profile is None:
        profile_path = VERIFAT_ROOT / "config" / "entities" / entity_id / "unit_driver_profile.json"
        if profile_path.exists():
            resolved_profile = json.loads(profile_path.read_text(encoding="utf-8"))

    lr = statements["laba_rugi"]
    nr = statements["neraca"]
    ak = statements["arus_kas"]
    pk = statements["proyeksi_kas"]
    pj = statements["pajak"]

    reqs: list[dict[str, Any]] = []

    if "Panduan_Taktis" in sheet_ids_by_tab:
        reqs.extend(_build_panduan_taktis_requests(int(sheet_ids_by_tab["Panduan_Taktis"]), entity_name, cutoff_period))

    # 1. Tab Data_Fakta_Terpadu
    sid_fact = int(sheet_ids_by_tab["Data_Fakta_Terpadu"])
    sources = statements.get("source_periods",{})
    if not sources and (resolved_myh or monthly_history):
        from engine.period_comparison import _derive_month_metrics
        historic = resolved_myh or {r["period_id"]:r for r in monthly_history}
        sources = {"actual":{pid:_derive_month_metrics(data) for pid,data in historic.items() if pid<=cutoff_period}}
    fact_rows = [["Entity_ID","Statement_Type","Account_ID","Account_Name","Unit","Polarity","Period_YYYYMM","Version","Amount","Driver_Tag"]]
    specs = {code:(tab,label,unit,pol) for tab,items in METRICS_BY_TAB.items() for code,label,unit,pol,_ in items}
    for basis,periods in sources.items():
        for pid,accounts in sorted(periods.items()):
            for code,value in sorted(accounts.items()):
                if code in specs:
                    tab,label,unit,pol = specs[code]
                    fact_rows.append([entity_id,tab,code,label,unit,pol,pid,basis,value,""])
    reqs.append({"updateSheetProperties": {"properties": {"sheetId": sid_fact, "gridProperties": {"rowCount": max(20, len(fact_rows) + 5), "columnCount": 10, "frozenRowCount": 1}}, "fields": "gridProperties(rowCount,columnCount,frozenRowCount)"}})
    reqs.append({"updateCells": {"start": {"sheetId": sid_fact, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in fact_rows], "fields": "userEnteredValue"}})
    reqs.extend(_style_table_sheet(sid_fact, len(fact_rows), 10, col_widths=[100, 120, 100, 220, 60, 75, 110, 90, 140, 140], rp_cols=[8], header_row=0))
    reqs.append({
        "addTable": {
            "table": {
                "name": "Data_Fakta_Terpadu_Tbl",
                "range": {"sheetId": sid_fact, "startRowIndex": 0, "endRowIndex": len(fact_rows), "startColumnIndex": 0, "endColumnIndex": 10},
                "columnProperties": [
                    {"columnIndex": 0, "columnName": "Entity_ID", "columnType": "TEXT"},
                    {"columnIndex": 1, "columnName": "Statement_Type", "columnType": "TEXT"},
                    {"columnIndex": 2, "columnName": "Account_ID", "columnType": "TEXT"},
                    {"columnIndex": 3, "columnName": "Account_Name", "columnType": "TEXT"},
                    {"columnIndex": 4, "columnName": "Unit", "columnType": "TEXT"},
                    {"columnIndex": 5, "columnName": "Polarity", "columnType": "DOUBLE"},
                    {"columnIndex": 6, "columnName": "Period_YYYYMM", "columnType": "TEXT"},
                    {"columnIndex": 7, "columnName": "Version", "columnType": "TEXT"},
                    {"columnIndex": 8, "columnName": "Amount", "columnType": "DOUBLE"},
                    {"columnIndex": 9, "columnName": "Driver_Tag", "columnType": "TEXT"},
                ],
            }
        }
    })

    cutoff_idx = int(cutoff_period[5:])-1
    calendar = [f"{cutoff_period[:4]}-{n:02d}" for n in range(1,13)]
    tab_defs = {}
    for tab,items in METRICS_BY_TAB.items():
        tab_defs[tab] = []
        for code,label,unit,pol,nature in items:
            pids = [row["period_id"] for row in pk["months"][:6]] if tab=="Proyeksi_Kas" else calendar
            def series(basis):
                return [sources.get(basis,{}).get(pid,{}).get(code,"n.a.") for pid in pids]
            budget, forecast = series("budget"),series("forecast")
            actual = series("actual")
            current = [a if pid<=cutoff_period else f for pid,a,f in zip(pids,actual,forecast)]
            index = 0 if tab=="Proyeksi_Kas" else cutoff_idx
            if tab=="Proyeksi_Kas":
                current += ["n.a."]*6
                budget += ["n.a."]*6
                forecast += ["n.a."]*6
            tab_defs[tab].append((code,label,unit,pol,nature,current[index],budget[index],forecast[index],
                                  "",current,budget,forecast))
    fva_res = {"wape_algo_pct":"n.a.","wape_mgr_pct":"n.a.","fva_pp":"n.a.","recommendation":"Arsip prakiraan algoritme dan manajer diperlukan."}
    pvm = {"volume_effect_idr":"n.a.","mix_effect_idr":"n.a.","price_effect_idr":"n.a."}
    if curated_findings is not None:
        curated_by_tab = validate_curated_findings(dict(curated_findings),statements=dict(statements),
            analytics_bundle=dict(analytics_bundle),unit_driver_profile=resolved_profile,s12=dict(s12))
        curated_source = "agent_curated_findings"
    else:
        curated_by_tab = {tab:[(False,"","","","","") for _ in range(4)] for tab in UNIFORM_FAT_TABS}
        curated_source = "unavailable"

    use_ap = "Analisis_Pendukung" in sheet_ids_by_tab
    if "Data_Deret_12B" in sheet_ids_by_tab:
        reqs.extend(_build_data_deret_12b_requests(
            int(sheet_ids_by_tab["Data_Deret_12B"]),
            tab_defs,
            flags,
            period_ctrl["actual_months_count"],
            use_analisis_pendukung=use_ap,
            effective_cycle=effective_cycle,
            comparison_payload=comparison_payload, statements=statements,
        ))

    # 3. Bangun 5 Tab Utama FAT (Mode Bulanan A:R = 18 kol + Blok Kurasi Temuan & Rekomendasi ber-checkbox; Mode Kuartalan/Tahunan tambah Blok 3..6)
    n_cols_fat = 27 if include_quarterly_blocks else 18
    widths_fat = (
        [95, 225, 52, 62]
        + [118, 118, 112, 82, 118, 112, 82]
        + [124, 124, 116, 82, 124, 82]
        + [200]
        + ([126, 126, 116, 82, 122, 112, 116, 116, 86] if include_quarterly_blocks else [])
    )
    rp_cols_fat = [4, 5, 6, 8, 9, 11, 12, 13, 15] + ([18, 19, 20, 22, 23, 24, 25] if include_quarterly_blocks else [])
    pct_cols_fat = [7, 10, 14, 16] + ([21, 26] if include_quarterly_blocks else [])
    cf_cols_fat = [6, 7, 9, 10, 13, 14, 16] + ([20, 21, 23, 26] if include_quarterly_blocks else [])

    for tab_name in UNIFORM_FAT_TABS:
        sid = int(sheet_ids_by_tab[tab_name])
        rows = _uniform_header_rows(tab_name, entity_name, cutoff_period, include_quarterly_blocks)
        deret_base = DERET_START_ROW[tab_name]
        items = tab_defs[tab_name]
        for idx_offset, item in enumerate(items):
            acc_id, acc_name, unit, pol, nature, m_val, b_val, fcp_val, note, acfc_12, _bud_12, fcp_12 = item
            rows.append(_make_uniform_data_row(
                row_num=4 + idx_offset,
                deret_row=deret_base + idx_offset,
                tab_name=tab_name,
                acc_id=acc_id, acc_name=acc_name, unit=unit, polarity=pol, nature=nature,
                monthly_val=m_val, bud_val=b_val, fc_prev_val=fcp_val, note=note,
                acfc_12=acfc_12, fcp_12=fcp_12, include_quarterly_blocks=include_quarterly_blocks,
                actual_months_count=period_ctrl["actual_months_count"],
                ytd_py_val=comparison_payload["ytd_py_by_acc"].get(acc_id, "n.a."),
            ))
        main_end_row = len(rows)

        # Blok Kurasi Temuan & Rekomendasi (selalu tepat 2 baris di bawah tabel utama -> koordinat tetap lintas siklus!)
        rows.append([""] * n_cols_fat)
        rows.append([""] * n_cols_fat)
        cur_title_r0 = len(rows)
        rows.append(["ANALISIS & KURASI", "", "", "", "TEMUAN BERBASIS DATA & REKOMENDASI TINDAKAN (CENTANG KOTAK UNTUK MENAMPILKAN DI 05 - REPORTING)"] + [""] * (n_cols_fat - 5))
        cur_hdr_r0 = len(rows)
        rows.append(["Pilih", "Prioritas", "Topik / Pos", "", "Temuan Berbasis Data", "", "", "", "", "", "", "Rekomendasi Tindakan", "", "", "", "", "PIC & Target", ""] + [""] * (n_cols_fat - 18))
        cur_data_start_r0 = len(rows)
        for sel_b, prio, topik, temuan, rekom, pic_tgt in curated_by_tab[tab_name]:
            rows.append([sel_b, prio, topik, "", temuan, "", "", "", "", "", "", rekom, "", "", "", "", pic_tgt, ""] + [""] * (n_cols_fat - 18))
        cur_data_end_r0 = len(rows)

        sub_block_ranges: list[tuple[int, int, int]] = []
        if include_quarterly_blocks:
            for b_title, start_col0 in (
                ("BLOK 5: DERET BULANAN AC+FC 12 BULAN (JAN..DES)", 17),
                ("BLOK 6A: ARSIP BUDGET 12 BULAN (JAN..DES)", 29),
                ("BLOK 6B: ARSIP FC PREV 12 BULAN (JAN..DES)", 41),
            ):
                rows.append([""] * n_cols_fat)
                title_r0 = len(rows)
                rows.append([b_title] + [""] * (n_cols_fat - 1))
                hdr_r0 = len(rows)
                rows.append(["Account_ID", "Account_Name", "Unit", "Nature"] + list(MONTHS_ID) + [""] * (n_cols_fat - 16))
                for idx_offset, item in enumerate(items):
                    d_r = deret_base + idx_offset
                    month_refs = [f"='Data_Deret_12B'!{_col_letter(start_col0 + m_i)}{d_r}" for m_i in range(12)]
                    rows.append([item[0], item[1], item[2], item[4]] + month_refs + [""] * (n_cols_fat - 16))
                sub_block_ranges.append((title_r0, hdr_r0, len(rows)))

        reqs.append({"updateSheetProperties": {"properties": {"sheetId": sid, "gridProperties": {"rowCount": max(34, len(rows) + 6), "columnCount": n_cols_fat, "frozenRowCount": 3, "frozenColumnCount": 4}}, "fields": "gridProperties(rowCount,columnCount,frozenRowCount,frozenColumnCount)"}})
        reqs.append({"updateCells": {"start": {"sheetId": sid, "rowIndex": 0, "columnIndex": 0}, "rows": [{"values": [{"userEnteredValue": _uev(c)} for c in r]} for r in rows], "fields": "userEnteredValue"}})

        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": 4}, "mergeType": "MERGE_ALL"}})
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 4, "endColumnIndex": n_cols_fat}, "mergeType": "MERGE_ALL"}})
        block_merges = [(0, 4), (4, 11), (11, 17)] + ([(18, 24), (24, 27)] if include_quarterly_blocks else [])
        for c0, c1 in block_merges:
            reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": 1, "endRowIndex": 2, "startColumnIndex": c0, "endColumnIndex": c1}, "mergeType": "MERGE_ALL"}})
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1, "startColumnIndex": 0, "endColumnIndex": n_cols_fat}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_WHITE}, "verticalAlignment": "MIDDLE", "textFormat": {"fontFamily": "Arial", "fontSize": 12, "bold": True, "foregroundColorStyle": {"rgbColor": M_INK}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,textFormat)"}})
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 1, "endRowIndex": 2, "startColumnIndex": 0, "endColumnIndex": n_cols_fat}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "verticalAlignment": "MIDDLE", "borders": {"right": _bdr(M_BORDER)}, "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,borders,textFormat)"}})
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": 0, "endIndex": 1}, "properties": {"pixelSize": 32}, "fields": "pixelSize"}})
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": 1, "endIndex": 2}, "properties": {"pixelSize": 24}, "fields": "pixelSize"}})

        reqs.extend(_style_table_sheet(sid, main_end_row, n_cols_fat, widths_fat, rp_cols=rp_cols_fat, pct_cols=pct_cols_fat, header_row=2, end_row=main_end_row))
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 3, "endRowIndex": main_end_row, "startColumnIndex": 17, "endColumnIndex": 18}, "cell": {"userEnteredFormat": {"wrapStrategy": "WRAP"}}, "fields": "userEnteredFormat.wrapStrategy"}})
        for idx_offset, item in enumerate(items):
            r0 = 3 + idx_offset
            if item[2] == "%":
                for c_start, c_end in ((4, 17), (18, n_cols_fat)):
                    if c_start < c_end:
                        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": r0, "endRowIndex": r0 + 1, "startColumnIndex": c_start, "endColumnIndex": c_end}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "PERCENT", "pattern": FMT_PCT}}}, "fields": "userEnteredFormat.numberFormat"}})
            elif item[2] == "x":
                for c_start, c_end in ((4, 17), (18, n_cols_fat)):
                    if c_start < c_end:
                        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": r0, "endRowIndex": r0 + 1, "startColumnIndex": c_start, "endColumnIndex": c_end}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "NUMBER", "pattern": "0.0"}}}, "fields": "userEnteredFormat.numberFormat"}})

        reqs.extend(_add_pos_neg_cf(sid, 3, main_end_row, cf_cols_fat))

        # Gaya Blok Kurasi Temuan & Rekomendasi (menghormati batas freeze kol 4: A, B, C:D | E:K, L:P, Q:R)
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": main_end_row, "endIndex": main_end_row + 2}, "properties": {"pixelSize": 14}, "fields": "pixelSize"}})
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": cur_title_r0, "endRowIndex": cur_title_r0 + 1, "startColumnIndex": 0, "endColumnIndex": 4}, "mergeType": "MERGE_ALL"}})
        reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": cur_title_r0, "endRowIndex": cur_title_r0 + 1, "startColumnIndex": 4, "endColumnIndex": 18}, "mergeType": "MERGE_ALL"}})
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": cur_title_r0, "endRowIndex": cur_title_r0 + 1, "startColumnIndex": 0, "endColumnIndex": 18}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "verticalAlignment": "MIDDLE", "borders": {"left": _bdr(M_HDR_TEAL, "SOLID_THICK"), "bottom": _bdr(M_TEAL_POS)}, "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,verticalAlignment,borders,textFormat)"}})
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": cur_title_r0, "endIndex": cur_title_r0 + 1}, "properties": {"pixelSize": 28}, "fields": "pixelSize"}})

        for r_cur in range(cur_hdr_r0, cur_data_end_r0):
            for c0, c1 in ((2, 4), (4, 11), (11, 16), (16, 18)):
                reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": r_cur, "endRowIndex": r_cur + 1, "startColumnIndex": c0, "endColumnIndex": c1}, "mergeType": "MERGE_ALL"}})
        reqs.extend(_style_table_sheet(sid, cur_data_end_r0, 18, None, header_row=cur_hdr_r0, end_row=cur_data_end_r0))
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": cur_data_start_r0, "endRowIndex": cur_data_end_r0, "startColumnIndex": 0, "endColumnIndex": 18}, "cell": {"userEnteredFormat": {"wrapStrategy": "WRAP", "verticalAlignment": "MIDDLE"}}, "fields": "userEnteredFormat(wrapStrategy,verticalAlignment)"}})
        reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": cur_data_start_r0, "endRowIndex": cur_data_end_r0, "startColumnIndex": 0, "endColumnIndex": 2}, "cell": {"userEnteredFormat": {"horizontalAlignment": "CENTER"}}, "fields": "userEnteredFormat.horizontalAlignment"}})
        reqs.append({"updateDimensionProperties": {"range": {"sheetId": sid, "dimension": "ROWS", "startIndex": cur_data_start_r0, "endIndex": cur_data_end_r0}, "properties": {"pixelSize": 48}, "fields": "pixelSize"}})
        reqs.append({
            "setDataValidation": {
                "range": {"sheetId": sid, "startRowIndex": cur_data_start_r0, "endRowIndex": cur_data_end_r0, "startColumnIndex": 0, "endColumnIndex": 1},
                "rule": {"condition": {"type": "BOOLEAN"}, "showCustomUi": True, "strict": True},
            }
        })
        reqs.append(_add_text_eq_cf(sid, cur_data_start_r0, cur_data_end_r0, 1, "Tinggi", M_CRIMSON_BG, M_CRIMSON_TXT, 0))
        reqs.append(_add_text_eq_cf(sid, cur_data_start_r0, cur_data_end_r0, 1, "Sedang", C_AMBER_BG, C_AMBER_TXT, 1))
        reqs.append(_add_text_eq_cf(sid, cur_data_start_r0, cur_data_end_r0, 1, "Pantau", M_TEAL_BADGE_BG, M_TEAL_TXT, 2))

        for title_r0, hdr_r0, end_r0 in sub_block_ranges:
            reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": title_r0, "endRowIndex": title_r0 + 1, "startColumnIndex": 0, "endColumnIndex": 4}, "mergeType": "MERGE_ALL"}})
            reqs.append({"mergeCells": {"range": {"sheetId": sid, "startRowIndex": title_r0, "endRowIndex": title_r0 + 1, "startColumnIndex": 4, "endColumnIndex": 16}, "mergeType": "MERGE_ALL"}})
            reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": title_r0, "endRowIndex": title_r0 + 1, "startColumnIndex": 0, "endColumnIndex": 16}, "cell": {"userEnteredFormat": {"backgroundColorStyle": {"rgbColor": M_SUBTOTAL_BG}, "borders": {"left": _bdr(M_HDR_TEAL, "SOLID_THICK")}, "textFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColorStyle": {"rgbColor": M_HDR_TEAL}}}}, "fields": "userEnteredFormat(backgroundColorStyle,borders,textFormat)"}})
            reqs.extend(_style_table_sheet(sid, end_r0, 16, widths_fat[:16], rp_cols=list(range(4, 16)), header_row=hdr_r0, end_row=end_r0))
            for idx_offset, item in enumerate(items):
                r_sub = hdr_r0 + 1 + idx_offset
                if item[2] == "%":
                    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": r_sub, "endRowIndex": r_sub + 1, "startColumnIndex": 4, "endColumnIndex": 16}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "PERCENT", "pattern": FMT_PCT}}}, "fields": "userEnteredFormat.numberFormat"}})
                elif item[2] == "x":
                    reqs.append({"repeatCell": {"range": {"sheetId": sid, "startRowIndex": r_sub, "endRowIndex": r_sub + 1, "startColumnIndex": 4, "endColumnIndex": 16}, "cell": {"userEnteredFormat": {"numberFormat": {"type": "NUMBER", "pattern": "0.0"}}}, "fields": "userEnteredFormat.numberFormat"}})

        reqs.append({
            "addProtectedRange": {
                "protectedRange": {
                    "range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 10, "startColumnIndex": 0, "endColumnIndex": 4},
                    "description": f"Kunci identitas & polaritas {tab_name} ({cutoff_period})",
                    "warningOnly": True,
                }
            }
        })

    # 5. Bangun 3 tab ringkas: Analisis_Pendukung, Skenario_dan_Target, Simulasi_WhatIf
    if "Analisis_Pendukung" in sheet_ids_by_tab:
        reqs.extend(_build_analisis_pendukung_requests(
            int(sheet_ids_by_tab["Analisis_Pendukung"]),
            entity_name, cutoff_period, tab_defs, analytics_bundle, fva_res, include_quarterly_blocks,
        ))
    if "Skenario_dan_Target" in sheet_ids_by_tab:
        reqs.extend(_build_skenario_dan_target_requests(
            int(sheet_ids_by_tab["Skenario_dan_Target"]),
            entity_name, cutoff_period, lr, pvm, entity_id=entity_id,
        ))
    if "Simulasi_WhatIf" in sheet_ids_by_tab:
        reqs.extend(_build_simulasi_whatif_requests(
            int(sheet_ids_by_tab["Simulasi_WhatIf"]),
            entity_name, cutoff_period,
            effective_cycle=effective_cycle,
            quarter_label=str(period_ctrl.get("quarter_label", f"{cutoff_period[:4]}-Q4")),
            entity_id=entity_id,
        ))

    return {
        "requests": reqs,
        "period_control": period_ctrl,
        "effective_cycle": effective_cycle,
        "include_quarterly_blocks": include_quarterly_blocks,
        "tabs": list(sheet_ids_by_tab.keys()),
        "pvm_check": pvm,
        "fva_check": fva_res,
        "curated_findings_source": curated_source,
        "comparison_payload": comparison_payload,
    }
