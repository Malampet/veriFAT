"""Pengujian alias dinamis WhatsApp lintas perusahaan baru, pencocokan cabang terpanjang, dan RBAC 3 tingkat."""

from __future__ import annotations

import json
import os
from pathlib import Path

import pytest

from tests.bot_ai.test_consistency_and_security import ROOT, _bot_seeded_duckdb  # noqa: F401
from web.backend.db import apply_migrations, transaction
from web.backend.services.auth import authenticate_user, create_user
from web.backend.services.bot_ai.orchestra import (
    bind_user_whatsapp,
    build_dynamic_entity_aliases,
    handle_incoming_message,
    normalize_intent,
    resolve_operator_by_whatsapp,
)
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID


def test_dynamic_aliases_on_brand_new_company_zero_demo_words(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("VERIFAT_DEMO_MODE", raising=False)
    monkeypatch.delenv("VERIFAT_CONFIG_PROFILE", raising=False)

    company_id = "pt_klinik_sejahtera"
    (tmp_path / "config" / "group").mkdir(parents=True)
    (tmp_path / "config" / "group" / "intercompany_rules.json").write_text(
        json.dumps({"company_id": company_id, "group_scope_entity_ids": ["unit_klinik"], "rules": []}),
        encoding="utf-8",
    )
    for eid, name, level, parent, aliases, bcode in (
        ("unit_klinik", "Unit Klinik Utama", "unit", None, ["klinik utama", "klinik"], None),
        (
            "cabang_klinik_selatan",
            "Klinik Cabang Selatan",
            "branch",
            "unit_klinik",
            ["klinik selatan", "cabang selatan"],
            "KLN-SLT",
        ),
    ):
        ent_dir = tmp_path / "config" / "entities" / eid
        ent_dir.mkdir(parents=True)
        (ent_dir / "unit_driver_profile.json").write_text(
            json.dumps(
                {
                    "company_id": company_id,
                    "entity_id": eid,
                    "entity_name": name,
                    "entity_level": level,
                    "parent_entity_id": parent,
                    "wa_aliases": aliases,
                    "erp_branch_code": bcode,
                }
            ),
            encoding="utf-8",
        )

    aliases = build_dynamic_entity_aliases(None, tmp_path, company_id)
    alias_words = {a for a, _ in aliases}
    assert "kopi" not in alias_words
    assert "kuliner" not in alias_words
    assert "ritel" not in alias_words
    assert "klinik selatan" in alias_words
    assert "kln-slt" in alias_words

    intent_branch = normalize_intent(
        "Cek kas klinik selatan hari ini",
        company_id=company_id,
        default_entity_id="unit_klinik",
        allowed_entities=["unit_klinik", "cabang_klinik_selatan"],
        entity_aliases=aliases,
    )
    assert intent_branch.entity_id == "cabang_klinik_selatan"

    intent_unit = normalize_intent(
        "Cek kas klinik hari ini",
        company_id=company_id,
        default_entity_id="unit_klinik",
        allowed_entities=["unit_klinik", "cabang_klinik_selatan"],
        entity_aliases=aliases,
    )
    assert intent_unit.entity_id == "unit_klinik"


def test_longest_alias_matches_branch_before_parent_unit(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("VERIFAT_CONFIG_PROFILE", "demo")
    aliases = build_dynamic_entity_aliases(None, ROOT, COMPANY_ID)
    allowed = ["bu_04_coffee", "bu_04_coffee_pusat", "bu_04_coffee_selatan"]

    selatan = normalize_intent(
        "Cek kas kopi selatan hari ini",
        company_id=COMPANY_ID,
        default_entity_id="bu_04_coffee",
        allowed_entities=allowed,
        entity_aliases=aliases,
    )
    pusat = normalize_intent(
        "Cek kas kopi pusat hari ini",
        company_id=COMPANY_ID,
        default_entity_id="bu_04_coffee",
        allowed_entities=allowed,
        entity_aliases=aliases,
    )
    induk = normalize_intent(
        "Cek kas kopi hari ini",
        company_id=COMPANY_ID,
        default_entity_id="bu_04_coffee",
        allowed_entities=allowed,
        entity_aliases=aliases,
    )
    assert selatan.entity_id == "bu_04_coffee_selatan"
    assert pusat.entity_id == "bu_04_coffee_pusat"
    assert induk.entity_id == "bu_04_coffee"


def test_whatsapp_rbac_three_tier_branch_and_unit_managers(
    monkeypatch: pytest.MonkeyPatch,
    _bot_seeded_duckdb: Path,  # noqa: F811
) -> None:
    dsn = (os.getenv("VERIFAT_PG_TEST_DSN") or os.getenv("VERIFAT_PG_DSN") or "").strip()
    if not dsn:
        pytest.skip("VERIFAT_PG_TEST_DSN belum diatur.")
    monkeypatch.setenv("VERIFAT_CONFIG_PROFILE", "demo")

    apply_migrations(dsn)
    with transaction(dsn) as conn:
        conn.execute(
            """
            TRUNCATE TABLE
                admin_audit_logs,
                llm_provider_profiles,
                company_profiles,
                alert_dispatch_logs,
                llm_provider_configs,
                wa_conversation_state,
                web_notifications,
                alert_rule_configs,
                user_wa_bindings,
                user_sessions,
                user_scopes,
                app_users
            RESTART IDENTITY CASCADE
            """
        )
        create_user(
            conn,
            username="wa_unit_kopi",
            full_name="Manajer Unit Kopi WA",
            company_id=COMPANY_ID,
            password="SandiWaUnit2026!",
            entities=["bu_04_coffee"],
            permissions=["read"],
            allow_group=False,
        )
        create_user(
            conn,
            username="wa_cabang_selatan",
            full_name="Manajer Cabang Selatan WA",
            company_id=COMPANY_ID,
            password="SandiWaSelatan2026!",
            entities=["bu_04_coffee_selatan"],
            permissions=["read"],
            allow_group=False,
        )
        op_unit = authenticate_user(conn, "wa_unit_kopi", "SandiWaUnit2026!", root=ROOT)[2]
        op_branch = authenticate_user(conn, "wa_cabang_selatan", "SandiWaSelatan2026!", root=ROOT)[2]
        bind_user_whatsapp(conn, ROOT, op_unit, "+6281110002221")
        bind_user_whatsapp(conn, ROOT, op_branch, "+6281110002222")

    with transaction(dsn) as conn:
        wa_op_unit = resolve_operator_by_whatsapp(conn, "+6281110002221", root=ROOT)
        wa_op_branch = resolve_operator_by_whatsapp(conn, "+6281110002222", root=ROOT)
        assert wa_op_unit is not None and wa_op_branch is not None

        # Manajer Unit Kopi boleh cek kas Cabang Selatan (pewarisan RBAC turun).
        res_unit_child = handle_incoming_message(
            conn,
            ROOT,
            _bot_seeded_duckdb,
            operator=wa_op_unit,
            message="Cek kas kopi selatan hari ini",
            channel="whatsapp",
        )
        assert res_unit_child["blocked"] is False
        assert res_unit_child["canonical_intent"]["entity_id"] == "bu_04_coffee_selatan"
        assert "Kedai Kopi Selatan" in res_unit_child["reply_text"]

        # Manajer Cabang Selatan boleh cek kas cabangnya sendiri.
        res_branch_own = handle_incoming_message(
            conn,
            ROOT,
            _bot_seeded_duckdb,
            operator=wa_op_branch,
            message="Cek kas kopi selatan hari ini",
            channel="whatsapp",
        )
        assert res_branch_own["blocked"] is False
        assert res_branch_own["canonical_intent"]["entity_id"] == "bu_04_coffee_selatan"

        # Manajer Cabang Selatan ditolak untuk Cabang Pusat, Unit Induk, dan Grup.
        for forbidden_msg in (
            "Cek kas kopi pusat hari ini",
            "Cek kas kopi hari ini",
            "Cek kas konsolidasi grup",
        ):
            res_forb = handle_incoming_message(
                conn,
                ROOT,
                _bot_seeded_duckdb,
                operator=wa_op_branch,
                message=forbidden_msg,
                channel="whatsapp",
            )
            assert res_forb["blocked"] is True
            assert res_forb["security_category"] == "rbac_denied"
