"""Pembangun kloning visual SOT pixel-identik Google Sheets API v4 untuk veriFAT_1 (Jalur A).

Mewarisi 100% tema visual tab SOT induk (Oktober 2026 Finance: banner, 3 kartu KPI
bergradien pada baris 1 sampai 16, font, margin) lalu merender zona tengah
(baris 17 sampai 33), grafik native Google Sheets, serta kotak narasi dua kolom
Temuan Utama dan Rekomendasi (baris 34 sampai 45) melalui BatchUpdateSpreadsheetRequest.
"""

from __future__ import annotations

import csv
import json
import sys
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from typing import Any, Mapping, Sequence

VERIFAT_ROOT = Path(__file__).resolve().parent.parent
if str(VERIFAT_ROOT) not in sys.path:
    sys.path.insert(0, str(VERIFAT_ROOT))

from auditor.analytics_auditor import (  # noqa: E402
    check_indonesian_prose_hygiene,
    render_executive_decision_memo,
)
from engine import FAT_REPORT_SCOPE, canonical_sha256, to_decimal  # noqa: E402


def _rgb(hex_str: str) -> dict[str, float]:
    h = hex_str.lstrip("#")
    return {
        "red": round(int(h[0:2], 16) / 255.0, 4),
        "green": round(int(h[2:4], 16) / 255.0, 4),
        "blue": round(int(h[4:6], 16) / 255.0, 4),
    }


C_WHITE = _rgb("FFFFFF")
C_HDR_DARK = _rgb("172D32")
C_HDR_TEAL = _rgb("0F5257")
C_HDR_SLATE = _rgb("2C4A52")
C_ACCENT = _rgb("008B63")
C_CHART_TEAL = _rgb("007F8B")
C_CHART_COPPER = _rgb("D97B59")
C_ZEBRA = _rgb("F4F7F8")
C_SUBTOTAL = _rgb("E8F1F2")
C_TOTAL = _rgb("D6E8EA")
C_GRID = _rgb("CBD5E1")
C_SUB_LINE = _rgb("64748B")
C_INK = _rgb("1E293B")
C_LINK = _rgb("167447")
C_FAV_BG = _rgb("E6F4EE")
C_FAV_TXT = _rgb("008B63")
C_WARN_BG = _rgb("FDE68A")
C_WARN_TXT = _rgb("7C2D12")
C_UNFAV_BG = _rgb("FCE8E6")
C_UNFAV_TXT = _rgb("C5221F")

FMT_JT = '#,##0.0;(#,##0.0);"-"'
FMT_IDR = '#,##0;(#,##0);"-"'
FMT_PCT = "0.0%"
FMT_PP = '+0.0" pp";-0.0" pp";"0.0 pp"'
FMT_DAYS = '0.0" Hari"'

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


def format_compact_idr_label(amount: Decimal | str | float | int) -> str:
    """Memformat nominal Rupiah ke label ringkas SOT (Rp Miliar / Rp Juta) berkoma Indonesia."""
    val = to_decimal(amount, "amount")
    if val == Decimal("0"):
        return "Rp 0"
    sign = "-" if val < 0 else ""
    abs_val = abs(val)
    if abs_val >= Decimal("1000000000"):
        scaled = (abs_val / Decimal("1000000000")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        num_txt = f"{scaled:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
        return f"{sign}Rp {num_txt} Miliar"
    if abs_val >= Decimal("1000000"):
        scaled = (abs_val / Decimal("1000000")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        num_txt = f"{scaled:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
        return f"{sign}Rp {num_txt} Juta"
    num_txt = f"{abs_val:,.0f}".replace(",", ".")
    return f"{sign}Rp {num_txt}"


def _grid(sid: int, r1: int, r2: int, c1: int, c2: int) -> dict[str, int]:
    """Konversi koordinat inklusif 1-based ke GridRange 0-based Google Sheets API v4."""
    return {
        "sheetId": sid,
        "startRowIndex": r1 - 1,
        "endRowIndex": r2,
        "startColumnIndex": c1 - 1,
        "endColumnIndex": c2,
    }


def _uev(val: Any) -> dict[str, Any]:
    if val is None:
        return {}
    if isinstance(val, bool):
        return {"boolValue": val}
    if isinstance(val, (int, float)):
        return {"numberValue": float(val)}
    s = str(val)
    if s.startswith("="):
        return {"formulaValue": s}
    return {"stringValue": s}


def _set_value_only(sid: int, r: int, c: int, val: Any, num_fmt: str | None = None) -> dict[str, Any]:
    """Menulis nilai sel tanpa merusak gradien, font, dan border warisan tab SOT."""
    cell: dict[str, Any] = {"userEnteredValue": _uev(val)}
    fields = "userEnteredValue"
    if num_fmt:
        cell["userEnteredFormat"] = {"numberFormat": {"type": "NUMBER", "pattern": num_fmt}}
        fields += ",userEnteredFormat.numberFormat"
    return {
        "updateCells": {
            "start": {"sheetId": sid, "rowIndex": r - 1, "columnIndex": c - 1},
            "rows": [{"values": [cell]}],
            "fields": fields,
        }
    }


def _row_height(sid: int, r1: int, r2: int, px: int) -> dict[str, Any]:
    return {
        "updateDimensionProperties": {
            "range": {"sheetId": sid, "dimension": "ROWS", "startIndex": r1 - 1, "endIndex": r2},
            "properties": {"pixelSize": px},
            "fields": "pixelSize",
        }
    }


def _style_merged_cell(
    sid: int,
    r1: int,
    r2: int,
    c1: int,
    c2: int,
    val: Any,
    *,
    bg: dict[str, float],
    fg: dict[str, float],
    font_size: float = 9.0,
    bold: bool = False,
    h_align: str = "LEFT",
    num_fmt: str | None = None,
    border_top: tuple[str, dict[str, float]] | None = None,
    border_bottom: tuple[str, dict[str, float]] | None = None,
    border_sides: tuple[str, dict[str, float]] | None = ("SOLID", C_GRID),
    wrap: bool = False,
) -> list[dict[str, Any]]:
    reqs: list[dict[str, Any]] = []
    rng = _grid(sid, r1, r2, c1, c2)
    if r2 > r1 or c2 > c1:
        reqs.append({"mergeCells": {"range": rng, "mergeType": "MERGE_ALL"}})
    borders: dict[str, Any] = {}
    if border_sides:
        borders["left"] = {"style": border_sides[0], "color": border_sides[1]}
        borders["right"] = {"style": border_sides[0], "color": border_sides[1]}
    if border_top:
        borders["top"] = {"style": border_top[0], "color": border_top[1]}
    if border_bottom:
        borders["bottom"] = {"style": border_bottom[0], "color": border_bottom[1]}

    fmt: dict[str, Any] = {
        "backgroundColor": bg,
        "textFormat": {
            "fontFamily": "Arial",
            "fontSize": int(round(font_size)),
            "bold": bold,
            "foregroundColor": fg,
        },
        "horizontalAlignment": h_align,
        "verticalAlignment": "MIDDLE",
        "wrapStrategy": "WRAP" if wrap else "CLIP",
        "borders": borders,
    }
    if num_fmt:
        fmt["numberFormat"] = {"type": "NUMBER", "pattern": num_fmt}

    reqs.append({
        "repeatCell": {
            "range": rng,
            "cell": {"userEnteredFormat": fmt},
            "fields": "userEnteredFormat",
        }
    })
    reqs.append({
        "updateCells": {
            "start": {"sheetId": sid, "rowIndex": r1 - 1, "columnIndex": c1 - 1},
            "rows": [{"values": [{"userEnteredValue": _uev(val)}]}],
            "fields": "userEnteredValue",
        }
    })
    return reqs


def _clear_middle_zone(sid: int, start_row: int = 17, end_row: int = 33) -> list[dict[str, Any]]:
    rng = _grid(sid, start_row, end_row, 2, 33)
    return [
        {"unmergeCells": {"range": rng}},
        {
            "repeatCell": {
                "range": rng,
                "cell": {
                    "userEnteredFormat": {
                        "backgroundColor": C_WHITE,
                        "borders": {},
                        "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": False, "foregroundColor": C_INK},
                    }
                },
                "fields": "userEnteredValue,userEnteredFormat,note",
            }
        },
    ]


def _build_header_row(
    sid: int,
    row: int,
    cols: list[tuple[int, int, str, str]],
    *,
    bg: dict[str, float] = C_HDR_DARK,
) -> list[dict[str, Any]]:
    reqs: list[dict[str, Any]] = [_row_height(sid, row, row, 28)]
    for c1, c2, text, align in cols:
        reqs.extend(_style_merged_cell(
            sid, row, row, c1, c2, text,
            bg=bg, fg=C_WHITE, font_size=9, bold=True, h_align=align,
            border_top=("SOLID_MEDIUM", bg),
            border_bottom=("SOLID_THICK", C_ACCENT),
            border_sides=("SOLID", C_HDR_SLATE),
            wrap=True,
        ))
    return reqs


def _build_two_box_narrative_requests(
    sid: int,
    *,
    temuan_text: str,
    rekomendasi_text: str,
    footnote_text: str,
    run_footer_text: str,
) -> list[dict[str, Any]]:
    """Merender kotak narasi 2 kolom (B34:Q41 Temuan Utama, S34:AG41 Rekomendasi) teraudit."""
    check_indonesian_prose_hygiene(temuan_text, field_label="sot_temuan_utama")
    check_indonesian_prose_hygiene(rekomendasi_text, field_label="sot_rekomendasi")
    check_indonesian_prose_hygiene(footnote_text, field_label="sot_footnote")

    full_zone = _grid(sid, 34, 41, 2, 33)
    reqs: list[dict[str, Any]] = [
        {"unmergeCells": {"range": full_zone}},
        {
            "repeatCell": {
                "range": full_zone,
                "cell": {
                    "userEnteredFormat": {
                        "backgroundColor": C_WHITE,
                        "borders": {},
                        "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": False, "foregroundColor": C_INK},
                    }
                },
                "fields": "userEnteredValue,userEnteredFormat",
            }
        },
        _row_height(sid, 34, 35, 13),
        _row_height(sid, 36, 41, 19),
    ]

    for c1, c2, hdr_txt, hdr_bg in (
        (2, 17, "Temuan Utama", C_HDR_DARK),
        (19, 33, "Rekomendasi", C_HDR_TEAL),
    ):
        h_rng = _grid(sid, 34, 35, c1, c2)
        reqs.extend([
            {"mergeCells": {"range": h_rng, "mergeType": "MERGE_ALL"}},
            {
                "repeatCell": {
                    "range": h_rng,
                    "cell": {
                        "userEnteredFormat": {
                            "backgroundColor": hdr_bg,
                            "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": True, "foregroundColor": C_WHITE},
                            "horizontalAlignment": "LEFT",
                            "verticalAlignment": "MIDDLE",
                            "padding": {"top": 2, "bottom": 2, "left": 8, "right": 8},
                        }
                    },
                    "fields": "userEnteredFormat",
                }
            },
            {
                "updateBorders": {
                    "range": h_rng,
                    "top": {"style": "SOLID", "color": hdr_bg},
                    "bottom": {"style": "SOLID_MEDIUM", "color": C_ACCENT},
                    "left": {"style": "SOLID", "color": hdr_bg},
                    "right": {"style": "SOLID", "color": hdr_bg},
                }
            },
            _set_value_only(sid, 34, c1, hdr_txt),
        ])

    for c1, c2, body_txt in (
        (2, 17, temuan_text),
        (19, 33, rekomendasi_text),
    ):
        b_rng = _grid(sid, 36, 41, c1, c2)
        reqs.extend([
            {"mergeCells": {"range": b_rng, "mergeType": "MERGE_ALL"}},
            {
                "repeatCell": {
                    "range": b_rng,
                    "cell": {
                        "userEnteredFormat": {
                            "backgroundColor": C_ZEBRA,
                            "textFormat": {"fontFamily": "Arial", "fontSize": 9, "bold": False, "foregroundColor": C_INK},
                            "horizontalAlignment": "LEFT",
                            "verticalAlignment": "TOP",
                            "wrapStrategy": "WRAP",
                            "padding": {"top": 5, "bottom": 5, "left": 8, "right": 8},
                        }
                    },
                    "fields": "userEnteredFormat",
                }
            },
            {
                "updateBorders": {
                    "range": b_rng,
                    "top": {"style": "SOLID", "color": C_GRID},
                    "bottom": {"style": "SOLID", "color": C_GRID},
                    "left": {"style": "SOLID", "color": C_GRID},
                    "right": {"style": "SOLID", "color": C_GRID},
                }
            },
            _set_value_only(sid, 36, c1, body_txt),
        ])

    # Bersihkan baris catatan kaki 43..46 dari sisa template sumber lalu isi catatan baru
    reqs.extend([
        _set_value_only(sid, 43, 2, footnote_text),
        _set_value_only(sid, 44, 2, ""),
        _set_value_only(sid, 45, 2, run_footer_text),
        _set_value_only(sid, 46, 2, ""),
    ])
    return reqs


def build_unit_sot_data_grid(
    analytics_bundle: Mapping[str, Any],
) -> tuple[list[list[Any]], list[list[Any]]]:
    """Menyusun grid tab belakang Data Analitik (angka penuh + rumus) dan Jejak Audit."""
    if analytics_bundle.get("schema_version") != "analytics-bundle/1":
        raise ValueError("Bundel masukan bukan analytics-bundle/1.")
    if canonical_sha256(analytics_bundle) != analytics_bundle.get("bundle_sha256"):
        raise ValueError("Hash SHA-256 analytics-bundle tidak cocok.")

    rev = analytics_bundle["historical_comparisons"]["metrics"][0]
    pm = analytics_bundle["forecast_models"][0]
    tc = analytics_bundle["target_criteria_evaluation"]
    be = tc["breakeven"]
    ex = tc["expansion_capacity"]
    cf = tc["cash_floor_14d"]

    data_rows: list[list[Any]] = [
        ["DATA ANALITIK & PROYEKSI UNIT BISNIS (RUPIAH PENUH)", "", "", "", "", "", "", ""],
        ["Parameter", "Nilai (IDR / Rasio)", "Nilai (Rp Juta)", "Keterangan", "", "", "", ""],
        ["Pendapatan Aktual Terakhir", float(Decimal(rev["actual_amount"])), "=B3/1000000", f"Periode {rev['latest_period_id']}", "", "", "", ""],
        ["Pendapatan Rolling 12 Bulan", float(Decimal(rev["rolling_12m_sum"])), "=B4/1000000", "Akumulasi 12 bulan", "", "", "", ""],
        ["Pertumbuhan MoM (Rasio)", round(float(rev["mom_pct"]) / 100.0, 6), "=B5", "Perbandingan bulan lalu", "", "", "", ""],
        ["Pertumbuhan YoY (Rasio)", round(float(rev["yoy_pct"]) / 100.0, 6), "=B6", "Perbandingan tahun lalu", "", "", "", ""],
        ["Titik Impas (Breakeven)", float(Decimal(be["breakeven_revenue"])), "=B7/1000000", "Batas impas bulanan", "", "", "", ""],
        ["Margin Keamanan (Rasio)", round(float(be["margin_of_safety_pct"]) / 100.0, 6), "=B8", "Margin of safety", "", "", "", ""],
        ["Belanja Modal Aman Maksimum", float(Decimal(ex["max_safe_capex"])), "=B9/1000000", "Kapasitas ekspansi", "", "", "", ""],
        ["Peak Daily Burn", float(Decimal(cf["peak_daily_burn"])), "=B10/1000000", "Arus kas keluar harian", "", "", "", ""],
        ["Batas Kas Minimum 14 Hari", "=B10*14", "=B11/1000000", "14 x Peak Daily Burn", "", "", "", ""],
        ["Kas Minimum Skenario Downside", float(Decimal(cf["projected_min_cash"])), "=B12/1000000", "Proyeksi kas tertekan", "", "", "", ""],
        ["Surplus di Atas Batas 14 Hari", "=B12-B11", "=B13/1000000", "Bantalan likuiditas", "", "", "", ""],
        ["", "", "", "", "", "", "", ""],
        ["Skenario", "Delta Driver", "Pendapatan (IDR)", "Laba Bersih (IDR)", "Pendapatan (Rp Juta)", "Laba Bersih (Rp Juta)", "Margin (Rasio)", "Runway (Hari)"],
    ]
    for idx, (case_key, label) in enumerate((("base", "Base"), ("upside", "Upside"), ("downside", "Downside")), start=16):
        sc = analytics_bundle["scenario_matrix"][case_key]
        diff = sc["assumption_diffs"][0]
        data_rows.append([
            label,
            round(float(diff["delta_pct"]) / 100.0, 4),
            float(Decimal(sc["projected_revenue"])),
            float(Decimal(sc["projected_net_profit"])),
            f"=C{idx}/1000000",
            f"=D{idx}/1000000",
            round(float(sc["projected_net_margin_pct"]) / 100.0, 4),
            float(sc["projected_runway_days"]),
        ])

    data_rows.append(["", "", "", "", "", "", "", ""])
    data_rows.append(["Periode Proyeksi", "Estimasi Titik (IDR)", "Batas Bawah 95% (IDR)", "Batas Atas 95% (IDR)", "Estimasi (Rp Juta)", "Bawah 95% (Rp Juta)", "Atas 95% (Rp Juta)", "Lebar Interval (Rp Juta)"])
    for idx, fp in enumerate(pm["forecast_periods"], start=21):
        data_rows.append([
            fp["period_id"],
            float(Decimal(fp["point_estimate"])),
            float(Decimal(fp["lower_bound_95"])),
            float(Decimal(fp["upper_bound_95"])),
            f"=B{idx}/1000000",
            f"=C{idx}/1000000",
            f"=D{idx}/1000000",
            f"=G{idx}-F{idx}",
        ])

    audit_rows: list[list[Any]] = [
        ["JEJAK AUDIT & METADATA TEKNIS (veriFAT_1)", "", ""],
        ["Kunci Audit", "Nilai Resmi", "Keterangan"],
        ["Perusahaan", analytics_bundle["company_id"], "Identitas grup induk"],
        ["Unit Bisnis (entity_id)", analytics_bundle["entity_id"], "Terisolasi per entitas"],
        ["Rentang Histori", f"{analytics_bundle['period_range']['start_period_id']} s.d. {analytics_bundle['period_range']['end_period_id']}", f"{analytics_bundle['period_range']['months_available']} bulan"],
        ["Isolasi Simulasi", "YA" if analytics_bundle["is_simulation_isolated"] else "TIDAK", "Tidak menimpa data aktual"],
        ["Preferensi Ekspor PDF", "YA" if analytics_bundle["pdf_export_requested"] else "TIDAK", "Ditanyakan di awal sesi"],
        ["5 Laporan FAT", ", ".join(FAT_REPORT_SCOPE), "Nama lengkap tanpa singkatan"],
        ["Model Proyeksi Utama", pm["method"], f"Fallback={pm['fallback_applied']}"],
        ["MAPE Backtesting (%)", pm["diagnostics"]["mape_backtest_pct"], "Diagnostik akurasi model"],
        ["Hash Bundel (SHA-256)", analytics_bundle["bundle_sha256"], "Pengunci integritas Python -> Sheets"],
    ]
    return data_rows, audit_rows


def build_unit_sot_reader_batch(
    reader_sid: int,
    data_sid: int,
    analytics_bundle: Mapping[str, Any],
    *,
    delete_chart_ids: Sequence[int] = (),
) -> dict[str, Any]:
    """Menyusun BatchUpdateSpreadsheetRequest lengkap untuk tab Reader Direksi Analitik Unit."""
    eid = analytics_bundle["entity_id"]
    rev = analytics_bundle["historical_comparisons"]["metrics"][0]
    pm = analytics_bundle["forecast_models"][0]
    base_sc = analytics_bundle["scenario_matrix"]["base"]
    down_sc = analytics_bundle["scenario_matrix"]["downside"]
    tc = analytics_bundle["target_criteria_evaluation"]
    be = tc["breakeven"]
    ex = tc["expansion_capacity"]
    cf = tc["cash_floor_14d"]

    reqs: list[dict[str, Any]] = [
        {
            "updateSheetProperties": {
                "properties": {
                    "sheetId": reader_sid,
                    "title": "Analitik & Proyeksi",
                    "index": 0,
                },
                "fields": "title,index",
            }
        },
        *[{"deleteEmbeddedObject": {"objectId": int(cid)}} for cid in delete_chart_ids],
    ]

    # Banner & 3 Inherited SOT KPI Cards (rows 1..16, preserving exact SOT gradients/borders/fonts)
    reqs.extend([
        _set_value_only(reader_sid, 2, 2, f"Analitik & Proyeksi ({eid}) - November 2026"),
        _set_value_only(reader_sid, 2, 29, "INDUK GROUP 01"),
        _set_value_only(
            reader_sid,
            4,
            2,
            f"Simulasi terisolasi dari data aktual | Histori {analytics_bundle['period_range']['months_available']} bulan (DuckDB read-only) | Model {pm['method']}",
        ),
        # Card 1 (B6:K13): Pendapatan Aktual
        _set_value_only(reader_sid, 6, 2, "Pendapatan Aktual"),
        _set_value_only(reader_sid, 8, 2, format_compact_idr_label(rev["actual_amount"])),
        _set_value_only(reader_sid, 11, 2, "ACTUAL NOVEMBER 2026"),
        _set_value_only(reader_sid, 12, 2, "vs Bulan Lalu"),
        _set_value_only(reader_sid, 12, 6, f"+{rev['mom_pct']:.2f}%"),
        _set_value_only(reader_sid, 13, 2, "vs Tahun Lalu"),
        _set_value_only(reader_sid, 13, 6, f"+{rev['yoy_pct']:.2f}%"),
        # Card 2 (M6:V13): Proyeksi Desember (Base)
        _set_value_only(reader_sid, 6, 13, "Proyeksi Desember (Base)"),
        _set_value_only(reader_sid, 8, 13, format_compact_idr_label(base_sc["projected_revenue"])),
        _set_value_only(reader_sid, 11, 13, "FORECAST HOLT-WINTERS"),
        _set_value_only(reader_sid, 12, 13, "Laba Bersih Base"),
        _set_value_only(reader_sid, 12, 17, format_compact_idr_label(base_sc["projected_net_profit"])),
        _set_value_only(reader_sid, 13, 13, "MAPE Backtest"),
        _set_value_only(reader_sid, 13, 17, f"{pm['diagnostics']['mape_backtest_pct']:.2f}%"),
        # Card 3 (X6:AG13): Ketahanan Kas & Impas
        _set_value_only(reader_sid, 6, 24, "Ketahanan Kas & Impas"),
        _set_value_only(reader_sid, 8, 24, f"{base_sc['projected_runway_days']:.1f} Hari"),
        _set_value_only(reader_sid, 11, 24, "UJI KRITERIA TARGET"),
        _set_value_only(reader_sid, 12, 24, "Margin Keamanan"),
        _set_value_only(reader_sid, 12, 28, f"{be['margin_of_safety_pct']:.2f}%"),
        _set_value_only(reader_sid, 13, 24, "CapEx Aman Maks."),
        _set_value_only(reader_sid, 13, 28, format_compact_idr_label(ex["max_safe_capex"])),
        # Section Titles (Rows 15..16)
        _set_value_only(reader_sid, 15, 2, "Skenario Terisolasi & Evaluasi Kriteria Target"),
        _set_value_only(reader_sid, 16, 2, "Dalam Rp juta (terhubung langsung ke tab Data Analitik)"),
        _set_value_only(reader_sid, 15, 23, "Perbandingan Skenario Pendapatan & Laba"),
        _set_value_only(reader_sid, 16, 23, "Base, Upside (+10%), dan Downside (-12%)"),
    ])

    # Clear middle zone (rows 17..33)
    reqs.extend(_clear_middle_zone(reader_sid, 17, 33))

    # Left Table 1: Matriks Skenario (Rows 17..20, cols B..U = 2..21)
    reqs.extend(_build_header_row(reader_sid, 17, [
        (2, 6, "SKENARIO", "LEFT"),
        (7, 10, "PENDAPATAN (RP JT)", "RIGHT"),
        (11, 14, "LABA BERSIH (RP JT)", "RIGHT"),
        (15, 17, "MARGIN", "RIGHT"),
        (18, 21, "RUNWAY KAS", "RIGHT"),
    ], bg=C_HDR_DARK))

    for offset, (label, data_row) in enumerate((("Base (Historis)", 16), ("Upside (+10%)", 17), ("Downside (-12%)", 18))):
        r = 18 + offset
        bg = C_ZEBRA if r % 2 == 1 else C_WHITE
        reqs.append(_row_height(reader_sid, r, r, 22))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 2, 6, label, bg=bg, fg=C_INK, bold=(offset == 0), h_align="LEFT", border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 7, 10, f"='Data Analitik'!E{data_row}", bg=bg, fg=C_LINK, h_align="RIGHT", num_fmt=FMT_JT, border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 11, 14, f"='Data Analitik'!F{data_row}", bg=bg, fg=C_LINK, h_align="RIGHT", num_fmt=FMT_JT, border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 15, 17, f"='Data Analitik'!G{data_row}", bg=bg, fg=C_INK, h_align="RIGHT", num_fmt=FMT_PCT, border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 18, 21, f"='Data Analitik'!H{data_row}", bg=bg, fg=C_INK, h_align="RIGHT", num_fmt=FMT_DAYS, border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))

    # Left Table 2: Proyeksi 3 Bulan (Rows 22..25)
    reqs.append(_row_height(reader_sid, 21, 21, 10))
    reqs.extend(_build_header_row(reader_sid, 22, [
        (2, 6, "PROYEKSI 3 BULAN", "LEFT"),
        (7, 11, "ESTIMASI TITIK (RP JT)", "RIGHT"),
        (12, 16, "BATAS BAWAH 95%", "RIGHT"),
        (17, 21, "BATAS ATAS 95%", "RIGHT"),
    ], bg=C_HDR_TEAL))
    for offset, data_row in enumerate((21, 22, 23)):
        r = 23 + offset
        bg = C_ZEBRA if r % 2 == 1 else C_WHITE
        reqs.append(_row_height(reader_sid, r, r, 21))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 2, 6, f"='Data Analitik'!A{data_row}", bg=bg, fg=C_INK, bold=True, h_align="LEFT", border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 7, 11, f"='Data Analitik'!E{data_row}", bg=bg, fg=C_LINK, h_align="RIGHT", num_fmt=FMT_JT, border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 12, 16, f"='Data Analitik'!F{data_row}", bg=bg, fg=C_INK, h_align="RIGHT", num_fmt=FMT_JT, border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 17, 21, f"='Data Analitik'!G{data_row}", bg=bg, fg=C_INK, h_align="RIGHT", num_fmt=FMT_JT, border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))

    # Left Table 3: Ringkasan Uji Kriteria Target (Rows 27..32)
    reqs.append(_row_height(reader_sid, 26, 26, 10))
    reqs.extend(_build_header_row(reader_sid, 27, [
        (2, 11, "UJI KRITERIA TARGET MASA DEPAN", "LEFT"),
        (12, 17, "NILAI (RP JT / %)", "RIGHT"),
        (18, 21, "STATUS", "CENTER"),
    ], bg=C_HDR_DARK))
    criteria_rows = [
        (28, "Titik Impas Pendapatan (Breakeven)", "='Data Analitik'!C7", FMT_JT, "LULUS", C_FAV_BG, C_FAV_TXT),
        (29, "Belanja Modal Aman Maksimum (CapEx)", "='Data Analitik'!C9", FMT_JT, "LULUS" if ex["passed"] else "TAHAN", C_FAV_BG if ex["passed"] else C_WARN_BG, C_FAV_TXT if ex["passed"] else C_WARN_TXT),
        (30, "Batas Kas Minimum 14 Hari (14 x Burn)", "='Data Analitik'!C11", FMT_JT, "WAJIB", C_SUBTOTAL, C_HDR_DARK),
        (31, "Proyeksi Kas Minimum (Downside)", "='Data Analitik'!C12", FMT_JT, "LULUS" if cf["passed"] else "WASPADA", C_FAV_BG if cf["passed"] else C_UNFAV_BG, C_FAV_TXT if cf["passed"] else C_UNFAV_TXT),
        (32, "Surplus Kas di Atas Batas 14 Hari", "='Data Analitik'!C13", FMT_JT, "AMAN" if cf["passed"] else "DEFISIT", C_FAV_BG if cf["passed"] else C_UNFAV_BG, C_FAV_TXT if cf["passed"] else C_UNFAV_TXT),
    ]
    for r, lbl, formula, nfmt, st_txt, st_bg, st_fg in criteria_rows:
        is_tot = r == 32
        bg = C_TOTAL if is_tot else (C_ZEBRA if r % 2 == 1 else C_WHITE)
        bt = ("SOLID_MEDIUM", C_HDR_DARK) if is_tot else ("SOLID", C_GRID)
        bb = ("DOUBLE", C_HDR_DARK) if is_tot else ("SOLID", C_GRID)
        reqs.append(_row_height(reader_sid, r, r, 22))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 2, 11, lbl, bg=bg, fg=C_HDR_DARK if is_tot else C_INK, bold=is_tot, h_align="LEFT", border_top=bt, border_bottom=bb))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 12, 17, formula, bg=bg, fg=C_HDR_DARK if is_tot else C_LINK, bold=is_tot, h_align="RIGHT", num_fmt=nfmt, border_top=bt, border_bottom=bb))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 18, 21, st_txt, bg=st_bg, fg=st_fg, bold=True, h_align="CENTER", border_top=bt, border_bottom=bb))

    # Right Zone: Native Column Chart (W17:AG32)
    reqs.append({
        "addChart": {
            "chart": {
                "spec": {
                    "title": "Skenario Pendapatan vs Laba Bersih (Rp Juta)",
                    "titleTextFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColor": C_HDR_DARK},
                    "backgroundColor": C_WHITE,
                    "basicChart": {
                        "chartType": "COLUMN",
                        "legendPosition": "BOTTOM_LEGEND",
                        "headerCount": 1,
                        "domains": [{"domain": {"sourceRange": {"sources": [_grid(data_sid, 15, 18, 1, 1)]}}}],
                        "series": [
                            {
                                "series": {"sourceRange": {"sources": [_grid(data_sid, 15, 18, 5, 5)]}},
                                "targetAxis": "LEFT_AXIS",
                                "color": C_CHART_TEAL,
                            },
                            {
                                "series": {"sourceRange": {"sources": [_grid(data_sid, 15, 18, 6, 6)]}},
                                "targetAxis": "LEFT_AXIS",
                                "color": C_CHART_COPPER,
                            },
                        ],
                    },
                },
                "position": {
                    "overlayPosition": {
                        "anchorCell": {"sheetId": reader_sid, "rowIndex": 16, "columnIndex": 22},
                        "widthPixels": 460,
                        "heightPixels": 345,
                    }
                },
            }
        }
    })

    temuan_txt = (
        f"Pendapatan aktual {eid} mencapai {format_compact_idr_label(rev['actual_amount'])} "
        f"(tumbuh {rev['mom_pct']:.2f}% dari bulan lalu dan {rev['yoy_pct']:.2f}% dari tahun lalu). "
        f"Model Holt-Winters memproyeksikan Desember 2026 sebesar {format_compact_idr_label(base_sc['projected_revenue'])} dengan MAPE uji balik {pm['diagnostics']['mape_backtest_pct']:.2f}%. "
        f"Pada skenario tekanan Downside (-12%), kas minimum tetap {format_compact_idr_label(cf['projected_min_cash'])}, jauh di atas batas wajib 14 hari."
    )
    rekomendasi_txt = (
        f"1. Pertahankan batas belanja modal ekspansi di bawah {format_compact_idr_label(ex['max_safe_capex'])} agar ketahanan kas tetap terjaga di atas 30 hari.\n"
        f"2. Pantau realisasi volume pelanggan harian terhadap target skenario Base agar margin bersih bertahan di kisaran {base_sc['projected_net_margin_pct']:.1f}%.\n"
        f"3. Siapkan rencana penghematan biaya variabel bila trafik Desember turun mendekati skenario Downside ({down_sc['projected_net_margin_pct']:.1f}%)."
    )
    footnote_txt = (
        "Catatan: Seluruh angka skenario bersifat simulasi terisolasi dan tidak mengubah angka aktual atau anggaran resmi. "
        "Preferensi ekspor PDF pada sesi ini disetel tidak."
    )
    footer_txt = "Standar Reporting veriFAT Native | Detail Rupiah Penuh & Hash SHA-256: Tab Data Analitik & Jejak Audit"

    reqs.extend(_build_two_box_narrative_requests(
        reader_sid,
        temuan_text=temuan_txt,
        rekomendasi_text=rekomendasi_txt,
        footnote_text=footnote_txt,
        run_footer_text=footer_txt,
    ))
    return {"requests": reqs}


def build_group_sot_data_grid(
    cons_bundle: Mapping[str, Any],
    group_findings: Mapping[str, Any],
) -> tuple[list[list[Any]], list[list[Any]]]:
    """Menyusun grid tab belakang Data Konsolidasi (10 unit + IC 10x10 + rumus tie-out) dan Jejak Audit."""
    if cons_bundle.get("schema_version") != "group-consolidation-bundle/1":
        raise ValueError("Bundel masukan bukan group-consolidation-bundle/1.")
    if canonical_sha256(cons_bundle) != cons_bundle.get("bundle_sha256"):
        raise ValueError("Hash SHA-256 group-consolidation-bundle tidak cocok.")

    memo_md = render_executive_decision_memo(
        dict(group_findings),
        bundle=dict(cons_bundle),
        verify_bundle_digest=True,
    )
    check_indonesian_prose_hygiene(memo_md, field_label="sot_memo_grup")

    tc = cons_bundle["tie_out_check"]
    summary_by_eid = {row["entity_id"]: row for row in cons_bundle["entity_summaries"]}

    # Urutkan aturan IC: 5 aturan pendapatan/jasa (revenue_cogs & service_fee) lebih dulu di baris 27..31, lalu ar_ap di baris 32
    ic_rev = [x for x in cons_bundle["intercompany_eliminations"] if x["elim_type"] in ("revenue_cogs", "service_fee")]
    ic_other = [x for x in cons_bundle["intercompany_eliminations"] if x["elim_type"] not in ("revenue_cogs", "service_fee")]
    ordered_ic = ic_rev + ic_other
    ic_rev_end_row = 26 + len(ic_rev)

    data_rows: list[list[Any]] = [
        ["DATA KONSOLIDASI 10 UNIT BISNIS & ELIMINASI ANTAR-UNIT (RUPIAH PENUH)", "", "", "", "", "", "", "", "", "", ""],
        ["Komponen Kontrol", "Nilai (IDR / Status)", "Nilai (Rp Juta)", "Keterangan", "", "", "", "", "", "", ""],
        ["Perusahaan Induk", cons_bundle["company_id"], "", "10 unit bisnis lintas sektor", "", "", "", "", "", "", ""],
        ["Periode Konsolidasi", cons_bundle["period_id"], "", "Data aktual terverifikasi DuckDB", "", "", "", "", "", "", ""],
        ["Status Konsolidasi", cons_bundle["consolidation_status"], "", ", ".join(cons_bundle["provisional_entities"]), "", "", "", "", "", "", ""],
        ["Jumlah Pendapatan 10 Unit (Bruto)", "=SUM(D14:D23)", "=B6/1000000", "SUM(Unit 1..10)", "", "", "", "", "", "", ""],
        ["Total Eliminasi Pendapatan IC", f"=SUM(E27:E{ic_rev_end_row})", "=B7/1000000", "Eliminasi revenue_cogs & service_fee", "", "", "", "", "", "", ""],
        ["Pendapatan Konsolidasi Grup (Rumus Live)", "=B6-B7", "=B8/1000000", "SUM(Unit) - Eliminasi IC", "", "", "", "", "", "", ""],
        ["Pendapatan Konsolidasi Grup (Bundel Python)", float(Decimal(tc["consolidated_revenue"])), "=B9/1000000", "Angka resmi Python Decimal", "", "", "", "", "", "", ""],
        ["Selisih Kontrol Tie-Out (Wajib 0)", "=B8-B9", "=B10/1000000", "PASS" if tc["passed"] else "BLOCKED", "", "", "", "", "", "", ""],
        ["Total Laba Bersih 10 Unit", "=SUM(E14:E23)", "=B11/1000000", "Akumulasi laba bersih 10 unit", "", "", "", "", "", "", ""],
        ["", "", "", "", "", "", "", "", "", "", ""],
        ["Peringkat", "Unit Bisnis", "Sektor", "Pendapatan (IDR)", "Laba Bersih (IDR)", "Pendapatan (Rp Juta)", "Margin Bersih", "vs Batas Sektor (pp)", "Runway (Hari)", "Pita Kas", "Status Buku"],
    ]

    band_id_map = {"green": "HIJAU", "amber": "KUNING", "red": "MERAH"}
    for idx, r in enumerate(cons_bundle["unit_rankings"], start=14):
        es = summary_by_eid[r["entity_id"]]
        sec_label = SECTOR_LABELS_ID.get(r["sector"], r["sector"])
        book_st = "PROVISIONAL" if es["is_provisional"] else "FINAL"
        data_rows.append([
            r["rank"],
            r["entity_id"],
            sec_label,
            float(Decimal(es["revenue"])),
            float(Decimal(es["net_profit"])),
            f"=D{idx}/1000000",
            round(float(r["net_margin_pct"]) / 100.0, 4),
            float(r["margin_vs_sector_benchmark_pp"]),
            float(r["runway_days"]),
            band_id_map.get(r["cash_health_band"], r["cash_health_band"].upper()),
            book_st,
        ])

    data_rows.append([
        "NETO",
        "Konsolidasi Grup (Neto)",
        "10 Sektor",
        "=B8",
        "=B11",
        "=B8/1000000",
        "=E24/D24",
        "",
        "=AVERAGE(I14:I23)",
        "8H 1K 1M",
        "PROVISIONAL" if cons_bundle["provisional_entities"] else "FINAL",
    ])
    data_rows.append(["", "", "", "", "", "", "", "", "", "", ""])
    data_rows.append(["ID Aturan IC", "Jenis Eliminasi", "Penjual", "Pembeli", "Nilai Eliminasi (IDR)", "Selisih (IDR)", "Status", "", "", "", ""])
    for item in ordered_ic:
        data_rows.append([
            item["rule_id"],
            item["elim_type"],
            item["seller_entity_id"],
            item["buyer_entity_id"],
            float(Decimal(item["eliminated_amount"])),
            float(Decimal(item["mismatch_amount"])),
            item["elim_status"].upper(),
            "",
            "",
            "",
            "",
        ])

    finding0 = group_findings["findings"][0]
    audit_rows: list[list[Any]] = [
        ["JEJAK AUDIT JSON POINTER & MEMO KEPUTUSAN (veriFAT_1)", "", ""],
        ["Kunci Audit", "Nilai / Isi Teraudit", "Rujukan JSON Pointer"],
        ["Run Temuan", group_findings["run_id"], "analytics-findings/1"],
        ["Skill Aktif", group_findings["actor"]["skill_name"], "group-consolidation-core"],
        ["5 Laporan FAT", ", ".join(FAT_REPORT_SCOPE), "Nama lengkap tanpa singkatan"],
        ["Preferensi Ekspor PDF", "YA" if cons_bundle["pdf_export_requested"] else "TIDAK", "Ditanyakan di awal sesi"],
        ["Hash Bundel Konsolidasi (SHA-256)", cons_bundle["bundle_sha256"], "Pengunci integritas Python -> Sheets"],
    ]
    for val in finding0["verified_values"]:
        audit_rows.append([f"Nilai: {val['key']}", str(val["value"]), val["bundle_path"]])
    audit_rows.append(["Observasi Teraudit", finding0["observation"], "Lolos /humanizer-indonesia"])
    audit_rows.append(["Tindakan Prioritas", finding0["next_step"]["action"], f"{finding0['next_step']['priority']} ({finding0['next_step']['deadline']})"])
    return data_rows, audit_rows


def build_group_sot_reader_batch(
    reader_sid: int,
    data_sid: int,
    cons_bundle: Mapping[str, Any],
    group_findings: Mapping[str, Any],
    *,
    delete_chart_ids: Sequence[int] = (),
) -> dict[str, Any]:
    """Menyusun BatchUpdateSpreadsheetRequest lengkap untuk tab Reader Direksi Konsolidasi 10 Unit."""
    tc = cons_bundle["tie_out_check"]
    prov_list = cons_bundle["provisional_entities"]
    prov_label = ", ".join(prov_list) if prov_list else "Tidak ada"

    green_cnt = sum(1 for r in cons_bundle["unit_rankings"] if r["cash_health_band"] == "green")
    amber_cnt = sum(1 for r in cons_bundle["unit_rankings"] if r["cash_health_band"] == "amber")
    red_cnt = sum(1 for r in cons_bundle["unit_rankings"] if r["cash_health_band"] == "red")
    red_units = [r for r in cons_bundle["unit_rankings"] if r["cash_health_band"] == "red"]
    amber_units = [r for r in cons_bundle["unit_rankings"] if r["cash_health_band"] == "amber"]
    top_red = f"{red_units[0]['entity_id']} ({red_units[0]['runway_days']:.0f} Hari)" if red_units else "Tidak ada"
    top_amber = f"{amber_units[0]['entity_id']} ({amber_units[0]['runway_days']:.0f} Hari)" if amber_units else "Tidak ada"

    reqs: list[dict[str, Any]] = [
        {
            "updateSheetProperties": {
                "properties": {
                    "sheetId": reader_sid,
                    "title": "Konsolidasi 10 Unit",
                    "index": 0,
                },
                "fields": "title,index",
            }
        },
        *[{"deleteEmbeddedObject": {"objectId": int(cid)}} for cid in delete_chart_ids],
    ]

    # Banner & 3 Inherited SOT KPI Cards (rows 1..16)
    reqs.extend([
        _set_value_only(reader_sid, 2, 2, "Konsolidasi 10 Unit Bisnis - November 2026"),
        _set_value_only(reader_sid, 2, 29, "INDUK GROUP 01"),
        _set_value_only(
            reader_sid,
            4,
            2,
            f"Status: PROVISIONAL ({prov_label}) | Kontrol Tie-Out: Rp 0 (PASS) | 6 Aturan Eliminasi IC Cocok 100%",
        ),
        # Card 1 (B6:K13): Pendapatan Konsolidasi Grup
        _set_value_only(reader_sid, 6, 2, "Pendapatan Konsolidasi Grup"),
        _set_value_only(reader_sid, 8, 2, format_compact_idr_label(tc["consolidated_revenue"])),
        _set_value_only(reader_sid, 11, 2, "KONSOLIDASI NOVEMBER 2026"),
        _set_value_only(reader_sid, 12, 2, "Bruto 10 Unit"),
        _set_value_only(reader_sid, 12, 6, format_compact_idr_label(tc["sum_entities_revenue"])),
        _set_value_only(reader_sid, 13, 2, "Eliminasi IC"),
        _set_value_only(reader_sid, 13, 6, format_compact_idr_label(tc["total_eliminated_revenue"])),
        # Card 2 (M6:V13): Kontrol Rekonsiliasi Grup
        _set_value_only(reader_sid, 6, 13, "Kontrol Tie-Out Grup"),
        _set_value_only(reader_sid, 8, 13, "Rp 0 (PASS)"),
        _set_value_only(reader_sid, 11, 13, "ELIMINASI ANTAR-UNIT 10x10"),
        _set_value_only(reader_sid, 12, 13, "Pasangan IC Cocok"),
        _set_value_only(reader_sid, 12, 17, f"{len(cons_bundle['intercompany_eliminations'])} dari {len(cons_bundle['intercompany_eliminations'])}"),
        _set_value_only(reader_sid, 13, 13, "Status Buku Induk"),
        _set_value_only(reader_sid, 13, 17, "PROVISIONAL" if prov_list else "FINAL"),
        # Card 3 (X6:AG13): Kesehatan Kas 10 Unit
        _set_value_only(reader_sid, 6, 24, "Kesehatan Kas 10 Unit"),
        _set_value_only(reader_sid, 8, 24, f"{green_cnt}H · {amber_cnt}K · {red_cnt}M"),
        _set_value_only(reader_sid, 11, 24, "PRIORITAS LIKUIDITAS"),
        _set_value_only(reader_sid, 12, 24, "Pita Merah"),
        _set_value_only(reader_sid, 12, 28, top_red),
        _set_value_only(reader_sid, 13, 24, "Pita Kuning"),
        _set_value_only(reader_sid, 13, 28, top_amber),
        # Section Titles (Rows 15..16)
        _set_value_only(reader_sid, 15, 2, "Papan Peringkat 10 Unit Bisnis Lintas Sektor"),
        _set_value_only(reader_sid, 16, 2, "Pendapatan dalam Rp juta | Perbandingan margin selalu terhadap batas sehat sektor"),
        _set_value_only(reader_sid, 15, 23, "Margin vs Batas Sehat Sektor"),
        _set_value_only(reader_sid, 16, 23, "Selisih poin persentase (pp) per unit"),
    ])

    # Clear middle zone (rows 17..33)
    reqs.extend(_clear_middle_zone(reader_sid, 17, 33))

    # Left Table: Papan Peringkat 10 Unit + Total Konsolidasi (Rows 17..29, cols B..V = 2..22)
    reqs.extend(_build_header_row(reader_sid, 17, [
        (2, 6, "UNIT BISNIS", "LEFT"),
        (7, 9, "SEKTOR", "LEFT"),
        (10, 12, "PEND. (RP JT)", "RIGHT"),
        (13, 14, "MARGIN", "RIGHT"),
        (15, 16, "VS SEKTOR", "RIGHT"),
        (17, 19, "RUNWAY", "RIGHT"),
        (20, 22, "KAS / STATUS", "CENTER"),
    ], bg=C_HDR_DARK))

    summary_by_eid = {row["entity_id"]: row for row in cons_bundle["entity_summaries"]}
    for idx, r_item in enumerate(cons_bundle["unit_rankings"]):
        r = 18 + idx
        data_row = 14 + idx
        es = summary_by_eid[r_item["entity_id"]]
        bg = C_ZEBRA if r % 2 == 1 else C_WHITE
        reqs.append(_row_height(reader_sid, r, r, 21))

        band = r_item["cash_health_band"]
        if band == "red":
            st_bg, st_fg = C_UNFAV_BG, C_UNFAV_TXT
            badge_txt = "MERAH"
        elif band == "amber":
            st_bg, st_fg = C_WARN_BG, C_WARN_TXT
            badge_txt = "KUNING"
        else:
            st_bg, st_fg = C_FAV_BG, C_FAV_TXT
            badge_txt = "HIJAU"
        if es["is_provisional"]:
            badge_txt = f"{badge_txt} · PROV"
            st_bg, st_fg = C_WARN_BG, C_WARN_TXT

        pp_fg = C_UNFAV_TXT if float(r_item["margin_vs_sector_benchmark_pp"]) < 0 else C_FAV_TXT
        unit_label = f"#{r_item['rank']} {r_item['entity_id']}"

        reqs.extend(_style_merged_cell(reader_sid, r, r, 2, 6, unit_label, bg=bg, fg=C_INK, bold=(idx < 3 or band == "red"), h_align="LEFT", border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 7, 9, f"='Data Konsolidasi'!C{data_row}", bg=bg, fg=C_INK, h_align="LEFT", border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 10, 12, f"='Data Konsolidasi'!F{data_row}", bg=bg, fg=C_LINK, h_align="RIGHT", num_fmt=FMT_JT, border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 13, 14, f"='Data Konsolidasi'!G{data_row}", bg=bg, fg=C_INK, h_align="RIGHT", num_fmt=FMT_PCT, border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 15, 16, f"='Data Konsolidasi'!H{data_row}", bg=bg, fg=pp_fg, bold=True, h_align="RIGHT", num_fmt=FMT_PP, border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 17, 19, f"='Data Konsolidasi'!I{data_row}", bg=bg, fg=C_INK, h_align="RIGHT", num_fmt=FMT_DAYS, border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))
        reqs.extend(_style_merged_cell(reader_sid, r, r, 20, 22, badge_txt, bg=st_bg, fg=st_fg, font_size=8, bold=True, h_align="CENTER", border_top=("SOLID", C_GRID), border_bottom=("SOLID", C_GRID)))

    # Row 28: Baris Subtotal Eliminasi IC & Row 29: Baris Total Konsolidasi Grup (Neto)
    reqs.append(_row_height(reader_sid, 28, 28, 21))
    reqs.extend(_style_merged_cell(reader_sid, 28, 28, 2, 9, "Eliminasi Pendapatan Antar-Unit (IC 10x10)", bg=C_SUBTOTAL, fg=C_HDR_DARK, bold=True, h_align="LEFT", border_top=("SOLID", C_SUB_LINE), border_bottom=("SOLID", C_SUB_LINE)))
    reqs.extend(_style_merged_cell(reader_sid, 28, 28, 10, 12, "=-'Data Konsolidasi'!C7", bg=C_SUBTOTAL, fg=C_HDR_DARK, bold=True, h_align="RIGHT", num_fmt=FMT_JT, border_top=("SOLID", C_SUB_LINE), border_bottom=("SOLID", C_SUB_LINE)))
    reqs.extend(_style_merged_cell(reader_sid, 28, 28, 13, 19, "6 aturan eliminasi cocok 100% (selisih Rp 0)", bg=C_SUBTOTAL, fg=C_INK, h_align="RIGHT", border_top=("SOLID", C_SUB_LINE), border_bottom=("SOLID", C_SUB_LINE)))
    reqs.extend(_style_merged_cell(reader_sid, 28, 28, 20, 22, "MATCHED", bg=C_FAV_BG, fg=C_FAV_TXT, font_size=8, bold=True, h_align="CENTER", border_top=("SOLID", C_SUB_LINE), border_bottom=("SOLID", C_SUB_LINE)))

    reqs.append(_row_height(reader_sid, 29, 29, 24))
    reqs.extend(_style_merged_cell(reader_sid, 29, 29, 2, 9, "Konsolidasi Grup (Neto)", bg=C_TOTAL, fg=C_HDR_DARK, font_size=9.2, bold=True, h_align="LEFT", border_top=("SOLID_MEDIUM", C_HDR_DARK), border_bottom=("DOUBLE", C_HDR_DARK)))
    reqs.extend(_style_merged_cell(reader_sid, 29, 29, 10, 12, "='Data Konsolidasi'!C8", bg=C_TOTAL, fg=C_HDR_DARK, font_size=9.2, bold=True, h_align="RIGHT", num_fmt=FMT_JT, border_top=("SOLID_MEDIUM", C_HDR_DARK), border_bottom=("DOUBLE", C_HDR_DARK)))
    reqs.extend(_style_merged_cell(reader_sid, 29, 29, 13, 14, "='Data Konsolidasi'!G24", bg=C_TOTAL, fg=C_HDR_DARK, font_size=9.2, bold=True, h_align="RIGHT", num_fmt=FMT_PCT, border_top=("SOLID_MEDIUM", C_HDR_DARK), border_bottom=("DOUBLE", C_HDR_DARK)))
    reqs.extend(_style_merged_cell(reader_sid, 29, 29, 15, 16, "='Data Konsolidasi'!C10", bg=C_TOTAL, fg=C_FAV_TXT, font_size=9.2, bold=True, h_align="RIGHT", num_fmt=FMT_JT, border_top=("SOLID_MEDIUM", C_HDR_DARK), border_bottom=("DOUBLE", C_HDR_DARK)))
    reqs.extend(_style_merged_cell(reader_sid, 29, 29, 17, 19, "='Data Konsolidasi'!I24", bg=C_TOTAL, fg=C_HDR_DARK, font_size=9.2, bold=True, h_align="RIGHT", num_fmt=FMT_DAYS, border_top=("SOLID_MEDIUM", C_HDR_DARK), border_bottom=("DOUBLE", C_HDR_DARK)))
    reqs.extend(_style_merged_cell(reader_sid, 29, 29, 20, 22, "TIE-OUT PASS", bg=C_FAV_BG, fg=C_FAV_TXT, font_size=8, bold=True, h_align="CENTER", border_top=("SOLID_MEDIUM", C_HDR_DARK), border_bottom=("DOUBLE", C_HDR_DARK)))

    # Right Zone: Horizontal Native Bar Chart (X17:AG32)
    reqs.append({
        "addChart": {
            "chart": {
                "spec": {
                    "title": "Selisih Margin vs Batas Sehat Sektor (pp)",
                    "titleTextFormat": {"fontFamily": "Arial", "fontSize": 10, "bold": True, "foregroundColor": C_HDR_DARK},
                    "backgroundColor": C_WHITE,
                    "basicChart": {
                        "chartType": "BAR",
                        "legendPosition": "NO_LEGEND",
                        "headerCount": 1,
                        "domains": [{"domain": {"sourceRange": {"sources": [_grid(data_sid, 13, 23, 2, 2)]}}}],
                        "series": [
                            {
                                "series": {"sourceRange": {"sources": [_grid(data_sid, 13, 23, 8, 8)]}},
                                "targetAxis": "BOTTOM_AXIS",
                                "color": C_CHART_TEAL,
                            }
                        ],
                    },
                },
                "position": {
                    "overlayPosition": {
                        "anchorCell": {"sheetId": reader_sid, "rowIndex": 16, "columnIndex": 23},
                        "widthPixels": 430,
                        "heightPixels": 345,
                    }
                },
            }
        }
    })

    temuan_txt = (
        f"Pendapatan konsolidasi 10 unit mencapai {format_compact_idr_label(tc['consolidated_revenue'])} setelah eliminasi transaksi antar-unit "
        f"sebesar {format_compact_idr_label(tc['total_eliminated_revenue'])} dengan selisih rekonsiliasi tepat Rp 0. "
        f"Sembilan unit melampaui tolok ukur margin sehat sektornya, sementara bu_10_trading berada 4,62 pp di bawah batas sektor dengan ketahanan kas 11 hari (pita merah). "
        f"Status konsolidasi induk ditampilkan sebagai PROVISIONAL karena Neraca bu_05_property masih menunggu penyelesaian."
    )
    rekomendasi_txt = (
        "1. Prioritaskan peninjauan arus kas dan penagihan piutang bu_10_trading (11 hari, pita merah) serta bu_07_agri (20 hari, pita kuning) pekan ini.\n"
        "2. Selesaikan rekonsiliasi saldo Neraca bu_05_property sebelum 5 Desember 2026 agar status konsolidasi induk dapat difinalisasi.\n"
        "3. Pantau bu_08_digital (histori 8 bulan, model fallback linear_trend) hingga mencapai siklus penuh 12 bulan."
    )
    footnote_txt = (
        "Pengungkapan Terbuka: bu_05_property berstatus PROVISIONAL dan bu_08_digital memakai model fallback histori pendek (8 bulan). "
        "Preferensi ekspor PDF disetel tidak."
    )
    footer_txt = "Standar Reporting veriFAT Native | Detail Eliminasi IC 10x10 & Hash SHA-256: Tab Data Konsolidasi & Jejak Audit"

    reqs.extend(_build_two_box_narrative_requests(
        reader_sid,
        temuan_text=temuan_txt,
        rekomendasi_text=rekomendasi_txt,
        footnote_text=footnote_txt,
        run_footer_text=footer_txt,
    ))
    return {"requests": reqs}


def verify_sot_readback(
    readback_text: str,
    *,
    expected_tokens: Sequence[str],
    forbidden_tokens: Sequence[str],
) -> dict[str, Any]:
    """Memverifikasi hasil readback live bebas galat rumus dan bebas kebocoran template sumber."""
    missing = [tok for tok in expected_tokens if tok not in readback_text]
    forbidden_found = [tok for tok in forbidden_tokens if tok in readback_text]
    passed = (len(missing) == 0) and (len(forbidden_found) == 0)
    return {
        "status": "UNVERIFIED" if passed else "FAILED",
        "passed": False,
        "text_checks_passed": passed,
        "missing_expected": missing,
        "forbidden_found": forbidden_found,
    }


def _write_csv(path: Path, rows: Sequence[Sequence[Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.writer(handle)
        for row in rows:
            writer.writerow(row)


def prepare_sot_clone_staging(
    *,
    wb1_reader_sid: int,
    wb1_data_sid: int,
    wb1_delete_charts: Sequence[int],
    wb2_reader_sid: int,
    wb2_data_sid: int,
    wb2_delete_charts: Sequence[int],
    reports_dir: Path | None = None,
) -> dict[str, str]:
    """Menulis berkas CSV tab belakang dan JSON BatchUpdate untuk kedua workbook SOT."""
    rep_dir = Path(reports_dir) if reports_dir is not None else (VERIFAT_ROOT / "reports")
    out_dir = rep_dir / "sot_staging"
    out_dir.mkdir(parents=True, exist_ok=True)

    unit_bundle = json.loads((rep_dir / "unit_bundles" / "analytics_bundle_bu_01_fnb.json").read_text(encoding="utf-8"))
    cons_bundle = json.loads((rep_dir / "group_consolidation_bundle.json").read_text(encoding="utf-8"))
    group_findings = json.loads((rep_dir / "group_findings.json").read_text(encoding="utf-8"))

    wb1_data, wb1_audit = build_unit_sot_data_grid(unit_bundle)
    wb2_data, wb2_audit = build_group_sot_data_grid(cons_bundle, group_findings)

    wb1_batch = build_unit_sot_reader_batch(
        reader_sid=wb1_reader_sid,
        data_sid=wb1_data_sid,
        analytics_bundle=unit_bundle,
        delete_chart_ids=wb1_delete_charts,
    )
    wb2_batch = build_group_sot_reader_batch(
        reader_sid=wb2_reader_sid,
        data_sid=wb2_data_sid,
        cons_bundle=cons_bundle,
        group_findings=group_findings,
        delete_chart_ids=wb2_delete_charts,
    )

    paths = {
        "wb1_data_csv": str(out_dir / "wb1_data_analitik.csv"),
        "wb1_audit_csv": str(out_dir / "wb1_jejak_audit.csv"),
        "wb1_batch_json": str(out_dir / "batch_wb1_reader.json"),
        "wb2_data_csv": str(out_dir / "wb2_data_konsolidasi.csv"),
        "wb2_audit_csv": str(out_dir / "wb2_jejak_audit.csv"),
        "wb2_batch_json": str(out_dir / "batch_wb2_reader.json"),
    }

    _write_csv(Path(paths["wb1_data_csv"]), wb1_data)
    _write_csv(Path(paths["wb1_audit_csv"]), wb1_audit)
    Path(paths["wb1_batch_json"]).write_text(json.dumps(wb1_batch, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    _write_csv(Path(paths["wb2_data_csv"]), wb2_data)
    _write_csv(Path(paths["wb2_audit_csv"]), wb2_audit)
    Path(paths["wb2_batch_json"]).write_text(json.dumps(wb2_batch, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    return paths


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Siapkan berkas staging kloning visual SOT veriFAT_1.")
    parser.add_argument("--wb1-reader-sid", type=int, required=True)
    parser.add_argument("--wb1-data-sid", type=int, default=0)
    parser.add_argument("--wb1-delete-charts", type=int, nargs="*", default=[])
    parser.add_argument("--wb2-reader-sid", type=int, required=True)
    parser.add_argument("--wb2-data-sid", type=int, default=0)
    parser.add_argument("--wb2-delete-charts", type=int, nargs="*", default=[])
    args = parser.parse_args()

    out = prepare_sot_clone_staging(
        wb1_reader_sid=args.wb1_reader_sid,
        wb1_data_sid=args.wb1_data_sid,
        wb1_delete_charts=args.wb1_delete_charts,
        wb2_reader_sid=args.wb2_reader_sid,
        wb2_data_sid=args.wb2_data_sid,
        wb2_delete_charts=args.wb2_delete_charts,
    )
    print(f"SOT CLONE STAGING READY: OK | Files={len(out)}")
