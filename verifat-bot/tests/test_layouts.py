import sqlite3
import unittest
from contextlib import closing

from test_business_chat import sample, talk
from wa_preview.replay import run_case


class Layouts(unittest.TestCase):
    def test_week_card_through_calendar_and_direct_query(self):
        offer, week = talk("harian ritel", "tdk", "ada di tgl brp saja yg ready?", "8 Des", "gas")[-2:]
        self.assertEqual(offer, "Data kas harian Ritel untuk 8 Desember belum tersedia.\n\n"
                                "Ada rekap 7 sampai 13 Desember. Mau lihat kas mingguannya?")
        self.assertEqual(week, talk("mingguan ritel 7 des sampai 13 des 2026", "tdk")[-1])
        self.assertEqual(week.split("\n\n"), [
            "Kas mingguan Ritel\n7 sampai 13 Desember 2026",
            "- Saldo awal Rp 1.984.573.834\n- Penjualan (kas masuk) Rp 315.333.932\n- Kas keluar Rp 310.207.791\n- Saldo naik Rp 5.126.141\n- *Saldo akhir Rp 1.989.699.975*",
            "Angka dari buku kas mingguan uji."])

    def test_cross_year_and_single_metric(self):
        week = talk("mingguan ritel 28 Des 2026 sampai 3 Jan 2027", "tdk")[-1]
        self.assertIn("28 Desember 2026 sampai 3 Januari 2027", week)
        one = talk("kas masuk ritel 6 Des", "tdk")[-1]
        self.assertNotIn("Saldo akhir", one)
        self.assertIn("\n\n- Penjualan (kas masuk) Rp 69.000.000\n\n", one)

    def test_direct_cash_question_for_two_relative_weeks(self):
        for when in ("pekan ini , dan pekan kemarin", "minggu lalu dan minggu ini"):
            reply = talk("aku ingin melihat kas masuk ritel "+when, "tdk")[-1]
            self.assertIn("29 November 2026", reply)
            self.assertIn("6 Desember 2026", reply)
            self.assertEqual(reply.count("Penjualan (kas masuk) Rp"), 2)
            self.assertNotIn("Kas keluar Rp", reply)

    def test_abbreviated_date_and_unavailable_date_in_calendar(self):
        before, after, final = talk("harian ritel","tdk","ada di tgl. brp saja yg ready?",
                                    "pada 8 Des 2026","6 Des")[-3:]
        self.assertIn("28 September 2026 sampai 6 Desember 2026", before)
        self.assertNotEqual(after, before)
        self.assertIn("8 Desember", after)
        self.assertNotIn("Rp", after)
        self.assertIn("Saldo akhir Rp 1.984.573.834", final)

    def test_date_outside_calendar_offers_same_week_as_direct_request(self):
        for ack in ("gas", "ok", "k", "boleh"):
            dates, offer, week = talk("kas ritel ada tanggal berapa?", "tdk", "8 Des", ack)[-3:]
            self.assertNotEqual(dates, offer)
            self.assertEqual(offer, talk("kas ritel 08-12-26", "tdk")[-1])
            self.assertNotIn("Rp", offer)
            self.assertIn("Penjualan (kas masuk) Rp 315.333.932", week)

    def test_date_prefixes_outside_calendar(self):
        direct = talk("kas ritel 8 Des 2026", "tdk")[-1]
        for prefix in ("untuk", "dari", "periode", "periode untuk"):
            self.assertEqual(talk("kas ritel ada tanggal berapa?", "tdk", prefix+" 8 Des 2026")[-1], direct)

    def test_current_menu_and_calendar_in_the_middle_of_a_request(self):
        menu, _, prompt, dates, summary = talk("menu", "harian ritel", "tdk",
            "ada di tgl brp saja yg ready ?", "6 Des")
        self.assertIn("Unit aktif: belum dipilih", menu)
        self.assertIn("4. Ganti unit", menu)
        self.assertIn("5. Bantuan petugas", menu)
        self.assertEqual(len(menu.split("\n\n")[1].splitlines()), 5)
        self.assertIn("langsung ketik pertanyaan", menu)
        self.assertNotIn("Misalnya", prompt)
        self.assertIn("28 September 2026 sampai 6 Desember 2026", dates)
        self.assertIn("6 Desember 2026", summary)
        self.assertIn("Saldo akhir Rp 1.984.573.834", summary)
        self.assertTrue(summary.startswith("Kas harian Ritel\n6 Desember 2026\n\n- Saldo awal Rp 2.000.573.834"))
        self.assertIn("Penjualan (kas masuk) Rp 69.000.000", summary)
        self.assertIn("Kas keluar Rp 85.000.000", summary)
        self.assertIn("Saldo turun Rp 16.000.000", summary)

    def test_calendar_does_not_claim_missing_day(self):
        c = sample("harian ritel", "tdk", "ada di tgl brp saja yg ready ?", "2 Des", "3 Des")
        c["sources"] = [r for r in c["sources"] if r["period"] != "2026-12-02"]
        with closing(sqlite3.connect(":memory:")) as db:
            dates, retry, report = run_case(c, journal=db)[-3:]
        self.assertIn("28 September 2026 sampai 1 Desember 2026", dates)
        self.assertIn("3 Desember 2026 sampai 6 Desember 2026", dates)
        self.assertNotIn("Saldo akhir", retry)
        self.assertIn("3 Desember 2026", report)

    def test_week_summary_and_monthly_bill_offer(self):
        week = talk("mingguan ritel 23 nov sampai 29 nov 2026","tdk")[-1]
        for item in ("Penjualan (kas masuk) Rp 350.608.044","Kas keluar Rp 330.762.306","Saldo naik Rp 19.845.738"):
            self.assertIn(item,week)
        note, detail = talk("tagihan ritel pekan ini", "tdk", "k")[-2:]
        self.assertIn("Tagihan tempo Ritel", note)
        self.assertIn("Per 6 Desember 2026", note)
        self.assertIn("*Total tagihan terbuka Rp", note)
        self.assertIn("Mau lihat rincian", note)
        self.assertIn("PO-RTL-202610-03", detail)
        self.assertNotIn("?", detail)
