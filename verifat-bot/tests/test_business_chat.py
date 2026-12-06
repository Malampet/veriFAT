from contextlib import closing
import sqlite3
import unittest

from test_replay import case_for, entry, event
from wa_preview.business_examples import COMPANY, UNITS, business_rows, load_books
from wa_preview.replay import run_case


def sample(*messages):
    case = case_for(*messages)
    actor = case["directory"][0]
    actor["profile"] = dict(actor["profile"], company_id=COMPANY, entities=UNITS.copy())
    case["sources"] = business_rows(*load_books())
    return case


def talk(*messages):
    with closing(sqlite3.connect(":memory:")) as db:
        return run_case(sample(*messages), journal=db)


class BusinessChat(unittest.TestCase):
    def test_unknown_followup_suggests_a_working_cash_question(self):
        hint, opening = talk("kas ritel 8 Des", "tdk", "gas", "yang itu dong", "saldo awalnya berapa?")[-2:]
        self.assertIn('"saldo awal"', hint)
        self.assertIn("Saldo awal Rp 1.984.573.834", opening)
        self.assertEqual(opening.count("Rp"), 1)
        self.assertIn("1. Kas hari ini", talk("yang itu dong")[0])

    def test_terminal_screenshot_conversation(self):
        replies = talk("1", "tdk", "2", "boleh", "ya", "ya", "saya mau liha kas masuk")
        self.assertNotIn("?", replies[2])
        self.assertIn("Saldo awal Rp 2.000.573.834", replies[2])
        self.assertNotIn("Kas keluar", replies[3])
        for reply in replies[4:6]:
            self.assertNotIn("Rp", reply)
            self.assertNotIn("belum mengenali", reply)
        self.assertIn("Penjualan (kas masuk) Rp 69.000.000", replies[6])
        self.assertIn("Ritel", replies[6])
        self.assertIn("6 Desember 2026", replies[6])
        self.assertNotIn("Kas keluar", replies[6])

    def test_read_offer_accepts_colloquial_answers(self):
        for text in ("Boleh!", "boleh dong", "boleh juga", "boleh, coba tampilkan", "blh", "bolhe",
                     "mau", "silakan", "lanjut", "coba lihat", "tampilkan saja",
                     "iya, boleh", "boleh banget", "boleh saya lihat?", "ya, tolong", "bolh"):
            with self.subTest(answer=text):
                self.assertIn("Saldo awal Rp 1.984.573.834", talk("kas ritel 8 Des", "tdk", text)[-1])
        for text in ("nggak usah", "tidak perlu", "jangan dulu", "nanti aja", "nggak boleh", "belum",
                     "boleh, tapi nanti saja", "saya nggak mau", "nggak dulu ya"):
            with self.subTest(answer=text):
                declined, next_turn = talk("kas ritel 8 Des", "tdk", text, "boleh")[-2:]
                self.assertNotIn("Rp", declined + next_turn)
                self.assertNotIn("?", declined)

    def test_retry_keeps_the_specific_offer(self):
        for query in ("kas ritel 08-12-26", "pembelian bahan baku kuliner",
                      "tagihan jasa"):
            with self.subTest(query=query):
                _, offer, retry, closed, result = talk(query, "tdk", "hmm", "hmm", "gas")
                self.assertIn(offer.splitlines()[-1], retry)
                self.assertNotIn("?", closed)
                self.assertNotIn("Rp", retry + closed + result)
        self.assertIn("Penjualan (kas masuk) Rp 69.000.000", talk("kas ritel 8 Des", "tdk", "hmm", "hmm", "kas masuk 06-12-26")[-1])

    def test_unclear_answer_identifies_the_original_scope(self):
        replies = talk("kas ritel 8 Des","tdk","boleh atau nggak?", "ya")
        self.assertIn("Ritel",replies[2])
        self.assertIn("13 Desember",replies[2])
        self.assertNotIn("Rp",replies[2])
        self.assertIn("Saldo awal Rp 1.984.573.834",replies[3])

    def test_explicit_request_takes_priority_and_new_date_starts_fresh(self):
        replies = talk("kas ritel hari ini","tdk","boleh cek kas jasa 05-12-26", "kas masuk", "06-12-26")
        self.assertIn("Jasa",replies[2])
        self.assertIn("Saldo akhir Rp 1.296.452.798",replies[2])
        self.assertIn("Penjualan (kas masuk) Rp 8.000.000",replies[3])
        self.assertIn("Saldo akhir Rp 1.281.452.798",replies[4])

    def test_short_answers_outside_a_read_offer(self):
        definition, after = talk("tagihan ritel pekan ini", "tdk", "apa itu arus kas bersih?", "gas")[-2:]
        self.assertIn("kas masuk dikurangi kas keluar", definition)
        self.assertNotIn("Rp", after)
        self.assertNotIn("Rp",talk("boleh")[0])
        self.assertIn("Rp",talk("kas ritel hari ini","boleh")[-1])
        self.assertNotIn("Rp",talk("kas ritel hari ini","lanjut")[-1])
        steps = ("kas ritel hari ini","tdk","petugas")
        for read_only in ("gas", "k"):
            self.assertIn("PDF", talk("kas ritel hari ini", read_only)[-1])
            self.assertIn("Simpan draf", talk(*steps, read_only)[-1])
        self.assertNotIn("Draf siap",talk(*steps,"lanjut")[-1])
        self.assertIn("Draf dibatalkan",talk(*steps,"nggak usah")[-1])

    def test_flow_request_respects_scope_period_and_intent(self):
        replies = talk("kas ritel hari ini", "tdk", "aku ingin lihat kas keluarnya", "rinci",
                       "boleh lihat kas masuk jasa 05-12-26?", "berapa kas keluarnya?")
        self.assertIn("Kas keluar Rp 85.000.000", replies[2])
        self.assertNotIn("Penjualan (kas masuk)", replies[2])
        self.assertIn("Penjualan (kas masuk) Rp 69.000.000", replies[3])
        self.assertIn("Jasa", replies[4])
        self.assertIn("Penjualan (kas masuk) Rp 8.000.000", replies[4])
        self.assertIn("Kas keluar Rp 17.000.000", replies[5])
        self.assertNotIn("Penjualan (kas masuk)", replies[5])
        self.assertIn("5 Desember 2026", replies[5])
        week = talk("kas masuk ritel 08-12-26", "tdk", "boleh", "kas keluar")
        self.assertNotIn("Rp", week[1])
        self.assertIn("Penjualan (kas masuk) Rp 315.333.932", week[2])
        self.assertIn("Kas keluar Rp 310.207.791", week[3])
        self.assertIn("buku kas mingguan uji", week[3])
        first = talk("saya mau liha kas masuk", "tdk", "2", "06-12-26")
        self.assertIn("Penjualan (kas masuk) Rp 69.000.000", first[-1])

    def test_retries_obey_session_boundaries(self):
        start = ("kas ritel 8 Des", "tdk", "hmm")
        for cmd in ("menu", "batal", "ganti unit", "ganti tanggal", "demo@example.test"):
            self.assertNotIn("Rp", talk(*start,cmd,"boleh")[-1])
        self.assertIn("Saldo awal Rp 1.305.452.798", talk(*start,"kas jasa 05-12-26")[-1])
        for quoted, expected in (("msg-1", False), ("msg-2", True)):
            case = sample(*start)
            with closing(sqlite3.connect(":memory:")) as db:
                run_case(case, journal=db)
                case["events"] = [entry(event("boleh","answer",replied_to_id=quoted))]
                reply = run_case(case,journal=db)[0]
                self.assertEqual("Saldo awal Rp" in reply, expected)
                self.assertEqual(run_case(case,journal=db), [])

    def test_quote_to_offer_cannot_confirm_draft(self):
        c = sample("kas ritel 05-12-26","tdk","petugas")
        c["events"].append(entry(event("ya","q",replied_to_id="msg-1")))
        with closing(sqlite3.connect(":memory:")) as db:
            self.assertIn("Kutipan",run_case(c,journal=db)[-1])

    def test_incomplete_week_date_needs_clarification(self):
        self.assertNotIn("Rp",talk("mingguan jasa 01-20","tdk")[-1])
        self.assertIn("tanggal",talk("kas jasa kemarin","n","mingguan 01-12")[-1].lower())

    def test_unclear_unit_does_not_reuse_previous_unit(self):
        for alias in ("jsa", "asing"):
            replies = talk("kas ritel hari ini", "tdk", "kas "+alias+" 05-12-26", "05-12-26", "jasa")
            self.assertNotIn("Rp", replies[2])
            self.assertNotIn("Rp", replies[3])
            self.assertIn("Jasa", replies[4])
            self.assertIn("5 Desember 2026", replies[4])
        result = talk("kas jsa 05-12-26","tdk","y")
        self.assertIn("Jasa", result[1])
        self.assertIn("Rp 1.296.452.798", result[2])

    def test_cash_without_date_asks_and_menu_today_is_explicit(self):
        for query in ("kas", "kas ritel"):
            steps = ("tdk","ritel") if query == "kas" else ("tdk",)
            replies = talk(query,*steps,"05-12-26")
            self.assertIn("tanggal berapa", replies[-2])
            self.assertIn("Rp 2.000.573.834", replies[-1])
        self.assertIn("6 Desember 2026",talk("1","tdk","ritel")[-1])

    def test_affirmative_in_conversation(self):
        self.assertIn("Saldo awal Rp 1.377.188.226",talk("kas kuliner kemarin","tidak")[-1])

    def test_missing_day_and_offer(self):
        pdf, offer, summary, detail = talk("kas ritel 08-12-26", "tdk", "y", "rinci")
        self.assertIn("PDF", pdf)
        self.assertIn("7 sampai 13 Desember", offer)
        self.assertNotIn("Rp", offer)
        self.assertIn("Rp 1.989.699.975", summary)
        self.assertIn("buku kas mingguan uji", summary)
        self.assertIn("Penjualan (kas masuk) Rp", detail)
        self.assertIn("Ritel", detail)
        self.assertNotIn("?", talk("kas ritel 01-01-26", "tdk")[-1])

    def test_week_summary_includes_opening_once_without_offer(self):
        opening, ack, detail = talk("kas ritel 8 Des", "tdk", "gas", "gas", "rinci")[-3:]
        self.assertNotIn("Rp", ack)
        self.assertIn("Saldo awal Rp", opening)
        self.assertEqual(opening.count("Saldo awal Rp"), 1)
        self.assertNotIn("?", opening)
        self.assertIn("Penjualan (kas masuk) Rp 315.333.932", detail)

    def test_daily_units_dates_and_follow_up(self):
        for unit, expected in zip(("kuliner","ritel","jasa"), ("1.367.188.226","1.984.573.834","1.281.452.798")):
            replies = talk("lap hrian "+unit, "n", "31-11-26", "06-12-2026", "iya", "kemarin")
            self.assertIn("tanggal berapa", replies[1])
            self.assertIn("tanggal 30", replies[2])
            self.assertIn("Rp " + expected, replies[3])
            self.assertIn("transaksi harian dummy", replies[3])
            self.assertIn("Saldo awal Rp", replies[3])
            self.assertNotIn("Rp", replies[4])
            self.assertIn("5 Desember 2026", replies[5])

    def test_decline_switch_quote_and_revocation(self):
        start = ("kas ritel 08-12-26", "tdk")
        for extra in (("n",), ("ganti unit", "jasa"), ("menu",), ("kas asing 05-12-26",)):
            self.assertNotIn("Rp", talk(*start, *extra, "y")[-1])
        with closing(sqlite3.connect(":memory:")) as db:
            c = sample(*start, start[0])
            run_case(c,journal=db)
            c["events"] = [entry(event("y","quoted",replied_to_id="msg-1"))]
            self.assertNotIn("Rp", run_case(c,journal=db)[0])
            c["events"] = [entry(event(start[0],"again"))]
            run_case(c,journal=db)
            del c["directory"][0]["profile"]["entities"]["bu_02_retail"]
            c["events"] = [entry(event("y","revoked"))]
            self.assertNotIn("Rp", run_case(c,journal=db)[0])

    def test_recheck_source_at_acceptance(self):
        with closing(sqlite3.connect(":memory:")) as db:
            c = sample("kas ritel 08-12-26","tdk")
            run_case(c,journal=db)
            for row in c["sources"]:
                if row["period"] == "2026-12-13":
                    row["demo"]["entity_id"] = "bu_03_services"
            c["events"] = [entry(event("y","yes"))]
            self.assertNotIn("Rp", run_case(c,journal=db)[0])

    def test_range_complete_weeks_only(self):
        msg = talk("lap mgg jasa 22 Nov sampai 6 Des 2026","n")[-1]
        self.assertIn("22 November sampai 6 Desember 2026 (15 hari)", msg)
        self.assertIn("Saldo akhir Rp 1.281.452.798", msg)
        self.assertIn("transaksi harian dummy", msg)

    def test_monthly_spend_separate(self):
        monthly = talk("bulan kuliner lalu", "tdk")[-1]
        self.assertIn("Laporan bulanan Kuliner", monthly)
        self.assertIn("Rp 912.500.000", monthly)
        self.assertIn("buku laporan bulanan uji", monthly)
        spend = talk("belanja kuliner bulan lalu", "tdk")[-1]
        self.assertIn("Rp 534.986.697", spend)
        self.assertIn("DuckDB", spend)
        self.assertIn("Rp 29.721.483", spend)
