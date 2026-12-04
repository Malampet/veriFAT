import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Event
from types import SimpleNamespace

import pytest

from auditor.analytics_auditor import (
    AnalyticsAuditError, canonical_bundle_sha256, render_executive_decision_memo,
    validate_curated_findings,
)
from engine.pii_guard import PIILeakError, assert_pii_safe
from engine import whatsapp_outbound as outbound
from engine.whatsapp_outbound import format_daily_digest, format_weekly_finance_digest, send_with_idempotency


def memo():
    bundle = {
        "schema_version": "group-consolidation-bundle/1", "company_id": "test_org",
        "run_id": "run_group", "included_entity_ids": ["bu_01", "bu_02"],
        "period_id": "2026-09", "pdf_export_requested": False,
        "consolidation_status": "final", "tie_out_check": {"consolidated_revenue": 100, "net_income": 76},
    }
    bundle["bundle_sha256"] = canonical_bundle_sha256(bundle)
    values = [
        {"key": k, "bundle_path": f"/tie_out_check/{k}", "value": v}
        for k, v in bundle["tie_out_check"].items()
    ]
    candidate = {"key": "sewa", "hypothesis": "Periksa pembukuan sewa.", "mechanism": "Periksa saldo.",
                 "assessment": "untested", "supporting_evidence": [], "contradicting_evidence": [],
                 "missing_evidence": ["Dokumen pendukung."]}
    finding = {"key": "laba", "observation": "Pendapatan tercatat Rp100.", "verified_values": values,
               "candidates": [candidate], "external_context": [], "limitations": [],
               "next_step": {"candidate_key": "sewa", **dict.fromkeys(
                   ("action", "evidence_to_collect", "supports_if", "weakens_if", "decision_needed"), "Periksa dokumen.")}}
    findings = {"schema_version": "analytics-findings/1", "run_id": "run_test",
                "bundle_type": bundle["schema_version"], "bundle_run_id": bundle["run_id"],
                **{key: bundle[key] for key in ("company_id", "included_entity_ids", "bundle_sha256", "pdf_export_requested")},
                "actor": {"id": "uji", "role": "agent", "skill_name": "group-consolidation-core"}, "findings": [finding]}
    return findings,bundle


def test_memo_optional_action_metadata():
    findings,bundle = memo()
    assert "Belum ditetapkan" in render_executive_decision_memo(findings, bundle=bundle)


@pytest.mark.parametrize("text", ["Pendapatan tercatat Rp999.", "Laba bersih tercatat Rp100.", "Pendapatan tercatat -Rp100.", "Pendapatan tercatat 100%."])
def test_memo_binds_metric_value_sign_and_unit(text):
    findings,bundle = memo()
    findings["findings"][0]["observation"] = text
    with pytest.raises(AnalyticsAuditError):
        render_executive_decision_memo(findings, bundle=bundle)


def test_memo_rejects_unsupported_evidence():
    findings,bundle = memo()
    c = findings["findings"][0]["candidates"][0]
    c.update(assessment="supported", supporting_evidence=[{"source": "external_source",
             "source_status": "unverified", "reference": "Dokumen luar", "what_it_shows": "Pola serupa.",
             "scope": "group", "period": "2026-09", "observed_on": "2026-09-30"}])
    with pytest.raises(AnalyticsAuditError):
        render_executive_decision_memo(findings, bundle=bundle)


def curated_case():
    statements = {"entity_id": "bu_01", "period_id": "2026-09", "laba_rugi": {"net_income": 100},
                  "arus_kas":{"cash_end":765}}
    bundle = {"entity_id": "bu_01"}
    bundle["bundle_sha256"] = canonical_bundle_sha256(bundle)
    tabs = ("Laba_Rugi","Arus_Kas","Proyeksi_Kas","Neraca","Pajak")
    reports = {t: [{"code":f"LA-0{i}", "topic":"Laba bulanan", "priority":"Sedang",
                    "finding":"Laba bersih tercatat Rp100.", "recommendation":"Periksa rincian biaya sewa.",
                    "pic_target":"Tim akuntansi", "evidence_refs":["statements.laba_rugi.net_income"],
                    "default_selected":i==1} for i in range(1,5)] for t in tabs}
    doc={"schema_version":"curated-findings/1","status":"approved","entity_id":"bu_01","entity_name":"Unit satu",
         "sector":"jasa","period_id":"2026-09","bundle_sha256":bundle["bundle_sha256"],"reports":reports,
         "authored_with_skills":["fpa-analytical-forecasting-core","humanizer-indonesia","antislop-copywriting"]}
    return doc, statements, bundle


@pytest.mark.parametrize("refs", [ ["statements.arus_kas.cash_end"], ["statements.laba_rugi.net_income"], ["statements.tidak_ada"] ])
def test_curated_rejects_cash_as_profit_and_invalid_reference(refs):
    doc, st, bu = curated_case()
    assert validate_curated_findings(doc, statements=st, analytics_bundle=bu)
    item=doc["reports"]["Laba_Rugi"][0]
    item.update(finding="Laba bersih tercatat Rp765.", evidence_refs=refs)
    with pytest.raises(AnalyticsAuditError):
        validate_curated_findings(doc, statements=st, analytics_bundle=bu)


def test_curated_rejects_edited_bundle_and_spelled_money():
    doc, statements, bundle = curated_case()
    bundle["company_id"] = statements["company_id"] = "company_a"
    with pytest.raises(AnalyticsAuditError):
        validate_curated_findings(doc, statements=statements, analytics_bundle=bundle)
    doc["bundle_sha256"] = bundle["bundle_sha256"] = canonical_bundle_sha256(bundle)
    doc["reports"]["Laba_Rugi"][0]["finding"] = "Laba bersih tercatat nol rupiah."
    with pytest.raises(AnalyticsAuditError):
        validate_curated_findings(doc, statements=statements, analytics_bundle=bundle)


def spend():
    return {"entity_name":"Unit A","as_of":"2026-09-30","daily":{
        "tx_count": 1, "total_spend":103, "kontan":103, "tempo":0,
        "top_rises":[{"pct_change":0.03,"item":"Bahan A","satuan":"kg","price_prev":100,"price_today":103,
                      "prev_label":"kemarin","daily_cost_impact":3}]}}


def treasury():
    return {"entity_name":"Unit A","as_of":"2026-09-30","liquidity":{"bank_account_mask":"****1111",
            "closing_bank":10,"closing_kas":0,"total_liquid_cash":10},"daily":{"cash_in":1,"cash_out":0,"net_cashflow":1}}


@pytest.mark.parametrize("field,other", [("entity_name","Unit B"),("as_of","2026-08-30"),("entity_name",None)])
def test_digest_rejects_crossed_scope(field,other):
    s=spend()
    s[field]=other
    with pytest.raises(ValueError):
        format_daily_digest(s,treasury())


def test_no_empty_digest_or_false_price_warning():
    with pytest.raises(ValueError):
        format_daily_digest(None,None)
    s=spend()
    assert "Bahan A" not in format_daily_digest(s,treasury())
    s["daily"]["top_rises"][0].update(pct_change=0.06,price_today=106)
    assert "Bahan A" in format_daily_digest(s,treasury())
    s["daily"].pop("top_rises")
    assert "belum tersedia" in format_daily_digest(s,treasury()).lower()


@pytest.mark.parametrize("tail", ["?owner=audit@example.invalid", "?owner=audit%40example.invalid", "#audit%40example.invalid"])
def test_email_in_google_url_blocked(tail):
    url="https://docs.google.com/document/d/AA-1234567890-BB/edit"
    assert_pii_safe(url)
    with pytest.raises(PIILeakError):
        assert_pii_safe(url+tail)


def test_concurrent_requests_and_ambiguous_reply(tmp_path):
    entered,release = Event(),Event()
    calls=[]
    def delivery(**kw):
        calls.append(1)
        entered.set()
        assert release.wait(timeout=5)
        raise TimeoutError("simulasi konfirmasi terputus")
    client=SimpleNamespace(send_text_message=delivery)
    def send():
        return send_with_idempotency(client, "081234567890", "Ringkasan.", "A|Sep|monthly",
                                     receipts_path=tmp_path/"receipts.json", dry_run=False)
    with ThreadPoolExecutor(max_workers=2) as pool:
        first=pool.submit(send)
        assert entered.wait(timeout=5)
        second=pool.submit(send)
        try:
            assert second.result(timeout=1)["status"]=="PENDING_CONFIRMATION"
        finally:
            release.set()
        with pytest.raises(TimeoutError):
            first.result()
    assert send()["status"]=="PENDING_CONFIRMATION"
    assert len(calls)==1


def test_receipt_precedes_network_and_legacy_reservation_is_respected(monkeypatch, tmp_path):
    source = {"entity_id": "bu_01", "entity_name": "Unit A", "period_id": "2026-09", "period_label": "Q3/26",
              "company_id": "company_a", "reporting_spreadsheet_id": "target", "revenue_actual": 100,
              "net_income_actual": 70, "net_margin_pct": 70, "cash_end": 120, "runway_days": 21}
    source_file = tmp_path / "summary.json"
    source_file.write_text(json.dumps(source))
    receipt_file = tmp_path / "readback.json"
    receipts = tmp_path / "delivery.json"
    argv = ["whatsapp_outbound", "--company-id", "company_a", "--cadence", "quarterly", "--send",
            "--to", "081234567890", "--summary-json", str(source_file), "--receipts-path", str(receipts),
            "--env", str(tmp_path / ".env")]
    monkeypatch.setattr(sys, "argv", argv)
    def never_send(*args, **kwargs):
        pytest.fail("Gateway dipanggil sebelum izin atau saat laporan sudah terkirim.")
    monkeypatch.setattr(outbound.GoWAClient, "send_text_message", never_send)
    monkeypatch.setenv("VERIFAT_BOARD_DELIVERY_ENABLED", "1")
    with pytest.raises(ValueError):
        outbound.main()
    assert not receipts.exists()
    argv.extend(["--readback-receipt", str(receipt_file)])
    receipt_file.write_text("{}")
    with pytest.raises(ValueError):
        outbound.main()
    assert not receipts.exists()
    from engine import reporting_release
    calls = []
    monkeypatch.setattr(reporting_release, "require_delivery_receipt", lambda receipt, **kw: calls.append(kw))
    monkeypatch.delenv("VERIFAT_BOARD_DELIVERY_ENABLED", raising=False)
    with pytest.raises(ValueError, match="VERIFAT_BOARD_DELIVERY_ENABLED"):
        outbound.main()
    assert not receipts.exists()
    argv.append("--dry-run")
    outbound.main()
    assert not receipts.exists()
    argv.pop()
    monkeypatch.setenv("VERIFAT_BOARD_DELIVERY_ENABLED", "1")
    legacy = f"company_a|Q3/26|quarterly_finance_digest|rcpt:{outbound.recipient_fingerprint('081234567890')}"
    receipts.write_text(json.dumps({legacy: {"status": "SENT"}}))
    outbound.main()
    assert calls == [{"company_id": "company_a", "entity_id": "bu_01", "period_id": "2026-09",
                      "cadence": "quarterly", "spreadsheet_id": "target"}]


def test_wrong_period_in_annual_title_and_false_note_are_rejected():
    source = {"entity_id": "bu_01", "entity_name": "Unit A", "period_id": "2026-12", "period_label": "FY/25",
              "revenue_actual": 100, "net_income_actual": 70, "net_margin_pct": 70, "cash_end": 120, "runway_days": 21}
    with pytest.raises(ValueError):
        outbound.format_quarterly_or_annual_digest(source, cycle_label="Tahunan")
    source.update(period_label="FY/26", findings=["Laba bersih tercatat Rp120."])
    with pytest.raises(ValueError):
        outbound.format_quarterly_or_annual_digest(source, cycle_label="Tahunan")
    source["findings"] = ["Laba bersih tercatat Rp70."]
    assert "Laba bersih tercatat Rp70." in outbound.format_quarterly_or_annual_digest(source, cycle_label="Tahunan")


def test_two_python_processes_deliver_once(tmp_path):
    script = """
from pathlib import Path
import sys, time
from engine.whatsapp_outbound import send_with_idempotency

folder = Path(sys.argv[1])
class Client:
    def send_text_message(self, **kwargs):
        with (folder / 'attempts').open('a') as output:
            print('send', file=output)
        time.sleep(0.15)
        return {'code': 'SUCCESS', 'results': {'message_id': 'synthetic'}}

send_with_idempotency(Client(), '081234567890', 'Ringkasan.', 'A|Sep|monthly',
                      folder / 'receipts.json', dry_run=False)
"""
    def run_process():
        subprocess.run([sys.executable, "-B", "-c", script, str(tmp_path)], check=True,
                       cwd=Path(__file__).resolve().parents[1], timeout=15)

    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(run_process)
        second = pool.submit(run_process)
        first.result()
        second.result()
    assert (tmp_path / "attempts").read_text().splitlines() == ["send"]


def test_group_claim_must_name_unit_when_source_is_a_unit():
    findings, bundle = memo()
    bundle["entity_summaries"] = [{"entity_id": "bu_01", "net_income": 75}]
    bundle["bundle_sha256"] = canonical_bundle_sha256(bundle)
    findings["bundle_sha256"] = bundle["bundle_sha256"]
    item = findings["findings"][0]
    item["verified_values"] = [{"key": "laba", "bundle_path": "/entity_summaries/0/net_income", "value": 75}]
    item["observation"] = "Laba bersih tercatat Rp75."
    with pytest.raises(AnalyticsAuditError):
        render_executive_decision_memo(findings, bundle=bundle)
    item["observation"] = "Laba bersih (bu_01) tercatat Rp75."
    assert "Laba bersih (bu_01)" in render_executive_decision_memo(findings, bundle=bundle)

