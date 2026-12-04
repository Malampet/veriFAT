"""Aturan operasional yang sudah disetujui untuk satu perusahaan."""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker


ROOT = Path(__file__).resolve().parents[1]


def approved_rules(company_id: str, *, directory: Path = ROOT / "state/learning",
                   schema_path: Path = ROOT / "contracts/learning-instincts.schema.json") -> list[dict]:
    if not re.fullmatch(r"[a-z0-9_]{3,64}", company_id):
        raise ValueError("ID perusahaan untuk aturan pembelajaran tidak sah.")
    path = directory / f"{company_id}_instincts.json"
    if not path.exists():
        return []
    document = json.loads(path.read_text(encoding="utf-8-sig"))
    schema = json.loads(schema_path.read_text(encoding="utf-8-sig"))
    validator = Draft202012Validator(schema, format_checker=FormatChecker())
    error = next(validator.iter_errors(document), None)
    if error:
        raise ValueError(f"{error.json_path}: {error.message}")
    if document["company_id"] != company_id:
        raise ValueError("Perusahaan pada dokumen berbeda dari perusahaan aktif.")
    rules = []
    seen = set()
    for rule in document["instincts"]:
        if rule["company_id"] != company_id or rule["instinct_id"] in seen:
            raise ValueError("Aturan milik perusahaan lain atau ID aturan tercatat dua kali.")
        seen.add(rule["instinct_id"])
        if rule["promotion_gate_status"] == "approved_rule":
            if len(rule["evidence_refs"]) != rule["evidence_count"]:
                raise ValueError("Jumlah bukti persetujuan berbeda dari daftar rujukan.")
            rules.append(rule)
    return rules


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--company-id", required=True)
    print(json.dumps(approved_rules(parser.parse_args().company_id), ensure_ascii=False, indent=2))
