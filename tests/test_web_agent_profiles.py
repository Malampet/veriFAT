"""Kontrak penemuan profil dan skill pengembangan veriFAT Web."""

import re
import tomllib
from pathlib import Path, PureWindowsPath

import pytest


ROOT = Path(__file__).resolve().parents[1]
ROUTER = ROOT / ".agents/skills/verifat-web/SKILL.md"
SKILL_HOME = Path("C:/Users/rifqi/.gemini/config/skills")
CONTRACTS = {role: ROOT / "web" / role / "KONTRAK.md" for role in ("frontend", "backend")}


def links(document):
    return re.findall(r"\[[^\]]+\]\(([^)]+)\)", document.read_text(encoding="utf-8"))


@pytest.mark.parametrize("role", CONTRACTS)
def test_profile_points_to_assigned_contract(role):
    name = f"agent-{role}"
    path = ROOT / ".codex/agents" / f"{name}.toml"
    with path.open("rb") as stream:
        profile = tomllib.load(stream)
    assert profile["name"] == name
    assert profile["description"].strip()
    project_files = [ROOT / "AGENTS.md", ROOT / "agent/skills/INDEX.md", ROUTER, CONTRACTS[role]]
    for file in project_files:
        assert file.is_file(), file
        assert file.relative_to(ROOT).as_posix() in profile["developer_instructions"]


def test_router_reaches_both_roles_and_local_references_resolve():
    local_targets = set()
    for document in (ROUTER, *CONTRACTS.values()):
        for link in links(document):
            if PureWindowsPath(link).is_absolute():
                continue
            target = (document.parent / link).resolve()
            assert target.is_relative_to(ROOT) and target.is_file(), (document, target)
            if document == ROUTER:
                local_targets.add(target)
    for contract in CONTRACTS.values():
        assert contract in local_targets


@pytest.mark.parametrize(("document", "skills"), [
    (ROUTER, {"ask-matt", "codebase-design", "code-review", "agent-reach",
              "ponytail", "antislop", "antislop-code", "humanizer-indonesia"}),
    (CONTRACTS["frontend"], {"ponytail", "antislop", "antislop-code", "humanizer-indonesia",
                             "ui-ux-pro-max", "frontend-design-direction", "frontend-a11y",
                             "dashboard-builder", "animate", "antislop-ui", "antislop-layoutmobile"}),
    (CONTRACTS["backend"], {"ponytail", "antislop", "antislop-code", "humanizer-indonesia",
                            "api-design", "contract-first", "python-patterns",
                            "python-testing", "security-audit"}),
])
def test_assigned_skills_are_declared_and_installed(document, skills):
    text = document.read_text(encoding="utf-8")
    for skill in skills:
        assert f"`{skill}`" in text, (document, skill)
        if SKILL_HOME.is_dir():
            assert (SKILL_HOME / skill / "SKILL.md").is_file(), skill
