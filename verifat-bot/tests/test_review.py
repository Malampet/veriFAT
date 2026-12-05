import copy
import json
import sqlite3
import unittest
from test_intake import event
from test_replay import case_for, entry
from test_sources import FIXTURES
from wa_preview.dialogue import Query
from wa_preview.replay import run_case
from wa_preview.sources import answer, index_sources


class ReviewTests(unittest.TestCase):
    def test_reply_to_an_earlier_period_or_topic_never_returns_the_current_figures(self):
        db = sqlite3.connect(":memory:")
        case = case_for("kas", "tidak", "1", "tagihan")
        run_case(case, journal=db)
        case["events"] = [entry(event("rincian", "quoted-cash", replied_to_id="msg-2"))]
        self.assertNotIn("Rp", run_case(case, journal=db)[0])
        case["events"] = [entry(event("rincian", "quoted-bills", replied_to_id="msg-3"))]
        self.assertIn("Rp 750.000", run_case(case, journal=db)[0])
        case["events"] = [entry(event("tagihan pekan lalu", "last-week")),
                          entry(event("rincian", "quoted-other-week", replied_to_id="msg-3"))]
        self.assertIn("Kutipan", run_case(case, journal=db)[-1])

    def test_named_detail_uses_requested_topic_in_both_directions(self):
        c = case_for("kas", "tidak", "1", "rincian tagihan", "lihat rincian kas")
        replies = run_case(c, journal=sqlite3.connect(":memory:"))
        self.assertIn("Rp 750.000", replies[-2])
        self.assertNotIn("Kas Masuk", replies[-2])
        self.assertIn("Rp 4.800.000", replies[-1])
        self.assertNotIn("Tagihan Aktif", replies[-1])

    def test_status_names_the_authorized_unit_and_period(self):
        c = case_for("bulan lalu", "tidak", "1", "ganti unit", "2", "kas")
        replies = run_case(c, journal=sqlite3.connect(":memory:"))
        self.assertIn("Unit Alfa", replies[2])
        self.assertIn("2026-11", replies[2])
        self.assertIn("Unit Beta", replies[-1])
        self.assertNotIn("Rp", replies[2] + replies[-1])

    def test_comparison_requires_matching_actuals_of_previous_closing(self):
        rows = json.loads((FIXTURES / "sources.json").read_text())
        for current, prior_period in zip(rows[2:], ("2026-10","2026-06","2024-12")):
            with self.subTest(cadence=current["cadence"]):
                before = copy.deepcopy(current)
                package = "fpa" if current["cadence"] == "monthly" else "summary"
                before["period"] = before[package]["period_id"] = before["receipt"]["period_id"] = prior_period
                before["private_reporting"]["spreadsheet_id"] = before["receipt"]["spreadsheet_id"] = "demo-prior"
                if package == "fpa":
                    before[package]["revenue"]["month_actual"] = 3000000
                else:
                    before[package]["revenue_actual"] = 3000000
                before["receipt"]["checked_amounts"]["Laba Rugi!J30"] = "3000000"
                current["comparison"] = {"company_id":"demo","entity_id":"alpha","entity_name":"Unit Alfa",
                    "cutoff_period":current["period"],"cycle":current["cadence"],
                    "plan_sha256":current["receipt"]["plan_sha256"],"flow_prior_by_acc":{"GRP-4100":3000000}}
                query = Query("demo","alpha",current["cadence"],current["period"],"laporan")
                catalog = index_sources([current,before])
                def reply():
                    return answer(query, catalog=catalog, board_delivery_enabled=True)
                self.assertRegex(reply(), r"\) \+Rp")
                current["comparison"]["flow_prior_by_acc"]["GRP-4100"] = 4000000
                self.assertIn("n.a.", reply())
                current["comparison"]["flow_prior_by_acc"]["GRP-4100"] = 3000000
                before["receipt"]["schema_version"] = "web"
                self.assertIn("n.a.", reply())
                self.assertIn("Laba bersih Rp", reply())

    def test_partial_group_never_gets_previous_period_delta(self):
        row = json.loads((FIXTURES / "sources.json").read_text())[2]
        row["entity_id"] = row["fpa"]["entity_id"] = row["receipt"]["entity_id"] = "demo"
        row["receipt"]["zero_cells"] = {f"Jejak_Audit!C{i}":0 for i in range(3,8)}
        row["comparison"] = dict(company_id="demo", entity_id="demo", entity_name="Unit Alfa",
                                 cutoff_period=row["period"], cycle="monthly", plan_sha256=row["receipt"]["plan_sha256"],
                                 full_group_coverage=False, flow_prior_by_acc={"GRP-4100":3000000})
        q = Query("demo","demo","monthly",row["period"],"laporan")
        result = answer(q, catalog=index_sources([row]), board_delivery_enabled=True)
        self.assertIn("n.a.", result)
        self.assertIn("Pendapatan Rp 6.000.000", result)
