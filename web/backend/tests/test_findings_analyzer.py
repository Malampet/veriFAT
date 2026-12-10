"""Pengujian pembangkit hibrida 4 kandidat temuan agent-finance (bulanan, triwulanan, tahunan)."""

from __future__ import annotations

from typing import Any

import httpx
import pytest

from engine.pii_guard import find_pii_violations
from web.backend.services.financial_reports import finding_issues
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID


@pytest.mark.parametrize(
    ("entity_id", "cycle", "period_id", "expected_sections"),
    [
        ("bu_01_fnb", "monthly", "2026-09", {"Laba_Rugi", "Arus_Kas", "Proyeksi_Kas", "Neraca", "Pajak"}),
        ("bu_02_retail", "quarterly", "2026-09", {"Laba_Rugi", "Arus_Kas", "Proyeksi_Kas", "Neraca", "Pajak"}),
        ("bu_03_services", "annual", "2026-12", {"Laba_Rugi", "Arus_Kas", "Proyeksi_Kas", "Neraca", "Pajak"}),
        (
            COMPANY_ID,
            "quarterly",
            "2026-09",
            {"Ringkasan_Grup", "Laba_Rugi", "Arus_Kas", "Proyeksi_Kas", "Neraca", "Pajak"},
        ),
    ],
)
def test_analyze_findings_monthly_quarterly_annual_unit_and_group(
    api_env: dict[str, Any],
    entity_id: str,
    cycle: str,
    period_id: str,
    expected_sections: set[str],
):
    admin = api_env["admin"]
    base = f"/api/v1/work/{COMPANY_ID}/{entity_id}/{cycle}/{period_id}"

    work = admin.get(base).json()
    resp = admin.post(base + "/analyze-findings", json={"section": None})
    assert resp.status_code == 200, resp.text
    payload = resp.json()
    assert payload["mode"] == "deterministic"
    findings = payload["findings"]
    assert set(findings) == expected_sections

    for skey, candidates in findings.items():
        assert len(candidates) == 4, f"{skey} harus 4 kandidat"
        assert [c["selected"] for c in candidates] == [True, True, False, False]
        for cand in candidates:
            assert cand["priority"] in {"Tinggi", "Sedang", "Pantau"}
            for field in ("topic", "finding", "recommendation", "pic_target"):
                text = cand[field]
                assert "\u2014" not in text and "\u2013" not in text
                assert "lantai" not in text.lower()
                assert "immutable" not in text.lower()
                assert "tie-out" not in text.lower()
                assert not find_pii_violations(text)

    assert finding_issues(work["report"], {"findings": findings}) == []

    # Hasil dapat langsung disimpan dan lolos pemeriksaan runs pada unit bulanan.
    if entity_id == "bu_01_fnb" and cycle == "monthly":
        draft = {**work["draft"], "findings": findings}
        rev = admin.put(base + "/draft", json={"expected_revision": work["revision"], "draft": draft}).json()[
            "revision"
        ]
        run = admin.post(
            base + "/runs",
            headers={"Idempotency-Key": "analyze-e2e-run"},
            json={"expected_revision": rev, "pdf": False},
        ).json()
        assert run["ready"] is True and run["issues"] == []


def test_analyze_findings_single_section_rbac_and_llm_fallback(
    api_env: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
):
    analyst = api_env["analyst_fnb"]
    viewer = api_env["viewer"]
    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    # Viewer tanpa izin edit ditolak 403.
    assert viewer.post(base + "/analyze-findings", json={"section": "Laba_Rugi"}).status_code == 403

    # Permintaan satu seksi hanya mengembalikan seksi yang diminta.
    one = analyst.post(base + "/analyze-findings", json={"section": "Laba_Rugi"})
    assert one.status_code == 200, one.text
    assert list(one.json()["findings"]) == ["Laba_Rugi"]

    # Mode hibrida LLM aktif namun jaringan gagal -> fallback deterministik aman tanpa error.
    monkeypatch.setenv("VERIFAT_ANALYST_LLM_ENABLED", "1")
    monkeypatch.setenv("VERIFAT_ANALYST_LLM_API_KEY", "kunci-uji-offline")

    def fail_post(*_args: Any, **_kwargs: Any) -> Any:
        raise httpx.ConnectError("offline")

    monkeypatch.setattr(httpx, "post", fail_post)
    fallback = analyst.post(base + "/analyze-findings", json={"section": "Arus_Kas"})
    assert fallback.status_code == 200, fallback.text
    assert fallback.json()["mode"] == "deterministic"
    assert len(fallback.json()["findings"]["Arus_Kas"]) == 4
