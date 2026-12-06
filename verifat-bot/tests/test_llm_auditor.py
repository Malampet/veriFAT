import unittest


SAMPLE_TOOL_RESULT = {
    "tool": "compare_periods",
    "found": True,
    "entity_id": "bu_01_fnb",
    "entity_name": "Unit 01 Kuliner dan Restoran",
    "metric": "monthly",
    "period_a": "2026-10",
    "period_b": "2026-11",
    "deltas": {
        "revenue": {
            "period_a": "100000000.00",
            "period_b": "115000000.00",
            "delta": "15000000.00",
            "pct_change": "15.0",
        }
    },
    "allowed_numbers": [
        "+Rp 15.000.000",
        "15%",
        "15,0%",
        "15.0%",
        "Rp 100.000.000",
        "Rp 115.000.000",
        "Rp 15.000.000",
    ],
}


class LLMAuditorTests(unittest.TestCase):
    def test_valid_bulleted_narrative_passes_audit(self):
        from wa_preview.llm.auditor import audit_llm_reply

        text = (
            "Perbandingan pendapatan Kuliner\n"
            "- Oktober 2026: Rp 100.000.000\n"
            "- November 2026: Rp 115.000.000\n"
            "- Kenaikan +Rp 15.000.000 (15%)"
        )
        ok, issues = audit_llm_reply(text, tool_results=[SAMPLE_TOOL_RESULT])
        self.assertTrue(ok, issues)
        self.assertEqual(issues, [])

    def test_hallucinated_rupiah_amount_is_rejected(self):
        from wa_preview.llm.auditor import audit_llm_reply

        bad = (
            "Perbandingan pendapatan Kuliner\n"
            "- Oktober 2026: Rp 100.000.000\n"
            "- November 2026: Rp 120.000.000"
        )
        ok, issues = audit_llm_reply(bad, tool_results=[SAMPLE_TOOL_RESULT])
        self.assertFalse(ok)
        self.assertTrue(any("120.000.000" in item for item in issues))

    def test_hallucinated_percentage_is_rejected(self):
        from wa_preview.llm.auditor import audit_llm_reply

        bad = "- Pendapatan naik 22,5% dari Rp 100.000.000 menjadi Rp 115.000.000."
        ok, issues = audit_llm_reply(bad, tool_results=[SAMPLE_TOOL_RESULT])
        self.assertFalse(ok)
        self.assertTrue(any("22,5%" in item or "22.5%" in item for item in issues))

    def test_em_dash_pipe_table_and_pii_are_rejected(self):
        from wa_preview.llm.auditor import audit_llm_reply

        for bad in (
            "- Pendapatan Rp 100.000.000 — naik Rp 15.000.000",
            "Bulan | Pendapatan\nOkt | Rp 100.000.000",
            "- Hubungi admin@contoh.com untuk detail Rp 100.000.000",
        ):
            ok, issues = audit_llm_reply(bad, tool_results=[SAMPLE_TOOL_RESULT])
            self.assertFalse(ok, f"Seharusnya ditolak: {bad}")
            self.assertGreater(len(issues), 0)


if __name__ == "__main__":
    unittest.main()
