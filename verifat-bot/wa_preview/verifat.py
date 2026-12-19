"""Read-only imports from the adjacent veriFAT project."""
import sys
from decimal import Decimal, InvalidOperation
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
if not (PROJECT / "engine" / "whatsapp_outbound.py").is_file():
    raise ImportError("Letakkan folder bot di dalam proyek veriFAT.")
sys.path.insert(0, str(PROJECT))
from engine.pii_guard import find_pii_violations  # noqa: F401
from engine.whatsapp_outbound import (  # noqa: F401
    MONTH_NAMES_ID,
    _assert_clean_wa_layout,
    _format_idr as _engine_idr,
    format_daily_digest,
    format_weekly_finance_digest,
    require_publication_receipt,
)


def numeric(value):
    if value is None or isinstance(value, bool):
        return None
    try:
        dec = Decimal(str(value).strip())
    except (InvalidOperation, ValueError):
        return None
    return dec if dec.is_finite() else None


def require_delivery_receipt(
    receipt,
    *,
    company_id,
    entity_id,
    period_id,
    cadence,
    spreadsheet_id="",
    publication_id="",
):
    return require_publication_receipt(
        receipt,
        company_id=company_id,
        entity_id=entity_id,
        period_id=period_id,
        cadence=cadence,
        publication_id=publication_id or spreadsheet_id,
    )


def _format_idr(value, signed=False):
    return _engine_idr(value, signed=signed).replace("Rp", "Rp ", 1)
