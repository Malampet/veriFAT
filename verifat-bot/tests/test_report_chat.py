import copy
import sqlite3
import unittest
from dataclasses import replace

from test_dialogue import TURN, TODAY, say
from test_replay import case_for
from wa_preview.dialogue import Session, advance
from wa_preview.replay import run_case


def replies(*messages):
    return run_case(case_for(*messages), journal=sqlite3.connect(":memory:"))


class ChatLanguageTests(unittest.TestCase):
    def test_short_and_mistyped_replies_in_context(self):
        output = replies("lpaoran hrian 6 des 2026", "tdk", "alfa")
        self.assertIn("PDF", output[0])
        self.assertIn("Unit Alfa", output[1])
        self.assertIn("Rp 5.200.000", output[2])
        for entry in ["gak", "n", "tdiak", "enggak"]:
            self.assertEqual(say(entry, Session(waiting="pdf")).session.pdf, "tidak")
        self.assertEqual(say("y", Session(waiting="pdf")).session.pdf, "ya")
        self.assertIsNone(say("y").query)
        self.assertIn("Draf siap", replies("kass hr ini", "g", "1", "ptgs", "iya")[-1])

    def test_ambiguous_unknown_and_private_input_do_not_choose(self):
        turn = replace(TURN, body="Alfi", entities={"u1":"Unit Alfa", "u2":"Unit Alfo"})
        result = advance(turn, Session(waiting="unit", topic="kas", pdf="ya", period="2026-12-06"), today=TODAY)
        self.assertIsNone(result.query)
        self.assertIn("Unit Alfo", result.text)
        self.assertIsNone(say("entah apaan").query)
        self.assertIsNone(say("y atau n", Session(waiting="pdf")).query)
        self.assertIn("pribadi", say("lap hrian demo@example.test").text)
        self.assertIsNone(say("lap hrian 31 feb 2026", Session(entity="alpha", pdf="ya")).query)

    def test_five_menu_choices_from_daily_to_annual(self):
        result = replies("lap", "1", "tdk", "1", "hr ini")
        for cycle in ("Harian", "Mingguan", "Bulanan", "Triwulanan", "Tahunan"):
            self.assertIn(cycle, result[0])
        self.assertIn("tanggal", result[3].lower())
        self.assertIn("Rp 5.200.000", result[-1])
        for digit, name in (("1","harian"),("2","mingguan"),("3","bulanan"),("4","triwulanan"),("5","tahunan")):
            self.assertEqual(say(digit, Session(waiting="cycle", entity="alpha", pdf="ya")).session.topic, name)

    def test_active_unit_names_take_precedence_over_fuzzy_commands(self):
        turn = replace(TURN, body="Meni", entities={"m":"Meni", "a":"Unit Alfa"})
        result = advance(turn, Session(waiting="unit", topic="kas", pdf="ya", period="2026-12-06"), today=TODAY)
        self.assertEqual(result.query.entity_id, "m")

    def test_one_letter_uses_the_current_choices(self):
        menu = Session(waiting="cycle", pdf="tidak", entity="alpha")
        self.assertEqual(say("h", menu).session.topic, "harian")
        ambiguous = say("t", menu)
        self.assertIsNone(ambiguous.query)
        self.assertIn("Triwulanan", ambiguous.text)
        self.assertIn("Tahunan", ambiguous.text)
        self.assertNotIn("Harian", ambiguous.text)
        self.assertIn("Unit Alfa", replies("lap hrian 6 des", "n", "a")[-1])

    def test_common_chat_variants_and_incomplete_draft(self):
        for text in ("gk", "nggk", "yaa", "iyaaa"):
            self.assertIn(say(text, Session(waiting="pdf")).session.pdf, ("ya", "tidak"))
        pending = say("laporan harian", Session(pdf="tidak", entity="alpha")).session
        self.assertFalse(say("petugas", pending).session.draft)


class ReportRangeTests(unittest.TestCase):
    def test_daily_report_requests_one_date_and_accepts_correction(self):
        result = replies("lap harian", "n", "1", "4-6 Desember 2026", "05-12-26")
        self.assertNotIn("rentang", result[2])
        self.assertIn("satu tanggal", result[3])
        self.assertNotIn("Rp", result[3])
        self.assertIn("Rp 4.700.000", result[4])
        self.assertNotIn("Rp 5.200.000", result[4])
        beta = replies("lap harian 5 des 2026", "n", "beta")[-1]
        self.assertNotIn("Rp", beta)
        self.assertIn("Unit Beta", beta)

    def test_formats_for_cash_and_daily(self):
        s = Session(pdf="tidak", entity="alpha")
        for topic in ("kas", "harian"):
            for form in ("05-12-26","05-12-2026","5/12/26","5 Desember 26","tgl 5 des",
                         "pada tanggal 5 Desember 2026","kmrn","2026-12-05"):
                self.assertEqual(say(f"{topic} {form}", s).query.period, "2026-12-05")
            self.assertEqual(say(f"{topic} 29-02-00", s).query.period, "2000-02-29")
            self.assertEqual(say(f"{topic} dua hari lalu", s).query.period, "2026-12-04")
            self.assertEqual(say(f"{topic} 05-06-26", s).query.period, "2026-06-05")
            self.assertIn("November", say(f"{topic} 31-11-26", s).text)
            for invalid in ("29-02-25", "00-01-26", "01-13-26", "01-12-026"):
                self.assertIsNone(say(f"{topic} {invalid}", s).query)

    def test_weekly_range_formats_and_calendar_edges(self):
        forms = ["30 nov - 6 des 2026", "30/11/2026 s/d 06/12/2026",
                 "2026-11-30 sampai 2026-12-06", "pekan ini",
                 "dari tgl. 30 november sampai dengan tanggal 6 desember 2026"]
        for form in forms:
            with self.subTest(form=form):
                msg = replies("lap mgg "+form, "n", "1")[-1]
                self.assertIn("Rp 750.000", msg)
                self.assertIn("2026-11-30 sampai 2026-12-06", msg)
        session = Session(pdf="tidak", entity="alpha")
        q = say("lap mingguan 30 des - 2 jan 2027", session).query
        self.assertEqual(q.period, "2026-12-30 sampai 2027-01-02")
        for form in ("6 des - 1 des 2026", "31/02/2026", "1 des 2026 sampai", "2026-13-01"):
            self.assertIsNone(say("lap harian "+form, session).query)

    def test_partial_week_no_out_of_range_amount_or_zero(self):
        msg = replies("lap minguan 1-6 des 2026", "tdk", "1")[-1]
        self.assertNotIn("Rp", msg)
        self.assertIn("harian", msg.lower())
        self.assertIn("2026-12-01 sampai 2026-12-06", msg)

    def test_daily_followup_requests_one_date(self):
        msgs = replies("tolong cek laporan mingguan dari tanggal 4 sampai 5 des 2026", "tdk", "1", "hrn", "05-12-26")
        self.assertIn("2026-12-04 sampai 2026-12-05", msgs[2])
        self.assertNotIn("Rp", msgs[3])
        self.assertIn("Rp 4.700.000", msgs[4])
        self.assertNotIn("Rp 5.200.000", msgs[3])

    def test_bill_detail_keeps_non_sunday_week_ending(self):
        c = case_for("lap mingguan 28 nov sampai 4 des", "n", "1", "rincian tagihan")
        weekly = c["sources"][1]
        weekly["period"] = weekly["spend"]["as_of"] = weekly["spend"]["weekly"]["period_end"] = "2026-12-04"
        weekly["spend"]["weekly"]["period_start"] = "2026-11-28"
        result = run_case(c, journal=sqlite3.connect(":memory:"))
        self.assertIn("Rp 750.000", result[2])
        self.assertIn("Rp 750.000", result[3])
        self.assertIn("2026-12-04", result[3])

    def test_multiple_weeks_followup_and_mismatched_packages(self):
        c = case_for("laporan mgg 23 nov sampai 6 des 2026", "tdk", "1",
                     "gnti periode", "30 nov - 6 des 2026", "rnci")
        other = copy.deepcopy(c["sources"][1])
        other["period"] = other["spend"]["as_of"] = other["spend"]["weekly"]["period_end"] = "2026-11-29"
        other["spend"]["weekly"]["period_start"] = "2026-11-23"
        c["sources"].append(other)
        result = run_case(c, journal=sqlite3.connect(":memory:"))
        self.assertEqual(result[2].count("Rp 750.000"), 2)
        self.assertIn("2026-11-23", result[2])
        self.assertNotIn("2026-11-23", result[-1])
        self.assertIn("Rp 750.000", result[-1])
        other["spend"]["entity_id"] = "another"
        self.assertNotIn("Rp", run_case(c,journal=sqlite3.connect(":memory:"))[2])
