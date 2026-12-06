import unittest
from dataclasses import replace
from datetime import date

from test_intake import DIRECTORY, SECRET, envelope, event
from wa_preview.business_examples import COMPANY, UNITS
from wa_preview.dialogue import Session, advance
from wa_preview.intake import accept_event

TODAY = date(2026, 12, 6)
BASE = accept_event(*envelope(event()), secret=SECRET, directory=DIRECTORY)
BIZ_TURN = replace(BASE, company_id=COMPANY, entities=UNITS.copy())


def say_biz(body, session=None, today=TODAY):
    return advance(replace(BIZ_TURN, body=body), session or Session(pdf="tidak"), today=today)


class CreditDialogueTests(unittest.TestCase):
    def test_pembelian_phrases_route_to_credit_purchases(self):
        for phrase, expected_entity, expected_period in (
            ("pembelian bahan baku kuliner", "bu_01_fnb", ""),
            ("pembelian tempo ritel oktober", "bu_02_retail", "2026-10-01 sampai 2026-10-31"),
            ("beli tempo jasa bulan lalu", "bu_03_services", "2026-11-01 sampai 2026-11-30"),
            ("faktur bahan baku ritel oktober sampai sekarang", "bu_02_retail", "2026-10-01 sampai 2026-12-06"),
        ):
            with self.subTest(phrase=phrase):
                res = say_biz(phrase)
                self.assertIsNotNone(res.query)
                self.assertEqual(res.query.topic, "pembelian")
                self.assertEqual(res.query.cadence, "credit_purchases")
                self.assertEqual(res.query.entity_id, expected_entity)
                self.assertEqual(res.query.period, expected_period)

    def test_tagihan_filters_and_rincian_preserve_filter(self):
        overdue = say_biz("tagihan lewat tempo kuliner")
        self.assertIsNotNone(overdue.query)
        self.assertEqual(overdue.query.topic, "tagihan")
        self.assertEqual(overdue.query.entity_id, "bu_01_fnb")
        self.assertEqual(overdue.query.flow, "overdue")
        detail = say_biz("rincian", overdue.session)
        self.assertIsNotNone(detail.query)
        self.assertTrue(detail.query.detail)
        self.assertEqual(detail.query.flow, "overdue")

        urgent = say_biz("tagihan jatuh tempo jasa")
        self.assertIsNotNone(urgent.query)
        self.assertEqual(urgent.query.entity_id, "bu_03_services")
        self.assertEqual(urgent.query.flow, "urgent")

        due_prev = say_biz("tagihan kuliner pekan lalu")
        self.assertIsNotNone(due_prev.query)
        self.assertEqual(due_prev.query.flow, "due_week")
        self.assertEqual(due_prev.query.period, "2026-11-29")

        due_range = say_biz("tagihan ritel 23 nov sampai 29 nov 2026")
        self.assertIsNotNone(due_range.query)
        self.assertEqual(due_range.query.flow, "due_week")
        self.assertEqual(due_range.query.period, "2026-11-23 sampai 2026-11-29")

        for variant in ("tagihan ritel 23-29 nov 2026", "tagihan ritel 23 nov s.d. 29 nov 2026", "tagihan ritel 2026-11-29"):
            with self.subTest(variant=variant):
                parsed = say_biz(variant)
                self.assertIsNotNone(parsed.query)
                self.assertEqual(parsed.query.flow, "due_week")

        too_wide = say_biz("tagihan ritel oktober sampai sekarang")
        self.assertIsNone(too_wide.query)
        self.assertIn("satu pekan", too_wide.text.lower())

    def test_weekly_session_routes_movement_and_purpose_explanations(self):
        weekly_session = Session(
            entity="bu_01_fnb",
            pdf="tidak",
            topic="mingguan",
            period="2026-10-12 sampai 2026-10-18",
        )
        why = say_biz("Kenapa saldo turun?", weekly_session)
        self.assertIsNotNone(why.query)
        self.assertEqual(why.query.topic, "mingguan")
        self.assertEqual(why.query.flow, "movement")

        purpose = say_biz("Untuk apa pembayarannya?", weekly_session)
        self.assertIsNotNone(purpose.query)
        self.assertEqual(purpose.query.topic, "mingguan")
        self.assertEqual(purpose.query.flow, "purpose")


if __name__ == "__main__":
    unittest.main()
