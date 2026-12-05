"""Read-only imports from the adjacent veriFAT project."""
import sys
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
if not (PROJECT / "engine" / "whatsapp_outbound.py").is_file():
    raise ImportError("Letakkan folder bot di dalam proyek veriFAT.")
sys.path.insert(0, str(PROJECT))
from engine.pii_guard import find_pii_violations
from engine.whatsapp_outbound import MONTH_NAMES_ID
from engine.whatsapp_outbound import _assert_clean_wa_layout, _format_idr as _engine_idr, format_daily_digest, format_weekly_finance_digest
from engine.reporting_release import numeric, require_delivery_receipt


def _format_idr(value, signed=False):
    return _engine_idr(value, signed=signed).replace("Rp", "Rp ", 1)
