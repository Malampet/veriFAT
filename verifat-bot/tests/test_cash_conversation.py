from contextlib import closing
import sqlite3
import unittest

from test_business_chat import sample, talk
from test_replay import entry, event
from wa_preview.replay import run_case


DATES = "Kas Ritel ada tanggal berapa?"
RETAIL = "bu_02_retail"


class CashConversation(unittest.TestCase):
    def test_date_question_variants_and_cash_definition(self):
        for question in ("Data kas Ritel ada untuk tanggal berapa?", "Tanggal berapa saja yang tersedia untuk kas Ritel?",
                         "Kas Ritel tersedia tanggal berapa saja?", "Daftar tanggal kas Ritel"):
            with self.subTest(question=question):
                self.assertIn("28 September 2026 sampai 6 Desember 2026", talk(question, "tidak")[-1])
        question = "Arus kas bersih itu apa?"
        self.assertIn("kas masuk dikurangi kas keluar", talk(question)[0])
        detail = talk("kas ritel 6 Des", "tidak", question)[-1]
        self.assertIn("kas masuk dikurangi kas keluar", detail)
        self.assertIn("Saldo turun Rp 16.000.000", detail)

    def test_weekly_offer_is_separate_if_catalog_has_no_daily_data(self):
        case = sample(DATES, "tidak", "boleh")
        case["sources"] = [r for r in case["sources"] if r["entity_id"] != RETAIL or
                           (r["cadence"], r["period"]) == ("weekly", "2026-11-29")]
        with closing(sqlite3.connect(":memory:")) as db:
            _, offer, week = run_case(case, journal=db)
        self.assertIn("Belum ada tanggal kas harian", offer)
        self.assertIn("23 November 2026 sampai 29 November 2026", offer)
        self.assertNotIn("Rp", offer)
        self.assertIn("Kas mingguan Ritel", week)
        self.assertIn("Saldo akhir Rp 1.984.573.834", week)

    def test_cash_help_example_uses_an_accessible_unit(self):
        case = sample("contoh kas")
        del case["directory"][0]["profile"]["entities"][RETAIL]
        with closing(sqlite3.connect(":memory:")) as db:
            message = run_case(case, journal=db)[0]
        self.assertIn("Kas Kuliner ada tanggal berapa?", message)
        self.assertNotIn("Ritel", message)

    def test_selection_accepts_one_number_or_calendar_date(self):
        for selection in ("6 Des", "pilih 6 Des", "tanggal 6 Des", "6/12", "06-12-26", "2026-12-06"):
            with self.subTest(selection=selection):
                self.assertIn("Saldo akhir Rp 1.984.573.834", talk(DATES, "tidak", selection)[-1])
        for selection in ("boleh", "0", "32", "1 sampai 6 Des"):
            with self.subTest(selection=selection):
                invalid, next_turn = talk(DATES, "tidak", selection, "6 Des")[-2:]
                self.assertNotIn("Rp", invalid)
                self.assertIn("Mau lihat tanggal berapa?", invalid)
                self.assertIn("Saldo akhir Rp 1.984.573.834", next_turn)

    def test_missing_and_impossible_dates(self):
        bad, valid = talk(DATES, "tidak", "31 November", "6 Des")[-2:]
        self.assertIn("30", bad)
        self.assertIn("Saldo akhir", valid)
        missing = talk(DATES, "tidak", "6 Januari 2028")[-1]
        self.assertIn("6 Januari", missing)
        self.assertIn("belum tersedia", missing)
        self.assertNotIn("Rp", missing)

    def test_ambiguous_day_and_numbered_offer_from_old_session(self):
        from test_dialogue import say
        from wa_preview.backend import _restore
        old = '{"entity":"alpha","pdf":"tidak","topic":"kas","offer":{"topic":"kas","period":"","choices":["2026-11-06","2026-12-06"]}}'
        self.assertEqual(say("2", _restore(old)).query.period, "2026-12-06")
        outside = say("untuk 29 Nov 2026", _restore(old))
        self.assertIsNotNone(outside.query)
        self.assertEqual(outside.query.period, "2026-11-29")
        self.assertIn("tanggal 30", say("31 November", _restore(old)).text)
        calendar = _restore(old.replace('"choices"', '"flow":"calendar","choices"'))
        retry = say("6", calendar)
        self.assertIn("bulan", retry.text.casefold())
        self.assertEqual(say("6 Nov", retry.session).query.period, "2026-11-06")

    def test_catalog_requests_clarify_missing_or_unknown_unit(self):
        _, prompt, choices = talk("Kas ada tanggal berapa?", "tidak", "ritel")
        self.assertIn("unit mana", prompt)
        self.assertIn("Ritel", choices)
        self.assertIn("28 September", choices)
        before, after = talk("kas ritel 5 Des", "tidak", "kas asing ada tanggal berapa?", "jasa")[-2:]
        self.assertIn("unit mana", before)
        self.assertIn("Jasa", after)
        self.assertNotIn("Ritel", after)

    def test_old_quote_and_revoked_access_cannot_open_a_date(self):
        case = sample(DATES, "tidak", "kas jasa ada tanggal berapa?")
        case["events"].append(entry(event("6", "answer", replied_to_id="msg-1")))
        with closing(sqlite3.connect(":memory:")) as db:
            response = run_case(case, journal=db)[-1]
            self.assertIn("Kutipan", response)
            self.assertNotIn("Rp", response)
            case["events"] = [entry(event(DATES, "again"))]
            run_case(case, journal=db)
            del case["directory"][0]["profile"]["entities"][RETAIL]
            case["events"] = [entry(event("6 Desember", "select")), entry(event("Kenapa saldo turun?", "why")),
                              entry(event(DATES, "forbidden"))]
            for reply in run_case(case, journal=db):
                self.assertNotIn("Rp", reply)
                self.assertNotIn("30 November", reply)

    def test_recheck_the_book_on_selection_and_explanation(self):
        for opened in (False, True):
            case = sample(DATES, "tidak", *(["6 Des"] if opened else []))
            with self.subTest(opened=opened), closing(sqlite3.connect(":memory:")) as db:
                run_case(case, journal=db)
                for row in case["sources"]:
                    if row["entity_id"] == RETAIL and row["period"] == "2026-12-06":
                        row["demo"]["cash_in"] += 1
                case["events"] = [entry(event("Kenapa saldo turun?" if opened else "6 Des", "reply"))]
                response = run_case(case, journal=db)[0]
                self.assertNotIn("Rp", response)
                self.assertIn("verifikasi", response)

    def test_responses_about_purpose_are_limited_to_the_source(self):
        for question in ("Kas keluar untuk apa?", "Pembayarannya untuk apa?", "Apa tujuan pembayaran?",
                         "Dibayarkan ke siapa?", "Bayar apa saja?", "Pengeluaran itu buat apa?"):
            with self.subTest(question=question):
                reply = talk("kas ritel 3 des", "tidak", question)[-1]
                self.assertIn("belum mencatat tujuan pembayaran", reply)
                self.assertIn("3 Desember", reply)
                self.assertNotIn("Rp", reply)
        paid_day = talk("kas ritel 6 des", "tidak", "Untuk apa pembayarannya?")[-1]
        self.assertIn("PT Distribusi Sembako Prima", paid_day)
        self.assertIn("Rp 36.000.000", paid_day)
        self.assertIn("Rp 49.000.000", paid_day)
        self.assertIn("belum dirinci", paid_day)

    def test_topic_help_preserves_active_date_choices(self):
        before, again = talk(DATES, "tidak", "tanggal tersedia")[-2:]
        self.assertEqual(again, before)
        replies = talk(DATES, "tidak", "bantuan kas", "6 Des")
        self.assertIn("ada tanggal berapa", replies[2].lower())
        self.assertIn("kenapa saldo turun", replies[2].lower())
        self.assertIn("Saldo akhir Rp 1.984.573.834", replies[3])
        for topic, example in (("tagihan", "pekan ini"), ("laporan", "bulanan"),
                               ("simulasi", "harga naik")):
            with self.subTest(topic=topic):
                self.assertIn(example, talk("bantuan " + topic)[0].lower())

    def test_explain_the_movement_and_mark_the_limit_of_the_source(self):
        replies = talk(DATES, "tidak", "6 Desember", "Kenapa saldo turun?", "Untuk apa pembayarannya?")
        self.assertIn("Ritel", replies[3])
        self.assertIn("6 Desember 2026", replies[3])
        self.assertIn("Penjualan (kas masuk) Rp 69.000.000", replies[3])
        self.assertIn("Kas keluar Rp 85.000.000", replies[3])
        self.assertIn("Saldo turun Rp 16.000.000", replies[3])
        self.assertIn("transaksi harian dummy", replies[3])
        self.assertIn("PT Distribusi Sembako Prima", replies[3])
        self.assertIn("belum dirinci", replies[3])
        self.assertIn("PT Distribusi Sembako Prima", replies[4])
        self.assertIn("belum dirinci", replies[4])
        increased = talk("kas ritel 5 Desember", "tidak", "kenapa saldo turun?")[-1]
        self.assertIn("Saldo naik Rp 16.000.000", increased)
        self.assertNotIn("turun", increased)

    def test_find_dates_then_open_one_by_reply_in_another_year(self):
        case = sample(DATES, "tidak")
        case["today"] = "2027-01-01"
        case["sources"] = [r for r in case["sources"] if (r["entity_id"], r["period"]) != (RETAIL, "2026-12-02")]
        case["events"].append(entry(event("6 Desember", "select", replied_to_id="msg-1")))
        with closing(sqlite3.connect(":memory:")) as db:
            pdf, choices, day = run_case(case, journal=db)
        self.assertIn("PDF", pdf)
        self.assertIn("Ritel", choices)
        self.assertIn("28 September 2026 sampai 1 Desember 2026", choices)
        self.assertIn("3 Desember 2026 sampai 6 Desember 2026", choices)
        self.assertNotIn("2 Desember 2026", choices)
        self.assertNotIn("Rp", choices)
        self.assertIn("6 Desember 2026", day)
        self.assertIn("Saldo akhir Rp 1.984.573.834", day)
