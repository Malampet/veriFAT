import sqlite3
import unittest
from contextlib import closing

from test_business_chat import sample, talk
from wa_preview.replay import run_case


class MonthlyReportsTests(unittest.TestCase):
    def test_bulanan_accepts_natural_month_names_and_hyphen_format(self):
        oct_rep = talk("bulanan kuliner oktober", "tdk")[-1]
        self.assertIn("Laporan bulanan Kuliner", oct_rep)
        self.assertIn("Oktober 2026", oct_rep)
        self.assertIn("Pendapatan Rp 865.000.000", oct_rep)
        self.assertIn("*Laba bersih Rp 74.200.000*", oct_rep)
        self.assertIn("Perubahan pendapatan (MoM) n.a.", oct_rep)
        self.assertIn("Total aset saat penutupan Rp 2.890.000.000", oct_rep)
        self.assertIn("Kas bersih dari operasi Rp 40.770.000", oct_rep)
        self.assertIn("Estimasi PPh badan Rp 16.324.000", oct_rep)
        self.assertIn("buku laporan bulanan uji", oct_rep)

        nov_rep = talk("bulanan ritel november", "tdk")[-1]
        self.assertIn("Laporan bulanan Ritel", nov_rep)
        self.assertIn("November 2026", nov_rep)
        self.assertIn("Pendapatan Rp 1.448.000.000", nov_rep)
        self.assertIn("*Laba bersih Rp 129.600.000*", nov_rep)
        self.assertIn("Perubahan pendapatan (MoM) +Rp 63.000.000", nov_rep)

        hyphen_rep = talk("bulanan-2026-11", "tdk", "kuliner")[-1]
        self.assertIn("Laporan bulanan Kuliner", hyphen_rep)
        self.assertIn("November 2026", hyphen_rep)
        self.assertIn("Pendapatan Rp 912.500.000", hyphen_rep)

    def test_laporan_menu_bulanan_prompts_month_and_accepts_oktober(self):
        replies = talk("laporan", "3", "tdk", "1", "oktober")
        self.assertIn("Oktober 2026", replies[-2])
        self.assertIn("November 2026", replies[-2])
        self.assertIn("Laporan bulanan Kuliner", replies[-1])
        self.assertIn("Pendapatan Rp 865.000.000", replies[-1])

    def test_rincian_kas_and_rincian_tagihan_work_after_bulanan(self):
        replies = talk("bulanan kuliner oktober", "tdk", "rincian kas", "rincian tagihan")
        self.assertIn("Laporan bulanan Kuliner", replies[1])
        self.assertIn("Kas harian Kuliner", replies[2])
        self.assertIn("Tagihan tempo Kuliner", replies[3])

    def test_bulanan_falls_back_to_belanja_offer_when_monthly_report_absent(self):
        case = sample("bulan kuliner lalu", "tdk", "y")
        case["sources"] = [r for r in case["sources"] if r["cadence"] != "monthly"]
        with closing(sqlite3.connect(":memory:")) as db:
            _, held, spend = run_case(case, journal=db)
        self.assertNotIn("Rp", held)
        self.assertIn("belanja", held)
        self.assertIn("Rp 534.986.697", spend)


if __name__ == "__main__":
    unittest.main()
