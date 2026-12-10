"""CLI ringan untuk membangkitkan 4 kandidat temuan teraudit pada satu periode."""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from web.backend.api.deps import (
    WorkspaceContext,
    default_draft,
    read_draft,
    write_draft,
)
from web.backend.db import apply_migrations, get_dsn, transaction
from web.backend.services.auth import Operator
from web.backend.services.financial_reports import calculate
from web.backend.services.findings_analyzer import analyze_findings


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--company", default="induk_group_01")
    parser.add_argument("--entity", required=True)
    parser.add_argument("--cycle", choices=("monthly", "quarterly", "annual"), required=True)
    parser.add_argument("--period", required=True)
    parser.add_argument("--section", default=None)
    parser.add_argument("--root", type=Path, default=Path(os.getenv("VERIFAT_ROOT", str(ROOT))))
    parser.add_argument(
        "--db",
        type=Path,
        default=Path(os.getenv("VERIFAT_DUCKDB_PATH", str(ROOT / "state/analytics/verifat_history.duckdb"))),
    )
    parser.add_argument("--apply-draft", action="store_true", help="Simpan hasil langsung ke workspace_drafts PG.")
    parser.add_argument("--dsn", default=None)
    parser.add_argument("--actor", default="agent_finance_cli")
    args = parser.parse_args(argv)

    report = calculate(args.root, args.db, args.company, args.entity, args.cycle, args.period)
    result = analyze_findings(
        report=report,
        cycle=args.cycle,
        period=args.period,
        entity_id=args.entity,
        section=args.section,
    )

    if args.apply_draft:
        dsn = get_dsn(args.dsn)
        apply_migrations(dsn)
        dummy_op = Operator(
            user_id="cli",
            username=args.actor,
            full_name=args.actor,
            company_id=args.company,
            scopes=(),
        )
        ws = WorkspaceContext(dummy_op, args.company, args.entity, args.cycle, args.period)
        with transaction(dsn) as conn:
            rev, draft, _ = read_draft(conn, ws.key, for_update=True)
            merged = {**default_draft(), **draft}
            merged_findings = dict(merged.get("findings", {}))
            merged_findings.update(result["findings"])
            merged["findings"] = merged_findings
            written = write_draft(conn, ws, rev, merged, args.actor)
        result["saved_revision"] = written["revision"]

    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
