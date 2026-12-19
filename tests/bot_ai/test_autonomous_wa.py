"""Pengujian format teks otonom WhatsApp: Gaya 1 hierarkis unit/cabang, Pola A tagihan nol spam, dan jadwal WIB."""

from __future__ import annotations

import json
import re
import uuid
from datetime import date, datetime
from typing import Any

import httpx
import pytest

from tests.bot_ai.test_consistency_and_security import ROOT, bot_runtime_env  # noqa: F401
from web.backend.db import transaction
from web.backend.services.auth import authenticate_user, create_user
from web.backend.services.automation_scheduler import (
    WIB_TZ,
    WibAutomationScheduler,
    run_daily_alerts_job,
    run_monthly_digest_job,
    run_weekly_digest_job,
)
from web.backend.services.bot_ai.autonomous_formatter import (
    build_autonomous_bills_digest,
    build_autonomous_cash_digest,
    build_autonomous_weekly_cash_digest,
    dispatch_recipient_autonomous_message,
    load_bound_recipients_with_operational_tree,
)
from web.backend.services.bot_ai.orchestra import (
    bind_user_whatsapp,
    update_user_whatsapp_preferences,
)
from web.backend.services.wa_transport import GowaTransport
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID


def _assert_clean_wa(text: str) -> None:
    assert text.strip()
    assert "|" not in text
    assert "\u2014" not in text and "\u2013" not in text
    assert not re.search(r"[\U0001F300-\U0001FAFF]", text)
    assert not re.search(r"\[(?:Pagi|Sore|Senin|Pratinjau|Preview)", text, re.IGNORECASE)
    assert not re.search(r"Rp [\d.]+,\d{2}\b", text)
    for forbidden in ("Konsolidasi Grup", "Laba bersih", "Neraca", "Estimasi PPh"):
        assert forbidden not in text


@pytest.fixture
def three_tier_wa_recipients(bot_runtime_env: dict[str, Any]) -> dict[str, Any]:  # noqa: F811
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    op_cfo = bot_runtime_env["op_cfo"]
    with transaction(dsn) as conn:
        conn.execute("TRUNCATE TABLE automation_run_logs, automation_scheduler_settings RESTART IDENTITY CASCADE")
        create_user(
            conn,
            username="mgr_kopi_auto",
            full_name="Manajer Unit Kopi",
            company_id=COMPANY_ID,
            password="SandiKopiAuto2026!",
            entities=["bu_04_coffee"],
            permissions=["read"],
            allow_group=False,
        )
        create_user(
            conn,
            username="kacab_selatan_auto",
            full_name="Kepala Cabang Selatan",
            company_id=COMPANY_ID,
            password="SandiSelatanAuto2026!",
            entities=["bu_04_coffee_selatan"],
            permissions=["read"],
            allow_group=False,
        )
        op_kopi = authenticate_user(conn, "mgr_kopi_auto", "SandiKopiAuto2026!", root=ROOT)[2]
        op_selatan = authenticate_user(conn, "kacab_selatan_auto", "SandiSelatanAuto2026!", root=ROOT)[2]
        bind_user_whatsapp(conn, ROOT, op_cfo, "+6281111110001")
        bind_user_whatsapp(conn, ROOT, op_kopi, "+6281111110002")
        bind_user_whatsapp(conn, ROOT, op_selatan, "+6281111110003")
    return {"dsn": dsn, "db": db, "op_cfo": op_cfo, "op_kopi": op_kopi, "op_selatan": op_selatan}


def test_autonomous_cash_digest_seamless_three_tier_gaya1(three_tier_wa_recipients: dict[str, Any]) -> None:
    dsn = three_tier_wa_recipients["dsn"]
    db = three_tier_wa_recipients["db"]
    today = date(2026, 12, 18)

    with transaction(dsn) as conn:
        recipients = load_bound_recipients_with_operational_tree(conn, ROOT, COMPANY_ID)
    by_phone = {r["phone_e164"]: r for r in recipients}
    assert set(by_phone) == {"+6281111110001", "+6281111110002", "+6281111110003"}

    # 1. CFO: seluruh unit + 2 cabang bersarang di bawah Kedai Kopi, tanpa Konsolidasi Grup.
    cfo_cash = build_autonomous_cash_digest(ROOT, db, company_id=COMPANY_ID, recipient_scope=by_phone["+6281111110001"], dispatch_date=today)
    assert cfo_cash is not None and cfo_cash["mode"] == "multi"
    cfo_txt = cfo_cash["wa_text"]
    _assert_clean_wa(cfo_txt)
    assert re.search(r"Kas harian seluruh unit\n\d{1,2} Desember 2026", cfo_txt)
    for unit_lbl in ("*Kuliner*", "*Ritel*", "*Jasa*", "*Kedai Kopi*"):
        assert unit_lbl in cfo_txt
    assert "  - Pusat: Rp " in cfo_txt
    assert "  - Selatan: Rp " in cfo_txt
    assert "Perhatian: Kuliner, Ritel, dan Kedai Kopi Selatan di bawah batas aman 14 hari." in cfo_txt

    # 2. Manajer Unit Kopi: hanya Kedai Kopi beserta Pusat dan Selatan bersarang.
    kopi_cash = build_autonomous_cash_digest(ROOT, db, company_id=COMPANY_ID, recipient_scope=by_phone["+6281111110002"], dispatch_date=today)
    assert kopi_cash is not None and kopi_cash["mode"] == "multi"
    kopi_txt = kopi_cash["wa_text"]
    _assert_clean_wa(kopi_txt)
    assert re.search(r"Kas harian Kedai Kopi\n\d{1,2} Desember 2026", kopi_txt)
    assert "  - Pusat: Rp " in kopi_txt
    assert "  - Selatan: Rp " in kopi_txt
    assert "Kuliner" not in kopi_txt and "Ritel" not in kopi_txt

    # 3. Kepala Cabang Selatan: entitas tunggal -> kartu penuh 5 baris persis gaya interaktif.
    selatan_cash = build_autonomous_cash_digest(ROOT, db, company_id=COMPANY_ID, recipient_scope=by_phone["+6281111110003"], dispatch_date=today)
    assert selatan_cash is not None and selatan_cash["mode"] == "single"
    sel_txt = selatan_cash["wa_text"]
    _assert_clean_wa(sel_txt)
    assert re.match(r"Kas harian Kedai Kopi Selatan\n\d{1,2} Desember 2026", sel_txt)
    assert "- Saldo awal Rp " in sel_txt
    assert "- Penjualan (kas masuk) Rp " in sel_txt
    assert "- Kas keluar Rp " in sel_txt
    assert "- *Saldo akhir Rp " in sel_txt
    assert "Perhatian: ketahanan kas " in sel_txt
    assert "Kedai Kopi Pusat" not in sel_txt and "Kuliner" not in sel_txt


def test_autonomous_bills_digest_pola_a_actionable_and_zero_spam(three_tier_wa_recipients: dict[str, Any]) -> None:
    dsn = three_tier_wa_recipients["dsn"]
    db = three_tier_wa_recipients["db"]
    today = date(2026, 12, 18)

    with transaction(dsn) as conn:
        recipients = load_bound_recipients_with_operational_tree(conn, ROOT, COMPANY_ID)
        by_phone = {r["phone_e164"]: r for r in recipients}

        cfo_bills = build_autonomous_bills_digest(
            conn, ROOT, db, company_id=COMPANY_ID, recipient_scope=by_phone["+6281111110001"], dispatch_date=today
        )
        assert cfo_bills is not None
        _assert_clean_wa(cfo_bills["wa_text"])
        assert "Tagihan mendesak hari ini\n18 Desember 2026" in cfo_bills["wa_text"]
        assert "Utang pemasok (perlu bayar)" in cfo_bills["wa_text"]
        assert "Piutang klien (perlu tagih)" in cfo_bills["wa_text"]
        assert "*Kuliner*:" in cfo_bills["wa_text"]
        assert "*Kedai Kopi*:" in cfo_bills["wa_text"]
        # Cabang Pusat & Selatan tidak punya AP/AR mendesak tersendiri -> tidak dimunculkan (nol spam).
        assert "Pusat:" not in cfo_bills["wa_text"]
        assert "Selatan:" not in cfo_bills["wa_text"]

        # Kepala Cabang Selatan memiliki 0 AP dan 0 AR mendesak -> None (nol spam).
        sel_bills = build_autonomous_bills_digest(
            conn, ROOT, db, company_id=COMPANY_ID, recipient_scope=by_phone["+6281111110003"], dispatch_date=today
        )
        assert sel_bills is None


def test_autonomous_weekly_cash_digest_excludes_consolidation_and_bills(three_tier_wa_recipients: dict[str, Any]) -> None:
    dsn = three_tier_wa_recipients["dsn"]
    db = three_tier_wa_recipients["db"]
    today = date(2026, 12, 18)

    with transaction(dsn) as conn:
        recipients = load_bound_recipients_with_operational_tree(conn, ROOT, COMPANY_ID)
    by_phone = {r["phone_e164"]: r for r in recipients}

    cfo_wk = build_autonomous_weekly_cash_digest(ROOT, db, company_id=COMPANY_ID, recipient_scope=by_phone["+6281111110001"], dispatch_date=today)
    assert cfo_wk is not None and cfo_wk["mode"] == "multi"
    _assert_clean_wa(cfo_wk["wa_text"])
    assert "Kas mingguan seluruh unit" in cfo_wk["wa_text"]
    assert "Utang" not in cfo_wk["wa_text"] and "Piutang" not in cfo_wk["wa_text"]
    assert "  - Pusat: Rp " in cfo_wk["wa_text"]
    assert "  - Selatan: Rp " in cfo_wk["wa_text"]

    sel_wk = build_autonomous_weekly_cash_digest(ROOT, db, company_id=COMPANY_ID, recipient_scope=by_phone["+6281111110003"], dispatch_date=today)
    assert sel_wk is not None and sel_wk["mode"] == "single"
    _assert_clean_wa(sel_wk["wa_text"])
    assert sel_wk["wa_text"].startswith("Kas mingguan Kedai Kopi Selatan\n")
    assert "- Saldo awal Rp " in sel_wk["wa_text"]


def test_scheduler_dispatches_single_message_per_recipient_with_idempotency(
    three_tier_wa_recipients: dict[str, Any],
) -> None:
    dsn = three_tier_wa_recipients["dsn"]
    db = three_tier_wa_recipients["db"]
    sent: list[tuple[str, str]] = []

    def _wa_handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content.decode("utf-8"))
        sent.append((str(body["phone"]), str(body["message"])))
        return httpx.Response(200, json={"status": "sent"})

    transport = GowaTransport(base_url="http://gowa.local", http_client=httpx.Client(transport=httpx.MockTransport(_wa_handler)))

    with transaction(dsn) as conn:
        # 1. Jendela pagi 08:02 WIB -> hanya 2 pesan Tagihan Mendesak (CFO + Manajer Kopi; Kepala Cabang Selatan nol spam).
        morning = run_daily_alerts_job(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            current_wib=datetime(2026, 12, 18, 8, 2, tzinfo=WIB_TZ),
            respect_window=True,
            send_whatsapp=True,
            dry_run=False,
            wa_transport=transport,
        )
        assert morning["status"] == "ok"
        assert morning["wa_dispatched_count"] == 2
        assert len(sent) == 2
        assert {p for p, _ in sent} == {"6281111110001@s.whatsapp.net", "6281111110002@s.whatsapp.net"}

        # Idempoten pada menit berikutnya.
        morning_dup = run_daily_alerts_job(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            current_wib=datetime(2026, 12, 18, 8, 3, tzinfo=WIB_TZ),
            respect_window=True,
            send_whatsapp=True,
            dry_run=False,
            wa_transport=transport,
        )
        assert morning_dup["wa_dispatched_count"] == 0
        assert len(sent) == 2

        # 2. Jendela sore 17:32 WIB -> tepat 3 pesan Kas Harian (1 per penerima).
        sent.clear()
        evening = run_daily_alerts_job(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            current_wib=datetime(2026, 12, 18, 17, 32, tzinfo=WIB_TZ),
            respect_window=True,
            send_whatsapp=True,
            dry_run=False,
            wa_transport=transport,
        )
        assert evening["status"] == "ok"
        assert evening["wa_dispatched_count"] == 3
        assert len(sent) == 3
        for _, msg in sent:
            _assert_clean_wa(msg)

        # 3. Ringkasan mingguan -> tepat 3 pesan Kas Mingguan (1 per penerima).
        sent.clear()
        weekly = run_weekly_digest_job(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            current_wib=datetime(2026, 12, 14, 8, 2, tzinfo=WIB_TZ),
            respect_window=True,
            send_whatsapp=True,
            dry_run=False,
            wa_transport=transport,
        )
        assert weekly["status"] == "ok"
        assert weekly["wa_dispatched_count"] == 3
        assert len(sent) == 3
        for _, msg in sent:
            _assert_clean_wa(msg)
            assert "Utang" not in msg and "Piutang" not in msg

        # Pastikan Konsolidasi Grup tidak masuk evaluated_entities harian maupun items mingguan.
        assert all(item["entity_id"] != COMPANY_ID for item in evening["evaluated_entities"])
        assert all(item["entity_id"] != COMPANY_ID for item in weekly["items"])
        assert isinstance(WibAutomationScheduler, type)


def test_autonomous_executive_profile_and_digest_gating(
    three_tier_wa_recipients: dict[str, Any],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    dsn = three_tier_wa_recipients["dsn"]
    db = three_tier_wa_recipients["db"]
    op_kopi = three_tier_wa_recipients["op_kopi"]
    today = date(2026, 12, 18)

    with transaction(dsn) as conn:
        # Set profil executive untuk manajer kopi, serta matikan ke-4 toggle pesan otonom.
        updated = update_user_whatsapp_preferences(
            conn,
            ROOT,
            op_kopi,
            recipient_role_profile="executive",
            digest_daily_cash=False,
            digest_urgent_bills=False,
            digest_weekly_cash=False,
            digest_monthly_report=False,
        )
        assert updated["wa_preferences"]["recipient_role_profile"] == "executive"
        assert updated["wa_preferences"]["effective_mode"] == "multi"
        recipients = load_bound_recipients_with_operational_tree(conn, ROOT, COMPANY_ID)

    by_phone = {r["phone_e164"]: r for r in recipients}
    kopi_scope = by_phone["+6281111110002"]
    assert kopi_scope["recipient_role_profile"] == "executive"
    assert kopi_scope["effective_mode"] == "multi"

    # Format eksekutif memaksa mode multi Gaya 1 tanpa membocorkan unit di luar user_scopes.
    kopi_cash = build_autonomous_cash_digest(ROOT, db, company_id=COMPANY_ID, recipient_scope=kopi_scope, dispatch_date=today)
    assert kopi_cash is not None and kopi_cash["mode"] == "multi"
    assert "*Kedai Kopi*" in kopi_cash["wa_text"]
    assert "Pusat:" in kopi_cash["wa_text"] and "Selatan:" in kopi_cash["wa_text"]
    for unauthorized in ("Kuliner", "Ritel", "Jasa"):
        assert unauthorized not in kopi_cash["wa_text"]

    sent: list[tuple[str, str]] = []

    def _wa_handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/send/message":
            payload = json.loads(request.content.decode("utf-8"))
            sent.append((str(payload.get("phone") or ""), str(payload.get("message") or "")))
            return httpx.Response(200, json={"code": "SUCCESS", "results": {"message_id": f"WA-PREF-{len(sent)}"}})
        return httpx.Response(404)

    transport = GowaTransport(base_url="http://gowa.local", http_client=httpx.Client(transport=httpx.MockTransport(_wa_handler)))
    monkeypatch.setenv("VERIFAT_BOARD_DELIVERY_ENABLED", "1")

    with transaction(dsn) as conn:
        # Siapkan 1 arsip publications untuk bu_04_coffee agar run_monthly_digest_job mengirim WA.
        pub_payload = {
            "kpis": [
                {"key": "GRP-4100", "value": "500000000.00"},
                {"key": "GRP-NI", "value": "90000000.00"},
                {"key": "CF-END", "value": "250000000.00"},
                {"key": "BS-TA", "value": "900000000.00"},
            ]
        }
        run_id = uuid.uuid4().hex
        scope_key = f"{COMPANY_ID}:bu_04_coffee:monthly:2026-11"
        conn.execute(
            """
            INSERT INTO verification_runs (
                id, scope_key, company_id, entity_id, cycle, period_id, revision,
                fingerprint, source_sha256, correction_watermark, pdf_requested,
                ready, issues, payload, actor
            )
            VALUES (%s, %s, %s, 'bu_04_coffee', 'monthly', '2026-11', 1, 'fp_kopi_pref', %s, 0, FALSE, TRUE, '[]'::jsonb, %s::jsonb, 'admin_keuangan')
            """,
            (run_id, scope_key, COMPANY_ID, "a" * 64, json.dumps(pub_payload)),
        )
        conn.execute(
            """
            INSERT INTO publications (
                id, scope_key, company_id, entity_id, cycle, period_id, version,
                run_id, fingerprint, source_sha256, report_sha256, correction_watermark,
                pdf_requested, payload, published_by
            )
            VALUES (%s, %s, %s, 'bu_04_coffee', 'monthly', '2026-11', 1, %s, 'fp_kopi_pref', %s, %s, 0, FALSE, %s::jsonb, 'admin_keuangan')
            """,
            (uuid.uuid4().hex, scope_key, COMPANY_ID, run_id, "a" * 64, "b" * 64, json.dumps(pub_payload)),
        )

        # Pagi 08:02 -> hanya op_cfo (op_kopi memiliki digest_urgent_bills=False).
        morning = run_daily_alerts_job(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            current_wib=datetime(2026, 12, 18, 8, 2, tzinfo=WIB_TZ),
            respect_window=True,
            send_whatsapp=True,
            dry_run=False,
            wa_transport=transport,
        )
        assert morning["wa_dispatched_count"] == 1
        assert [p for p, _ in sent] == ["6281111110001@s.whatsapp.net"]

        # Sore 17:32 -> op_cfo dan op_selatan (op_kopi dilewati karena digest_daily_cash=False).
        sent.clear()
        evening = run_daily_alerts_job(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            current_wib=datetime(2026, 12, 18, 17, 32, tzinfo=WIB_TZ),
            respect_window=True,
            send_whatsapp=True,
            dry_run=False,
            wa_transport=transport,
        )
        assert evening["wa_dispatched_count"] == 2
        assert {p for p, _ in sent} == {"6281111110001@s.whatsapp.net", "6281111110003@s.whatsapp.net"}

        # Mingguan -> op_cfo dan op_selatan (op_kopi dilewati karena digest_weekly_cash=False).
        sent.clear()
        weekly = run_weekly_digest_job(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            current_wib=datetime(2026, 12, 14, 8, 2, tzinfo=WIB_TZ),
            respect_window=True,
            send_whatsapp=True,
            dry_run=False,
            wa_transport=transport,
        )
        assert weekly["wa_dispatched_count"] == 2
        assert {p for p, _ in sent} == {"6281111110001@s.whatsapp.net", "6281111110003@s.whatsapp.net"}

        # Bulanan bu_04_coffee -> hanya op_cfo (op_kopi dilewati karena digest_monthly_report=False).
        sent.clear()
        monthly = run_monthly_digest_job(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            entity_id="bu_04_coffee",
            current_wib=datetime(2026, 12, 1, 8, 32, tzinfo=WIB_TZ),
            respect_window=False,
            send_whatsapp=True,
            dry_run=False,
            wa_transport=transport,
        )
        assert monthly["status"] == "ok"
        assert monthly["wa_dispatched_count"] == 1
        assert [p for p, _ in sent] == ["6281111110001@s.whatsapp.net"]


def test_autonomous_bills_executive_mode_and_send_failure_no_log_lock(
    three_tier_wa_recipients: dict[str, Any],
) -> None:
    """Profil executive tetap mode multi pada tagihan 1 entitas; gagal kirim HTTP tidak mengunci log idempotensi."""
    dsn = three_tier_wa_recipients["dsn"]
    db = three_tier_wa_recipients["db"]
    today = date(2026, 12, 18)

    with transaction(dsn) as conn:
        exec_single_scope = {
            "units": [{"entity_id": "bu_01_fnb", "children": []}],
            "orphan_branches": [],
            "total_entities": 1,
            "recipient_role_profile": "executive",
            "effective_mode": "multi",
        }
        bills = build_autonomous_bills_digest(
            conn,
            ROOT,
            db,
            company_id=COMPANY_ID,
            recipient_scope=exec_single_scope,
            dispatch_date=today,
        )
        assert bills is not None
        assert bills["mode"] == "multi"

        def _fail_handler(_request: httpx.Request) -> httpx.Response:
            raise httpx.ConnectError("GoWA sedang tidak terjangkau")

        failing_transport = GowaTransport(
            base_url="http://gowa.local",
            http_client=httpx.Client(transport=httpx.MockTransport(_fail_handler)),
        )
        recipient = {
            "phone_e164": "+6281111119999",
            "phone_sha256": "retry-test-hash-9999",
            "masked_number": "+628***999",
        }
        sent_ok = dispatch_recipient_autonomous_message(
            conn,
            company_id=COMPANY_ID,
            rule_key="autonomous_cash_digest",
            dispatch_date=today,
            recipient=recipient,
            wa_text="Kas harian Kuliner\nSaldo akhir: Rp 100.000,00",
            payload_sha="a" * 64,
            transport=failing_transport,
            dry_run=False,
        )
        assert sent_ok is False
        logged_after_fail = conn.execute(
            "SELECT COUNT(*) AS cnt FROM alert_dispatch_logs WHERE target_hash = %s",
            ("retry-test-hash-9999",),
        ).fetchone()
        assert int(logged_after_fail["cnt"]) == 0

        def _ok_handler(_request: httpx.Request) -> httpx.Response:
            return httpx.Response(200, json={"code": "SUCCESS", "results": {"message_id": "WA-RETRY-1"}})

        ok_transport = GowaTransport(
            base_url="http://gowa.local",
            http_client=httpx.Client(transport=httpx.MockTransport(_ok_handler)),
        )
        retried_ok = dispatch_recipient_autonomous_message(
            conn,
            company_id=COMPANY_ID,
            rule_key="autonomous_cash_digest",
            dispatch_date=today,
            recipient=recipient,
            wa_text="Kas harian Kuliner\nSaldo akhir: Rp 100.000,00",
            payload_sha="a" * 64,
            transport=ok_transport,
            dry_run=False,
        )
        assert retried_ok is True
        logged_after_ok = conn.execute(
            "SELECT COUNT(*) AS cnt FROM alert_dispatch_logs WHERE target_hash = %s",
            ("retry-test-hash-9999",),
        ).fetchone()
        assert int(logged_after_ok["cnt"]) == 1

