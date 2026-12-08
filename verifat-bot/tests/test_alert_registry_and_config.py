"""Uji registri peringatan terpusat, konfigurasi JSON fail-closed, dan integrasi dinamis."""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from wa_preview.alert_config import (
    DEFAULT_ALERT_RULES_PATH,
    AlertConfigError,
    load_alert_rules,
)


def test_load_default_alert_rules_succeeds() -> None:
    ruleset = load_alert_rules(
        DEFAULT_ALERT_RULES_PATH,
        known_types=("ap_due_urgent", "cash_floor_warning", "daily_digest", "spend_price_spike"),
    )
    assert ruleset.schema_version == "alert-rules/1"
    assert ruleset.include_reply_hint is False
    assert ruleset.rules["ap_due_urgent"].enabled is True
    assert ruleset.rules["ap_due_urgent"].schedule_wib == "08:00"
    assert ruleset.rules["cash_floor_warning"].params["floor_days"] == 14
    assert ruleset.rules["spend_price_spike"].enabled is False
    assert ruleset.rules["spend_price_spike"].params["threshold_pct"] == 5


@pytest.mark.parametrize(
    "raw_payload",
    [
        "{not-json",
        json.dumps({"schema_version": "alert-rules/1", "include_reply_hint": False, "rules": {"ap_due_urgent": {"enabled": True, "schedule_wib": "25:99", "params": {}}}}),
        json.dumps({"schema_version": "alert-rules/1", "include_reply_hint": False, "rules": {"spend_price_spike": {"enabled": True, "schedule_wib": "17:30", "params": {"threshold_pct": -5}}}}),
        json.dumps({"schema_version": "alert-rules/1", "include_reply_hint": False, "rules": {"unknown_rule": {"enabled": True, "schedule_wib": "08:00", "params": {}}}}),
        json.dumps({"schema_version": "alert-rules/99", "include_reply_hint": False, "rules": {}}),
    ],
)
def test_load_alert_rules_rejects_invalid_schedule_negative_param_and_unknown_type(
    tmp_path: Path, raw_payload: str
) -> None:
    cfg_path = tmp_path / "alert_rules.json"
    cfg_path.write_text(raw_payload, encoding="utf-8")
    with pytest.raises(AlertConfigError):
        load_alert_rules(
            cfg_path,
            known_types=("ap_due_urgent", "cash_floor_warning", "daily_digest", "spend_price_spike"),
        )


def test_entity_overrides_isolate_unit_enabled_and_params(tmp_path: Path) -> None:
    cfg_path = tmp_path / "alert_rules.json"
    cfg_path.write_text(
        json.dumps(
            {
                "schema_version": "alert-rules/1",
                "include_reply_hint": False,
                "rules": {
                    "spend_price_spike": {
                        "enabled": True,
                        "schedule_wib": "17:30",
                        "params": {"threshold_pct": 5, "max_items": 3},
                        "entity_overrides": {
                            "bu_01_fnb": {"params": {"threshold_pct": 8}},
                            "bu_03_services": {"enabled": False},
                        },
                    }
                },
            }
        ),
        encoding="utf-8",
    )
    ruleset = load_alert_rules(cfg_path, known_types=("spend_price_spike",))

    en_fnb, sched_fnb, params_fnb = ruleset.effective_rule(
        "spend_price_spike",
        "bu_01_fnb",
        default_schedule="17:30",
        default_params={"threshold_pct": 5, "max_items": 3},
    )
    assert en_fnb is True
    assert sched_fnb == "17:30"
    assert params_fnb == {"threshold_pct": 8, "max_items": 3}

    en_srv, _sched_srv, params_srv = ruleset.effective_rule(
        "spend_price_spike",
        "bu_03_services",
        default_schedule="17:30",
        default_params={"threshold_pct": 5, "max_items": 3},
    )
    assert en_srv is False
    assert params_srv == {"threshold_pct": 5, "max_items": 3}

    en_ret, _sched_ret, params_ret = ruleset.effective_rule(
        "spend_price_spike",
        "bu_02_retail",
        default_schedule="17:30",
        default_params={"threshold_pct": 5, "max_items": 3},
    )
    assert en_ret is True
    assert params_ret == {"threshold_pct": 5, "max_items": 3}


def test_registry_discovers_builtin_and_custom_registered_alert(make_turn, pilot_catalog, pilot_today) -> None:
    from wa_preview.alerts import (
        ALERT_REGISTRY,
        AlertCandidate,
        evaluate_unit_alert,
        get_alert_spec,
        list_registered_alerts,
        register_alert,
        resolve_alert_alias,
    )

    builtin = list_registered_alerts()
    for expected in ("ap_due_urgent", "cash_floor_warning", "daily_digest", "spend_price_spike"):
        assert expected in builtin
        assert get_alert_spec(expected) is not None

    assert resolve_alert_alias("tagihan") == ("ap_due_urgent",)
    assert resolve_alert_alias("harga") == ("spend_price_spike",)
    assert resolve_alert_alias("spend_price_spike") == ("spend_price_spike",)

    custom_type = "custom_test_metric_alert"
    try:
        @register_alert(
            alert_type=custom_type,
            default_schedule_wib="10:00",
            chat_aliases=("metrik", "kustom"),
            default_params={"limit": 50},
            description="Peringatan uji sementara",
        )
        def _eval_custom(turn, entity_id, catalog, *, today, params=None, include_reply_hint=False):
            limit_val = (params or {}).get("limit", 0)
            return AlertCandidate(
                alert_type=custom_type,
                company_id=turn.company_id,
                entity_id=entity_id,
                entity_name=turn.entities[entity_id],
                topic="harian",
                period=today.isoformat(),
                flow="custom",
                title="PERINGATAN UJI KUSTOM",
                text=f"*PERINGATAN UJI KUSTOM*\nBatas: {limit_val}",
                context={"alert_type": custom_type, "entity_id": entity_id},
            )

        assert resolve_alert_alias("metrik") == (custom_type,)
        turn = make_turn("uji")
        cand = evaluate_unit_alert(turn, "bu_01_fnb", custom_type, pilot_catalog, today=pilot_today)
        assert cand is not None
        assert "Batas: 50" in cand.text
    finally:
        ALERT_REGISTRY.pop(custom_type, None)


def test_include_reply_hint_controls_quote_footer(make_turn, pilot_catalog, pilot_today) -> None:
    from wa_preview.alerts import evaluate_ap_due_alert, evaluate_daily_digest_alert

    turn = make_turn("uji")
    ap_no_hint = evaluate_ap_due_alert(turn, "bu_02_retail", pilot_catalog, today=pilot_today, include_reply_hint=False)
    assert ap_no_hint is not None
    assert "Balas (kutip)" not in ap_no_hint.text

    ap_with_hint = evaluate_ap_due_alert(turn, "bu_02_retail", pilot_catalog, today=pilot_today, include_reply_hint=True)
    assert ap_with_hint is not None
    assert "Balas (kutip)" in ap_with_hint.text

    digest_no_hint = evaluate_daily_digest_alert(turn, "bu_02_retail", pilot_catalog, today=pilot_today, include_reply_hint=False)
    assert digest_no_hint is not None
    assert "Balas (kutip)" not in digest_no_hint.text


def test_spend_price_spike_returns_none_without_unit_prices_and_formats_when_present(
    make_turn, pilot_catalog, pilot_today
) -> None:
    from wa_preview.alerts import evaluate_spend_price_spike_alert
    from wa_preview.verifat import _assert_clean_wa_layout

    turn = make_turn("uji")
    assert evaluate_spend_price_spike_alert(turn, "bu_01_fnb", pilot_catalog, today=pilot_today) is None

    enriched = dict(pilot_catalog)
    enriched[(turn.company_id, "bu_01_fnb", "price_rises", pilot_today.isoformat())] = {
        "top_rises": [
            {
                "item": "Minyak Goreng Sawit",
                "satuan": "liter",
                "price_prev": 16500,
                "price_today": 18200,
                "prev_label": "2 Des 2026",
                "daily_cost_impact": 680000,
            },
            {
                "item": "Daging Ayam Segar",
                "satuan": "kg",
                "price_prev": 35000,
                "price_today": 37500,
                "prev_label": "3 Des 2026",
                "daily_cost_impact": 500000,
            },
            {
                "item": "Gula Pasir",
                "satuan": "kg",
                "price_prev": 16000,
                "price_today": 16400,
                "prev_label": "3 Des 2026",
                "daily_cost_impact": 40000,
            },
        ]
    }

    cand = evaluate_spend_price_spike_alert(
        turn,
        "bu_01_fnb",
        enriched,
        today=pilot_today,
        params={"threshold_pct": 5, "max_items": 3},
        include_reply_hint=False,
    )
    assert cand is not None
    assert "PERINGATAN KENAIKAN HARGA BAHAN BAKU (>5%)" in cand.text
    assert "Minyak Goreng Sawit" in cand.text
    assert "Daging Ayam Segar" in cand.text
    assert "Gula Pasir" not in cand.text  # Hanya naik 2,5%, di bawah ambang 5%
    assert "Rp 1.180.000" in cand.text
    assert "Balas (kutip)" not in cand.text
    _assert_clean_wa_layout(cand.text, "spend price spike")

    # Ambang lebih tinggi (15%) -> tidak terpicu.
    assert (
        evaluate_spend_price_spike_alert(
            turn,
            "bu_01_fnb",
            enriched,
            today=pilot_today,
            params={"threshold_pct": 15, "max_items": 3},
        )
        is None
    )


def test_admin_alerts_rules_endpoint_requires_secret_and_lists_registered_rules(tmp_path: Path, pilot_today) -> None:
    from fastapi.testclient import TestClient

    from wa_preview.alert_config import AlertRuleset, EntityRuleOverride, RuleSettings
    from wa_preview.alert_store import ProactiveAlertStore
    from wa_preview.gateway import Gateway, Sender, create_app
    from wa_preview.replay import EXAMPLES, read_case

    case = read_case(EXAMPLES / "percakapan.json")
    secret = case["fixture_secret"].encode()
    p = case["directory"][0]
    route = tuple(p[k] for k in ("device_id", "chat_id", "from"))
    directory = {route: p["profile"]}
    sent_records: list[tuple[str, str]] = []

    class StubClient:
        def send_text_message(self, recipient, message):
            mid = f"wamid-reg-{len(sent_records) + 1}"
            sent_records.append((mid, message))
            return {"code": "SUCCESS", "results": {"message_id": mid}}

    ruleset = AlertRuleset(
        include_reply_hint=False,
        rules={
            "ap_due_urgent": RuleSettings(
                enabled=True,
                schedule_wib="08:00",
                params={"urgent_window_days": 7},
                entity_overrides={"bu_02_retail": EntityRuleOverride(enabled=False)},
            ),
            "spend_price_spike": RuleSettings(enabled=False, schedule_wib="17:30", params={"threshold_pct": 5}),
        },
    )
    gw = Gateway(
        tmp_path / "journal.sqlite3",
        secret,
        lambda: directory,
        case["sources"],
        Sender(StubClient(), tmp_path / "receipts.json", interactive_mode="text"),
        today=pilot_today,
        alert_store=ProactiveAlertStore(tmp_path / "alerts.sqlite3"),
        alert_rules=ruleset,
    )

    with TestClient(create_app(gw, worker=False)) as client:
        assert client.get("/admin/alerts/rules").status_code == 401
        r_rules = client.get("/admin/alerts/rules", headers={"X-Admin-Secret": secret.decode()})
        assert r_rules.status_code == 200
        payload = r_rules.json()
        assert payload["status"] == "ok"
        assert payload["include_reply_hint"] is False
        by_type = {item["alert_type"]: item for item in payload["rules"]}
        assert "ap_due_urgent" in by_type
        assert "spend_price_spike" in by_type
        assert by_type["spend_price_spike"]["enabled"] is False
        assert "harga" in by_type["spend_price_spike"]["chat_aliases"]

        # bu_02_retail dinonaktifkan pada entity_overrides -> tidak boleh dikirim untuk unit tersebut.
        r_run = client.post(
            "/admin/alerts/run",
            headers={"X-Admin-Secret": secret.decode()},
            json={"alert_types": ["ap_due_urgent", "spend_price_spike"], "force": False},
        )
        assert r_run.status_code == 200
        sent_entities = {item["entity_id"] for item in r_run.json()["items"]}
        assert "bu_02_retail" not in sent_entities
        for _mid, body in sent_records:
            assert "Balas (kutip)" not in body


def test_backend_test_alert_command_resolves_registry_aliases_and_unknown_keyword(
    make_turn, pilot_catalog, pilot_today
) -> None:
    from wa_preview.alerts import ALERT_REGISTRY, AlertCandidate, register_alert
    from wa_preview.backend import handle_proactive_alert_command
    from wa_preview.dialogue import Session

    sess = Session(entity="bu_02_retail")
    turn_ap = make_turn("tes peringatan ap_due_urgent")
    res_ap = handle_proactive_alert_command(
        turn_ap, sess, pilot_catalog, None, today=pilot_today, scope="test-scope"
    )
    assert res_ap is not None
    assert "PERINGATAN TAGIHAN JATUH TEMPO" in res_ap[1]

    custom_type = "custom_backend_probe"
    try:
        @register_alert(
            alert_type=custom_type,
            default_schedule_wib="09:00",
            chat_aliases=("margin",),
            description="Uji alias dinamis",
        )
        def _eval_margin(turn, entity_id, catalog, *, today, params=None, include_reply_hint=False):
            return AlertCandidate(
                alert_type=custom_type,
                company_id=turn.company_id,
                entity_id=entity_id,
                entity_name=turn.entities[entity_id],
                topic="harian",
                period=today.isoformat(),
                flow="margin",
                title="PERINGATAN MARGIN",
                text="*PERINGATAN MARGIN*\n- Margin turun di bawah target.",
                context={"alert_type": custom_type, "entity_id": entity_id},
            )

        turn_custom = make_turn("tes peringatan margin")
        res_custom = handle_proactive_alert_command(
            turn_custom, sess, pilot_catalog, None, today=pilot_today, scope="test-scope"
        )
        assert res_custom is not None
        assert "PERINGATAN MARGIN" in res_custom[1]
    finally:
        ALERT_REGISTRY.pop(custom_type, None)

    turn_unknown = make_turn("tes peringatan tidak_ada_sama_sekali")
    res_unknown = handle_proactive_alert_command(
        turn_unknown, sess, pilot_catalog, None, today=pilot_today, scope="test-scope"
    )
    assert res_unknown is not None
    assert "tidak dikenal" in res_unknown[1].lower()
