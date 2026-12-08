"""Uji terparametrize untuk pop-up auto-text, validasi action_id, transport GoWA/Cloud, dan endpoint kesehatan."""
import hashlib
import hmac
import json
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from wa_preview.contracts_runtime import InteractiveAction, buttons_message, list_message, text_message
from wa_preview.dialogue import Session, advance
from wa_preview.gateway import Gateway, Sender, create_app
from wa_preview.intake import authorized_turn
from wa_preview.metrics import RoutingMetricsStore
from wa_preview.replay import EXAMPLES, read_case
from wa_preview.transport import (
    CloudAPITransport,
    GoWATransport,
    build_cloud_api_payload,
    build_gowa_interactive_payload,
    build_gowa_poll_payload,
)


class FakeGoWAClient:
    def __init__(self, *, fail_interactive: bool = False):
        self.fail_interactive = fail_interactive
        self.calls: list[tuple[str, str, dict]] = []
        self.text_calls: list[tuple[str, str]] = []

    def _request(self, method: str, path: str, payload: dict, *, max_retries: int = 1):
        self.calls.append((method, path, payload))
        if self.fail_interactive and path in ("/send/interactive", "/send/poll"):
            raise RuntimeError("GoWA experimental endpoint gagal")
        return {"code": "SUCCESS", "results": {"message_id": f"msg-{len(self.calls)}"}}

    def send_text_message(self, recipient: str, message: str):
        self.text_calls.append((recipient, message))
        return {"code": "SUCCESS", "results": {"message_id": f"txt-{len(self.text_calls)}"}}


@pytest.mark.parametrize(
    "extra_payload,expected_body,expected_action_id",
    [
        ({"body": "", "interactive_reply": {"id": "ACT:MENU:1", "title": "Kas hari ini"}}, "Kas hari ini", "ACT:MENU:1"),
        ({"body": "", "list_response": {"single_select_reply": {"selected_row_id": "ACT:CYCLE:3"}, "title": "Bulanan"}}, "Bulanan", "ACT:CYCLE:3"),
        ({"body": "", "buttons_response": {"selected_button_id": "ACT:PDF:TIDAK", "selected_display_text": "Tidak"}}, "Tidak", "ACT:PDF:TIDAK"),
        ({"body": "", "poll": {"selected_options": ["Tagihan"]}}, "Tagihan", None),
    ],
)
def test_intake_extracts_interactive_and_poll_replies(extra_payload, expected_body, expected_action_id):
    case = read_case(EXAMPLES / "percakapan.json")
    p = case["directory"][0]
    route = (p["device_id"], p["chat_id"], p["from"])
    directory = {route: p["profile"]}
    event = json.loads(case["events"][0]["raw"])
    event["payload"].update(extra_payload)

    turn = authorized_turn(event, directory)
    assert turn is not None
    assert turn.body == expected_body
    assert turn.action_id == expected_action_id


def test_action_id_validation_rejects_expired_and_unauthorized_units(make_turn, pilot_today):
    session = Session(
        pdf="tidak",
        waiting="unit",
        pending_actions={"ACT:UNIT:bu_99_forged": "9", "ACT:UNIT:bu_02_retail": "2"},
    )
    # Unit tidak ada di turn.entities harus ditolak.
    forged_turn = make_turn("Unit Palsu", action_id="ACT:UNIT:bu_99_forged")
    decision = advance(forged_turn, session, today=pilot_today)
    assert "tidak termasuk dalam hak akses" in decision.text

    # Action ID kedaluwarsa / tidak ada di pending_actions harus ditolak.
    expired_turn = make_turn("Tombol Lama", action_id="ACT:OFFER:YA")
    decision_exp = advance(expired_turn, Session(pdf="tidak"), today=pilot_today)
    assert "sudah tidak aktif" in decision_exp.text

    # Action ID valid yang ada di pending_actions berhasil memilih unit.
    valid_turn = make_turn("Unit 02", action_id="ACT:UNIT:bu_02_retail")
    decision_ok = advance(valid_turn, session, today=pilot_today)
    assert decision_ok.session.entity == "bu_02_retail"
    assert decision_ok.route_source == "action_id"
    assert decision_ok.message is not None
    assert decision_ok.message.kind == "list"


def test_gowa_transport_modes_and_automatic_fallback(tmp_path: Path):
    metrics = RoutingMetricsStore(tmp_path / "metrics.sqlite3")
    btn_msg = buttons_message(
        "Mau ekspor PDF?",
        (InteractiveAction("ACT:PDF:YA", "Ya", "ya"), InteractiveAction("ACT:PDF:TIDAK", "Tidak", "tidak")),
    )
    list_msg = list_message(
        "*Mau cek apa?*",
        (
            InteractiveAction("ACT:MENU:1", "Kas hari ini", "1", "Cek kas"),
            InteractiveAction("ACT:MENU:2", "Tagihan", "2", "Cek tagihan"),
        ),
        list_button_label="Pilih Menu",
        section_title="Menu Utama",
    )

    # 1. Mode interactive berhasil -> memanggil /send/interactive dengan quick_reply dan single_select.
    client_ok = FakeGoWAClient()
    tr_ok = GoWATransport(client_ok, mode="interactive", metrics=metrics)
    tr_ok.send_message("62811111111@s.whatsapp.net", btn_msg)
    tr_ok.send_message("62811111111@s.whatsapp.net", list_msg)
    assert client_ok.calls[0][1] == "/send/interactive"
    assert client_ok.calls[0][2]["buttons"][0]["name"] == "quick_reply"
    assert client_ok.calls[1][1] == "/send/interactive"
    assert client_ok.calls[1][2]["buttons"][0]["name"] == "single_select"
    assert metrics.snapshot()["interactive_sent"] == 2

    # 2. Mode interactive gagal -> otomatis fallback ke send_text_message.
    client_fail = FakeGoWAClient(fail_interactive=True)
    tr_fail = GoWATransport(client_fail, mode="interactive", metrics=metrics)
    tr_fail.send_message("62811111111@s.whatsapp.net", btn_msg)
    assert len(client_fail.text_calls) == 1
    assert metrics.snapshot()["interactive_fallback_text"] == 1

    # 3. Mode poll -> memanggil /send/poll.
    client_poll = FakeGoWAClient()
    tr_poll = GoWATransport(client_poll, mode="poll", metrics=metrics)
    tr_poll.send_message("62811111111@s.whatsapp.net", list_msg)
    assert client_poll.calls[0][1] == "/send/poll"
    assert client_poll.calls[0][2]["max_answer"] == 1

    # 4. Mode text -> langsung send_text_message.
    client_txt = FakeGoWAClient()
    tr_txt = GoWATransport(client_txt, mode="text", metrics=metrics)
    tr_txt.send_message("62811111111@s.whatsapp.net", btn_msg)
    assert len(client_txt.calls) == 0
    assert len(client_txt.text_calls) == 1


def test_cloud_api_transport_builds_and_sends_interactive_payloads():
    captured: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured.append(json.loads(request.content.decode("utf-8")))
        return httpx.Response(200, json={"messages": [{"id": "wamid.test123"}]})

    http_client = httpx.Client(transport=httpx.MockTransport(handler))
    transport = CloudAPITransport(phone_number_id="12345", access_token="tok-test", http_client=http_client)
    msg = buttons_message(
        "Konfirmasi PDF?",
        (InteractiveAction("ACT:PDF:YA", "Ya", "ya"), InteractiveAction("ACT:PDF:TIDAK", "Tidak", "tidak")),
    )
    res = transport.send_message("62812345678@s.whatsapp.net", msg)
    assert res["results"]["message_id"] == "wamid.test123"
    assert captured[0]["type"] == "interactive"
    assert captured[0]["interactive"]["type"] == "button"
    assert captured[0]["to"] == "62812345678"

    list_payload = build_cloud_api_payload(
        "62812345678@s.whatsapp.net",
        list_message("Pilih", (InteractiveAction("ACT:MENU:1", "Kas", "1"),)),
    )
    assert list_payload["interactive"]["type"] == "list"
    assert build_gowa_interactive_payload("628123@s.whatsapp.net", msg)["buttons"][0]["name"] == "quick_reply"
    assert build_gowa_poll_payload("628123@s.whatsapp.net", msg)["options"] == ["Ya", "Tidak"]
    assert build_cloud_api_payload("628123@s.whatsapp.net", text_message("Halo"))["type"] == "text"
    http_client.close()


def test_gateway_healthz_readyz_rate_limit_and_interactive_end_to_end(tmp_path: Path):
    case = read_case(EXAMPLES / "percakapan.json")
    secret = case["fixture_secret"].encode()
    p = case["directory"][0]
    route = tuple(p[k] for k in ("device_id", "chat_id", "from"))
    directory = {route: p["profile"]}
    fake_gowa = FakeGoWAClient()
    metrics = RoutingMetricsStore(tmp_path / "routing_metrics.sqlite3")
    sender = Sender(fake_gowa, tmp_path / "receipts.json", interactive_mode="interactive", metrics=metrics)
    gw = Gateway(
        tmp_path / "journal.sqlite3",
        secret,
        lambda: directory,
        case["sources"],
        sender,
        metrics=metrics,
    )
    app = create_app(gw, worker=False, rate_limit_per_min=5)
    client = TestClient(app)

    assert client.get("/healthz").status_code == 200
    ready = client.get("/readyz")
    assert ready.status_code == 200
    assert ready.json()["status"] == "ready"

    # Kirim pesan "menu" -> bot membalas dengan pop-up /send/interactive (list).
    ev1 = json.loads(case["events"][0]["raw"])
    ev1["payload"].update(body="menu", id="int-1")
    raw1 = json.dumps(ev1).encode()
    sig1 = "sha256=" + hmac.new(secret, raw1, hashlib.sha256).hexdigest()
    resp1 = client.post("/webhooks/gowa", content=raw1, headers={"X-Hub-Signature-256": sig1})
    assert resp1.status_code == 202
    gw.drain()
    assert fake_gowa.calls[0][1] == "/send/interactive"
    assert fake_gowa.calls[0][2]["buttons"][0]["name"] == "single_select"

    # Balas dengan mengetuk tombol ACT:MENU:4 (Ganti unit) -> bot membalas tombol unit.
    ev2 = json.loads(case["events"][0]["raw"])
    ev2["payload"].update(body="", id="int-2", interactive_reply={"id": "ACT:MENU:4", "title": "Ganti unit"})
    raw2 = json.dumps(ev2).encode()
    sig2 = "sha256=" + hmac.new(secret, raw2, hashlib.sha256).hexdigest()
    resp2 = client.post("/webhooks/gowa", content=raw2, headers={"X-Hub-Signature-256": sig2})
    assert resp2.status_code == 202
    gw.drain()
    assert fake_gowa.calls[1][1] == "/send/interactive"
    assert fake_gowa.calls[1][2]["buttons"][0]["name"] == "quick_reply"
    assert metrics.snapshot()["layer1_action"] >= 1

    # Uji rate limiting (429 + Retry-After).
    statuses = [
        client.post("/webhooks/gowa", content=raw1, headers={"X-Hub-Signature-256": sig1}).status_code
        for _ in range(5)
    ]
    assert 429 in statuses
    client.close()
