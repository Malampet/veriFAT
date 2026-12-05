import unittest
from dataclasses import replace
from datetime import date
from wa_preview.dialogue import Session, advance
from test_intake import DIRECTORY, SECRET, envelope, event
from wa_preview.intake import accept_event

TODAY = date(2026, 12, 6)
TURN = accept_event(*envelope(event()), secret=SECRET, directory=DIRECTORY)
def say(body, session=None, today=TODAY):
    return advance(replace(TURN, body=body), session or Session(), today=today)

class DialogueTests(unittest.TestCase):
    def test_dialogue_asks_for_missing_context_and_accepts_corrections(self):
        first = say("kas hari ini")
        self.assertIn("PDF", first.text)
        second = say("tidak", first.session)
        self.assertIn("Unit Alfa", second.text)
        self.assertIsNone(say("unit lain", second.session).query)
        cash = say("1", second.session)
        self.assertEqual((cash.query.entity_id, cash.query.period), ("alpha", "2026-12-06"))
        self.assertIsNone(say("kas Unit Asing", cash.session).query)
        clean = say("ganti unit", cash.session)
        self.assertFalse(clean.session.topic)
        self.assertIsNone(say("Unit Beta", clean.session).query)
        self.assertIn("Kas", say("kembali", cash.session).text)

    def test_scoped_dates_and_active_menu(self):
        s = Session(entity="alpha", pdf="tidak")
        self.assertEqual(say("kas kemarin", s, date(2027, 1, 1)).query.period, "2026-12-31")
        self.assertEqual(say("tagihan pekan lalu", s).query.period, "2026-11-29")
        self.assertEqual(say("laporan triwulan lalu", s, date(2027,1,1)).query.period, "2026-12")
        self.assertIsNone(say("kas 2026-02-30", s).query)
        self.assertIsNone(say("laporan triwulanan 2026-11", s).query)
        active = say("tagihan pekan ini", s).session
        ask = say("ganti periode", active)
        self.assertIsNone(ask.query)
        self.assertEqual(say("2026-11-29", ask.session).query.period, "2026-11-29")
        self.assertTrue(say("rincian", active).query.detail)
        self.assertIsNone(say("kenapa", active).query)

    def test_drafts_pii_and_unsupported_inputs(self):
        s = say("kas hari ini", Session(entity="alpha", pdf="tidak")).session
        review = say("petugas", s)
        self.assertIn("Unit Alfa", review.text)
        self.assertIsNone(review.query)
        self.assertEqual(say("ya", review.session).session.draft, "draft_ready")
        self.assertFalse(say("batal", review.session).session.draft)
        self.assertIsNone(say("saldo Rp 733", s).query)
        guarded = say("cek demo@example.test", s)
        self.assertNotIn("@", guarded.text)
        self.assertIn("pribadi", guarded.text)
        self.assertIsNone(say("ya", say("batal", review.session).session).query)
