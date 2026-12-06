import sqlite3
import unittest
from contextlib import closing

from test_business_chat import sample, talk
from wa_preview.replay import run_case


class CreditChatTests(unittest.TestCase):
    def test_tagihan_open_summary_and_vertical_detail(self):
        summary, detail = talk("tagihan kuliner", "tdk", "gas")[-2:]
        self.assertIn("Tagihan tempo Kuliner", summary)
        self.assertIn("Per 6 Desember 2026", summary)
        self.assertIn("*Total tagihan terbuka Rp 163.500.000 (9 faktur)*", summary)
        self.assertIn("Jatuh tempo kurang dari 7 hari Rp 27.000.000 (2 faktur)", summary)
        self.assertIn("Jatuh tempo kurang dari 14 hari Rp 14.000.000 (1 faktur)", summary)
        self.assertIn("Jatuh tempo kurang dari 21 hari Rp 26.000.000 (1 faktur)", summary)
        self.assertIn("Jatuh tempo lebih dari 21 hari Rp 18.500.000 (1 faktur)", summary)
        self.assertIn("Lewat tempo kurang dari 7 hari Rp 14.600.000 (1 faktur)", summary)
        self.assertIn("Lewat tempo kurang dari 14 hari Rp 21.500.000 (1 faktur)", summary)
        self.assertIn("Lewat tempo kurang dari 21 hari Rp 13.500.000 (1 faktur)", summary)
        self.assertIn("Nota lama lewat 21 hari Rp 28.400.000 (1 faktur)", summary)
        self.assertIn("buku pembelian bahan baku tempo uji", summary)
        self.assertIn("Mau lihat rincian", summary)
        self.assertIn("1. PO-FNB-202610-03", detail)
        self.assertIn("CV Daging Prima Sentosa", detail)
        self.assertIn("lewat 26 hari", detail)
        self.assertNotIn("|", detail)

    def test_tagihan_overdue_and_urgent_filters_preserve_scope_in_detail(self):
        over_sum, over_det = talk("tagihan lewat tempo kuliner", "tdk", "boleh")[-2:]
        self.assertIn("*Total lewat tempo Rp 78.000.000 (4 faktur)*", over_sum)
        self.assertIn("Lewat tempo kurang dari 7 hari Rp 14.600.000 (1 faktur)", over_sum)
        self.assertIn("Lewat tempo kurang dari 14 hari Rp 21.500.000 (1 faktur)", over_sum)
        self.assertIn("Lewat tempo kurang dari 21 hari Rp 13.500.000 (1 faktur)", over_sum)
        self.assertIn("Nota lama lewat 21 hari Rp 28.400.000 (1 faktur)", over_sum)
        self.assertNotIn("Akan jatuh tempo", over_sum)
        self.assertIn("PO-FNB-202610-03", over_det)
        self.assertIn("PO-FNB-202611-08", over_det)
        self.assertIn("PO-FNB-202611-02", over_det)
        self.assertIn("PO-FNB-202611-03", over_det)
        self.assertNotIn("PO-FNB-202612-01", over_det)

        urg_sum, urg_det = talk("tagihan jatuh tempo jasa", "tdk", "rincian")[-2:]
        self.assertIn("Tagihan jatuh tempo Jasa", urg_sum)
        self.assertIn("Jatuh tempo kurang dari 7 hari", urg_sum)
        self.assertNotIn("Jatuh tempo lebih dari 21 hari", urg_sum)
        self.assertIn("PO-JSA-202610-03", urg_det)
        self.assertIn("PO-JSA-202611-07", urg_det)
        self.assertNotIn("PO-JSA-202612-01", urg_det)

    def test_tagihan_due_week_shows_current_paid_and_open_status(self):
        week_sum, week_det = talk("tagihan kuliner pekan lalu", "tdk", "ya")[-2:]
        self.assertIn("23 sampai 29 November 2026", week_sum)
        self.assertIn("Sudah lunas Rp 16.800.000 (1 faktur)", week_sum)
        self.assertIn("Masih terbuka Rp 21.500.000 (1 faktur)", week_sum)
        self.assertIn("PO-FNB-202611-01", week_det)
        self.assertIn("Lunas 25 November 2026", week_det)
        self.assertIn("PO-FNB-202611-02", week_det)

    def test_pembelian_summary_and_october_filter(self):
        all_sum, all_det = talk("pembelian bahan baku kuliner", "tdk", "ya")[-2:]
        self.assertIn("Pembelian bahan baku tempo Kuliner", all_sum)
        self.assertIn("*Total pembelian tempo Rp 259.900.000 (14 faktur)*", all_sum)
        self.assertIn("Sudah lunas Rp 96.400.000 (5 faktur)", all_sum)
        self.assertIn("Masih terbuka Rp 163.500.000 (9 faktur)", all_sum)
        self.assertIn("Termasuk lewat tempo Rp 78.000.000 (4 faktur)", all_sum)
        self.assertIn("PO-FNB-202610-01", all_det)
        self.assertIn("PO-FNB-202612-01", all_det)

        oct_sum, oct_det = talk("pembelian tempo ritel oktober", "tdk", "rincian")[-2:]
        self.assertIn("1 sampai 31 Oktober 2026", oct_sum)
        self.assertIn("(3 faktur)", oct_sum)
        self.assertIn("PO-RTL-202610-01", oct_det)
        self.assertIn("PO-RTL-202610-03", oct_det)
        self.assertNotIn("PO-RTL-202611-01", oct_det)

    def test_tagihan_falls_back_to_november_spend_when_credit_book_missing(self):
        for query in ("tagihan ritel pekan ini", "tagihan ritel 23 nov sampai 29 nov 2026"):
            with self.subTest(query=query):
                case = sample(query, "tdk", "gas")
                case["sources"] = [r for r in case["sources"] if r["cadence"] != "credit_purchases"]
                with closing(sqlite3.connect(":memory:")) as db:
                    _, note, total = run_case(case, journal=db)
                self.assertIn("November", note)
                self.assertIn("*Tagihan terbuka Rp 283.510.548*", total)
                self.assertIn("Tagihan lewat tempo Rp 47.251.758", total)


if __name__ == "__main__":
    unittest.main()
