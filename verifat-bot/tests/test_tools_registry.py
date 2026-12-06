import unittest
from datetime import date

from wa_preview.intake import Turn
from wa_preview.replay import EXAMPLES, read_case
from wa_preview.sources import index_sources


def _make_turn(entities=None):
    return Turn(
        company_id="induk_group_01",
        device_key="dev-1",
        chat_key="chat-1",
        actor_key="actor-1",
        entities=entities
        or {
            "bu_01_fnb": "Unit 01 Kuliner dan Restoran",
            "bu_02_retail": "Unit 02 Perdagangan Ritel Modern",
            "bu_03_services": "Unit 03 Jasa Konsultasi Korporasi",
        },
        event_id="evt-1",
        timestamp="2026-12-06T09:00:00+07:00",
        body="uji",
        reply_to=None,
    )


class ToolsRegistryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        case = read_case(EXAMPLES / "percakapan.json")
        cls.catalog = index_sources(case["sources"])

    def test_tool_schemas_define_all_seven_tools(self):
        from wa_preview.tools_registry import TOOL_SCHEMAS

        names = {schema["name"] for schema in TOOL_SCHEMAS}
        self.assertEqual(
            names,
            {
                "get_cash_daily",
                "get_cash_range",
                "get_open_ap",
                "get_credit_purchases",
                "get_top_suppliers_ap",
                "get_monthly_report",
                "compare_periods",
            },
        )
        for schema in TOOL_SCHEMAS:
            self.assertIn("description", schema)
            self.assertIn("parameters", schema)
            self.assertEqual(schema["parameters"]["type"], "object")

    def test_unauthorized_entity_is_rejected_at_server(self):
        from wa_preview.tools_registry import execute_tool

        restricted_turn = _make_turn({"bu_01_fnb": "Unit 01 Kuliner dan Restoran"})
        with self.assertRaises(PermissionError):
            execute_tool(
                "get_cash_daily",
                {"entity_id": "bu_02_retail", "date": "2026-11-05"},
                turn=restricted_turn,
                catalog=self.catalog,
            )

    def test_get_cash_daily_returns_exact_decimal_facts(self):
        from wa_preview.tools_registry import execute_tool

        res = execute_tool(
            "get_cash_daily",
            {"entity_id": "bu_01_fnb", "date": "2026-11-05"},
            turn=_make_turn(),
            catalog=self.catalog,
        )
        self.assertTrue(res["found"])
        self.assertEqual(res["entity_id"], "bu_01_fnb")
        self.assertEqual(res["date"], "2026-11-05")
        self.assertEqual(res["cash_in"], "30874676.72")
        self.assertIn("Rp 30.874.677", res["allowed_numbers"])

    def test_get_cash_range_aggregates_custom_range_and_reports_gaps(self):
        from wa_preview.tools_registry import execute_tool

        res = execute_tool(
            "get_cash_range",
            {
                "entity_id": "bu_01_fnb",
                "start_date": "2026-10-03",
                "end_date": "2026-10-09",
                "granularity": "daily",
            },
            turn=_make_turn(),
            catalog=self.catalog,
        )
        self.assertTrue(res["found"])
        self.assertEqual(res["days_covered"], 7)
        self.assertEqual(len(res["daily_rows"]), 7)
        self.assertEqual(res["gaps"], [])
        self.assertIn("closing_balance", res)

        partial = execute_tool(
            "get_cash_range",
            {
                "entity_id": "bu_01_fnb",
                "start_date": "2026-12-01",
                "end_date": "2026-12-15",
                "granularity": "summary",
            },
            turn=_make_turn(),
            catalog=self.catalog,
        )
        self.assertTrue(partial["found"])
        self.assertTrue(len(partial["gaps"]) >= 1)

    def test_get_open_ap_and_top_suppliers_ap(self):
        from wa_preview.tools_registry import execute_tool

        ap = execute_tool(
            "get_open_ap",
            {"entity_id": "bu_02_retail", "mode": "overdue"},
            turn=_make_turn(),
            catalog=self.catalog,
        )
        self.assertTrue(ap["found"])
        self.assertIn("due_lt_7", ap["buckets"])
        self.assertIn("stale_ge_21", ap["buckets"])
        self.assertGreater(len(ap["invoices"]), 0)

        top = execute_tool(
            "get_top_suppliers_ap",
            {"entity_id": "bu_02_retail", "status": "open", "limit": 3},
            turn=_make_turn(),
            catalog=self.catalog,
        )
        self.assertTrue(top["found"])
        self.assertLessEqual(len(top["suppliers"]), 3)
        self.assertGreaterEqual(len(top["suppliers"]), 1)
        amounts = [float(item["total_amount"]) for item in top["suppliers"]]
        self.assertEqual(amounts, sorted(amounts, reverse=True))

    def test_get_credit_purchases_with_supplier_filter(self):
        from wa_preview.tools_registry import execute_tool

        res = execute_tool(
            "get_credit_purchases",
            {
                "entity_id": "bu_02_retail",
                "start_date": "2026-10-01",
                "end_date": "2026-12-06",
                "supplier_filter": "Sembako",
            },
            turn=_make_turn(),
            catalog=self.catalog,
        )
        self.assertTrue(res["found"])
        self.assertGreaterEqual(res["total"]["count"], 1)
        for inv in res["invoices"]:
            self.assertIn("Sembako", inv["supplier_name"])

    def test_get_monthly_report_and_compare_periods(self):
        from wa_preview.tools_registry import execute_tool

        nov = execute_tool(
            "get_monthly_report",
            {"entity_id": "bu_01_fnb", "period_id": "2026-11"},
            turn=_make_turn(),
            catalog=self.catalog,
        )
        self.assertTrue(nov["found"])
        self.assertIsNotNone(nov["mom_delta"])

        oct_rep = execute_tool(
            "get_monthly_report",
            {"entity_id": "bu_01_fnb", "period_id": "2026-10"},
            turn=_make_turn(),
            catalog=self.catalog,
        )
        self.assertTrue(oct_rep["found"])
        self.assertIsNone(oct_rep["mom_delta"])

        comp_monthly = execute_tool(
            "compare_periods",
            {
                "entity_id": "bu_01_fnb",
                "metric": "monthly",
                "period_a": "2026-10",
                "period_b": "2026-11",
            },
            turn=_make_turn(),
            catalog=self.catalog,
        )
        self.assertTrue(comp_monthly["found"])
        self.assertIn("revenue", comp_monthly["deltas"])
        self.assertIn("net_income", comp_monthly["deltas"])

        comp_cash = execute_tool(
            "compare_periods",
            {
                "entity_id": "bu_01_fnb",
                "metric": "cash",
                "period_a": "2026-10",
                "period_b": "2026-11",
            },
            turn=_make_turn(),
            catalog=self.catalog,
        )
        self.assertTrue(comp_cash["found"])
        self.assertIn("cash_in", comp_cash["deltas"])
        self.assertIn("cash_out", comp_cash["deltas"])

        comp_daily = execute_tool(
            "compare_periods",
            {
                "entity_id": "bu_02_retail",
                "metric": "cash",
                "period_a": "2026-12-05",
                "period_b": "2026-12-06",
            },
            turn=_make_turn(),
            catalog=self.catalog,
        )
        self.assertTrue(comp_daily["found"])
        self.assertIn("cash_in", comp_daily["deltas"])

    def test_get_credit_purchases_status_filter_open(self):
        from wa_preview.tools_registry import execute_tool

        res = execute_tool(
            "get_credit_purchases",
            {
                "entity_id": "bu_02_retail",
                "start_date": "2026-11-01",
                "end_date": "2026-11-30",
                "status_filter": "open",
            },
            turn=_make_turn(),
            catalog=self.catalog,
        )
        self.assertTrue(res["found"])
        self.assertEqual(res["status_filter"], "open")
        for inv in res["invoices"]:
            self.assertEqual(inv["status"], "open")


if __name__ == "__main__":
    unittest.main()
