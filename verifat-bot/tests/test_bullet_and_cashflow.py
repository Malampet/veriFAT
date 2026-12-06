import json
import unittest
from pathlib import Path

from test_business_chat import talk
from wa_preview.dialogue import Query
from wa_preview.sources import answer, index_sources

FIXTURES = Path(__file__).resolve().parents[1] / "examples"


class BulletAndCashflowTests(unittest.TestCase):
    def test_berapa_alur_kas_and_semua_return_full_bulleted_cash_summary(self):
        replies = talk(
            "kas kuliner 5 november",
            "tdk",
            "berapa kas masuk pada tgl 5 november",
            "berapa alur kas pada 5 november",
            "berapa kas masuk pada tgl 5 november",
            "semua",
        )
        kas_masuk = replies[2]
        self.assertIn("- Penjualan (kas masuk) Rp", kas_masuk)
        self.assertNotIn("Kas keluar", kas_masuk)

        for full in (replies[3], replies[5]):
            self.assertIn("Kas harian Kuliner", full)
            self.assertIn("5 November 2026", full)
            self.assertIn("- Saldo awal Rp", full)
            self.assertIn("- Penjualan (kas masuk) Rp", full)
            self.assertIn("- Kas keluar Rp", full)
            self.assertIn("- *Saldo akhir Rp", full)

    def test_all_business_outputs_use_bullet_points(self):
        weekly_short = talk("mingguan kuliner 23 nov sampai 29 nov 2026", "tdk")[-1]
        self.assertIn("- Saldo awal Rp", weekly_short)
        self.assertIn("- *Saldo akhir Rp", weekly_short)

        weekly_long = talk("mingguan kuliner oktober", "tdk")[-1]
        self.assertIn("- 28 Sep sampai 4 Okt:", weekly_long)
        self.assertIn("- Saldo awal periode Rp", weekly_long)
        self.assertIn("- *Saldo akhir periode Rp", weekly_long)

        tagihan = talk("tagihan kuliner", "tdk")[-1]
        self.assertIn("- Jatuh tempo kurang dari 7 hari Rp", tagihan)
        self.assertIn("- Lewat tempo kurang dari 7 hari Rp", tagihan)
        self.assertIn("- Nota lama lewat 21 hari Rp", tagihan)

        pembelian = talk("pembelian bahan baku kuliner", "tdk")[-1]
        self.assertIn("- Sudah lunas Rp", pembelian)
        self.assertIn("- Masih terbuka Rp", pembelian)

        bulanan = talk("bulanan kuliner november", "tdk")[-1]
        self.assertIn("- Pendapatan Rp 912.500.000", bulanan)
        self.assertIn("- *Laba bersih Rp 82.400.000*", bulanan)
        self.assertIn("- Total aset saat penutupan Rp", bulanan)
        self.assertIn("- Kas bersih dari operasi Rp", bulanan)
        self.assertIn("- Estimasi PPh badan Rp", bulanan)

    def test_quarterly_and_annual_reports_use_bullet_points(self):
        catalog = index_sources(json.loads((FIXTURES / "sources.json").read_text(encoding="utf-8")))
        for cadence, topic, period in (("quarterly", "triwulanan", "2026-09"), ("annual", "tahunan", "2025-12")):
            with self.subTest(cadence=cadence):
                text = answer(
                    Query("demo", "alpha", cadence, period, topic, entity_name="Unit Alfa"),
                    catalog=catalog,
                    board_delivery_enabled=True,
                )
                self.assertIn("- Pendapatan Rp", text)
                self.assertIn("- *Laba bersih Rp", text)
                self.assertIn("- Total aset saat penutupan", text)
                self.assertIn("- Kas bersih dari operasi", text)
                self.assertIn("- Estimasi PPh badan", text)


if __name__ == "__main__":
    unittest.main()
