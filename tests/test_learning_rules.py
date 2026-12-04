import json

import pytest


def test_load_only_approved_rules_for_active_company(tmp_path):
    from engine.learning_rules import approved_rules

    assert approved_rules("company_a", directory=tmp_path) == []
    rule = {
        "instinct_id": "INST-UJI", "company_id": "company_a", "scope_area": "language_terminology",
        "trigger_pattern": "hasil pemeriksaan", "proposed_action": "periksa kembali", "evidence_count": 2,
        "confidence_score": 0.85, "source_period_id": "2026-09", "promotion_gate_status": "approved_rule",
        "pii_checked": True, "evidence_refs": ["review-september", "review-oktober"],
        "approved_by": "operator", "approved_at_utc": "2026-10-01T00:00:00Z",
    }
    candidate = dict(rule, instinct_id="INST-DUA", promotion_gate_status="candidate")
    document = {"schema_version": "learning-instincts/1", "company_id": "company_a",
                "updated_at_utc": "2026-10-01T00:00:00Z", "isolation_policy": "strict_single_company_local_only",
                "instincts": [rule, candidate]}
    path = tmp_path / "company_a_instincts.json"
    path.write_text(json.dumps(document))
    assert approved_rules("company_a", directory=tmp_path) == [rule]
    candidate["company_id"] = "company_b"
    path.write_text(json.dumps(document))
    with pytest.raises(ValueError):
        approved_rules("company_a", directory=tmp_path)
    candidate["company_id"] = "company_a"
    rule.pop("approved_by")
    path.write_text(json.dumps(document))
    with pytest.raises(ValueError):
        approved_rules("company_a", directory=tmp_path)
