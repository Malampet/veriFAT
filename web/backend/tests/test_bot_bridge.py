"""Pengujian Fase 1: Jembatan draf OCR verifat-bot, notifikasi WA terbitan, dan katalog PostgreSQL."""

from __future__ import annotations

import importlib
import sys
from datetime import date
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from web.backend.tests.conftest import COMPANY_ID, ROOT, fill_valid_findings


def _load_bot_modules():
    bot_root = str(ROOT / "verifat-bot")
    if bot_root not in sys.path:
        sys.path.insert(0, bot_root)
    cat_mod = importlib.import_module("wa_preview.catalog_provider")
    store_mod = importlib.import_module("wa_preview.invoice_store")
    return cat_mod, store_mod


def test_bot_ocr_draft_idempotent_pii_and_approval_to_monitoring(
    api_env: dict[str, Any], monkeypatch: Any
) -> None:
    monkeypatch.setenv("VERIFAT_BOT_BRIDGE_TOKEN", "TokenJembatanBot2026Rahasia")
    anon: TestClient = api_env["anon"]
    admin: TestClient = api_env["admin"]

    draft_body = {
        "company_id": COMPANY_ID,
        "entity_id": "bu_01_fnb",
        "invoice_number": "INV-WA-2026-001",
        "supplier_name": "CV Bahan Segar Nusantara",
        "item_name": "Biji Kopi Arabika 20kg",
        "item_category": "Bahan Baku",
        "purchase_date": "2026-12-01",
        "term_days": 14,
        "due_date": "2026-12-15",
        "amount_idr": "6500000.00",
        "confidence": 0.94,
        "source_channel": "whatsapp_ocr",
        "delivery_key": "wa-msg-unique-001",
    }

    # 1. Token salah ditolak 401
    bad_resp = anon.post(
        "/api/v1/monitoring/invoices/draft",
        json=draft_body,
        headers={"X-Verifat-Bot-Token": "salah"},
    )
    assert bad_resp.status_code == 401

    # 2. Kirim pertama berhasil (created=True)
    ok_resp = anon.post(
        "/api/v1/monitoring/invoices/draft",
        json=draft_body,
        headers={"X-Verifat-Bot-Token": "TokenJembatanBot2026Rahasia"},
    )
    assert ok_resp.status_code == 200
    body1 = ok_resp.json()
    assert body1["created"] is True
    draft_id = body1["draft"]["id"]
    assert body1["draft"]["status"] == "pending_review"

    # 3. Kirim ulang delivery_key sama bersifat idempoten (created=False, ID sama)
    dup_resp = anon.post(
        "/api/v1/monitoring/invoices/draft",
        json=draft_body,
        headers={"X-Verifat-Bot-Token": "TokenJembatanBot2026Rahasia"},
    )
    assert dup_resp.status_code == 200
    assert dup_resp.json()["created"] is False
    assert dup_resp.json()["draft"]["id"] == draft_id

    # 4. Draf dengan PII mentah (nomor telepon/email) ditolak 422
    pii_body = {**draft_body, "delivery_key": "wa-msg-pii", "supplier_name": "CV Uji 081234567890"}
    pii_resp = anon.post(
        "/api/v1/monitoring/invoices/draft",
        json=pii_body,
        headers={"X-Verifat-Bot-Token": "TokenJembatanBot2026Rahasia"},
    )
    assert pii_resp.status_code == 422

    # 5. Operator menyetujui draf -> muncul di daftar payables Monitoring Harian
    list_resp = admin.get(f"/api/v1/monitoring/{COMPANY_ID}/bu_01_fnb/invoice-drafts")
    assert list_resp.status_code == 200
    assert list_resp.json()["pending_count"] == 1

    approve_resp = admin.post(
        f"/api/v1/monitoring/{COMPANY_ID}/bu_01_fnb/invoice-drafts/{draft_id}/decision",
        json={"action": "approve", "note": "Cocok dengan surat jalan."},
    )
    assert approve_resp.status_code == 200
    assert approve_resp.json()["draft"]["status"] == "approved"

    pay_resp = admin.get(f"/api/v1/monitoring/{COMPANY_ID}/bu_01_fnb/payables")
    assert pay_resp.status_code == 200
    inv_ids = [item["invoice_id"] for item in pay_resp.json()["invoices"]]
    assert "INV-WA-2026-001" in inv_ids


def test_publication_wa_notify_and_bot_reads_pg_publications(
    api_env: dict[str, Any], tmp_path: Path
) -> None:
    admin: TestClient = api_env["admin"]

    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"
    ws = admin.get(base).json()
    rev = ws["revision"]
    draft = fill_valid_findings(ws)
    save_resp = admin.put(f"{base}/draft", json={"expected_revision": rev, "draft": draft})
    assert save_resp.status_code == 200, save_resp.text
    rev = save_resp.json()["revision"]

    run_resp = admin.post(
        f"{base}/runs",
        json={"expected_revision": rev, "pdf": False},
        headers={"Idempotency-Key": "run-fase1-test"},
    )
    assert run_resp.status_code == 200, run_resp.text
    run_id = run_resp.json()["id"]

    pub_resp = admin.post(
        f"{base}/publish",
        json={"expected_revision": rev, "run_id": run_id},
        headers={"Idempotency-Key": "pub-fase1-test"},
    )
    assert pub_resp.status_code == 200, pub_resp.text
    pub_id = pub_resp.json()["id"]

    # 1. Dry-run menghasilkan pratinjau vertikal bersih (tanpa pipa / em-dash)
    dry_resp = admin.post(
        f"{base}/publications/{pub_id}/notify-wa",
        json={"wa_distribution_approved": False, "dry_run": True},
    )
    assert dry_resp.status_code == 200
    dry_data = dry_resp.json()
    assert dry_data["mode"] == "dry_run"
    assert "|" not in dry_data["message_preview"]
    assert "\u2014" not in dry_data["message_preview"]
    assert "Versi 1" in dry_data["message_preview"]

    # 2. Kirim nyata tanpa persetujuan distribusi ditolak 422
    blocked_resp = admin.post(
        f"{base}/publications/{pub_id}/notify-wa",
        json={"wa_distribution_approved": False, "dry_run": False},
    )
    assert blocked_resp.status_code == 422

    # 3. verifat-bot AccountingSyncCatalogProvider membaca terbitan PostgreSQL Web
    cat_mod, store_mod = _load_bot_modules()
    provider = cat_mod.AccountingSyncCatalogProvider(
        api_env["db"],
        company_id=COMPANY_ID,
        entities={"bu_01_fnb": "Unit Kuliner"},
        pg_dsn=api_env["pg_dsn"],
    )
    provider.sync_until(date(2026, 12, 6))
    catalog = provider.build_catalog()
    key = (COMPANY_ID, "bu_01_fnb", "monthly", "2026-09")
    assert key in catalog
    assert catalog[key]["demo"]["source"] == "monthly_reports"
    assert catalog[key]["demo"]["publication_version"] == 1
    assert provider.status_summary()["pg_publications_synced"] == 1

    # 4. PendingInvoiceStore melakukan fallback aman saat jembatan offline dan sync ulang saat tersedia
    class _DummyBridge:
        def __init__(self, online: bool) -> None:
            self.online = online
            self.sent: list[str] = []

        def push_draft(self, draft: dict[str, Any], *, delivery_key: str | None = None) -> bool:
            if not self.online:
                return False
            self.sent.append(str(delivery_key or draft["invoice_number"]))
            return True

    bridge = _DummyBridge(online=False)
    store = store_mod.PendingInvoiceStore(tmp_path / "pending.sqlite3", web_bridge=bridge)
    store.add_draft(
        {
            "company_id": COMPANY_ID,
            "entity_id": "bu_01_fnb",
            "entity_name": "Unit Kuliner",
            "invoice_number": "INV-OFFLINE-01",
            "supplier_name": "PT Pemasok Uji",
            "item_name": "Susu UHT",
            "purchase_date": "2026-12-01",
            "term_days": 14,
            "due_date": "2026-12-15",
            "amount": "1500000.00",
            "confidence": 0.91,
        },
        delivery_key="offline-key-1",
    )
    assert bridge.sent == []
    bridge.online = True
    assert store.sync_pending_to_web() == 1
    assert bridge.sent == ["offline-key-1"]
    assert store.sync_pending_to_web() == 0
