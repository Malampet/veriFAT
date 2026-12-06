import unittest

from test_tools_registry import _make_turn
from wa_preview.card_formatters import (
    format_compare_periods_card,
    format_filtered_purchases_card,
    format_open_ap_card,
    format_top_suppliers_card,
)
from wa_preview.replay import EXAMPLES, read_case
from wa_preview.sources import index_sources
from wa_preview.tools_registry import execute_tool
from wa_preview.verifat import _assert_clean_wa_layout


class CardFormattersTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        case = read_case(EXAMPLES / "percakapan.json")
        cls.catalog = index_sources(case["sources"])

    def test_filtered_purchases_detail_uses_numbered_invoice_blocks_and_top_total(self):
        res = execute_tool(
            "get_credit_purchases",
            {
                "entity_id": "bu_02_retail",
                "start_date": "2026-12-01",
                "end_date": "2026-12-31",
                "status_filter": "open",
                "detail": True,
            },
            turn=_make_turn(),
            catalog=self.catalog,
        )
        card = format_filtered_purchases_card(res, unit="Ritel")
        _assert_clean_wa_layout(card, "pembelian rincian")
        self.assertIn("Pembelian tempo Ritel (Rincian)\n1 sampai 31 Desember 2026", card)
        self.assertIn("*Total belum dibayar Rp 95.800.000 (3 faktur)*", card)
        self.assertNotIn("- *Total", card)
        self.assertIn("1. PO-RTL-202612-", card)
        self.assertIn("- Bahan:", card)
        self.assertIn("- Nominal Rp", card)
        self.assertIn("- Tanggal beli", card)
        self.assertIn("- Jatuh tempo", card)
        self.assertIn("sisa ", card)
        # Total muncul sebelum daftar bernomor 1.
        self.assertLess(card.index("*Total belum dibayar"), card.index("1. PO-RTL-202612-"))

    def test_open_ap_detail_and_summary_match_business_chat_standard(self):
        res = execute_tool(
            "get_open_ap",
            {"entity_id": "bu_02_retail", "mode": "all", "detail": True},
            turn=_make_turn(),
            catalog=self.catalog,
        )
        card = format_open_ap_card(res, unit="Ritel")
        _assert_clean_wa_layout(card, "tagihan rincian")
        self.assertIn("Tagihan tempo Ritel (Rincian)\nPer 6 Desember 2026", card)
        self.assertIn("*Total tagihan terbuka Rp", card)
        self.assertNotIn("- *Total", card)
        self.assertIn("1. PO-RTL-", card)
        self.assertIn("- Bahan:", card)
        self.assertIn("- Nominal Rp", card)
        self.assertIn("- Jatuh tempo", card)

    def test_top_suppliers_uses_indonesian_date_top_total_and_numbered_blocks(self):
        res = execute_tool(
            "get_top_suppliers_ap",
            {"entity_id": "bu_02_retail", "status": "open", "limit": 3},
            turn=_make_turn(),
            catalog=self.catalog,
        )
        card = format_top_suppliers_card(res, unit="Ritel")
        _assert_clean_wa_layout(card, "peringkat pemasok")
        self.assertIn("Peringkat pemasok tagihan terbuka Ritel\nPer 6 Desember 2026", card)
        self.assertIn("*Total kategori Rp", card)
        self.assertNotIn("- *Total", card)
        self.assertNotIn("- 1.", card)
        self.assertIn("1. ", card)
        self.assertIn("- Nominal Rp", card)
        self.assertIn("- Jumlah ", card)

    def test_compare_periods_uses_indonesian_dates_and_penjualan_label(self):
        res = execute_tool(
            "compare_periods",
            {
                "entity_id": "bu_02_retail",
                "metric": "cash",
                "period_a": "2026-12-01",
                "period_b": "2026-12-02",
            },
            turn=_make_turn(),
            catalog=self.catalog,
        )
        card = format_compare_periods_card(res, unit="Ritel")
        _assert_clean_wa_layout(card, "komparasi")
        self.assertIn("Perbandingan Kas Ritel\n1 Desember 2026 vs 2 Desember 2026", card)
        self.assertIn("- Penjualan (kas masuk): Rp 52.000.000 -> Rp 44.000.000 (turun Rp 8.000.000 / -15,4%)", card)
        self.assertIn("Sumber: transaksi harian dummy", card)


if __name__ == "__main__":
    unittest.main()
