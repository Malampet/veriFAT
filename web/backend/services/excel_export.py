"""Layanan Fase 4: Ekspor lokal buku kerja Excel (.xlsx) 6 bab terformat rapi dari arsip terbitan resmi."""

from __future__ import annotations

import io
import json
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

HEADER_FILL = PatternFill(start_color="141D2E", end_color="141D2E", fill_type="solid")
HEADER_FONT = Font(color="FFFFFF", bold=True, size=10)
TITLE_FONT = Font(color="141D2E", bold=True, size=12)
SUB_FONT = Font(color="525766", italic=True, size=9)
NUM_FMT = "#,##0.00"


def _to_number(val: Any) -> float | str:
    if val is None or val == "":
        return "n.a."
    try:
        return float(val)
    except (ValueError, TypeError):
        return str(val)


def _neutralize_excel_cell(val: Any) -> Any:
    if isinstance(val, str) and val and val[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{val}"
    return val


def _style_sheet(ws: Any, title: str, subtitle: str, headers: list[str], rows: list[list[Any]]) -> None:
    ws.append([_neutralize_excel_cell(title)])
    ws["A1"].font = TITLE_FONT
    ws.append([_neutralize_excel_cell(subtitle)])
    ws["A2"].font = SUB_FONT
    ws.append([])
    ws.append([_neutralize_excel_cell(h) for h in headers])
    header_row_idx = 4
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=header_row_idx, column=col_idx)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center" if col_idx > 1 else "left", vertical="center")

    for r in rows:
        ws.append([_neutralize_excel_cell(v) for v in r])
        cur_row = ws.max_row
        for col_idx, val in enumerate(r, start=1):
            c = ws.cell(row=cur_row, column=col_idx)
            if isinstance(val, (int, float)):
                c.number_format = NUM_FMT
                c.alignment = Alignment(horizontal="right")

    ws.freeze_panes = "A5"
    for col in ws.columns:
        max_len = max((len(str(cell.value or "")) for cell in col), default=10)
        ws.column_dimensions[col[0].column_letter].width = min(44, max(14, max_len + 4))


def _section_rows_map(report: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
    sections = report.get("sections") or []
    out: dict[str, list[dict[str, Any]]] = {}
    if isinstance(sections, list):
        for sec in sections:
            if isinstance(sec, dict) and sec.get("key"):
                out[str(sec["key"])] = list(sec.get("rows") or [])
    elif isinstance(sections, dict):
        for k, v in sections.items():
            out[str(k)] = list(v or [])
    return out


def build_publication_xlsx(pub_row: dict[str, Any], entity_name: str) -> bytes:
    """Menghasilkan berkas .xlsx 6 bab terformat rapi untuk unduhan lokal pengguna."""
    payload = pub_row["payload"] if isinstance(pub_row["payload"], dict) else json.loads(pub_row["payload"])
    report = payload.get("report") or {}
    draft = payload.get("draft") or {}
    receipt = payload.get("receipt") or {}
    sec_map = _section_rows_map(report)

    cycle = str(pub_row["cycle"])
    period_id = str(pub_row["period_id"])
    version = int(pub_row["version"])
    subtitle = f"Entitas: {entity_name} | Siklus: {cycle} | Periode: {period_id} | Versi {version} (Terverifikasi)"

    wb = Workbook()

    # 1. Ringkasan Laporan
    ws1 = wb.active
    ws1.title = "1_Ringkasan"
    checks = receipt.get("checks") or []
    summary_rows: list[list[Any]] = [
        ["Status Arsip", "TERKUNCI PERMANEN", ""],
        ["Versi Terbitan", version, ""],
        ["Diterbitkan Oleh", str(pub_row.get("published_by") or receipt.get("operator") or "-"), ""],
        ["Sidik Jari Laporan (SHA-256)", str(receipt.get("report_sha256") or "-"), ""],
    ]
    for chk in checks:
        if isinstance(chk, dict):
            summary_rows.append(
                [
                    f"Rekonsiliasi {chk.get('code', '')}",
                    str(chk.get("label", "")),
                    "COCOK (Rp 0)" if chk.get("passed") else f"SELISIH ({chk.get('diff_idr', '')})",
                ]
            )
    _style_sheet(ws1, "Bab 1 - Ringkasan Laporan Resmi veriFAT", subtitle, ["Indikator", "Keterangan", "Status"], summary_rows)

    def _rows_for(section_key: str) -> list[list[Any]]:
        out: list[list[Any]] = []
        for r in sec_map.get(section_key, []):
            out.append(
                [
                    str(r.get("key", "")),
                    str(r.get("label", "")),
                    _to_number(r.get("value")),
                    _to_number(r.get("prior")),
                    _to_number(r.get("budget")),
                    _to_number(r.get("delta")),
                ]
            )
        return out

    # 2. Laba Rugi
    ws2 = wb.create_sheet("2_Laba_Rugi")
    _style_sheet(
        ws2,
        "Bab 2 - Laporan Laba Rugi",
        subtitle,
        ["Kode", "Pos Laporan", "Aktual (IDR)", "Periode Lalu (IDR)", "Anggaran (IDR)", "Selisih (IDR)"],
        _rows_for("Laba_Rugi"),
    )

    # 3. Arus Kas
    ws3 = wb.create_sheet("3_Arus_Kas")
    _style_sheet(
        ws3,
        "Bab 3 - Laporan Arus Kas (PSAK 2)",
        subtitle,
        ["Kode", "Pos Arus Kas", "Aktual (IDR)", "Periode Lalu (IDR)", "Anggaran (IDR)", "Selisih (IDR)"],
        _rows_for("Arus_Kas"),
    )

    # 4. Neraca
    ws4 = wb.create_sheet("4_Neraca")
    _style_sheet(
        ws4,
        "Bab 4 - Neraca",
        subtitle,
        ["Kode", "Pos Neraca", "Saldo Akhir (IDR)", "Periode Lalu (IDR)", "Anggaran (IDR)", "Selisih (IDR)"],
        _rows_for("Neraca"),
    )

    # 5. Pajak & Temuan Terpilih
    ws5 = wb.create_sheet("5_Pajak_Temuan")
    pajak_rows = _rows_for("Pajak")
    findings_dict = draft.get("findings") or {}
    if isinstance(findings_dict, dict):
        for sec_k, items in findings_dict.items():
            for f in items or []:
                if isinstance(f, dict) and f.get("selected"):
                    pajak_rows.append(
                        [
                            f"TEMUAN-{sec_k}",
                            f"[{f.get('priority', 'Pantau')}] {f.get('topic', '')}",
                            str(f.get("finding", "")),
                            str(f.get("recommendation", "")),
                            str(f.get("pic_target", "")),
                            str(f.get("evidence", "")),
                        ]
                    )
    _style_sheet(
        ws5,
        "Bab 5 - Laporan Pajak dan Temuan Terpilih",
        subtitle,
        ["Kode", "Pos / Topik", "Nilai / Temuan", "Pembanding / Rekomendasi", "Anggaran / PIC", "Selisih / Bukti"],
        pajak_rows,
    )

    # 6. Proyeksi Kas
    ws6 = wb.create_sheet("6_Proyeksi_Kas")
    _style_sheet(
        ws6,
        "Bab 6 - Proyeksi Kas 6 Bulan",
        subtitle,
        ["Kode", "Pos Proyeksi", "Nilai Proyeksi (IDR)", "Acuan Lalu (IDR)", "Anggaran (IDR)", "Selisih (IDR)"],
        _rows_for("Proyeksi_Kas"),
    )

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def build_trends_supplement_xlsx(supplement: dict[str, Any]) -> bytes:
    """Menghasilkan berkas .xlsx 4 lembar bergaya Mercury untuk Suplemen Tren Perubahan (Opsi 3)."""
    entity_name = str(supplement.get("entity_name") or supplement.get("entity_id") or "-")
    cycle = str(supplement.get("cycle") or "monthly")
    period_id = str(supplement.get("period_id") or "-")
    metric_label = str(supplement.get("metric_label") or supplement.get("metric") or "-")
    bridge_mode = str(supplement.get("bridge_mode") or "span")
    subtitle = (
        f"Entitas: {entity_name} | Siklus: {cycle} | Periode: {period_id} "
        f"| Pos: {metric_label} | Jembatan: {bridge_mode}"
    )

    wb = Workbook()

    # 1. Ringkasan Tren
    ws1 = wb.active
    ws1.title = "1_Ringkasan_Tren"
    tie = supplement.get("tie_out") or {}
    summary_rows: list[list[Any]] = [
        ["Perusahaan", str(supplement.get("company_id") or "-"), ""],
        ["Entitas", entity_name, str(supplement.get("entity_level") or "-")],
        ["Lingkup Pelaporan", str(supplement.get("reporting_scope") or "-"), ""],
        ["Data yang Ditampilkan", metric_label, str(supplement.get("metric") or "-")],
        ["Rekonsiliasi Tie-Out", f"{tie.get('passed_count', 0)}/{tie.get('total_count', 0)} cocok", f"Selisih Rp {tie.get('diff_idr', '0.00')}"],
        ["Perubahan Rentang (IDR)", _to_number(supplement.get("span_change_idr")), _to_number(supplement.get("span_change_pct"))],
        ["Sidik Jari Sumber (SHA-256)", str(supplement.get("source_sha256") or "-"), ""],
    ]
    for item in supplement.get("liquidity_ratios") or []:
        summary_rows.append(
            [
                str(item.get("label") or ""),
                str(item.get("value_display") or "n.a."),
                str(item.get("status_label") or ""),
            ]
        )
    _style_sheet(ws1, "Ringkasan Tren Kinerja", subtitle, ["Indikator", "Nilai", "Keterangan"], summary_rows)

    # 2. Suplemen Segmen
    ws2 = wb.create_sheet("2_Suplemen_Segmen")
    period_labels = [str(lbl) for lbl in supplement.get("period_labels") or []]
    seg_headers = [
        str(supplement.get("segment_type_label") or "Segmen"),
        "Kategori",
        *[f"{lbl} (IDR)" for lbl in period_labels],
        "Porsi Akhir (%)",
        "Beban Usaha (%)",
        "Periode Lalu (%)",
        "YoY (%)",
        "Perubahan Rentang (%)",
    ]

    def _pad_values(vals: list[Any], target_len: int) -> list[Any]:
        out = [_to_number(v) for v in vals[:target_len]]
        if len(out) < target_len:
            out.extend(["n.a."] * (target_len - len(out)))
        return out

    seg_rows: list[list[Any]] = []
    for seg in supplement.get("segments") or []:
        seg_rows.append(
            [
                str(seg.get("label") or seg.get("key") or ""),
                str(seg.get("tag") or ""),
                *_pad_values(list(seg.get("values_idr") or []), len(period_labels)),
                _to_number(seg.get("share_latest_pct")),
                _to_number(seg.get("overhead_ratio_pct")),
                _to_number(seg.get("prior_change_pct")),
                _to_number(seg.get("yoy_change_pct")),
                _to_number(seg.get("span_change_pct")),
            ]
        )
    tot = supplement.get("totals_row") or {}
    if tot:
        tot_padded = _pad_values(list(tot.get("values_idr") or []), len(period_labels))
        last_tot = tot_padded[-1] if tot_padded else "n.a."
        tot_share: float | str = (
            100.0
            if supplement.get("metric_available") is True and last_tot != "n.a."
            else "n.a."
        )
        seg_rows.append(
            [
                str(tot.get("label") or "Total"),
                "Total",
                *tot_padded,
                tot_share,
                _to_number(tot.get("overhead_ratio_pct")),
                _to_number(tot.get("prior_change_pct")),
                _to_number(tot.get("yoy_change_pct")),
                _to_number(tot.get("span_change_pct")),
            ]
        )
    _style_sheet(ws2, "Rincian Kinerja per Segmen", subtitle, seg_headers, seg_rows)

    # 3. Jembatan Pendorong
    ws3 = wb.create_sheet("3_Jembatan_Pendorong")
    bridge = supplement.get("bridge") or {}
    bridge_rows: list[list[Any]] = []
    if bridge.get("available"):
        bridge_rows.append([str(bridge.get("start_label") or "Awal"), "Posisi Awal", _to_number(bridge.get("start_idr")), ""])
        for f in bridge.get("factors") or []:
            bridge_rows.append(
                [
                    str(f.get("label") or f.get("key") or ""),
                    "Lainnya" if f.get("is_other") else "Faktor Utama",
                    _to_number(f.get("delta_idr")),
                    str(f.get("detail") or ""),
                ]
            )
        bridge_rows.append([str(bridge.get("end_label") or "Akhir"), "Posisi Akhir", _to_number(bridge.get("end_idr")), f"Selisih tie-out: Rp {bridge.get('tie_out_diff_idr', '0.00')}"])
    else:
        bridge_rows.append(["Status", "Tidak tersedia", "n.a.", str(bridge.get("unavailable_reason") or "")])
    _style_sheet(ws3, "Penyebab Perubahan Antarperiode", subtitle, ["Komponen", "Jenis", "Dampak (IDR)", "Keterangan"], bridge_rows)

    # 4. Neraca 3 Periode dan Tabel Pendukung
    ws4 = wb.create_sheet("4_Neraca_3P_Pendukung")
    b3p = supplement.get("balance_3p") or {}
    b_labels = [str(lbl) for lbl in b3p.get("labels") or []]
    b_headers = ["Kode / Bagian", "Pos Laporan", *b_labels, "Perubahan 3P (%)"] if b_labels else ["Kode / Bagian", "Pos Laporan", "Keterangan"]
    b_rows: list[list[Any]] = []
    if b3p.get("available"):
        for r in b3p.get("rows") or []:
            b_rows.append(
                [
                    str(r.get("code") or ""),
                    str(r.get("label") or ""),
                    *[_to_number(v) for v in r.get("values_idr") or []],
                    _to_number(r.get("delta_3p_pct")),
                ]
            )
    else:
        b_rows.append(["NERACA-3P", "Neraca 3 Periode", str(b3p.get("unavailable_reason") or "Belum tersedia")])

    extra_cols = max(len(b_headers), max((len(t.get("columns") or []) for t in supplement.get("analyst_tables") or []), default=0))
    if extra_cols > len(b_headers):
        b_headers = [*b_headers, *[f"Kolom {i}" for i in range(len(b_headers) + 1, extra_cols + 1)]]
    for tbl in supplement.get("analyst_tables") or []:
        title_str = str(tbl.get("title") or "Tabel Pendukung")
        cols = [str(c) for c in tbl.get("columns") or []]
        b_rows.append([])
        b_rows.append([title_str, *cols])
        for row_vals in tbl.get("rows") or []:
            b_rows.append(["", *[_to_number(v) if isinstance(v, (int, float)) else (v if v is not None else "n.a.") for v in row_vals]])
    _style_sheet(ws4, "Neraca 3 Periode dan Analisis Pendukung", subtitle, b_headers, b_rows)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
