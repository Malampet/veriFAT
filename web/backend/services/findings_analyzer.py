"""Pembangkit hibrida teraudit 4 kandidat temuan agent-finance untuk 5 Laporan FAT."""

from __future__ import annotations

import json
import os
import re
from decimal import Decimal, InvalidOperation
from typing import Any

import httpx

from engine.pii_guard import find_pii_violations
from web.backend.api.schemas import FindingCandidate
from web.backend.services.financial_reports import finding_issues

CYCLE_LABELS: dict[str, str] = {
    "monthly": "bulanan",
    "quarterly": "triwulanan",
    "annual": "tahunan",
}

SECTION_PRIORITY_KEYS: dict[str, tuple[str, ...]] = {
    "Ringkasan_Grup": (
        "consolidated_revenue",
        "sum_entities_revenue",
        "total_eliminated_revenue",
    ),
    "Laba_Rugi": (
        "GRP-4100",
        "GRP-GP",
        "GRP-EBIT",
        "GRP-NI",
        "GRP-5000",
        "GRP-6100",
        "GRP-NM",
    ),
    "Arus_Kas": (
        "CF-CFO",
        "CF-END",
        "CF-RUN",
        "CF-NET",
        "CF-IN",
        "CF-OUT",
        "CF-FCF",
    ),
    "Proyeksi_Kas": (
        "CP-OPEN",
        "CP-END",
        "CP-BUF",
        "CP-FLR",
        "CP-IN",
        "CP-OUT",
        "CP-NET",
    ),
    "Neraca": (
        "BS-TA",
        "BS-CASH",
        "BS-TL",
        "BS-EQ",
        "BS-CA",
        "BS-AR",
        "BS-AP",
    ),
    "Pajak": (
        "TX-EBT",
        "TX-PPH",
        "TX-PPN-NET",
        "TX-TTC",
        "TX-PPN-OUT",
        "TX-PPN-IN",
        "PAID-pph_badan",
    ),
}

METRIC_TEMPLATES: dict[str, tuple[str, str, str]] = {
    "consolidated_revenue": (
        "Pendapatan konsolidasian grup",
        "Pertahankan ketepatan jadwal tutup buku seluruh unit agar konsolidasi berjalan lancar.",
        "Tim Konsolidasi",
    ),
    "sum_entities_revenue": (
        "Pendapatan bruto seluruh unit",
        "Tinjau kontribusi penjualan tiap unit terhadap sasaran pendapatan grup secara berkala.",
        "Direktur Keuangan",
    ),
    "total_eliminated_revenue": (
        "Eliminasi transaksi antarunit",
        "Cocokkan bukti transaksi silang antarunit sebelum batas penutupan periode berjalan.",
        "Pengendali Grup",
    ),
    "GRP-4100": (
        "Realisasi pendapatan usaha",
        "Jaga konsistensi realisasi penjualan agar target anggaran periode berikutnya tercapai.",
        "Kepala Operasional",
    ),
    "GRP-GP": (
        "Capaian laba kotor usaha",
        "Evaluasi kontrak pemasok utama untuk menjaga stabilitas biaya pokok pendapatan.",
        "Tim Pengadaan",
    ),
    "GRP-EBIT": (
        "Kinerja laba operasional",
        "Pertahankan disiplin pengendalian biaya operasional tetap dan biaya rutin tiap bulan.",
        "Manajer Keuangan",
    ),
    "GRP-NI": (
        "Capaian laba bersih berjalan",
        "Lakukan peninjauan berkala atas margin bersih dan struktur beban menjelang akhir siklus.",
        "Direktur Keuangan",
    ),
    "GRP-5000": (
        "Pengendalian beban pokok",
        "Tinjau efisiensi pemakaian bahan dan negosiasi harga pemasok untuk menekan beban pokok.",
        "Tim Pengadaan",
    ),
    "GRP-6100": (
        "Disiplin beban operasional",
        "Evaluasi pos biaya operasional terbesar agar rasio beban tetap terkendali terhadap omzet.",
        "Manajer Keuangan",
    ),
    "CF-CFO": (
        "Arus kas aktivitas operasi",
        "Percepat penagihan piutang usaha agar konversi laba menjadi kas operasional tetap kuat.",
        "Manajer Treasury",
    ),
    "CF-END": (
        "Posisi saldo kas akhir",
        "Cocokkan mutasi rekening bank secara rutin terhadap catatan kas operasional setiap pekan.",
        "Staf Kas dan Bank",
    ),
    "CF-RUN": (
        "Ketahanan likuiditas kas",
        "Pantau puncak pengeluaran harian tiap pekan agar ruang penyangga kas tetap aman terjaga.",
        "Manajer Treasury",
    ),
    "CF-NET": (
        "Perubahan kas bersih periode",
        "Selaraskan jadwal penerimaan pelanggan dan pembayaran pemasok agar arus kas tetap stabil.",
        "Tim Treasury",
    ),
    "CP-OPEN": (
        "Kesinambungan kas awal proyeksi",
        "Perbarui asumsi penerimaan dan pengeluaran kas setiap selesai penutupan buku periode.",
        "Tim Perencanaan",
    ),
    "CP-END": (
        "Proyeksi kas akhir mendatang",
        "Jaga disiplin alokasi belanja modal agar proyeksi kas akhir tetap berada pada zona aman.",
        "Manajer Treasury",
    ),
    "CP-BUF": (
        "Selisih dari batas aman kas",
        "Siapkan jadwal pembayaran pemasok secara merata untuk mempertahankan penyangga likuiditas.",
        "Tim Treasury",
    ),
    "CP-FLR": (
        "Acuan batas aman kas operasional",
        "Tinjau ulang batas aman kas minimum apabila terdapat rencana ekspansi atau kenaikan beban.",
        "Komite Keuangan",
    ),
    "BS-TA": (
        "Posisi total aset neraca",
        "Pertahankan verifikasi daftar saldo akhir seluruh pos aset pada setiap penutupan buku.",
        "Tim Akuntansi",
    ),
    "BS-CASH": (
        "Saldo kas pada neraca",
        "Pastikan kesesuaian saldo kas neraca terhadap laporan treasury sebelum penerbitan laporan.",
        "Tim Akuntansi",
    ),
    "BS-TL": (
        "Pengendalian total liabilitas",
        "Prioritaskan pelunasan kewajiban jangka pendek sesuai jadwal jatuh tempo pemasok.",
        "Tim Utang Usaha",
    ),
    "BS-EQ": (
        "Kekuatan struktur ekuitas",
        "Tinjau rasio liabilitas terhadap ekuitas secara rutin untuk menjaga ketahanan permodalan.",
        "Direktur Keuangan",
    ),
    "TX-EBT": (
        "Dasar laba sebelum pajak",
        "Cocokkan koreksi fiskal positif dan negatif terhadap laba komersial sebelum perhitungan pajak.",
        "Tim Perpajakan",
    ),
    "TX-PPH": (
        "Estimasi beban PPh badan",
        "Perbarui pencatatan cadangan pajak penghasilan setiap penutupan mengikuti realisasi laba.",
        "Tim Perpajakan",
    ),
    "TX-PPN-NET": (
        "Posisi PPN kurang bayar neto",
        "Verifikasi kelengkapan faktur pajak keluaran dan masukan sebelum batas pelaporan masa.",
        "Staf Perpajakan",
    ),
    "TX-TTC": (
        "Komitmen kas pajak periode berikut",
        "Sisihkan dana setoran pajak masa pada rekening khusus sebelum tanggal jatuh tempo setor.",
        "Manajer Treasury",
    ),
}


def _to_decimal(raw: Any) -> Decimal | None:
    if raw in (None, "", "n.a."):
        return None
    try:
        dec = Decimal(str(raw))
        return dec if dec.is_finite() else None
    except InvalidOperation:
        return None


def _format_id_claim_value(raw_value: str, unit: str) -> str:
    dec = Decimal(str(raw_value))
    sign = "-" if dec < 0 else ""
    abs_dec = abs(dec)
    int_part, _, frac_part = f"{abs_dec:.2f}".partition(".")
    grouped_int = f"{int(int_part):,}".replace(",", ".")
    num_str = f"{grouped_int},{frac_part}"
    if unit == "IDR":
        return f"{sign}Rp {num_str}"
    if unit == "%":
        return f"{sign}{num_str}%"
    if unit == "hari":
        return f"{sign}{num_str} hari"
    return f"{sign}{num_str}"


def _pick_four_rows(section: dict[str, Any]) -> list[dict[str, Any]]:
    valid_rows = [
        row for row in section.get("rows", []) if _to_decimal(row.get("value")) is not None
    ]
    if not valid_rows:
        raise ValueError(f"Bagian {section['key']} belum memiliki angka terverifikasi untuk dianalisis.")
    by_key = {row["key"]: row for row in valid_rows}

    selected: list[dict[str, Any]] = []
    seen: set[str] = set()
    for code in SECTION_PRIORITY_KEYS.get(section["key"], ()):
        if code in by_key and code not in seen:
            selected.append(by_key[code])
            seen.add(code)
            if len(selected) == 4:
                return selected

    for row in valid_rows:
        if row["key"] not in seen:
            selected.append(row)
            seen.add(row["key"])
            if len(selected) == 4:
                return selected

    while len(selected) < 4:
        selected.append(valid_rows[len(selected) % len(valid_rows)])
    return selected


def _build_candidate(
    row: dict[str, Any],
    *,
    index: int,
    cycle_label: str,
) -> dict[str, Any]:
    key = str(row["key"])
    label = str(row["label"]).strip()
    unit = str(row.get("unit", "IDR"))
    raw_val = str(row["value"])
    delta = _to_decimal(row.get("delta"))
    period_delta = _to_decimal(row.get("period_delta"))

    if "/" in key:
        _, metric_code = key.rsplit("/", 1)
        unit_topic_map = {
            "GRP-4100": "Kontribusi pendapatan unit bisnis",
            "GRP-NI": "Kontribusi laba bersih unit bisnis",
            "CF-END": "Kontribusi saldo kas unit bisnis",
        }
        default_topic = unit_topic_map.get(metric_code, "Kontribusi kinerja unit bisnis")
        default_rec = "Tinjau kinerja operasional unit anggota pada rapat evaluasi konsolidasi berkala."
        default_pic = "Pengendali Grup"
    else:
        clean_label = re.sub(r"\s+", " ", re.sub(r"\d+", "", label)).strip(" -")
        default_topic = f"Evaluasi {clean_label}"[:60] if clean_label else "Evaluasi pos laporan"
        default_rec = "Cocokkan kembali saldo akun terhadap buku sumber dan tinjau deviasi pada penutupan berikut."
        default_pic = "Tim Keuangan"
    topic, recommendation, pic_target = METRIC_TEMPLATES.get(
        key, (default_topic, default_rec, default_pic)
    )

    formatted_val = _format_id_claim_value(raw_val, unit)
    claim_sentence = f"{label} periode ini tercatat {formatted_val}."

    if delta is not None and delta < 0:
        context_sentence = (
            f"Realisasi penutupan {cycle_label} ini berada di bawah anggaran sehingga perlu peninjauan."
        )
        priority = "Tinggi" if index < 2 else "Sedang"
    elif delta is not None and delta > 0:
        context_sentence = (
            f"Realisasi penutupan {cycle_label} ini melampaui sasaran anggaran yang telah ditetapkan."
        )
        priority = "Tinggi" if index == 0 else ("Sedang" if index == 1 else "Pantau")
    elif period_delta is not None and period_delta < 0:
        context_sentence = (
            f"Posisi penutupan {cycle_label} ini melemah dibanding periode lalu dan perlu pemantauan."
        )
        priority = "Tinggi" if index < 2 else "Sedang"
    elif period_delta is not None and period_delta > 0:
        context_sentence = (
            f"Posisi penutupan {cycle_label} ini menguat dibanding penutupan periode sebelumnya."
        )
        priority = "Sedang" if index < 2 else "Pantau"
    else:
        context_sentence = (
            f"Nilai pos pada penutupan {cycle_label} ini telah terverifikasi penuh terhadap buku besar."
        )
        priority = "Sedang" if index < 2 else "Pantau"

    finding_text = f"{claim_sentence} {context_sentence}"
    if len(finding_text) > 260:
        finding_text = claim_sentence[:260]

    return {
        "selected": index < 2,
        "priority": priority,
        "topic": topic[:60],
        "finding": finding_text,
        "recommendation": recommendation[:240],
        "pic_target": pic_target[:60],
        "evidence": key,
    }


def _optional_llm_refine(
    scoped_report: dict[str, Any],
    base_findings: dict[str, list[dict[str, Any]]],
    *,
    cycle: str,
    period: str,
    entity_id: str,
) -> dict[str, list[dict[str, Any]]] | None:
    if os.getenv("VERIFAT_ANALYST_LLM_ENABLED", "0").strip() != "1":
        return None
    api_key = (os.getenv("VERIFAT_ANALYST_LLM_API_KEY") or os.getenv("OPENAI_API_KEY") or "").strip()
    if not api_key:
        return None

    base_url = os.getenv("VERIFAT_ANALYST_LLM_BASE_URL", "https://api.openai.com/v1/chat/completions").strip()
    model = os.getenv("VERIFAT_ANALYST_LLM_MODEL", "gpt-4o-mini").strip()
    system_prompt = (
        "Anda adalah analis keuangan veriFAT. Poles kalimat temuan dan rekomendasi berbahasa Indonesia formal EYD "
        "tanpa em-dash, tanpa en-dash, tanpa emoji, tanpa PII, dan dilarang mengubah angka, satuan, evidence, "
        "ataupun kalimat pertama yang memuat angka metrik. Kembalikan JSON objek persis dengan kunci seksi yang sama."
    )
    user_payload = {
        "entity_id": entity_id,
        "cycle": cycle,
        "period": period,
        "findings": base_findings,
    }

    try:
        resp = httpx.post(
            base_url,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json={
                "model": model,
                "temperature": 0.1,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": json.dumps(user_payload, ensure_ascii=False)},
                ],
            },
            timeout=15.0,
        )
        if resp.status_code != 200:
            return None
        content = resp.json()["choices"][0]["message"]["content"]
        parsed = json.loads(content)
        candidate_map = parsed.get("findings", parsed)
        if not isinstance(candidate_map, dict) or set(candidate_map) != set(base_findings):
            return None

        validated: dict[str, list[dict[str, Any]]] = {}
        for skey, items in candidate_map.items():
            if not isinstance(items, list) or len(items) != 4:
                return None
            clean_items = []
            for item in items:
                model_item = FindingCandidate.model_validate(item).model_dump()
                if any(
                    find_pii_violations(str(model_item[field]))
                    for field in ("topic", "finding", "recommendation", "pic_target")
                ):
                    return None
                clean_items.append(model_item)
            validated[skey] = clean_items

        if finding_issues(scoped_report, {"findings": validated}):
            return None
        return validated
    except (httpx.HTTPError, ValueError, KeyError, TypeError, IndexError):
        return None


def analyze_findings(
    *,
    report: dict[str, Any],
    cycle: str,
    period: str,
    entity_id: str,
    section: str | None = None,
) -> dict[str, Any]:
    """Menghasilkan 4 kandidat temuan teraudit per seksi dengan fallback deterministik."""
    sections = list(report.get("sections", []))
    if section is not None:
        sections = [s for s in sections if s["key"] == section]
        if not sections:
            raise ValueError(f"Bagian laporan {section} tidak ditemukan pada ruang kerja ini.")

    cycle_label = CYCLE_LABELS.get(cycle, cycle)
    deterministic: dict[str, list[dict[str, Any]]] = {}
    for sec in sections:
        chosen = _pick_four_rows(sec)
        deterministic[sec["key"]] = [
            _build_candidate(row, index=idx, cycle_label=cycle_label)
            for idx, row in enumerate(chosen)
        ]

    scoped_report = {"sections": sections}
    issues = finding_issues(scoped_report, {"findings": deterministic})
    if issues:
        raise ValueError("Temuan otomatis gagal audit integritas: " + "; ".join(issues))

    refined = _optional_llm_refine(
        scoped_report,
        deterministic,
        cycle=cycle,
        period=period,
        entity_id=entity_id,
    )
    if refined is not None:
        return {"mode": "hybrid_llm", "findings": refined}
    return {"mode": "deterministic", "findings": deterministic}
