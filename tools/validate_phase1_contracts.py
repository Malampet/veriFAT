"""Validasi skema, konfigurasi terpasang, dan catatan pembelajaran lokal."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import duckdb
from jsonschema import Draft202012Validator, FormatChecker
from jsonschema.exceptions import SchemaError

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
from engine.learning_rules import approved_rules

TEMPLATES = {
    "analyst_standard.approved.json": "analyst-standard",
    "reporting_standard.approved.json": "reporting-standard",
    "whatsapp_outbound.approved.json": "whatsapp-outbound",
    "unit_driver_profile.template.json": "unit-driver-profile",
    "group_coa_map.template.json": "group-coa-map",
    "intercompany_rules.template.json": "intercompany-rules",
    "group_consolidation_map.template.json": "group-consolidation-map",
}


def validate_package(root: Path) -> list[str]:
    errors: list[str] = []
    schemas = {}

    def read(path):
        try:
            return json.loads(path.read_text(encoding="utf-8-sig"))
        except (OSError, ValueError) as exc:
            errors.append(f"{path}: {exc}")
            return None

    for path in sorted((root / "contracts").glob("*.schema.json")):
        schema = read(path)
        if schema is None:
            continue
        try:
            Draft202012Validator.check_schema(schema)
        except SchemaError as exc:
            errors.append(f"{path}: {exc}")
            continue
        schemas[path.name.removesuffix(".schema.json")] = Draft202012Validator(schema, format_checker=FormatChecker())

    def check(path, kind):
        data = read(path)
        if kind not in schemas:
            errors.append(f"Skema {kind} belum tersedia.")
            return None
        if data is None:
            return None
        failures = list(schemas[kind].iter_errors(data))
        errors.extend(f"{path} {err.json_path}: {err.message}" for err in failures)
        if failures:
            return None
        if data.get("lifecycle", {}).get("status", "approved") != "approved":
            errors.append(f"{path}: konfigurasi belum disetujui.")
        if kind == "unit-driver-profile":
            costs, margins = data["cost_structure"], data["healthy_margin_benchmarks"]
            if costs["variable_cost_ratio_min"] > costs["variable_cost_ratio_max"]:
                errors.append(f"{path}: rentang biaya variabel terbalik.")
            for margin in ("gross_margin", "net_margin"):
                if margins[margin+"_min_pct"] > margins[margin+"_target_pct"]:
                    errors.append(f"{path}: target {margin} di bawah minimum.")
        if kind == "group-consolidation-map":
            codes = [r["group_account_code"] for r in data["canonical_accounts"]]
            if len(codes) != len(set(codes)):
                errors.append(f"{path}: kode akun grup duplikat.")
        if kind == "group-coa-map":
            ends = {}
            for row in sorted(data["mappings"], key=lambda r: (r["local_account_code"], r["effective_from"])):
                code, first, last = row["local_account_code"], row["effective_from"], row.get("effective_to")
                if (last and last < first) or (code in ends and (ends[code] is None or first <= ends[code])):
                    errors.append(f"{path}: masa berlaku pemetaan {code} bertumpang tindih atau terbalik.")
                ends[code] = last
        if kind == "intercompany-rules":
            scope = set(data["group_scope_entity_ids"])
            ids = set()
            for rule in data["rules"]:
                a, b = rule["seller_entity_id"], rule["buyer_entity_id"]
                if a == b or not {a, b} <= scope or rule["rule_id"] in ids:
                    errors.append(f"{path}: pasangan atau ID aturan {rule['rule_id']} tidak sah.")
                ids.add(rule["rule_id"])
        return data

    required_schemas = set(TEMPLATES.values()) | {"analytics-bundle", "analytics-findings", "curated-findings",
                                                 "group-consolidation-bundle", "learning-instincts"}
    for missing in sorted(required_schemas - schemas.keys()):
        errors.append(f"Skema wajib {missing} belum tersedia.")
    for filename, kind in TEMPLATES.items():
        check(root / "config/templates" / filename, kind)

    def validate_config_bundle(cfg_root: Path, label: str) -> None:
        entities_dir = cfg_root / "entities"
        group_dir = cfg_root / "group"
        entities: dict[str, dict] = {}
        local_maps: dict[str, dict] = {}
        if entities_dir.is_dir():
            for folder in sorted(entities_dir.glob("*/")):
                if not folder.is_dir():
                    continue
                profile = check(folder / "unit_driver_profile.json", "unit-driver-profile")
                mapping = check(folder / "group_coa_map.json", "group-coa-map")
                if not profile or not mapping:
                    continue
                if profile["entity_id"] != folder.name or mapping["entity_id"] != folder.name or profile["company_id"] != mapping["company_id"]:
                    errors.append(f"{label}/{folder.name}: identitas konfigurasi entitas berbeda.")
                entities[folder.name] = profile
                local_maps[folder.name] = mapping

        # Validasi hierarki maksimal 3 tingkat (group -> unit -> branch) tanpa siklus.
        for eid, prof in entities.items():
            level = str(prof.get("entity_level") or "unit")
            parent_id = prof.get("parent_entity_id")
            if level == "branch":
                if not parent_id or parent_id == eid:
                    errors.append(f"{label}/{eid}: cabang wajib menunjuk parent_entity_id unit induk yang sah.")
                    continue
                parent = entities.get(parent_id)
                if not parent:
                    errors.append(f"{label}/{eid}: induk cabang {parent_id} tidak ditemukan.")
                    continue
                if parent["company_id"] != prof["company_id"]:
                    errors.append(f"{label}/{eid}: induk cabang {parent_id} berbeda perusahaan.")
                if str(parent.get("entity_level") or "unit") != "unit":
                    errors.append(f"{label}/{eid}: induk cabang {parent_id} harus bertingkat unit (maksimal 3 tingkat).")
            elif parent_id:
                errors.append(f"{label}/{eid}: entitas tingkat {level} tidak boleh memiliki parent_entity_id.")

        if group_dir.is_dir() and any(group_dir.glob("*.json")):
            chart = check(group_dir / "group_consolidation_map.json", "group-consolidation-map")
            rules = check(group_dir / "intercompany_rules.json", "intercompany-rules")
            if chart and rules:
                codes = {r["group_account_code"] for r in chart["canonical_accounts"]}
                if rules["company_id"] != chart["company_id"]:
                    errors.append(f"{group_dir}: induk pada aturan dan bagan akun berbeda.")
                for eid in rules["group_scope_entity_ids"]:
                    unit = entities.get(eid)
                    if not unit or unit["company_id"] != rules["company_id"] or unit["currency_code"] != rules["currency_code"]:
                        errors.append(f"{group_dir}: konfigurasi unit {eid} belum sesuai induk atau mata uang.")
                    elif str(unit.get("entity_level") or "unit") != "unit":
                        errors.append(f"{group_dir}: group_scope_entity_ids tidak boleh memuat entitas tingkat cabang ({eid}).")
                    if eid in local_maps:
                        mapping = local_maps[eid]
                        if mapping["group_chart_version"] != chart["group_chart_version"] or any(m["group_account_code"] not in codes for m in mapping["mappings"]):
                            errors.append(f"{eid}: bagan akun unit tidak sesuai bagan grup.")
                for eid, mapping in local_maps.items():
                    if mapping["group_chart_version"] != chart["group_chart_version"] or any(m["group_account_code"] not in codes for m in mapping["mappings"]):
                        errors.append(f"{label}/{eid}: bagan akun entitas tidak sesuai bagan grup.")
                for rule in rules["rules"]:
                    if {rule["seller_group_account"], rule["buyer_group_account"]} - codes:
                        errors.append(f"{group_dir}: akun aturan {rule['rule_id']} tidak terdaftar.")

    validate_config_bundle(root / "config", "config")
    demo_cfg = root / "fixtures" / "demo" / "config"
    if demo_cfg.is_dir():
        validate_config_bundle(demo_cfg, "fixtures/demo/config")

    for path in sorted((root / "state/learning").glob("*.json")):
        if not path.name.endswith("_instincts.json"):
            errors.append(f"{path}: nama berkas pembelajaran tidak sesuai.")
        elif "learning-instincts" not in schemas:
            errors.append(f"{path}: skema pembelajaran belum tersedia.")
        else:
            try:
                approved_rules(path.name.removesuffix("_instincts.json"), directory=path.parent,
                               schema_path=root / "contracts/learning-instincts.schema.json")
            except (OSError, ValueError) as exc:
                errors.append(f"{path}: {exc}")
    try:
        with duckdb.connect(":memory:") as con:
            con.execute((root / "db/schema_verifat_history.sql").read_text(encoding="utf-8-sig"))
            required = {"dim_entity", "dim_coa_map", "meta_ingestion_runs", "fact_ledger_monthly", "fact_cash_weekly",
                        "fact_spend_monthly", "fact_intercompany_elim", "vw_entity_monthly_mom_yoy",
                        "vw_group_consolidated_summary", "vw_intercompany_mismatch_queue"}
            if required - {r[0] for r in con.execute("SHOW TABLES").fetchall()}:
                errors.append("Basis data tidak memuat seluruh tabel dan tampilan wajib.")
    except (OSError, duckdb.Error) as exc:
        errors.append(f"DDL DuckDB: {exc}")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    errors = validate_package(parser.parse_args().root)
    if errors:
        print("\n".join(errors))
        return 1
    print("Validasi aktivasi veriFAT lulus.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
