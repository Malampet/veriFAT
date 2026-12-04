"""Auditor JSON Pointer untuk temuan analitik dan konsolidasi veriFAT_1.

Memverifikasi setiap kutipan nilai, integritas hash SHA-256 bundel, aturan bukti
kandidat, serta isolasi konteks eksternal tanpa aritmetika baru.
"""

from __future__ import annotations

import hashlib
import json
import re
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator, FormatChecker


class AnalyticsAuditError(ValueError):
    """Pengecualian ketika temuan agen gagal lolos audit kontrak atau nilai."""


FORBIDDEN_AI_CLICHE_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("pola_sangkal_bukan_sekadar", re.compile(r"\bbukan\s+(hanya|sekadar|berarti)\b", re.IGNORECASE)),
    ("pola_sangkal_bukan_melainkan", re.compile(r"\bbukan\s+[^.,]{1,60},\s*melainkan\b", re.IGNORECASE)),
    ("verba_ringan_melakukan", re.compile(r"\b(?:melakukan|memberikan|mengalami|melaksanakan|menjalankan|mengadakan)\s+(?:pe|ke)(?!pada\b|tika\b|mbali\b|mudian\b|luar\b|dua\b|tiga\b)[a-z]{3,}\b", re.IGNORECASE)),
    ("verba_ringan_analisis", re.compile(r"\bmelakukan\s+(analisis|evaluasi|peningkatan|penurunan|pemeriksaan|reviu)\b", re.IGNORECASE)),
    ("klise_secara_signifikan", re.compile(r"\bsecara\s+signifikan\b", re.IGNORECASE)),
    ("klise_komprehensif", re.compile(r"\bkomprehensif\b", re.IGNORECASE)),
    ("klise_perlu_dicatat", re.compile(r"\bperlu\s+dicatat\s+bahwa\b", re.IGNORECASE)),
    ("klise_dapat_disimpulkan", re.compile(r"\bdapat\s+disimpulkan\s+bahwa\b", re.IGNORECASE)),
    ("klise_di_era_modern", re.compile(r"\bdi\s+era\s+(modern|digital)\b", re.IGNORECASE)),
    ("frasa_kosong_ai", re.compile(r"\b(?:tidak\s+dapat\s+dipungkiri|memegang\s+peranan\s+penting|menjadi\s+kunci\s+utama|menjadi\s+faktor\s+kunci|berperan\s+vital|semakin\s+krusial|patut\s+diperhatikan)\b", re.IGNORECASE)),
    ("konjungsi_ganda", re.compile(r"\b(?:meskipun|walaupun)\b[^.]{3,140}?,\s*(?:tetapi|namun)\b|\bkarena\b[^.]{3,140}?,\s*maka\b", re.IGNORECASE)),
    ("bentuk_tidak_baku", re.compile(r"\b(?:analisa|menganalisa|resiko|praktek|standarisasi|efektifitas|aktifitas|produktifitas|sensitifitas|mempengaruhi|merubah|dirubah|ijin|obyek|subyek|nampak|himbauan)\b", re.IGNORECASE)),
    ("bentuk_terikat_terpisah", re.compile(r"\b(?:pasca|antar|multi|non|pra|sub|semi)\s+(?!jemput\b|dan\b|atau\b|yang\b|unit\b)[a-z]{3,}\b", re.IGNORECASE)),
)

FORBIDDEN_ANTISLOP_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("buzzword_kosong_r16", re.compile(r"\b(?:unlock|elevate|empower|delve|showcase|game-changer|next-level|seamless|cutting-edge|revolutionary|robust|mengoptimalkan\s+secara\s+maksimal|transformasi\s+menyeluruh)\b", re.IGNORECASE)),
    ("pembuka_klise_chatbot_r36", re.compile(r"\b(?:jujur\s+saja|faktanya\s+adalah|pada\s+intinya|semoga\s+membantu|tanpa\s+basa-basi)\b", re.IGNORECASE)),
    ("kapital_berteriak_r36", re.compile(r"\b[A-Z]{4,}\s+[A-Z]{4,}\s+[A-Z]{4,}\b")),
)


def check_indonesian_prose_hygiene(text: str, *, field_label: str = "narasi") -> None:
    """Memastikan teks narasi bahasa Indonesia bebas em/en dash dan pola /humanizer-indonesia."""
    if not isinstance(text, str):
        raise AnalyticsAuditError(f"{field_label} harus berupa string.")
    if "\u2014" in text or "\u2013" in text:
        raise AnalyticsAuditError(
            f"{field_label} melanggar gerbang bahasa: ditemukan karakter em dash atau en dash."
        )
    for rule_name, pattern in FORBIDDEN_AI_CLICHE_PATTERNS:
        if pattern.search(text):
            raise AnalyticsAuditError(
                f"{field_label} melanggar gerbang /humanizer-indonesia ({rule_name})."
            )


def check_antislop_copywriting_hygiene(text: str, *, field_label: str = "narasi") -> None:
    """Memastikan teks mematuhi aturan /antislop-copywriting (R-02, R-16, R-36)."""
    if not isinstance(text, str):
        raise AnalyticsAuditError(f"{field_label} harus berupa string.")
    if "\u2014" in text or "\u2013" in text:
        raise AnalyticsAuditError(
            f"{field_label} melanggar /antislop-copywriting (R-02): ditemukan em/en dash."
        )
    for rule_name, pattern in FORBIDDEN_ANTISLOP_PATTERNS:
        if pattern.search(text):
            raise AnalyticsAuditError(
                f"{field_label} melanggar gerbang /antislop-copywriting ({rule_name})."
            )


ANALYTICS_RESULT_FIELDS = frozenset({
    "period_range",
    "pdf_export_requested",
    "fat_report_scope",
    "is_simulation_isolated",
    "historical_comparisons",
    "forecast_models",
    "scenario_matrix",
    "target_criteria_evaluation",
    "limitations",
})

CONSOLIDATION_RESULT_FIELDS = frozenset({
    "period_id",
    "pdf_export_requested",
    "included_entity_ids",
    "provisional_entities",
    "consolidation_status",
    "entity_summaries",
    "intercompany_eliminations",
    "intercompany_mismatches",
    "tie_out_check",
    "unit_rankings",
})

ALLOWED_ROOT_FIELDS_BY_BUNDLE = {
    "analytics-bundle/1": ANALYTICS_RESULT_FIELDS,
    "group-consolidation-bundle/1": CONSOLIDATION_RESULT_FIELDS,
}

EVIDENCE_SOURCE_FOR_BUNDLE = {
    "analytics_bundle": "analytics-bundle/1",
    "group_consolidation_bundle": "group-consolidation-bundle/1",
}


def pointer_value(document: object, pointer: str) -> object:
    """Selesaikan JSON Pointer RFC 6901 dan wajibkan hasil berupa nilai skalar."""
    if not isinstance(pointer, str) or not pointer.startswith("/"):
        raise AnalyticsAuditError(f"Referensi JSON Pointer tidak sah: {pointer!r}")

    current: Any = document
    for raw in pointer[1:].split("/"):
        if "~" in raw.replace("~0", "").replace("~1", ""):
            raise AnalyticsAuditError(f"Urutan escape JSON Pointer tidak sah: {pointer}")
        part = raw.replace("~1", "/").replace("~0", "~")
        try:
            if isinstance(current, dict):
                current = current[part]
            elif isinstance(current, list):
                if part != "0" and (not part.isdecimal() or part.startswith("0")):
                    raise KeyError(part)
                current = current[int(part)]
            else:
                raise KeyError(part)
        except (KeyError, IndexError) as exc:
            raise AnalyticsAuditError(f"Referensi JSON Pointer tidak ditemukan: {pointer}") from exc

    if isinstance(current, (dict, list)):
        raise AnalyticsAuditError(f"Referensi JSON Pointer harus menunjuk nilai skalar: {pointer}")
    return current


def canonical_bundle_sha256(bundle: dict[str, Any]) -> str:
    """Hitung SHA-256 deterministik atas payload bundel tanpa kunci bundle_sha256."""
    if not isinstance(bundle, dict):
        raise AnalyticsAuditError("Bundel harus berupa objek JSON.")
    payload = {key: value for key, value in bundle.items() if key != "bundle_sha256"}
    encoded = json.dumps(
        payload,
        sort_keys=True,
        ensure_ascii=False,
        allow_nan=False,
        separators=(",", ":"),
    ).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def _assert_unique_keys(items: list[dict[str, Any]], label: str) -> None:
    keys = [item["key"] for item in items]
    if len(keys) != len(set(keys)):
        raise AnalyticsAuditError(f"{label} memuat key ganda.")


def _default_schema_path() -> Path:
    return Path(__file__).resolve().parents[1] / "contracts" / "analytics-findings.schema.json"


def _validate_schema(findings: dict[str, Any], schema_path: Path | str | None) -> None:
    target_path = Path(schema_path) if schema_path is not None else _default_schema_path()
    schema = json.loads(target_path.read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema, format_checker=FormatChecker())
    errors = sorted(
        validator.iter_errors(findings),
        key=lambda error: tuple(map(str, error.absolute_path)),
    )
    if errors:
        first = errors[0]
        path = "/".join(map(str, first.absolute_path)) or "<root>"
        raise AnalyticsAuditError(f"Kontrak analytics-findings tidak sah pada {path}: {first.message}")


def _check_evidence_scope(evidence: dict[str, Any], bundle: dict[str, Any]) -> None:
    period = bundle.get("period_id") or bundle.get("period_range", {}).get("end_period_id")
    entity = bundle.get("entity_id")
    current: Any = bundle
    for token in evidence["reference"][1:].split("/"):
        if isinstance(current, dict):
            entity = current.get("entity_id", entity)
            period = current.get("period_id") or current.get("latest_period_id") or period
        key = token.replace("~1", "/").replace("~0", "~")
        current = current[int(key)] if isinstance(current, list) else current[key]
    scopes = {str(entity).casefold()} if entity else {"grup", "group", str(bundle["company_id"]).casefold()}
    if evidence["scope"].strip().casefold() not in scopes or evidence["period"] != period:
        raise AnalyticsAuditError("Entitas atau periode bukti berbeda dari nilai sumber.")


def validate_analytics_findings(
    findings: dict[str, Any],
    *,
    bundle: dict[str, Any],
    schema_path: Path | str | None = None,
    verify_bundle_digest: bool = True,
) -> None:
    """Audit temuan narasi agen terhadap bundel deterministik Python."""
    if not isinstance(findings, dict):
        raise AnalyticsAuditError("Dokumen temuan harus berupa objek JSON.")
    if not isinstance(bundle, dict):
        raise AnalyticsAuditError("Dokumen bundel harus berupa objek JSON.")

    _validate_schema(findings, schema_path)

    bundle_type = findings["bundle_type"]
    if bundle.get("schema_version") != bundle_type:
        raise AnalyticsAuditError(
            f"Jenis bundel tidak cocok: temuan menunjuk {bundle_type}, bundel berjenis {bundle.get('schema_version')!r}."
        )

    if findings["bundle_run_id"] != bundle.get("run_id"):
        raise AnalyticsAuditError("bundle_run_id pada temuan tidak cocok dengan run_id bundel.")
    if findings["company_id"] != bundle.get("company_id"):
        raise AnalyticsAuditError("company_id pada temuan tidak cocok dengan bundel.")
    if findings["pdf_export_requested"] is not bundle.get("pdf_export_requested"):
        raise AnalyticsAuditError("pdf_export_requested pada temuan tidak cocok dengan bundel.")

    if bundle_type == "analytics-bundle/1":
        if findings.get("entity_id") != bundle.get("entity_id"):
            raise AnalyticsAuditError("entity_id pada temuan tidak cocok dengan analytics-bundle.")
    elif bundle_type == "group-consolidation-bundle/1":
        if set(findings.get("included_entity_ids", [])) != set(bundle.get("included_entity_ids", [])):
            raise AnalyticsAuditError("included_entity_ids pada temuan tidak cocok dengan bundel konsolidasi.")

    bundle_sha = bundle.get("bundle_sha256")
    if findings["bundle_sha256"] != bundle_sha:
        raise AnalyticsAuditError("bundle_sha256 pada temuan tidak cocok dengan bundel.")
    if verify_bundle_digest:
        expected_sha = canonical_bundle_sha256(bundle)
        if expected_sha != bundle_sha:
            raise AnalyticsAuditError("Digest SHA-256 bundel tidak cocok dengan isi kanoniknya.")

    allowed_roots = ALLOWED_ROOT_FIELDS_BY_BUNDLE[bundle_type]
    _assert_unique_keys(findings["findings"], "Temuan")

    for finding in findings["findings"]:
        _assert_unique_keys(finding["verified_values"], f"Nilai terverifikasi ({finding['key']})")
        _assert_unique_keys(finding["candidates"], f"Kandidat penyebab ({finding['key']})")
        _assert_unique_keys(finding["external_context"], f"Konteks eksternal ({finding['key']})")

        check_indonesian_prose_hygiene(
            finding["observation"],
            field_label=f"finding[{finding['key']}].observation",
        )
        for ext in finding["external_context"]:
            check_indonesian_prose_hygiene(
                ext["summary"],
                field_label=f"external_context[{ext['key']}].summary",
            )

        facts = []
        for item in finding["verified_values"]:
            path = item["bundle_path"]
            root_field = path.split("/", 2)[1]
            if root_field not in allowed_roots:
                raise AnalyticsAuditError(f"Nilai resmi harus berasal dari kolom hasil bundel: {path}")
            official = pointer_value(bundle, path)
            if type(official) is not type(item["value"]) or official != item["value"]:
                raise AnalyticsAuditError(
                    f"Nilai temuan berbeda dengan bundel di {path}: temuan={item['value']!r}, bundel={official!r}"
                )
            fact = _verified_fact(bundle, path)
            if fact is not None:
                facts.append(fact)

        _audit_claims(finding["observation"], facts, "observation")
        for limitation in finding["limitations"]:
            _audit_claims(limitation, facts, "limitations")
        for field in ("action", "evidence_to_collect", "supports_if", "weakens_if", "decision_needed"):
            _audit_claims(finding["next_step"][field], facts, f"next_step.{field}")

        candidate_keys = {candidate["key"] for candidate in finding["candidates"]}
        if finding["next_step"]["candidate_key"] not in candidate_keys:
            raise AnalyticsAuditError(
                f"next_step.candidate_key ({finding['next_step']['candidate_key']}) tidak ditemukan pada temuan {finding['key']}."
            )

        for candidate in finding["candidates"]:
            support = candidate["supporting_evidence"]
            contrary = candidate["contradicting_evidence"]
            missing = candidate["missing_evidence"]
            assessment = candidate["assessment"]

            verified_support = any(e["source"] in EVIDENCE_SOURCE_FOR_BUNDLE and e["source_status"] == "verified" for e in support)
            verified_contrary = any(e["source"] in EVIDENCE_SOURCE_FOR_BUNDLE and e["source_status"] == "verified" for e in contrary)
            if assessment == "supported" and not verified_support:
                raise AnalyticsAuditError(f"Kandidat supported wajib memiliki bukti pendukung: {candidate['key']}")
            if assessment in {"weakened", "contradicted"} and not verified_contrary:
                raise AnalyticsAuditError(f"Kandidat {assessment} wajib memiliki bukti penyangkal: {candidate['key']}")
            if assessment == "untested" and not missing:
                raise AnalyticsAuditError(f"Kandidat untested wajib mencatat bukti yang belum tersedia: {candidate['key']}")
            for phrase in [candidate["hypothesis"], candidate["mechanism"], *missing]:
                _audit_claims(phrase, facts, "candidate")

            for evidence in support + contrary:
                source = evidence["source"]
                status = evidence["source_status"]
                if source in EVIDENCE_SOURCE_FOR_BUNDLE:
                    required_bundle = EVIDENCE_SOURCE_FOR_BUNDLE[source]
                    if bundle_type != required_bundle:
                        raise AnalyticsAuditError(
                            f"Bukti bersumber {source} tidak cocok dengan bundle_type {bundle_type}."
                        )
                    ref = evidence["reference"]
                    if ref.split("/", 2)[1] not in allowed_roots:
                        raise AnalyticsAuditError(f"Bukti di luar hasil bundel: {ref}")
                    fact = _verified_fact(bundle, ref)
                    _audit_claims(evidence["what_it_shows"], [fact] if fact else [], "what_it_shows")
                    if status == "verified":
                        _check_evidence_scope(evidence, bundle)
                elif source == "external_source":
                    if status != "unverified":
                        raise AnalyticsAuditError(
                            "Bukti eksternal wajib berstatus unverified; klaim verified ditolak."
                        )
                elif source in {"business_record", "duckdb_query"}:
                    if status == "verified":
                        raise AnalyticsAuditError(
                            "Bukti di luar bundel memerlukan hasil terverifikasi yang dirujuk dari bundel."
                        )

        for ext in finding["external_context"]:
            if ext["source"] != "external_source":
                raise AnalyticsAuditError(f"Sumber external_context tidak sah pada {ext['key']}.")
            if ext["source_status"] != "unverified":
                raise AnalyticsAuditError(
                    f"Konteks eksternal {ext['key']} dilarang mengklaim status verified."
                )
            if ext["used_in_formula"] is not False:
                raise AnalyticsAuditError(
                    f"Konteks eksternal {ext['key']} dilarang masuk sebagai input rumus resmi."
                )


def render_analytics_brief(findings: dict[str, Any], *, bundle: dict[str, Any] | None = None) -> str:
    """Susun ringkasan narasi teraudit dalam bahasa Indonesia formal tanpa aritmetika baru."""
    if bundle is None:
        raise AnalyticsAuditError("Bundel sumber diperlukan untuk merender ringkasan keuangan.")
    validate_analytics_findings(findings, bundle=bundle)
    pdf_label = "ya" if findings["pdf_export_requested"] else "tidak"
    scope_line = (
        f"Entitas: `{findings['entity_id']}`"
        if "entity_id" in findings
        else "Cakupan Entitas: " + ", ".join(f"`{eid}`" for eid in findings.get("included_entity_ids", []))
    )

    lines = [
        "# Ringkasan Audit Analitik FP&A",
        "",
        f"- Run Temuan: `{findings['run_id']}`",
        f"- Perusahaan: `{findings['company_id']}`",
        f"- {scope_line}",
        f"- Jenis Bundel: `{findings['bundle_type']}` (`{findings['bundle_run_id']}`)",
        f"- Hash Bundel (SHA-256): `{findings['bundle_sha256']}`",
        f"- Preferensi Ekspor PDF: `{pdf_label}`",
        f"- Skill Aktif: `{findings['actor']['skill_name']}`",
        "",
    ]

    for finding in findings["findings"]:
        lines.extend([f"## {finding['key']}", "", "### Nilai Terverifikasi dari Bundel", ""])
        for val in finding["verified_values"]:
            shown = "tidak tersedia" if val["value"] is None else str(val["value"])
            lines.append(f"- {val['bundle_path'].rsplit('/', 1)[-1]}: **{shown}** (`{val['bundle_path']}`)")

        lines.extend(["", "### Observasi", "", finding["observation"], "", "### Kandidat Penyebab", ""])
        for candidate in finding["candidates"]:
            lines.extend([
                f"- **{candidate['key']} ({candidate['assessment']})**: {candidate['hypothesis']}",
                f"  Mekanisme yang diuji: {candidate['mechanism']}",
            ])
            for label, field in (("Bukti pendukung", "supporting_evidence"), ("Bukti penyangkal", "contradicting_evidence")):
                items = candidate[field]
                lines.append(f"  {label}:")
                if not items:
                    lines.append("  - Belum ada bukti tercatat.")
                for item in items:
                    lines.append(
                        f"  - {item['what_it_shows']} "
                        f"[sumber: {item['source']}; rujukan: `{item['reference']}`; "
                        f"cakupan: {item['scope']}; periode: {item['period']}; status: {item['source_status']}]"
                    )
            missing_text = "; ".join(candidate["missing_evidence"]) if candidate["missing_evidence"] else "Tidak ada."
            lines.append(f"  Bukti yang belum tersedia: {missing_text}")
            lines.append("")

        lines.extend(["### Konteks Eksternal (Unverified)", ""])
        if finding["external_context"]:
            for ext in finding["external_context"]:
                lines.append(
                    f"- {ext['key']}: {ext['summary']} "
                    f"[rujukan: `{ext['reference']}`; diamati: {ext['observed_on']}; "
                    f"status: {ext['source_status']}; masuk rumus: tidak]"
                )
        else:
            lines.append("- Tidak ada konteks eksternal yang digunakan.")

        step = finding["next_step"]
        lines.extend([
            "",
            "### Langkah Uji dan Keputusan Berikutnya",
            "",
            f"- Kandidat sasaran: `{step['candidate_key']}`",
            f"- Tindakan: {step['action']}",
            f"- Bukti yang dikumpulkan: {step['evidence_to_collect']}",
            f"- Mendukung jika: {step['supports_if']}",
            f"- Melemahkan jika: {step['weakens_if']}",
            f"- Keputusan direksi/operator: {step['decision_needed']}",
            "",
        ])

        if finding["limitations"]:
            lines.append("### Batasan Data")
            lines.append("")
            for lim in finding["limitations"]:
                lines.append(f"- {lim}")
            lines.append("")

    rendered = "\n".join(lines).rstrip() + "\n"
    check_indonesian_prose_hygiene(rendered, field_label="render_analytics_brief")
    return rendered


def render_executive_decision_memo(
    findings: dict[str, Any],
    *,
    bundle: dict[str, Any],
    schema_path: Path | str | None = None,
    verify_bundle_digest: bool = True,
) -> str:
    """Merender Memo Keputusan Eksekutif baku (adaptasi 11-stock-research-agent) teraudit."""
    validate_analytics_findings(
        findings,
        bundle=bundle,
        schema_path=schema_path,
        verify_bundle_digest=verify_bundle_digest,
    )

    pdf_label = "ya" if findings["pdf_export_requested"] else "tidak"
    is_group = findings["bundle_type"] == "group-consolidation-bundle/1"
    scope_text = (
        ", ".join(f"`{eid}`" for eid in findings.get("included_entity_ids", []))
        if is_group
        else f"`{findings['entity_id']}`"
    )
    status_header = (
        f"Status Konsolidasi: `{bundle['consolidation_status']}`"
        if is_group
        else f"Isolasi Simulasi: `{bundle['is_simulation_isolated']}`"
    )

    lines = [
        "# Memo Keputusan Eksekutif FP&A (`veriFAT_1`)",
        "",
        "## 1. Ringkasan Keputusan Eksekutif",
        "",
        f"- Perusahaan: `{findings['company_id']}`",
        f"- Cakupan Entitas: {scope_text}",
        f"- Jenis Bundel: `{findings['bundle_type']}` (`{findings['bundle_run_id']}`)",
        f"- {status_header}",
        f"- Preferensi Ekspor PDF: `{pdf_label}`",
        f"- Hash Bundel (SHA-256): `{findings['bundle_sha256']}`",
        "",
    ]

    if is_group and bundle.get("provisional_entities"):
        prov_list = ", ".join(f"`{eid}`" for eid in bundle["provisional_entities"])
        lines.extend([
            f"> Pengungkapan Terbuka `PROVISIONAL`: Entitas {prov_list} masih berstatus `PROVISIONAL` pada periode `{bundle['period_id']}`.",
            "",
        ])

    for finding in findings["findings"]:
        lines.extend([
            f"## 2. Angka Resmi Terverifikasi (`{finding['key']}`)",
            "",
            "| Kunci Metrik | Nilai Terverifikasi | Rujukan JSON Pointer |",
            "| :--- | :--- | :--- |",
        ])
        for val in finding["verified_values"]:
            shown = "tidak tersedia" if val["value"] is None else str(val["value"])
            lines.append(f"| `{val['bundle_path'].rsplit('/', 1)[-1]}` | **{shown}** | `{val['bundle_path']}` |")

        lines.extend([
            "",
            "## 3. Analisis Penyebab dan Tantangan *Maker-Checker*",
            "",
            finding["observation"],
            "",
        ])
        for candidate in finding["candidates"]:
            contra_count = len(candidate["contradicting_evidence"])
            missing_count = len(candidate["missing_evidence"])
            lines.extend([
                f"- **Kandidat `{candidate['key']}` (`{candidate['assessment']}`):** {candidate['hypothesis']}",
                f"  - Mekanisme teruji: {candidate['mechanism']}",
                f"  - Catatan *Checker*: bukti pendukung={len(candidate['supporting_evidence'])}, penyangkal={contra_count}, bukti belum tersedia={missing_count}.",
            ])

        lines.extend([
            "",
            "## 4. Batasan Data dan Konteks Eksternal (`unverified`)",
            "",
        ])
        for lim in finding["limitations"] or ["Tidak ada batasan tambahan yang tercatat."]:
            lines.append(f"- Batasan: {lim}")
        if finding["external_context"]:
            for ext in finding["external_context"]:
                lines.append(
                    f"- Konteks publik (`unverified`, masuk rumus: tidak): {ext['summary']} (`{ext['reference']}`, diamati `{ext['observed_on']}`)"
                )
        else:
            lines.append("- Konteks publik: tidak digunakan.")

        step = finding["next_step"]
        lines.extend([
            "",
            "## 5. Tindakan dan Keputusan Berbatas Waktu",
            "",
            f"- Prioritas & Tingkat: `{step.get('priority', 'Belum ditetapkan')}` / `{step.get('severity', 'Belum ditetapkan')}`",
            f"- Pemilik Peran: {step.get('owner_role', 'Belum ditetapkan')}",
            f"- Tenggat: `{step.get('deadline', 'Belum ditetapkan')}`",
            f"- Tindakan: {step['action']}",
            f"- Bukti yang Dikumpulkan: {step['evidence_to_collect']}",
            f"- Keputusan Direksi: {step['decision_needed']}",
            "",
        ])

    rendered = "\n".join(lines).rstrip() + "\n"
    check_indonesian_prose_hygiene(rendered, field_label="render_executive_decision_memo")
    return rendered


_METRIC_LABELS = {
    "consolidated_revenue": ("pendapatan", "Rp"), "total_rev": ("pendapatan", "Rp"),
    "revenue": ("pendapatan", "Rp"), "rev": ("pendapatan", "Rp"),
    "net_income": ("laba bersih", "Rp"), "ni": ("laba bersih", "Rp"),
    "cash_end": ("saldo kas akhir", "Rp"), "closing_balance": ("saldo kas akhir", "Rp"),
    "gross_profit": ("laba kotor", "Rp"), "total_cogs": ("harga pokok penjualan", "Rp"),
    "total_opex": ("beban operasi", "Rp"), "cfo": ("arus kas operasi", "Rp"),
    "cfi": ("arus kas investasi", "Rp"), "cff": ("arus kas pendanaan", "Rp"),
    "total_assets": ("total aset", "Rp"), "total_liabilities": ("total liabilitas", "Rp"),
    "total_equity": ("total ekuitas", "Rp"), "ppn_neto": ("ppn neto", "Rp"),
    "pph_badan_est": ("estimasi pph badan", "Rp"), "runway_days": ("ketahanan kas", "hari"),
    "net_margin_pct": ("margin laba bersih", "%"), "gross_margin_pct": ("margin laba kotor", "%"),
    "revenue_tie_out_diff": ("selisih rekonsiliasi pendapatan", "Rp"),
}
_AMOUNT = re.compile(
    r"(?P<prefix>[-+−]?\s*(?:Rp|IDR)\s*[-+−]?|[-+−]?)"
    r"(?P<number>(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?)"
    r"(?:\s*(?P<scale>juta|jt|miliar|ribu)\b)?"
    r"(?:\s*(?P<unit>rupiah|%|persen|hari|kali))?", re.IGNORECASE,
)
_CLAIM_CONNECTOR = re.compile(r"(?:\s+(?:bulan ini|periode ini))?(?:\s+(?:tercatat|adalah|mencapai|sebesar|tercatat sebesar))?\s*[:=]?\s*$")


def _scalar_ref(text: str) -> str:
    """Terima JSON Pointer dan ejaan rujukan dokumen kurasi versi pertama."""
    if text.startswith("/"):
        return text
    if ":/" in text:
        root, path = text.split(":", 1)
        return "/" + root + path
    if not re.fullmatch(r"[A-Za-z_]\w*(?:(?:\.[\w-]+)|(?:\[\d+\]))+", text):
        raise AnalyticsAuditError(f"Rujukan nilai tidak sah: {text!r}")
    return "/" + re.sub(r"\[(\d+)\]", r".\1", text).replace(".", "/")


def _verified_fact(source: dict[str, Any], path: str) -> tuple[str, str, Decimal] | None:
    raw = pointer_value(source, path)
    if raw is None or isinstance(raw, bool):
        return None
    try:
        value = Decimal(str(raw))
    except InvalidOperation:
        return None
    if not value.is_finite():
        return None
    parts = [token.replace("~1", "/").replace("~0", "~") for token in path[1:].split("/")]
    scope_root = source.get("statements") or source.get("group_statements") or source
    root_entity = scope_root.get("entity_id") or scope_root.get("company_id")
    root_period = scope_root.get("period_id") or scope_root.get("period_range", {}).get("end_period_id")
    entity, period = root_entity, root_period
    parent: Any = source
    for part in parts[:-1]:
        parent = parent[int(part)] if isinstance(parent, list) else parent[part]
        if isinstance(parent, dict):
            entity = parent.get("entity_id") or entity
            period = parent.get("latest_period_id") or parent.get("period_id") or period
    name = parts[-2] if parts[-1].isdigit() and len(parts) > 1 else parts[-1]
    metric = _METRIC_LABELS.get(name)
    if name == "actual_amount":
        identifier = parent.get("metric_id", "")
        metric = _METRIC_LABELS.get(identifier)
        if metric is None and parent.get("group_account_code") == "GRP-4100":
            metric = ("pendapatan eksternal", "Rp")
    if metric is None:
        # Metrik yang belum memiliki label Indonesia dapat dikutip dengan nama kolom persis.
        unit = "%" if name.endswith("_pct") else "Rp" if name.endswith("_idr") else ""
        metric = (name, unit)
    context = [str(v) for v, default in ((entity, root_entity), (period, root_period)) if v and v != default]
    if parts[-1].isdigit():
        context.append(f"indeks {parts[-1]}")
    label = metric[0] + (" (" + ", ".join(context) + ")" if context else "")
    return label, metric[1], value


def _audit_claims(text: str, facts: list[tuple[str, str, Decimal]], field: str) -> None:
    """Setiap kalimat berangka mengutip satu metrik sumber dalam satuan aslinya."""
    for clause in re.split(r"(?<=[.!?])\s+|[;\n]+", text):
        clause = clause.strip().rstrip(".!?").strip()
        if not clause:
            continue
        # Nomor identitas aturan adalah nama, bukan besaran keuangan.
        checked = re.sub(r"\b(?:PPh(?: Pasal)?|PSAK)\s+[0-9]+(?:\(\d+\))?\b", "", clause, flags=re.I)
        if not re.search(r"\d", checked):
            if re.search(r"\b(?:nol|separuh|setengah|sepersen|sepuluh|sebelas|belas|seratus|seribu|sejuta|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|puluh|ratus|ribu|juta|miliar|triliun)\s+(?:rupiah|persen|hari|kali)\b", clause, re.I):
                raise AnalyticsAuditError(f"{field}: tulis nilai dengan angka dan label metrik sumber.")
            continue
        normalized = clause.casefold()
        for label, expected_unit, verified in facts:
            if not normalized.startswith(label.casefold()):
                continue
            rest = clause[len(label):]
            matches = list(_AMOUNT.finditer(rest))
            if len(matches) != 1:
                continue
            m = matches[0]
            if not _CLAIM_CONNECTOR.fullmatch(rest[:m.start()].casefold()) or rest[m.end():].strip():
                continue
            prefix = m["prefix"].strip().casefold()
            if sum(ch in "+-−" for ch in prefix) > 1:
                continue
            prefix_unit = "Rp" if "rp" in prefix or "idr" in prefix else ""
            suffix_unit = {"rupiah":"Rp", "%":"%", "persen":"%", "hari":"hari", "kali":"kali"}.get((m["unit"] or "").casefold(), "")
            if prefix_unit and suffix_unit and prefix_unit != suffix_unit:
                continue
            unit = prefix_unit or suffix_unit
            if expected_unit != unit:
                continue
            scale = {"ribu":1000,"jt":1000000,"juta":1000000,"miliar":1000000000}.get((m["scale"] or "").casefold(),1)
            number = Decimal(m["number"].replace(".", "").replace(",", ".")) * scale
            if "-" in prefix or "−" in prefix:
                number = -number
            if number == verified:
                break
        else:
            raise AnalyticsAuditError(f"{field}: angka, metrik, satuan atau rujukannya tidak cocok: {clause!r}")


def _curated_facts(item: dict[str, Any], sources: dict[str, Any]) -> list[tuple[str, str, Decimal]]:
    refs = item.get("evidence_refs", [])
    if not isinstance(refs, list) or not all(isinstance(ref, str) for ref in refs):
        raise AnalyticsAuditError("evidence_refs wajib berisi rujukan nilai skalar.")
    facts = [_verified_fact(sources, _scalar_ref(ref)) for ref in refs]
    return [fact for fact in facts if fact is not None]


def audit_digest_notes(notes: list[str], metrics: dict[str, Any]) -> None:
    facts = [_verified_fact(metrics, "/" + key) for key in metrics]
    for note in notes:
        _audit_claims(note, [fact for fact in facts if fact], "catatan WhatsApp")


def validate_curated_findings(
    curated_doc: dict[str, Any],
    *,
    statements: dict[str, Any],
    analytics_bundle: dict[str, Any],
    unit_driver_profile: dict[str, Any] | None = None,
    s12: dict[str, list[float]] | None = None,
    extra_verified_numbers: list[float] | None = None,
    schema_path: Path | str | None = None,
) -> dict[str, list[tuple[bool, str, str, str, str, str]]]:
    """Audit dokumen curated-findings/1 hasil Agent (3 skill) sebelum masuk ke opsi1_analyst_builder.

    Memeriksa:
    1. Kepatuhan skema JSON Draft 2020-12 (`curated-findings.schema.json`).
    2. Kecocokan `entity_id`, `period_id`, dan `bundle_sha256`.
    3. Tepat 4 kandidat per laporan FAT dengan 1 hingga 3 baris tercentang bawaan (batas aman cetak A4).
    4. Gerbang bahasa `/humanizer-indonesia` dan `/antislop-copywriting` pada seluruh baris.
    5. Setiap kalimat berangka harus cocok dengan metrik, satuan, dan nilai pada evidence_refs baris itu.
    """
    target_schema = (
        Path(schema_path)
        if schema_path is not None
        else Path(__file__).resolve().parents[1] / "contracts" / "curated-findings.schema.json"
    )
    schema = json.loads(target_schema.read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema, format_checker=FormatChecker())
    errors = sorted(validator.iter_errors(curated_doc), key=lambda e: tuple(map(str, e.absolute_path)))
    if errors:
        first = errors[0]
        path = "/".join(map(str, first.absolute_path)) or "<root>"
        raise AnalyticsAuditError(f"Kontrak curated-findings tidak sah pada {path}: {first.message}")

    if curated_doc["entity_id"] != statements.get("entity_id"):
        raise AnalyticsAuditError("entity_id pada curated-findings tidak cocok dengan statements.")
    if curated_doc["period_id"] != statements.get("period_id"):
        raise AnalyticsAuditError("period_id pada curated-findings tidak cocok dengan statements.")
    if curated_doc["bundle_sha256"] != analytics_bundle.get("bundle_sha256") or curated_doc["bundle_sha256"] != canonical_bundle_sha256(analytics_bundle):
        raise AnalyticsAuditError("bundle_sha256 pada curated-findings tidak cocok dengan analytics_bundle.")
    for key in ("company_id", "entity_id"):
        if key in analytics_bundle and analytics_bundle[key] != statements.get(key):
            raise AnalyticsAuditError(f"{key} pada bundel tidak cocok dengan laporan unit.")
    bundle_period = analytics_bundle.get("period_range", {}).get("end_period_id") or analytics_bundle.get("period_id")
    if bundle_period and bundle_period != statements["period_id"]:
        raise AnalyticsAuditError("Periode bundel berbeda dari periode laporan unit.")
    if set(curated_doc["authored_with_skills"]) != {
        "fpa-analytical-forecasting-core",
        "humanizer-indonesia",
        "antislop-copywriting",
    }:
        raise AnalyticsAuditError("authored_with_skills wajib memuat ketiga skill resmi.")

    sources = {"statements": statements, "analytics_bundle": analytics_bundle,
               "unit_driver_profile": unit_driver_profile or {}, "s12": s12 or {}}

    converted: dict[str, list[tuple[bool, str, str, str, str, str]]] = {}
    for tab_key, items in curated_doc["reports"].items():
        selected_count = sum(1 for it in items if it["default_selected"])
        if not (1 <= selected_count <= 3):
            raise AnalyticsAuditError(
                f"Laporan {tab_key} wajib memiliki 1 hingga 3 baris tercentang bawaan (ditemukan {selected_count})."
            )
        rows_out: list[tuple[bool, str, str, str, str, str]] = []
        for it in items:
            code = it["code"]
            for field_name in ("topic", "finding", "recommendation", "pic_target"):
                val = it[field_name]
                lbl = f"curated[{tab_key}.{code}].{field_name}"
                check_indonesian_prose_hygiene(val, field_label=lbl)
                check_antislop_copywriting_hygiene(val, field_label=lbl)

            facts = _curated_facts(it, sources)
            for field_name in ("topic", "finding", "recommendation"):
                _audit_claims(it[field_name], facts, f"curated[{tab_key}.{code}].{field_name}")

            rows_out.append((
                bool(it["default_selected"]),
                str(it["priority"]),
                str(it["topic"]),
                str(it["finding"]),
                str(it["recommendation"]),
                str(it["pic_target"]),
            ))
        converted[tab_key] = rows_out
    return converted


GROUP_CURATED_TAB_KEYS: tuple[str, ...] = (
    "Ringkasan_Grup",
    "Laba_Rugi",
    "Arus_Kas",
    "Proyeksi_Kas",
    "Neraca",
    "Pajak",
)


def validate_group_curated_findings(
    curated_doc: dict[str, Any],
    *,
    group_agg: dict[str, Any],
    extra_verified_numbers: list[float] | None = None,
) -> dict[str, list[tuple[bool, str, str, str, str, str]]]:
    """Audit dokumen 24 temuan strategis grup (6 tab x 4 kandidat) sebelum masuk ke Analyst & Reporting Grup.

    Memeriksa:
    1. Struktur wajib 6 kunci laporan (`Ringkasan_Grup`, `Laba_Rugi`, `Arus_Kas`, `Proyeksi_Kas`, `Neraca`, `Pajak`).
    2. Kecocokan `entity_id`, `period_id`, `bundle_sha256`, dan 3 skill wajib.
    3. Tepat 4 kandidat per tab dengan 1 hingga 3 baris `default_selected: true` (batas cetak A4 Landscape).
    4. Gerbang bahasa `/humanizer-indonesia` dan `/antislop-copywriting` pada seluruh kolom teks.
    5. Setiap kalimat berangka harus cocok dengan metrik, satuan, dan nilai pada evidence_refs baris itu.
    """
    if not isinstance(curated_doc, dict):
        raise AnalyticsAuditError("Dokumen curated-findings grup harus berupa objek JSON.")

    group_stmts = group_agg["group_statements"]
    if curated_doc.get("schema_version") != "verifat-curated-findings-group/1":
        raise AnalyticsAuditError("schema_version curated-findings grup wajib 'verifat-curated-findings-group/1'.")
    if curated_doc.get("entity_id") != group_stmts.get("entity_id"):
        raise AnalyticsAuditError("entity_id pada curated-findings grup tidak cocok dengan group_statements.")
    if curated_doc.get("period_id") != group_stmts.get("period_id"):
        raise AnalyticsAuditError("period_id pada curated-findings grup tidak cocok dengan group_statements.")
    if curated_doc.get("bundle_sha256") != group_agg.get("bundle_sha256"):
        raise AnalyticsAuditError("bundle_sha256 pada curated-findings grup tidak cocok dengan group_agg.")
    if group_agg.get("schema_version") == "verifat-group-5-fat-agg/1":
        data = {key: value for key, value in group_agg.items() if key not in {"group_bundle", "group_bundle_sha256"}}
        if canonical_bundle_sha256(data) != group_agg["bundle_sha256"]:
            raise AnalyticsAuditError("Isi ringkasan konsolidasi telah berubah sejak bundel dihitung.")
        bundle = group_agg["group_bundle"]
        if canonical_bundle_sha256(bundle) != bundle.get("bundle_sha256") or bundle["bundle_sha256"] != group_agg.get("group_bundle_sha256"):
            raise AnalyticsAuditError("Digest sumber bulanan konsolidasi tidak cocok.")
    if set(curated_doc.get("authored_with_skills") or []) != {
        "fpa-analytical-forecasting-core",
        "humanizer-indonesia",
        "antislop-copywriting",
    }:
        raise AnalyticsAuditError("authored_with_skills wajib memuat ketiga skill resmi.")

    reports = curated_doc.get("reports")
    if not isinstance(reports, dict) or tuple(reports.keys()) != GROUP_CURATED_TAB_KEYS:
        raise AnalyticsAuditError(
            f"Kunci laporan curated-findings grup wajib tepat {list(GROUP_CURATED_TAB_KEYS)}."
        )

    sources = {**group_agg, "statements": group_stmts}

    converted: dict[str, list[tuple[bool, str, str, str, str, str]]] = {}
    for tab_key in GROUP_CURATED_TAB_KEYS:
        items = reports[tab_key]
        if not isinstance(items, list) or len(items) != 4:
            raise AnalyticsAuditError(f"Tab {tab_key} wajib memiliki tepat 4 kandidat temuan grup.")
        selected_count = sum(1 for it in items if it.get("default_selected"))
        if not (1 <= selected_count <= 3):
            raise AnalyticsAuditError(
                f"Tab {tab_key} wajib memiliki 1 hingga 3 baris tercentang bawaan (ditemukan {selected_count})."
            )
        rows_out: list[tuple[bool, str, str, str, str, str]] = []
        for it in items:
            for req_field in ("code", "default_selected", "priority", "topic", "finding", "recommendation", "pic_target"):
                if req_field not in it:
                    raise AnalyticsAuditError(f"Tab {tab_key} kekurangan field wajib '{req_field}'.")
            if it["priority"] not in ("Tinggi", "Sedang", "Rendah"):
                raise AnalyticsAuditError(f"Prioritas tidak sah pada {tab_key}.{it['code']}: {it['priority']}")
            code = str(it["code"])
            for field_name in ("topic", "finding", "recommendation", "pic_target"):
                val = str(it[field_name])
                lbl = f"curated_group[{tab_key}.{code}].{field_name}"
                check_indonesian_prose_hygiene(val, field_label=lbl)
                check_antislop_copywriting_hygiene(val, field_label=lbl)

            facts = _curated_facts(it, sources)
            for field_name in ("topic", "finding", "recommendation"):
                _audit_claims(it[field_name], facts, f"curated_group[{tab_key}.{code}].{field_name}")

            rows_out.append((
                bool(it["default_selected"]),
                str(it["priority"]),
                str(it["topic"]),
                str(it["finding"]),
                str(it["recommendation"]),
                str(it["pic_target"]),
            ))
        converted[tab_key] = rows_out
    return converted
