"""Pengujian Tahap 1 LLM: perutean langsung kanal web, auditor pembulatan ganda dan persen, serta alat compute_financial_metrics."""

from __future__ import annotations

from decimal import Decimal
from typing import Any

import pytest

from engine import quantize_money
from tests.bot_ai.test_consistency_and_security import ROOT, bot_runtime_env  # noqa: F401
from web.backend.db import transaction
from web.backend.services.auth import Operator, OperatorScope, create_user
from web.backend.services.bot_ai.graphs import tools as bot_tools
from web.backend.services.bot_ai.graphs.tools import (
    TOOL_CATALOG,
    ToolRuntimeContext,
    compute_financial_metrics,
    get_cash_and_payables_status,
    get_variance_findings,
)
from web.backend.services.bot_ai.orchestra import handle_incoming_message
from web.backend.services.bot_ai.security_guard import audit_numbers_against_source
from web.backend.tools.seed_2026_jan_sep import COMPANY_ID, UNIT_IDS


def _make_op(
    conn: Any,
    username: str,
    entities: list[str],
    *,
    allow_group: bool = False,
) -> Operator:
    create_user(
        conn,
        username=username,
        full_name=f"Operator {username}",
        company_id=COMPANY_ID,
        password="SandiStage1Llm2026!",
        entities=entities,
        permissions=["read"],
        allow_group=allow_group,
    )
    row = conn.execute(
        "SELECT id, username, full_name, company_id FROM app_users WHERE username = %s",
        (username,),
    ).fetchone()
    scopes = [
        OperatorScope(
            company_id=COMPANY_ID,
            entity_id=eid,
            is_group_scope=False,
            permissions=frozenset({"read"}),
        )
        for eid in entities
    ]
    if allow_group:
        scopes.append(
            OperatorScope(
                company_id=COMPANY_ID,
                entity_id=COMPANY_ID,
                is_group_scope=True,
                permissions=frozenset({"read"}),
            )
        )
    return Operator(
        user_id=str(row["id"]),
        username=str(row["username"]),
        full_name=str(row["full_name"]),
        company_id=str(row["company_id"]),
        scopes=tuple(scopes),
    )


def test_web_freeform_routes_directly_to_investigation_graph(
    bot_runtime_env: dict[str, Any],  # noqa: F811
) -> None:
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with transaction(dsn) as conn:
        op = _make_op(conn, "stage1_web_cfo", list(UNIT_IDS), allow_group=True)

        for query in (
            "gimana kondisi unit kuliner?",
            "ringkas performa bulan ini",
            "bagaimana arus kas dan margin",
        ):
            res = handle_incoming_message(
                conn,
                ROOT,
                db,
                operator=op,
                message=query,
                channel="web",
                entity_hint="bu_01_fnb",
                period_hint="2026-11",
                stateless=True,
            )
            assert res["blocked"] is False
            assert res["graph_used"] == "investigation_graph", query
            assert res["tools_called"], query
            assert 'Ketik "menu"' not in res["reply_text"]
            assert "\u2014" not in res["reply_text"] and "\u2013" not in res["reply_text"]

        # Pertanyaan laba rugi memanfaatkan compute_financial_metrics dalam batas langkah.
        pnl_res = handle_incoming_message(
            conn,
            ROOT,
            db,
            operator=op,
            message="ringkas performa laba rugi bulan ini",
            channel="web",
            entity_hint="bu_01_fnb",
            period_hint="2026-11",
            stateless=True,
        )
        assert pnl_res["graph_used"] == "investigation_graph"
        assert "compute_financial_metrics" in pnl_res["tools_called"]

        # Perintah mutasi terlarang di web tetap ditolak pagar guarded_mutation_notice.
        guarded = handle_incoming_message(
            conn,
            ROOT,
            db,
            operator=op,
            message="terbitkan laporan sekarang",
            channel="web",
            entity_hint="bu_01_fnb",
            period_hint="2026-11",
            stateless=True,
        )
        assert guarded["graph_used"] == "fast_path"
        assert guarded["metrics"].get("requires_web_confirmation") is True

        # Kanal WhatsApp tetap mempertahankan alur fast_path dan menu dua arah.
        wa_menu = handle_incoming_message(
            conn,
            ROOT,
            db,
            operator=op,
            message="menu",
            channel="whatsapp",
            stateless=True,
        )
        assert wa_menu["graph_used"] == "fast_path"
        assert "mau cek apa" in wa_menu["reply_text"].lower()


def test_auditor_dual_rounding_and_percent_scaling() -> None:
    assert audit_numbers_against_source("Margin laba bersih tercatat 18,4%.", [Decimal("0.184")]) is True
    assert audit_numbers_against_source("Margin negatif sebesar -18,4%.", [Decimal("-0.184")]) is True
    assert audit_numbers_against_source("Penurunan rasio sebesar 18,4%.", [Decimal("-0.184")]) is True
    assert audit_numbers_against_source("Nilai pembulatan atas adalah 15,3.", [Decimal("15.25")]) is True
    assert audit_numbers_against_source("Nilai pembulatan genap adalah 15,2.", [Decimal("15.25")]) is True

    # Angka karangan tetap wajib ditolak.
    assert audit_numbers_against_source("Margin laba bersih tercatat 47,8%.", [Decimal("0.184")]) is False
    assert audit_numbers_against_source("Omzet naik menjadi Rp 987.654.321.", [Decimal("15.25")]) is False


def test_compute_financial_metrics_all_operations_and_zero_division(
    bot_runtime_env: dict[str, Any],  # noqa: F811
) -> None:
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with transaction(dsn) as conn:
        op = _make_op(conn, "stage1_calc_fnb", ["bu_01_fnb"])
        rt = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            cycle="monthly",
            period_id="2026-11",
            stateless=True,
        )

        res = compute_financial_metrics(
            rt,
            operations=[
                {"op": "delta", "label": "Selisih", "a": "1200.50", "b": "1000.00"},
                {"op": "growth_pct", "label": "Pertumbuhan", "a": "1200.00", "b": "1000.00"},
                {"op": "margin_pct", "label": "Margin", "numerator": "184.00", "denominator": "1000.00"},
                {"op": "ratio", "label": "Rasio", "a": "300.00", "b": "200.00"},
                {"op": "share_pct", "label": "Porsi", "part": "250.00", "total": "1000.00"},
                {"op": "sum", "label": "Total", "values": ["100.25", "200.50", "300.25"]},
                {"op": "growth_pct", "label": "TumbuhNol", "a": "100", "b": "0"},
                {"op": "margin_pct", "label": "MarginNol", "numerator": "50", "denominator": "0"},
                {"op": "ratio", "label": "RasioNol", "a": "50", "b": "0"},
                {"op": "share_pct", "label": "PorsiNol", "part": "50", "total": "0"},
            ],
        )

        by_label = {item["label"]: item["value"] for item in res["results"]}
        assert by_label["Selisih"] == "200.50"
        assert by_label["Pertumbuhan"] == "20.00"
        assert by_label["Margin"] == "18.40"
        assert by_label["Rasio"] == "1.5000"
        assert by_label["Porsi"] == "25.00"
        assert by_label["Total"] == "601.00"
        assert by_label["TumbuhNol"] == "n.a."
        assert by_label["MarginNol"] == "n.a."
        assert by_label["RasioNol"] == "n.a."
        assert by_label["PorsiNol"] == "n.a."

        allowed = res["allowed_numbers"]
        for expected_num in ("1200.50", "1000.00", "200.50", "20.00", "18.40", "1.5000", "25.00", "601.00"):
            assert expected_num in allowed
        assert audit_numbers_against_source(
            "Selisih 200,50, tumbuh 20%, margin 18,4%, rasio 1,5, porsi 25%, total 601.",
            allowed,
        ) is True

        with pytest.raises(ValueError, match="tidak dikenal"):
            compute_financial_metrics(rt, operations=[{"op": "modulo", "a": "5", "b": "2"}])

        # Guard RBAC menolak entitas di luar izin operator.
        rt_forbidden = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op,
            company_id=COMPANY_ID,
            entity_id="bu_02_retail",
            cycle="monthly",
            period_id="2026-11",
            stateless=True,
        )
        with pytest.raises(PermissionError, match="hak akses baca"):
            compute_financial_metrics(rt_forbidden, operations=[{"op": "delta", "a": "10", "b": "5"}])


def test_variance_findings_skips_empty_sections_only_when_unscoped(
    bot_runtime_env: dict[str, Any],  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with transaction(dsn) as conn:
        op = _make_op(conn, "stage3_var_group", list(UNIT_IDS), allow_group=True)
        rt = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op,
            company_id=COMPANY_ID,
            entity_id=COMPANY_ID,
            cycle="monthly",
            period_id="2026-11",
            stateless=True,
        )
        partial_report = {
            "status": "blocked_mismatch",
            "ready": False,
            "sections": [
                {
                    "key": "Ringkasan_Grup",
                    "rows": [
                        {
                            "key": "consolidated_revenue",
                            "label": "Pendapatan Konsolidasian",
                            "value": Decimal("1000000000.00"),
                            "delta": Decimal("50000000.00"),
                            "bva_pct": Decimal("5.00"),
                            "unit": "IDR",
                        },
                        {
                            "key": "sum_entities_revenue",
                            "label": "Pendapatan Bruto",
                            "value": Decimal("1100000000.00"),
                            "delta": Decimal("40000000.00"),
                            "bva_pct": Decimal("3.77"),
                            "unit": "IDR",
                        },
                        {
                            "key": "total_eliminated_revenue",
                            "label": "Eliminasi",
                            "value": Decimal("-100000000.00"),
                            "delta": Decimal("10000000.00"),
                            "bva_pct": Decimal("11.11"),
                            "unit": "IDR",
                        },
                        {
                            "key": "consolidated_net_income",
                            "label": "Laba Bersih Konsolidasian",
                            "value": Decimal("150000000.00"),
                            "delta": Decimal("10000000.00"),
                            "bva_pct": Decimal("7.14"),
                            "unit": "IDR",
                        },
                    ],
                },
                {
                    "key": "Laba_Rugi",
                    "rows": [
                        {
                            "key": "GRP-4100",
                            "label": "Pendapatan Usaha",
                            "value": None,
                            "delta": None,
                            "unit": "IDR",
                        }
                    ],
                },
            ],
        }
        monkeypatch.setattr(bot_tools, "_load_report_and_sha", lambda _rt, _eid: (partial_report, "a" * 64))

        res = get_variance_findings(rt, section_key=None)
        assert res["skipped_sections"] == ["Laba_Rugi"]
        assert res["findings"]
        assert len(partial_report["sections"]) == 2

        with pytest.raises(ValueError, match="belum memiliki angka terverifikasi"):
            get_variance_findings(rt, section_key="Laba_Rugi")

        empty_report = {"status": "blocked_mismatch", "ready": False, "sections": [{"key": "Laba_Rugi", "rows": []}]}
        monkeypatch.setattr(bot_tools, "_load_report_and_sha", lambda _rt, _eid: (empty_report, "b" * 64))
        with pytest.raises(ValueError):
            get_variance_findings(rt, section_key=None)


def test_cash_and_payables_returns_runway_buffer_days_and_allows_it(
    bot_runtime_env: dict[str, Any],  # noqa: F811
) -> None:
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with transaction(dsn) as conn:
        op = _make_op(conn, "stage3_cash_fnb", ["bu_01_fnb"])
        rt = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            cycle="monthly",
            period_id="2026-11",
            stateless=True,
        )
        res = get_cash_and_payables_status(rt)
        expected_buffer = quantize_money(Decimal(str(res["runway_days"])) - Decimal(14))
        assert res["runway_buffer_days"] == expected_buffer
        assert format(expected_buffer, "f") in res["allowed_numbers"]


def test_web_menu_bantuan_help_fast_path_without_knowledge_search(
    bot_runtime_env: dict[str, Any],  # noqa: F811
) -> None:
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with transaction(dsn) as conn:
        op = _make_op(conn, "stage3_web_menu", list(UNIT_IDS), allow_group=True)
        for cmd in ("menu", "  Menu  ", "BANTUAN", "help"):
            res = handle_incoming_message(
                conn,
                ROOT,
                db,
                operator=op,
                message=cmd,
                channel="web",
                entity_hint="bu_01_fnb",
                period_hint="2026-11",
                stateless=True,
            )
            assert res["blocked"] is False
            assert res["graph_used"] == "fast_path", cmd
            assert res["llm_mode"] == "deterministic", cmd
            assert "search_company_knowledge" not in res["tools_called"]
            assert res["tools_called"] == []
            assert res.get("citations", []) == []
            assert "\u2014" not in res["reply_text"] and "\u2013" not in res["reply_text"]
            assert "|" not in res["reply_text"]

        # Pertanyaan natural bebas tetap masuk ke investigation_graph.
        free = handle_incoming_message(
            conn,
            ROOT,
            db,
            operator=op,
            message="jelaskan menu bantuan kebijakan kas 14 hari",
            channel="web",
            entity_hint="bu_01_fnb",
            period_hint="2026-11",
            stateless=True,
        )
        assert free["graph_used"] == "investigation_graph"


def test_compute_financial_metrics_basic_ops_and_id_number_parsing(
    bot_runtime_env: dict[str, Any],  # noqa: F811
) -> None:
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with transaction(dsn) as conn:
        op = _make_op(conn, "arah_a_calc_fnb", ["bu_01_fnb"])
        rt = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            cycle="monthly",
            period_id="2026-11",
            stateless=True,
        )
        res = compute_financial_metrics(
            rt,
            operations=[
                {"op": "add", "label": "Tambah", "a": "422.973.833,90", "b": "Rp 350.000.000"},
                {"op": "subtract", "label": "Kurang", "a": "422.973.833,90", "b": "Rp 350.000.000"},
                {"op": "multiply", "label": "Kali", "a": "IDR 1.250,50", "b": "2"},
                {"op": "divide", "label": "Bagi", "a": "1000", "b": "400"},
                {"op": "divide", "label": "BagiNol", "a": "1000", "b": "0"},
            ],
        )
        by_label = {item["label"]: item["value"] for item in res["results"]}
        assert by_label["Tambah"] == "772973833.90"
        assert by_label["Kurang"] == "72973833.90"
        assert by_label["Kali"] == "2501.00"
        assert by_label["Bagi"] == "2.5000"
        assert by_label["BagiNol"] == "n.a."
        for val in ("772973833.90", "72973833.90", "2501.00", "2.5000"):
            assert val in res["allowed_numbers"]

        with pytest.raises(ValueError):
            compute_financial_metrics(rt, operations=[{"op": "add", "a": True, "b": "10"}])
        with pytest.raises(ValueError):
            compute_financial_metrics(rt, operations=[{"op": "add", "a": "n.a.", "b": "10"}])


def test_cash_and_payables_peak_burn_and_tool_catalog_descriptions(
    bot_runtime_env: dict[str, Any],  # noqa: F811
) -> None:
    dsn = bot_runtime_env["dsn"]
    db = bot_runtime_env["db"]
    with transaction(dsn) as conn:
        op = _make_op(conn, "arah_a_cash_fnb", ["bu_01_fnb"])
        rt = ToolRuntimeContext(
            conn=conn,
            root=ROOT,
            db_path=db,
            operator=op,
            company_id=COMPANY_ID,
            entity_id="bu_01_fnb",
            cycle="monthly",
            period_id="2026-11",
            stateless=True,
        )
        res = get_cash_and_payables_status(rt)
        assert "peak_daily_burn" in res
        assert "peak_daily_burn_idr" in res
        assert "cash_floor_14d_idr" in res
        assert format(res["peak_daily_burn"], "f") in res["allowed_numbers"]
        assert format(res["cash_floor_14d"], "f") in res["allowed_numbers"]

    by_name = {item["name"]: item["description"] for item in TOOL_CATALOG}
    for sec_name in ("Ringkasan_Grup", "Laba_Rugi", "Arus_Kas", "Neraca", "Pajak", "Proyeksi_Kas"):
        assert sec_name in by_name["get_financial_statement_summary"]
        assert sec_name in by_name["get_variance_findings"]
    for op_name in ("delta", "growth_pct", "margin_pct", "ratio", "share_pct", "sum", "add", "subtract", "multiply", "divide"):
        assert op_name in by_name["compute_financial_metrics"]


