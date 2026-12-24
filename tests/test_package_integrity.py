"""Uji integritas mandiri paket SOT_veriFAT_2: impor, skema kontrak, 7 skill, nol dummy/rahasia, dan audit blueprint publik."""

from __future__ import annotations

import importlib
import json
import re
import sys
from pathlib import Path

from jsonschema import Draft202012Validator

KIT_ROOT = Path(__file__).resolve().parent.parent
if str(KIT_ROOT) not in sys.path:
    sys.path.insert(0, str(KIT_ROOT))


def test_all_kit_modules_import_cleanly() -> None:
    modules = (
        "engine",
        "engine.duckdb_loader",
        "engine.fat_statements",
        "engine.fpa_analytics_engine",
        "engine.group_5_fat_aggregator",
        "engine.group_consolidation_engine",
        "engine.learning_rules",
        "engine.period_comparison",
        "engine.pii_guard",
        "engine.unit_financial_sources",
        "engine.whatsapp_outbound",
        "auditor.analytics_auditor",
    )
    for mod in modules:
        importlib.import_module(mod)


def test_all_contracts_valid_draft_2020_12() -> None:
    schemas = sorted((KIT_ROOT / "contracts").glob("*.schema.json"))
    assert len(schemas) >= 12
    for sp in schemas:
        doc = json.loads(sp.read_text(encoding="utf-8"))
        Draft202012Validator.check_schema(doc)


def test_all_seven_skills_and_zero_dummy_or_secret_files() -> None:
    skills = sorted((KIT_ROOT / "agent" / "skills").glob("*/SKILL.md"))
    assert len(skills) == 14
    assert (KIT_ROOT / "AGENTS.md").exists()
    assert (KIT_ROOT / "README.md").exists()
    assert (KIT_ROOT / "db" / "schema_verifat_history.sql").exists()

    # Pastikan .gitignore melindungi berkas runtime lokal, rahasia, dan data dummy.
    gitignore_text = (KIT_ROOT / ".gitignore").read_text(encoding="utf-8")
    for pattern in (".env", "*.duckdb", "state/**", ".pytest_cache/", "whatsapp_gateway/storages/"):
        assert pattern in gitignore_text, f"Pola .gitignore wajib hilang: {pattern}"

    # Pangkas direktori runtime lokal terabaikan Git pada salinan kerja pengembang.
    import os
    import shutil
    import subprocess

    ignored_roots = {"state", "reports", ".venv", ".git", "node_modules", ".pytest_cache", "__pycache__"}
    for dirpath, dirnames, filenames in os.walk(KIT_ROOT):
        dirnames[:] = [d for d in dirnames if d not in ignored_roots]
        base = Path(dirpath)
        for fname in filenames:
            p = base / fname
            rel = p.relative_to(KIT_ROOT)
            if rel == Path("web/infra/.env"):
                continue
            assert p.name != ".env", f"Berkas rahasia .env tidak boleh ada di paket: {p}"
            assert p.suffix != ".duckdb", f"Basis data dummy tidak boleh ada di paket: {p}"
            assert p.name != "drive_folders_test.json", f"Registri uji tidak boleh ada di paket: {p}"
            assert "storages" not in rel.parts, f"Sesi WA lokal tidak boleh ada di paket: {p}"

    # Jika repositori Git tersedia, pastikan tidak ada berkas rahasia/dummy terlacak di indeks.
    git_bin = shutil.which("git") or r"C:\Users\rifqi\AppData\Local\Programs\MinGit\cmd\git.exe"
    if (KIT_ROOT / ".git").exists() and Path(git_bin).exists():
        tracked = subprocess.check_output([git_bin, "ls-files"], cwd=KIT_ROOT, text=True).splitlines()
        for item in tracked:
            tp = Path(item)
            assert tp.name != ".env", f"Berkas rahasia .env terlacak Git: {item}"
            assert tp.suffix != ".duckdb", f"Basis data dummy terlacak Git: {item}"
            assert "storages" not in tp.parts, f"Sesi WA lokal terlacak Git: {item}"
            assert tp.name != "verifat_architecture_blueprint.html", f"Blueprint internal terlacak Git: {item}"


def test_blueprints_exist_no_em_en_dash_and_public_blueprint_protects_internal_ip() -> None:
    internal_bp = KIT_ROOT / "verifat_architecture_blueprint.html"
    flow_app = KIT_ROOT / "flow_app.html"
    assert flow_app.exists()

    public_txt = flow_app.read_text(encoding="utf-8")
    assert "blueprint publik" not in public_txt.lower(), "flow_app.html tidak boleh memuat label blueprint publik."

    checks = [
        ("flow_app", public_txt),
        ("AGENTS.md", (KIT_ROOT / "AGENTS.md").read_text(encoding="utf-8")),
    ]
    if internal_bp.exists():
        checks.append(("internal_bp", internal_bp.read_text(encoding="utf-8")))

    # Larangan keras em/en dash pada dokumen alur aplikasi dan AGENTS.md
    for label, txt in checks:
        assert "\u2014" not in txt, f"{label} mengandung em dash (U+2014)."
        assert "\u2013" not in txt, f"{label} mengandung en dash (U+2013)."

    # Audit proteksi kekayaan intelektual pada Flow App publik (nol bocoran teknis internal)
    forbidden_internal_terms = (
        ".py",
        ".schema.json",
        "IMPORTRANGE",
        "DuckDB",
        "Pandera",
        "Holt-Winters",
        "SKILL.md",
        "GoWA",
        "Data_Deret_12B",
        "Data_5_FAT",
        "opsi1_",
        "analytics_auditor",
        "bundle_sha256",
        "JSON Pointer",
    )
    for term in forbidden_internal_terms:
        assert term.lower() not in public_txt.lower(), (
            f"Blueprint publik membocorkan istilah teknis internal: '{term}'"
        )


def test_sot_four_documents_complete_synced_and_valid_links() -> None:
    sot_dir = KIT_ROOT / "docs" / "sot"
    expected_files = ("README.md", "PRD.md", "DESIGN_SYSTEM.md", "ARCHITECTURE.md", "AGENTS.md")
    for name in expected_files:
        assert (sot_dir / name).exists(), f"Berkas SOT tidak ditemukan: docs/sot/{name}"

    disallowed_patterns = (
        ("\u2014", "em dash"),
        ("\u2013", "en dash"),
        (r"\bbila\b", "kata 'bila'"),
        (r"\bopsi\s*b\b", "label 'Opsi B'"),
        (r"\bopsi\s*1\b", "label 'Opsi 1'"),
        (r"google\s+sheets", "referensi Google Sheets"),
    )
    checked_docs = [sot_dir / name for name in expected_files] + [
        KIT_ROOT / "AGENTS.md",
        KIT_ROOT / "DESIGN.md",
    ]
    for path in checked_docs:
        text = path.read_text(encoding="utf-8")
        for pat, label in disallowed_patterns:
            assert not re.search(pat, text, flags=re.IGNORECASE), (
                f"{path.relative_to(KIT_ROOT)} masih mengandung {label}."
            )

    link_re = re.compile(r"\[[^\]]+\]\(([^)#]+)\)")
    for name in expected_files:
        doc_path = sot_dir / name
        text = doc_path.read_text(encoding="utf-8")
        for rel_target in link_re.findall(text):
            if rel_target.startswith(("http://", "https://", "mailto:", "file://")):
                continue
            resolved = (doc_path.parent / rel_target).resolve()
            assert resolved.exists(), f"Tautan relatif patah di docs/sot/{name}: {rel_target}"

    arch_text = (sot_dir / "ARCHITECTURE.md").read_text(encoding="utf-8")
    engine_count = len(list((KIT_ROOT / "engine").glob("*.py")))
    migration_count = len(list((KIT_ROOT / "web" / "backend" / "db" / "migrations").glob("*.sql")))
    schema_count = len(list((KIT_ROOT / "contracts").glob("*.schema.json")))
    assert engine_count == 11 and "11" in arch_text
    assert migration_count == 14 and "014" in arch_text
    assert schema_count == 12 and "12" in arch_text

    def h2_headings(path: Path) -> list[str]:
        return [
            line.strip()
            for line in path.read_text(encoding="utf-8").splitlines()
            if line.startswith("## ")
        ]

    assert h2_headings(KIT_ROOT / "AGENTS.md") == h2_headings(sot_dir / "AGENTS.md")
    assert h2_headings(KIT_ROOT / "DESIGN.md") == h2_headings(sot_dir / "DESIGN_SYSTEM.md")
