"""Uji menyeluruh Opsi 2: Peringatan Keuangan Proaktif Terjadwal, Idempotensi, Snooze, dan Quote Reply Drill-Down."""
from datetime import date, datetime, timedelta, timezone
import hashlib
import hmac
import json
from pathlib import Path

from fastapi.testclient import TestClient

from wa_preview import backend
from wa_preview.alert_store import ProactiveAlertStore
from wa_preview.alerts import (
    evaluate_alerts_for_directory,
    evaluate_ap_due_alert,
    evaluate_cash_floor_alert,
    evaluate_daily_digest_alert,
)
from wa_preview.gateway import Gateway, Sender, create_app
from wa_preview.media import DownloadedMedia
from wa_preview.metrics import RoutingMetricsStore
from wa_preview.replay import EXAMPLES, read_case
from wa_preview.verifat import _assert_clean_wa_layout
from wa_preview.voice import TranscriptResult


def test_alert_store_ttl_idempotency_and_snooze_isolation(tmp_path: Path):
    store = ProactiveAlertStore(tmp_path / "proactive_alerts.sqlite3")
    t0 = datetime(2026, 12, 6, 8, 0, tzinfo=timezone.utc)
    day = date(2026, 12, 6)
    ctx = {
        "alert_type": "ap_due_urgent",
        "company_id": "induk_group_01",
        "entity_id": "bu_02_retail",
        "entity_name": "Unit 02 Perdagangan Ritel Modern",
        "topic": "tagihan",
        "period": "2026-12-06",
        "flow": "urgent",
        "summary_title": "PERINGATAN TAGIHAN JATUH TEMPO",
    }

    msg_key = store.record_sent("scope-1", "wamid-100", ctx, day=day, now=t0, ttl_days=7)
    assert store.already_sent_today("scope-1", "bu_02_retail", "ap_due_urgent", day) is True
    assert store.already_sent_today("scope-1", "bu_02_retail", "ap_due_urgent", day + timedelta(days=1)) is False

    # Valid dalam 7 hari, isolasi lintas scope, dan kedaluwarsa sesudah 7 hari.
    assert store.lookup_message("scope-1", msg_key, now=t0 + timedelta(days=6)) is not None
    assert store.lookup_message("scope-other", msg_key, now=t0 + timedelta(days=1)) is None
    assert store.lookup_message("scope-1", msg_key, now=t0 + timedelta(days=8)) is None

    # Snooze per (scope, entity_id, alert_type).
    store.set_snooze("scope-1", "bu_02_retail", "ap_due_urgent", date(2026, 12, 8))
    assert store.is_snoozed("scope-1", "bu_02_retail", "ap_due_urgent", date(2026, 12, 7)) is True
    assert store.is_snoozed("scope-1", "bu_02_retail", "ap_due_urgent", date(2026, 12, 9)) is False
    assert store.is_snoozed("scope-1", "bu_02_retail", "cash_floor_warning", date(2026, 12, 7)) is False
    assert store.is_snoozed("scope-1", "bu_01_fnb", "ap_due_urgent", date(2026, 12, 7)) is False


def test_alert_evaluators_produce_clean_vertical_executive_cards(make_turn, pilot_catalog, pilot_today):
    turn = make_turn("uji")
    ap_cand = evaluate_ap_due_alert(turn, "bu_02_retail", pilot_catalog, today=pilot_today)
    assert ap_cand is not None
    assert "PERINGATAN TAGIHAN JATUH TEMPO" in ap_cand.text
    _assert_clean_wa_layout(ap_cand.text, "ap alert")

    digest = evaluate_daily_digest_alert(turn, "bu_02_retail", pilot_catalog, today=pilot_today)
    assert digest is not None
    assert "RINGKASAN HARIAN KEUANGAN" in digest.text
    _assert_clean_wa_layout(digest.text, "daily digest")

    cash_cand = evaluate_cash_floor_alert(turn, "bu_02_retail", pilot_catalog, today=pilot_today, floor_days=999)
    assert cash_cand is not None
    assert "PERINGATAN LIKUIDITAS KAS" in cash_cand.text
    _assert_clean_wa_layout(cash_cand.text, "cash floor")

    case = read_case(EXAMPLES / "percakapan.json")
    p = case["directory"][0]
    route = tuple(p[k] for k in ("device_id", "chat_id", "from"))
    all_cands = evaluate_alerts_for_directory({route: p["profile"]}, pilot_catalog, today=pilot_today, alert_types=("ap_due_urgent",))
    assert len(all_cands) >= 1


def test_proactive_alert_admin_trigger_idempotency_quote_reply_cross_unit_and_snooze(tmp_path: Path, pilot_today):
    case = read_case(EXAMPLES / "percakapan.json")
    secret = case["fixture_secret"].encode()
    p = case["directory"][0]
    route = tuple(p[k] for k in ("device_id", "chat_id", "from"))
    directory = {route: p["profile"]}
    sent_records: list[tuple[str, str]] = []

    class StubClient:
        def send_text_message(self, recipient, message):
            mid = f"wamid-out-{len(sent_records) + 1}"
            sent_records.append((mid, message))
            return {"code": "SUCCESS", "results": {"message_id": mid}}

    class StubFetcher:
        def fetch(self, message_id, *, phone, expected_kind):
            return DownloadedMedia(kind="audio", mime_type="audio/ogg", data=b"OggS")

    class StubTranscriber:
        def transcribe(self, media):
            return TranscriptResult(text="siapa pemasok terbesar?", language="id", duration_sec=2.1)

    metrics = RoutingMetricsStore(tmp_path / "metrics.sqlite3")
    alert_store = ProactiveAlertStore(tmp_path / "proactive_alerts.sqlite3")
    gw = Gateway(
        tmp_path / "journal.sqlite3",
        secret,
        lambda: directory,
        case["sources"],
        Sender(StubClient(), tmp_path / "receipts.json", interactive_mode="text", metrics=metrics),
        today=pilot_today,
        metrics=metrics,
        media_fetcher=StubFetcher(),
        transcriber=StubTranscriber(),
        alert_store=alert_store,
    )

    def post_webhook(client: TestClient, ev_id: str, **payload_updates):
        ev = json.loads(case["events"][0]["raw"])
        ev["payload"].update(id=ev_id, **payload_updates)
        raw = json.dumps(ev).encode()
        sig = "sha256=" + hmac.new(secret, raw, hashlib.sha256).hexdigest()
        resp = client.post("/webhooks/gowa", content=raw, headers={"X-Hub-Signature-256": sig})
        assert resp.status_code == 202
        gw.drain()

    with TestClient(create_app(gw, worker=False)) as client:
        # 1. Endpoint admin menolak tanpa header rahasia.
        assert client.post("/admin/alerts/run", json={"alert_types": ["ap_due_urgent"]}).status_code == 401

        # 2. Pemicu resmi mengirim peringatan per unit dan idempoten pada panggilan kedua.
        r1 = client.post(
            "/admin/alerts/run",
            headers={"X-Admin-Secret": secret.decode()},
            json={"alert_types": ["ap_due_urgent"], "force": False},
        )
        assert r1.status_code == 200
        body1 = r1.json()
        assert body1["sent_count"] >= 1
        retail_item = next(item for item in body1["items"] if item["entity_id"] == "bu_02_retail")
        retail_alert_id = retail_item["message_id"]

        r2 = client.post(
            "/admin/alerts/run",
            headers={"X-Admin-Secret": secret.decode()},
            json={"alert_types": ["ap_due_urgent"], "force": False},
        )
        assert r2.status_code == 200
        assert r2.json()["sent_count"] == 0

        # 3. Pengguna pindah konteks ke Kuliner terlebih dahulu.
        post_webhook(client, "ev-switch-1", body="kas kuliner hari ini")
        post_webhook(client, "ev-switch-2", body="tidak")

        # 4. Quote Reply peringatan Ritel lama ("rinciannya") -> wajib pulihkan Ritel!
        post_webhook(client, "ev-quote-1", body="rinciannya", replied_to_id=retail_alert_id)
        assert "Ritel" in sent_records[-1][1]
        assert "Rp" in sent_records[-1][1]

        # 5. Quote Reply peringatan Ritel lewat Voice Note ("siapa pemasok terbesar?").
        post_webhook(
            client,
            "ev-quote-voice",
            body="",
            replied_to_id=retail_alert_id,
            media_info={"mime_type": "audio/ogg", "file_length": 4000},
        )
        assert sent_records[-1][1].startswith("Pertanyaan terbaca: siapa pemasok terbesar?")
        assert "Peringkat pemasok" in sent_records[-1][1]

        # 6. Quote Reply untuk bandingkan kas kemarin & siapkan draf tim keuangan.
        post_webhook(client, "ev-quote-cmp", body="bandingkan kas kemarin", replied_to_id=retail_alert_id)
        assert "Perbandingan Kas Ritel" in sent_records[-1][1]

        post_webhook(client, "ev-quote-draft", body="siapkan draf tim keuangan", replied_to_id=retail_alert_id)
        assert "Simpan draf lokal ini?" in sent_records[-1][1]
        post_webhook(client, "ev-quote-draft-yes", body="ya")
        assert "Draf siap di sesi lokal" in sent_records[-1][1]

        # 7. Snooze 2 hari pada peringatan Ritel -> pengiriman besok harus dilewati untuk bu_02_retail.
        post_webhook(client, "ev-quote-snooze", body="tunda 2 hari", replied_to_id=retail_alert_id)
        assert "ditunda selama 2 hari" in sent_records[-1][1]
        tomorrow = gw.run_proactive_alerts(alert_types=("ap_due_urgent",), today=pilot_today + timedelta(days=1), force=False)
        assert all(it["entity_id"] != "bu_02_retail" for it in tomorrow["items"])

        assert metrics.snapshot()["alerts_sent"] >= 1
        assert metrics.snapshot()["alert_drilldowns"] >= 4


def test_quote_reply_rejects_revoked_unit_and_supports_tes_peringatan_chat_command(memory_db, make_turn, pilot_catalog, pilot_today, tmp_path: Path):
    alert_store = ProactiveAlertStore(tmp_path / "alerts.sqlite3")
    reply1 = backend.transact(
        memory_db,
        make_turn("tes peringatan tagihan", event_id="t-1"),
        pilot_today,
        pilot_catalog,
        False,
        alert_store=alert_store,
    )
    assert "PERINGATAN TAGIHAN JATUH TEMPO" in reply1

    reply2 = backend.transact(
        memory_db,
        make_turn("rinciannya", event_id="t-2"),
        pilot_today,
        pilot_catalog,
        False,
        alert_store=alert_store,
    )
    assert "Rp" in reply2

    t_base = make_turn("uji", event_id="t-3", entities={"bu_01_fnb": "Unit 01 Kuliner dan Restoran"})
    scope = backend.scope_key(vars(t_base))
    alert_store.record_sent(
        scope,
        "wamid-revoked",
        {
            "alert_type": "ap_due_urgent",
            "company_id": "induk_group_01",
            "entity_id": "bu_02_retail",
            "entity_name": "Unit 02 Perdagangan Ritel Modern",
            "topic": "tagihan",
            "period": "2026-12-06",
            "flow": "urgent",
            "summary_title": "PERINGATAN TAGIHAN JATUH TEMPO",
        },
        day=pilot_today,
    )
    denied = backend.transact(
        memory_db,
        make_turn("rinciannya", event_id="t-4", reply_to="wamid-revoked", entities={"bu_01_fnb": "Unit 01 Kuliner dan Restoran"}),
        pilot_today,
        pilot_catalog,
        False,
        alert_store=alert_store,
    )
    assert "tidak lagi termasuk dalam hak akses" in denied
