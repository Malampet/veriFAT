import sqlite3
import unittest
from contextlib import closing

from test_business_chat import sample, talk
from wa_preview.replay import run_case


class Layouts(unittest.TestCase):
    def test_week_card_through_calendar_and_direct_query(self):
        offer, week = talk("harian ritel", "tdk", "ada di tgl brp saja yg ready?", "29 Nov", "gas")[-2:]
        self.assertEqual(offer, "Data kas harian Ritel untuk 29 November belum tersedia.\n\n"
                                "Ada rekap 23 sampai 29 November. Mau lihat kas mingguannya?")
        self.assertEqual(week, talk("mingguan ritel 23 nov sampai 29 nov 2026", "tdk")[-1])
        self.assertEqual(week.split("\n\n"), [
            "Kas mingguan Ritel\n23 sampai 29 November 2026",
            "Saldo awal Rp 1.964.728.096\nKas masuk Rp 350.608.044\nKas keluar Rp 330.762.306\nSaldo naik Rp 19.845.738\n*Saldo akhir Rp 1.984.573.834*",
            "Angka dari buku kas mingguan uji."])

    def test_cross_year_and_single_metric(self):
        week = talk("mingguan ritel 28 Des 2026 sampai 3 Jan 2027", "tdk")[-1]
        self.assertIn("28 Desember 2026 sampai 3 Januari 2027", week)
        one = talk("kas masuk ritel 6 Des", "tdk")[-1]
        self.assertNotIn("Saldo akhir", one)
        self.assertIn("\n\nKas masuk Rp 69.000.000\n\n", one)

    def test_direct_cash_question_for_two_relative_weeks(self):
        for when in ("pekan ini , dan pekan kemarin", "minggu lalu dan minggu ini"):
            reply = talk("aku ingin melihat kas masuk ritel "+when, "tdk")[-1]
            self.assertIn("29 November 2026", reply)
            self.assertIn("6 Desember 2026", reply)
            self.assertEqual(reply.count("Kas masuk Rp"), 2)
            self.assertNotIn("Kas keluar Rp", reply)

    def test_abbreviated_date_and_unavailable_date_in_calendar(self):
        before, after, final = talk("harian ritel","tdk","ada di tgl. brp saja yg ready?",
                                    "pada 29 Nov 2026","6 Des")[-3:]
        self.assertIn("30 November 2026 sampai 6 Desember 2026", before)
        self.assertNotEqual(after, before)
        self.assertIn("29 November", after)
        self.assertNotIn("Rp", after)
        self.assertIn("Saldo akhir Rp 1.984.573.834", final)

    def test_date_outside_calendar_offers_same_week_as_direct_request(self):
        for ack in ("gas", "ok", "k", "boleh"):
            dates, offer, week = talk("kas ritel ada tanggal berapa?", "tdk", "29 Nov", ack)[-3:]
            self.assertNotEqual(dates, offer)
            self.assertEqual(offer, talk("kas ritel 29-11-26", "tdk")[-1])
            self.assertNotIn("Rp", offer)
            self.assertIn("Kas masuk Rp 350.608.044", week)

    def test_date_prefixes_outside_calendar(self):
        direct = talk("kas ritel 29 Nov 2026", "tdk")[-1]
        for prefix in ("untuk", "dari", "periode", "periode untuk"):
            self.assertEqual(talk("kas ritel ada tanggal berapa?", "tdk", prefix+" 29 Nov 2026")[-1], direct)

    def test_current_menu_and_calendar_in_the_middle_of_a_request(self):
        menu, _, prompt, dates, summary = talk("menu", "harian ritel", "tdk",
            "ada di tgl brp saja yg ready ?", "6")
        self.assertIn("4. Bantuan petugas", menu)
        self.assertEqual(len(menu.split("\n\n")[1].splitlines()), 4)
        self.assertIn("langsung ketik pertanyaan", menu)
        self.assertNotIn("Misalnya", prompt)
        self.assertIn("30 November 2026 sampai 6 Desember 2026", dates)
        self.assertIn("6 Desember 2026", summary)
        self.assertIn("Saldo akhir Rp 1.984.573.834", summary)
        self.assertTrue(summary.startswith("Kas harian Ritel\n6 Desember 2026\n\nSaldo awal Rp 2.000.573.834"))
        self.assertIn("Kas masuk Rp 69.000.000", summary)
        self.assertIn("Kas keluar Rp 85.000.000", summary)
        self.assertIn("Saldo turun Rp 16.000.000", summary)

    def test_calendar_does_not_claim_missing_day(self):
        c = sample("harian ritel", "tdk", "ada di tgl brp saja yg ready ?", "2", "3")
        c["sources"] = [r for r in c["sources"] if r["period"] != "2026-12-02"]
        with closing(sqlite3.connect(":memory:")) as db:
            dates, retry, report = run_case(c, journal=db)[-3:]
        self.assertIn("30 November 2026 sampai 1 Desember 2026", dates)
        self.assertIn("3 Desember 2026 sampai 6 Desember 2026", dates)
        self.assertNotIn("Saldo akhir", retry)
        self.assertIn("3 Desember 2026", report)

    def test_week_summary_and_monthly_bill_offer(self):
        week = talk("mingguan ritel 23 nov sampai 29 nov 2026","tdk")[-1]
        for item in ("Kas masuk Rp 350.608.044","Kas keluar Rp 330.762.306","Saldo naik Rp 19.845.738"):
            self.assertIn(item,week)
        note, total, overdue = talk("tagihan ritel pekan ini","tdk","k","gas")[-3:]
        self.assertIn("\n\n*Tagihan terbuka Rp 283.510.548*\nTagihan lewat tempo Rp 47.251.758\n\n", total)
        self.assertIn("November", note)
        self.assertIn("Tagihan terbuka Rp 283.510.548", total)
        self.assertNotIn("?", total)
        self.assertNotIn("Rp", overdue)
        self.assertIn("November 2026", total)
