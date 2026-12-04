import json
from pathlib import Path

from engine.pdf_a4_exporter import save_and_optionally_merge_pdfs
from tools import validate_phase1_contracts as validator

ROOT = Path(__file__).resolve().parents[1]


def kit(tmp_path):
    for name in ("config", "contracts", "db"):
        for source in (ROOT / name).rglob("*"):
            if source.is_file():
                dest = tmp_path / source.relative_to(ROOT)
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(source.read_bytes())
    return tmp_path


def put(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data), encoding="utf-8")


def test_clean_package_passes(tmp_path):
    assert validator.validate_package(kit(tmp_path)) == []


def test_deployed_entity_is_checked(tmp_path):
    root = kit(tmp_path)
    path = root / "config" / "entities" / "bu_02_wrong"
    tpl = root / "config" / "templates"
    put(path / "unit_driver_profile.json", json.loads((tpl / "unit_driver_profile.template.json").read_text()))
    put(path / "group_coa_map.json", json.loads((tpl / "group_coa_map.template.json").read_text()))
    assert validator.validate_package(root)


def test_learning_approval_and_company_are_enforced(tmp_path):
    root = kit(tmp_path)
    inst = dict(instinct_id="INST-UJI", company_id="company_b", scope_area="language_terminology",
                trigger_pattern="hasil pemeriksaan", proposed_action="periksa kembali", evidence_count=1,
                confidence_score=0.1, source_period_id="2026-09", promotion_gate_status="approved_rule", pii_checked=True)
    doc = dict(schema_version="learning-instincts/1", company_id="company_a", updated_at_utc="2026-10-01T00:00:00Z",
               isolation_policy="strict_single_company_local_only", instincts=[inst])
    path = root / "state" / "learning" / "company_a_instincts.json"
    put(path, doc)
    assert validator.validate_package(root)
    inst.update(confidence_score=0.85, evidence_count=2, approved_by="operator", approved_at_utc="2026-10-01T01:00:00Z",
                evidence_refs=["review-september", "review-oktober"])
    put(path, doc)
    assert validator.validate_package(root)
    inst["company_id"] = "company_a"
    put(path, doc)
    assert validator.validate_package(root) == []


def test_pdf_disabled_never_creates_a_directory(tmp_path):
    out = tmp_path / "pdf"
    receipt = save_and_optionally_merge_pdfs({"Pajak": b"%PDF-test"}, out, "unit.pdf", pdf_export_requested=False)
    assert receipt["per_tab_pdfs"] == [] and not out.exists()

def test_mapping_versions_can_change_between_closures(tmp_path):
    root = kit(tmp_path)
    templates = root / "config/templates"
    mapping = json.loads((templates / "group_coa_map.template.json").read_text())
    original = mapping["mappings"][0]
    mapping["mappings"].append(dict(original, effective_from="2027-01-01"))
    original["effective_to"] = "2026-12-31"
    entity = root / "config/entities" / mapping["entity_id"]
    put(entity / "group_coa_map.json", mapping)
    put(entity / "unit_driver_profile.json", json.loads((templates / "unit_driver_profile.template.json").read_text()))
    assert validator.validate_package(root) == []
    original["effective_to"] = "2027-01-01"
    put(entity / "group_coa_map.json", mapping)
    assert validator.validate_package(root)
