"""Uji kontrak JSON Schema untuk seluruh payload inbound, outbound, tool, dan session."""
from dataclasses import asdict
import json
from pathlib import Path

import jsonschema
import pytest

from wa_preview.contracts_runtime import (
    InteractiveAction,
    OutboundMessage,
    buttons_message,
    list_message,
    text_message,
)
from wa_preview.dialogue import (
    Session,
    confirm_offer_message,
    cycle_menu_message,
    main_menu_message,
    pdf_prompt_message,
    unit_menu_message,
)
from wa_preview.replay import EXAMPLES, read_case
from wa_preview.tools_registry import execute_tool

CONTRACTS_DIR = Path(__file__).resolve().parents[1] / "contracts"


def _load_schema(name: str) -> dict:
    return json.loads((CONTRACTS_DIR / name).read_text(encoding="utf-8"))


def test_inbound_webhook_contract_validates_fixture_and_interactive():
    schema = _load_schema("inbound-webhook-event.schema.json")
    case = read_case(EXAMPLES / "percakapan.json")
    sample = json.loads(case["events"][0]["raw"])
    jsonschema.validate(instance=sample, schema=schema)

    interactive_event = json.loads(case["events"][0]["raw"])
    interactive_event["payload"]["body"] = ""
    interactive_event["payload"]["interactive_reply"] = {
        "id": "ACT:MENU:1",
        "title": "Kas hari ini",
    }
    jsonschema.validate(instance=interactive_event, schema=schema)

    poll_event = json.loads(case["events"][0]["raw"])
    poll_event["payload"]["body"] = ""
    poll_event["payload"]["poll"] = {"selected_options": ["Kas hari ini"]}
    jsonschema.validate(instance=poll_event, schema=schema)

    audio_event = json.loads(case["events"][0]["raw"])
    audio_event["payload"]["body"] = ""
    audio_event["payload"]["media_info"] = {"mime_type": "audio/ogg", "file_length": 12000}
    jsonschema.validate(instance=audio_event, schema=schema)


def test_pending_invoice_draft_contract_validates_draft():
    schema = _load_schema("pending-invoice-draft.schema.json")
    sample = {
        "company_id": "induk_group_01",
        "entity_id": "bu_02_retail",
        "entity_name": "Unit 02 Perdagangan Ritel Modern",
        "invoice_number": "INV-2026-001",
        "supplier_name": "PT Pemasok Uji",
        "item_name": "Beras dan Minyak",
        "purchase_date": "2026-12-06",
        "term_days": 14,
        "due_date": "2026-12-20",
        "amount": "4500000.00",
        "status": "PENDING_FINANCE_REVIEW",
        "confidence": 0.92,
    }
    jsonschema.validate(instance=sample, schema=schema)


def test_proactive_alert_context_contract_validates_candidate(make_turn, pilot_catalog, pilot_today):
    from wa_preview.alerts import evaluate_ap_due_alert

    schema = _load_schema("proactive-alert-context.schema.json")
    cand = evaluate_ap_due_alert(make_turn("uji"), "bu_02_retail", pilot_catalog, today=pilot_today)
    assert cand is not None
    jsonschema.validate(instance=cand.context, schema=schema)


def test_outbound_message_contract_validates_all_five_popup_builders(make_turn):
    schema = _load_schema("outbound-message.schema.json")
    turn = make_turn("menu")
    session = Session(entity="bu_02_retail", pdf="tidak")

    messages = [
        text_message("Halo uji."),
        main_menu_message(turn, session),
        unit_menu_message(turn, session),
        cycle_menu_message(),
        pdf_prompt_message(),
        confirm_offer_message("Mau lihat rincian?", kind_prefix="OFFER"),
        confirm_offer_message("Simpan aturan?", kind_prefix="RULE"),
        confirm_offer_message("Simpan draf?", kind_prefix="DRAFT", no_label="Batal"),
    ]
    for msg in messages:
        msg.validate_layout("uji kontrak")
        jsonschema.validate(instance=msg.to_contract_dict(), schema=schema)
        restored = OutboundMessage.from_contract_dict(msg.to_contract_dict())
        assert restored == msg


def test_outbound_message_rejects_invalid_constraints():
    with pytest.raises(ValueError):
        InteractiveAction("BAD_ID", "Label", "1")
    with pytest.raises(ValueError):
        buttons_message("Pilih", [])
    with pytest.raises(ValueError):
        buttons_message(
            "Terlalu banyak",
            [InteractiveAction(f"ACT:TEST:{i}", f"Opsi {i}", str(i)) for i in range(4)],
        )
    with pytest.raises(ValueError):
        list_message("Kosong", [])


def test_session_state_contract_validates_default_and_active_session():
    schema = _load_schema("session-state.schema.json")
    for sess in (
        Session(),
        Session(
            entity="bu_02_retail",
            pdf="tidak",
            topic="harian",
            period="2026-12-06",
            pending_actions={"ACT:MENU:1": "1"},
            recent_turns=({"q": "kas hari ini", "tool": "get_cash_daily", "unit": "bu_02_retail"},),
        ),
    ):
        payload = json.loads(json.dumps(asdict(sess)))
        jsonschema.validate(instance=payload, schema=schema)


@pytest.mark.parametrize(
    "tool_name,args",
    [
        ("get_cash_daily", {"entity_id": "bu_02_retail", "date": "2026-12-06"}),
        ("get_cash_range", {"entity_id": "bu_02_retail", "start_date": "2026-12-01", "end_date": "2026-12-06"}),
        ("get_open_ap", {"entity_id": "bu_02_retail", "mode": "all", "detail": True}),
        (
            "get_credit_purchases",
            {
                "entity_id": "bu_02_retail",
                "start_date": "2026-10-01",
                "end_date": "2026-10-31",
                "status_filter": "open",
                "detail": True,
            },
        ),
        ("get_top_suppliers_ap", {"entity_id": "bu_02_retail", "limit": 3}),
        ("get_monthly_report", {"entity_id": "bu_02_retail", "period_id": "2026-11"}),
        (
            "compare_periods",
            {
                "entity_id": "bu_02_retail",
                "metric": "cash",
                "period_a": "2026-12-05",
                "period_b": "2026-12-06",
            },
        ),
    ],
)
def test_all_seven_tools_conform_to_tool_result_contract(tool_name, args, make_turn, pilot_catalog):
    schema = _load_schema("tool-result.schema.json")
    turn = make_turn("uji")
    result = execute_tool(tool_name, args, turn=turn, catalog=pilot_catalog)
    jsonschema.validate(instance=result, schema=schema)
    assert result["found"] is True
