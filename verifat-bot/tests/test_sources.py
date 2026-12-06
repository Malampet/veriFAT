import json
import unittest
from dataclasses import replace
from pathlib import Path
from wa_preview.dialogue import Query
from wa_preview.sources import answer, index_sources

FIXTURES = Path(__file__).resolve().parents[1] / "examples"
class SourceTests(unittest.TestCase):
    def setUp(self):
        self.rows = json.loads((FIXTURES / "sources.json").read_text())
        self.catalog = index_sources(self.rows)

    def reply(self, index, allow=True, **changes):
        r = self.rows[index]
        topic = ["kas", "tagihan", "bulanan", "triwulanan", "tahunan"][index]
        q = Query(r["company_id"], r["entity_id"], r["cadence"], r["period"], topic)
        return answer(replace(q, **changes), catalog=self.catalog, board_delivery_enabled=allow)

    def test_cash_opening_and_overdue_amounts_in_first_reply(self):
        self.assertIn("Saldo awal belum tersedia", self.reply(0))
        self.rows[0]["treasury"]["daily"]["opening_balance"] = 4700000
        self.assertIn("- Saldo awal Rp 4.700.000\n- *Total kas likuid", self.reply(0))
        self.assertIn("- *Tagihan terbuka Rp 1.270.000*\n- Tagihan lewat tempo tercatat Rp 220.000", self.reply(1))

    def test_answer_matches_each_cadence_and_source_date(self):
        for i, expected in enumerate(["Rp 5.200.000", "Rp 750.000", "Rp 6.000.000", "Rp 18.000.000", "Rp 72.000.000"]):
            self.assertIn(expected, self.reply(i))
            self.assertIn(self.rows[i]["period"], self.reply(i))
            self.assertIn("Unit Alfa", self.reply(i))
            self.assertIn("Sumber", self.reply(i, detail=True))
            if i > 1:
                self.assertIn("n.a.", self.reply(i))
        self.assertIn("Rp 0", self.reply(1, detail=True))
        self.assertNotIn("Rp", self.reply(0, period="2026-12-08"))
        self.assertIn("2026-12-06", self.reply(0, period="2026-12-08"))
        self.assertNotIn("2026-12-06", self.reply(0, entity_id="beta", period="2026-12-08"))
        self.rows[1]["spend"]["weekly"]["period_start"] = "2026-12-05"
        self.assertNotIn("Rp", self.reply(1))
        self.rows[0]["treasury"]["as_of"] = "2026-12-05"
        self.assertNotIn("Rp", self.reply(0))

    def test_four_sections_across_cycles_and_legacy_receipts(self):
        for i in (2, 3, 4):
            with self.subTest(cycle=i):
                cells = self.rows[i]["receipt"]["checked_amounts"]
                limited = self.reply(i)
                self.assertIn("Total aset saat penutupan n.a.", limited)
                cells.update({"Neraca!W23":"1900000", "Arus Kas!M22":"-25000", "Pajak!O19":"0"})
                actual = self.reply(i)
                for section in ("Laba rugi", "Neraca", "Arus kas", "Pajak"):
                    self.assertIn("\n\n" + section + "\n", actual)
                self.assertIn("\n\nKetik rincian", actual)
                for value in ("Laba rugi","Total aset saat penutupan Rp 1.900.000",
                              "Kas bersih dari operasi -Rp 25.000","Estimasi PPh badan Rp 0"):
                    self.assertIn(value, actual)
                self.assertNotIn("Rp", self.reply(i, allow=False))
                cells["Pajak!O19"] = "NaN"
                self.assertIn("Estimasi PPh badan n.a.", self.reply(i))

    def test_provenance_and_delivery_controls(self):
        row = self.rows[2]
        for key, bad in dict(company_id="other",entity_id="other",period_id="2025-11",cycle="Tahunan",
                             spreadsheet_id="other",schema_version="web-report/1").items():
            old = row["receipt"][key]
            row["receipt"][key] = bad
            self.assertNotIn("Rp", self.reply(2))
            self.assertNotIn("https", self.reply(2, detail=True))
            row["receipt"][key] = old
        self.assertNotIn("Rp", self.reply(2, allow=False))
        row["consolidation_status"] = "blocked_mismatch"
        self.assertNotIn("Rp", self.reply(2))
        row.pop("consolidation_status")
        row["fpa"]["net_profit"]["month_actual"] = 44
        self.assertNotIn("Rp", self.reply(2))
        self.rows[0]["treasury"]["entity_id"] = "beta"
        self.assertNotIn("Rp", self.reply(0))

    def test_source_amounts_missing_zero_and_links(self):
        row = self.rows[2]
        row["fpa"]["net_profit"]["month_actual"] = 0
        row["receipt"]["checked_amounts"]["Laba Rugi!J38"] = "0"
        self.assertIn("Rp 0", self.reply(2))
        row["fpa"]["drive_folder_url"] = "https://example.test/other"
        self.assertNotIn("example.test", self.reply(2, detail=True))
        row["fpa"]["drive_folder_url"] = "https://drive.google.com/drive/folders/demo-alpha-folder-monthly"
        self.assertIn(row["fpa"]["drive_folder_url"], self.reply(2, detail=True))
        row["fpa"]["net_profit"]["month_actual"] = None
        self.assertNotIn("Rp", self.reply(2))
