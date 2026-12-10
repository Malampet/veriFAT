"""Pengujian end-to-end alur kerja draf, konflik revisi, koreksi atomik, idempotensi, dan terbitan immutable."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

import duckdb
import psycopg
import pytest

from web.backend.db import transaction
from web.backend.tests.conftest import fill_valid_findings
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID


def test_full_closing_workflow_optimistic_lock_atomic_correction_idempotency_and_needs_review(
    api_env: dict[str, Any],
):
    analyst = api_env["analyst_fnb"]
    approver = api_env["approver_fnb"]
    pg_dsn = api_env["pg_dsn"]
    base = f"/api/v1/work/{COMPANY_ID}/bu_01_fnb/monthly/2026-09"

    work = analyst.get(base).json()
    assert work["revision"] == 0
    assert work["report"]["ready"] is True

    # 1. Simpan draf temuan + uji optimistic locking (409 bila expected_revision usang).
    draft = fill_valid_findings(work)
    saved = analyst.put(base + "/draft", json={"expected_revision": 0, "draft": draft})
    assert saved.status_code == 200 and saved.json()["revision"] == 1
    stale = analyst.put(base + "/draft", json={"expected_revision": 0, "draft": draft})
    assert stale.status_code == 409
    stale_high = analyst.put(base + "/draft", json={"expected_revision": 99, "draft": draft})
    assert stale_high.status_code == 409

    # 2. Usulkan koreksi yang MELANGGAR tie-out (ubah GRP-4100 saja tanpa imbang) -> approve harus gagal 422 atomik.
    by_label = {row["label"]: row for row in work["ledger"]}
    rev_row = by_label["GRP-4100"]
    cogs_row = by_label["GRP-5100"]
    bad_draft = {
        **draft,
        "corrections": [
            {
                "account": rev_row["account"],
                "party": rev_row["party"],
                "source": rev_row["source"],
                "effective": rev_row["effective"],
                "value": f"{(Decimal(rev_row['effective']) + Decimal('1000000.00')):.2f}",
                "reason": "Uji koreksi tidak seimbang",
                "evidence": "BA-UJI-001",
            }
        ],
    }
    rev2 = analyst.put(base + "/draft", json={"expected_revision": 1, "draft": bad_draft}).json()["revision"]
    assert rev2 == 2

    # Tanpa Idempotency-Key -> 422.
    no_idem = approver.post(base + "/approve", json={"expected_revision": rev2})
    assert no_idem.status_code == 422

    # Gagal tie-out -> 422 dan rollback atomik (0 baris di approved_corrections).
    failed_approve = approver.post(
        base + "/approve",
        headers={"Idempotency-Key": "approve-gagal-1"},
        json={"expected_revision": rev2, "source_stamp": work["source_stamp"]},
    )
    assert failed_approve.status_code == 422
    with transaction(pg_dsn) as conn:
        assert conn.execute("SELECT COUNT(*) AS n FROM approved_corrections").fetchone()["n"] == 0

    # 3. Koreksi seimbang (tambah GRP-4100 dan GRP-5100 Rp 1.000.000 -> EBIT, PPh, NI, Kas, Neraca tetap cocok Rp 0).
    balanced_draft = {
        **draft,
        "corrections": [
            {
                "account": rev_row["account"],
                "party": rev_row["party"],
                "source": rev_row["source"],
                "effective": rev_row["effective"],
                "value": f"{(Decimal(rev_row['effective']) + Decimal('1000000.00')):.2f}",
                "reason": "Reklasifikasi pendapatan dan beban pokok katering",
                "evidence": "BA-REKLAS-202609-01",
            },
            {
                "account": cogs_row["account"],
                "party": cogs_row["party"],
                "source": cogs_row["source"],
                "effective": cogs_row["effective"],
                "value": f"{(Decimal(cogs_row['effective']) + Decimal('1000000.00')):.2f}",
                "reason": "Reklasifikasi pendapatan dan beban pokok katering",
                "evidence": "BA-REKLAS-202609-01",
            },
        ],
    }
    rev3 = analyst.put(base + "/draft", json={"expected_revision": rev2, "draft": balanced_draft}).json()["revision"]
    assert rev3 == 3

    approve_body = {"expected_revision": rev3, "source_stamp": work["source_stamp"]}
    approve_headers = {"Idempotency-Key": "approve-sah-1"}
    approved = approver.post(base + "/approve", headers=approve_headers, json=approve_body)
    assert approved.status_code == 200, approved.text
    assert approved.json()["approved_count"] == 2
    rev4 = approved.json()["revision"]
    assert rev4 == 4

    # Replay idempotensi identik mengembalikan hasil sama; payload beda -> 409.
    assert approver.post(base + "/approve", headers=approve_headers, json=approve_body).json() == approved.json()
    assert (
        approver.post(
            base + "/approve",
            headers=approve_headers,
            json={"expected_revision": rev3, "source_stamp": "stamp-berbeda"},
        ).status_code
        == 409
    )

    # 4. Pemeriksaan runs + idempotensi.
    after_app = analyst.get(base).json()
    assert len(after_app["adjustments"]) == 2
    run_body = {"expected_revision": rev4, "pdf": False, "source_stamp": after_app["source_stamp"]}
    run_headers = {"Idempotency-Key": "run-sah-1"}
    run_resp = analyst.post(base + "/runs", headers=run_headers, json=run_body)
    assert run_resp.status_code == 200, run_resp.text
    run_data = run_resp.json()
    assert run_data["ready"] is True and run_data["issues"] == []
    assert analyst.post(base + "/runs", headers=run_headers, json=run_body).json()["id"] == run_data["id"]
    assert (
        analyst.post(
            base + "/runs",
            headers=run_headers,
            json={**run_body, "pdf": True},
        ).status_code
        == 409
    )

    # 5. Penerbitan immutable + verifikasi arsip + trigger anti-UPDATE/DELETE di PostgreSQL.
    pub_body = {"expected_revision": rev4, "run_id": run_data["id"]}
    pub_headers = {"Idempotency-Key": "pub-sah-1"}
    pub_resp = approver.post(base + "/publish", headers=pub_headers, json=pub_body)
    assert pub_resp.status_code == 200, pub_resp.text
    pub_meta = pub_resp.json()
    assert pub_meta["version"] == 1
    assert approver.post(base + "/publish", headers=pub_headers, json=pub_body).json() == pub_meta

    detail_resp = approver.get(f"{base}/publications/{pub_meta['id']}")
    assert detail_resp.status_code == 200, detail_resp.text
    detail = detail_resp.json()
    assert detail["needs_review"] is False
    assert detail["receipt"]["status"] == "MATCHED"
    assert len(detail["kpis"]) == 4
    assert len(detail["profit_flow"]) == 6
    assert len(detail["report"]["comparison"]["neraca_3p"]["row_labels"]) == 13
    assert detail["report"]["group_matrix"] is None
    assert all(len(items) == 1 for items in detail["draft"]["findings"].values())

    with pytest.raises(psycopg.errors.RaiseException), transaction(pg_dsn) as conn:
        conn.execute("UPDATE publications SET version = 99 WHERE id = %s", (pub_meta["id"],))
    with pytest.raises(psycopg.errors.RaiseException), transaction(pg_dsn) as conn:
        conn.execute("DELETE FROM publications WHERE id = %s", (pub_meta["id"],))

    # 6. Koreksi seimbang kedua otomatis menandai edisi v1 sebagai needs_review = True.
    work2 = analyst.get(base).json()
    by_label2 = {row["label"]: row for row in work2["ledger"]}
    r2, c2 = by_label2["GRP-4100"], by_label2["GRP-5100"]
    second_draft = {
        **work2["draft"],
        "corrections": [
            {
                "account": r2["account"],
                "party": r2["party"],
                "source": r2["source"],
                "effective": r2["effective"],
                "value": f"{(Decimal(r2['effective']) + Decimal('500000.00')):.2f}",
                "reason": "Penyesuaian lanjutan periode penutupan",
                "evidence": "BA-REKLAS-202609-02",
            },
            {
                "account": c2["account"],
                "party": c2["party"],
                "source": c2["source"],
                "effective": c2["effective"],
                "value": f"{(Decimal(c2['effective']) + Decimal('500000.00')):.2f}",
                "reason": "Penyesuaian lanjutan periode penutupan",
                "evidence": "BA-REKLAS-202609-02",
            },
        ],
    }
    rev5 = analyst.put(base + "/draft", json={"expected_revision": rev4, "draft": second_draft}).json()["revision"]
    app2 = approver.post(
        base + "/approve",
        headers={"Idempotency-Key": "approve-sah-2"},
        json={"expected_revision": rev5, "source_stamp": work2["source_stamp"]},
    )
    assert app2.status_code == 200, app2.text

    stale_detail = approver.get(f"{base}/publications/{pub_meta['id']}").json()
    assert stale_detail["needs_review"] is True


def test_simulation_and_group_blocked_mismatch_cannot_publish(api_env: dict[str, Any]):
    admin = api_env["admin"]
    db_path = api_env["db"]
    group_base = f"/api/v1/work/{COMPANY_ID}/{COMPANY_ID}/quarterly/2026-09"

    # Simulasi portofolio grup melalui endpoint API.
    sim_resp = admin.post(
        group_base + "/simulate",
        json={
            "assumptions": {
                "scope": "Q3/26",
                "talangan_idr": "25000000.00",
                "omzet_top_pct": -5,
                "efisiensi_opex_pct": 3,
                "lantai_hari": 14,
            }
        },
    )
    assert sim_resp.status_code == 200, sim_resp.text
    sim_data = sim_resp.json()
    assert sim_data["label"] == "Simulasi"
    assert sim_data["is_simulation"] is True

    # Buat mismatch intercompany di DuckDB -> runs harus tidak ready dan publish ditolak 422.
    with duckdb.connect(str(db_path)) as conn:
        conn.execute(
            """
            UPDATE fact_ledger_monthly
            SET amount_decimal = amount_decimal + 3000000.00
            WHERE entity_id = 'bu_02_retail'
              AND period_id = '2026-09'
              AND group_account_code = 'GRP-4900'
              AND basis_type = 'actual'
            """
        )

    work = admin.get(group_base).json()
    assert work["report"]["status"] == "blocked_mismatch"
    assert work["report"]["ready"] is False

    draft = fill_valid_findings(work)
    rev1 = admin.put(group_base + "/draft", json={"expected_revision": 0, "draft": draft}).json()["revision"]
    run = admin.post(
        group_base + "/runs",
        headers={"Idempotency-Key": "grp-mismatch-run"},
        json={"expected_revision": rev1, "pdf": False},
    ).json()
    assert run["ready"] is False
    assert any("diblokir" in issue.lower() for issue in run["issues"])

    blocked_pub = admin.post(
        group_base + "/publish",
        headers={"Idempotency-Key": "grp-mismatch-pub"},
        json={"expected_revision": rev1, "run_id": run["id"]},
    )
    assert blocked_pub.status_code == 422
