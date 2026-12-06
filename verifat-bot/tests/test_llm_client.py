import json
import sqlite3
import unittest
from datetime import date

try:
    import httpx
except ImportError:  # pragma: no cover
    httpx = None


@unittest.skipIf(httpx is None, "httpx diperlukan untuk pengujian klien LLM.")
class LLMClientTests(unittest.TestCase):
    def test_gemini_provider_parses_function_call_and_uses_header_auth(self):
        from wa_preview.llm.client import LLMClient, LLMConfig
        from wa_preview.tools_registry import TOOL_SCHEMAS

        captured = {}

        def handler(request: httpx.Request) -> httpx.Response:
            captured["url"] = str(request.url)
            captured["api_key_header"] = request.headers.get("x-goog-api-key")
            captured["body"] = json.loads(request.content.decode("utf-8"))
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {
                                        "functionCall": {
                                            "name": "get_monthly_report",
                                            "args": {"entity_id": "bu_01_fnb", "period_id": "2026-11"},
                                        }
                                    }
                                ]
                            }
                        }
                    ]
                },
            )

        cfg = LLMConfig(
            enabled=True,
            provider="gemini",
            model="gemini-2.5-flash",
            api_key="test-secret-key",
            timeout_sec=8.0,
            max_daily_calls=10,
        )
        client = LLMClient(cfg, http_client=httpx.Client(transport=httpx.MockTransport(handler)))
        resp = client.complete(
            system_prompt="Anda router alat keuangan.",
            user_prompt="kuliner bulan kemarin untung berapa?",
            tools=TOOL_SCHEMAS,
            today=date(2026, 12, 6),
        )
        self.assertEqual(captured["api_key_header"], "test-secret-key")
        self.assertNotIn("test-secret-key", captured["url"])
        self.assertEqual(len(resp.tool_calls), 1)
        self.assertEqual(resp.tool_calls[0].name, "get_monthly_report")
        self.assertEqual(resp.tool_calls[0].args, {"entity_id": "bu_01_fnb", "period_id": "2026-11"})

    def test_openai_compat_provider_parses_tool_call_and_text(self):
        from wa_preview.llm.client import LLMClient, LLMConfig
        from wa_preview.tools_registry import TOOL_SCHEMAS

        def handler(request: httpx.Request) -> httpx.Response:
            self.assertTrue(str(request.url).endswith("/chat/completions"))
            return httpx.Response(
                200,
                json={
                    "choices": [
                        {
                            "message": {
                                "content": "",
                                "tool_calls": [
                                    {
                                        "id": "call_1",
                                        "type": "function",
                                        "function": {
                                            "name": "get_open_ap",
                                            "arguments": json.dumps({"entity_id": "bu_02_retail", "mode": "overdue"}),
                                        },
                                    }
                                ],
                            }
                        }
                    ]
                },
            )

        cfg = LLMConfig(
            enabled=True,
            provider="openai_compat",
            model="qwen2.5:7b",
            base_url="http://127.0.0.1:11434/v1",
            api_key="",
        )
        client = LLMClient(cfg, http_client=httpx.Client(transport=httpx.MockTransport(handler)))
        resp = client.complete(
            system_prompt="Router",
            user_prompt="ada utang ritel telat?",
            tools=TOOL_SCHEMAS,
            today=date(2026, 12, 6),
        )
        self.assertEqual(len(resp.tool_calls), 1)
        self.assertEqual(resp.tool_calls[0].name, "get_open_ap")
        self.assertEqual(resp.tool_calls[0].args["mode"], "overdue")

    def test_handles_timeout_429_500_and_malformed_json_gracefully(self):
        from wa_preview.llm.client import LLMClient, LLMConfig, LLMError

        for exc_or_resp in (
            httpx.ReadTimeout("timeout"),
            httpx.Response(429, json={"error": "rate limit"}),
            httpx.Response(500, text="internal error"),
            httpx.Response(200, text="{broken json"),
        ):
            def handler(request: httpx.Request, outcome=exc_or_resp) -> httpx.Response:
                if isinstance(outcome, Exception):
                    raise outcome
                return outcome

            cfg = LLMConfig(enabled=True, provider="gemini", model="gemini-2.5-flash", api_key="k")
            client = LLMClient(cfg, http_client=httpx.Client(transport=httpx.MockTransport(handler)))
            with self.assertRaises(LLMError):
                client.complete(system_prompt="s", user_prompt="u", today=date(2026, 12, 6))

    def test_daily_quota_blocks_excess_calls_before_http_request(self):
        from wa_preview.llm.client import DailyQuotaStore, LLMClient, LLMConfig, QuotaExceededError

        calls = 0

        def handler(request: httpx.Request) -> httpx.Response:
            nonlocal calls
            calls += 1
            return httpx.Response(
                200,
                json={"candidates": [{"content": {"parts": [{"text": "ok"}]}}]},
            )

        db = sqlite3.connect(":memory:")
        quota = DailyQuotaStore(db)
        cfg = LLMConfig(enabled=True, provider="gemini", model="gemini-2.5-flash", api_key="k", max_daily_calls=2)
        client = LLMClient(cfg, http_client=httpx.Client(transport=httpx.MockTransport(handler)), quota=quota)

        client.complete(system_prompt="s", user_prompt="1", today=date(2026, 12, 6))
        client.complete(system_prompt="s", user_prompt="2", today=date(2026, 12, 6))
        with self.assertRaises(QuotaExceededError):
            client.complete(system_prompt="s", user_prompt="3", today=date(2026, 12, 6))
        self.assertEqual(calls, 2)

    def test_default_model_and_config_error_404_does_not_burn_quota(self):
        from wa_preview.llm.client import DailyQuotaStore, LLMClient, LLMConfig, LLMError

        self.assertEqual(LLMConfig().model, "gemini-3.5-flash-lite")

        def handler(request: httpx.Request) -> httpx.Response:
            return httpx.Response(404, json={"error": {"code": 404, "message": "not found"}})

        db = sqlite3.connect(":memory:")
        quota = DailyQuotaStore(db)
        cfg = LLMConfig(enabled=True, provider="gemini", api_key="k", max_daily_calls=1)
        client = LLMClient(cfg, http_client=httpx.Client(transport=httpx.MockTransport(handler)), quota=quota)
        with self.assertRaises(LLMError):
            client.complete(system_prompt="s", user_prompt="u", today=date(2026, 12, 6))
        row = db.execute("SELECT calls FROM llm_usage WHERE day='2026-12-06'").fetchone()
        self.assertIsNone(row)


if __name__ == "__main__":
    unittest.main()
