"""Penerbitan dan pemeriksaan ulang sheet melalui API Google Sheets v4."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import sys
from tempfile import NamedTemporaryFile
from urllib.parse import urlencode
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from engine.reporting_release import finish_reporting, prepare_reporting, verify_reporting


class SheetsClient:
    def __init__(self, access_token):
        self.access_token = access_token

    def request(self, url, body=None):
        request = Request(url, data=json.dumps(body).encode() if body is not None else None,
                          headers={"Authorization": f"Bearer {self.access_token}", "Content-Type": "application/json"})
        with urlopen(request, timeout=120) as response:
            return json.load(response)

    def read(self, spreadsheet, ranges=()):
        fields = ("spreadsheetId,sheets(properties(sheetId,title,hidden),charts(chartId),"
                  "data(startRow,startColumn,rowData(values(userEnteredValue,effectiveValue))))")
        query = urlencode({"fields": fields, "ranges": ranges}, doseq=True)
        return self.request(f"https://sheets.googleapis.com/v4/spreadsheets/{spreadsheet}?{query}")

    def batch(self, spreadsheet, requests):
        return self.request(f"https://sheets.googleapis.com/v4/spreadsheets/{spreadsheet}:batchUpdate",
                            {"requests": requests})


def audit_readback(label, spreadsheet_id, path, expected_tabs):
    """Diagnosis ekspor teks lama. Ekspor ini tidak menyertakan metadata dan hasil evaluasi per sel."""
    raw = Path(path).read_bytes()
    text = raw.decode("utf-16") if raw.startswith((b"\xff\xfe", b"\xfe\xff")) else raw.decode("utf-8-sig")
    seen = {line[4:-4] for line in text.splitlines() if line.startswith("--- ") and line.endswith(" ---")}
    return {"label": label, "spreadsheet_id": spreadsheet_id, "missing_tabs": sorted(set(expected_tabs) - seen),
            "status": "UNVERIFIED"}


def write_receipt(path, result):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as handle:
        json.dump(result, handle, ensure_ascii=False, indent=2)
        temporary = Path(handle.name)
    try:
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--action", choices=("prepare", "finish", "verify"), required=True)
    parser.add_argument("--plan", type=Path, required=True, help="JSON dari builder Reporting unit atau grup")
    parser.add_argument("--reporting-id", required=True)
    parser.add_argument("--receipt", type=Path, required=True, help="Satu berkas per workbook dan periode")
    args = parser.parse_args()
    if args.plan.resolve() == args.receipt.resolve():
        parser.error("Lokasi bukti harus berbeda dari lokasi rencana")
    actions = {"prepare": prepare_reporting, "finish": finish_reporting, "verify": verify_reporting}
    write_receipt(args.receipt, {"status": "PENDING", "spreadsheet_id": args.reporting_id})
    try:
        token = os.environ["GOOGLE_OAUTH_ACCESS_TOKEN"]
        plan = json.loads(args.plan.read_text(encoding="utf-8-sig"))
        result = actions[args.action](SheetsClient(token), args.reporting_id, plan)
    except (ValueError, KeyError, OSError) as error:
        write_receipt(args.receipt, {"status": "BLOCKED", "spreadsheet_id": args.reporting_id, "reason": str(error)})
        parser.exit(1, f"Ditahan: {error}\n")
    write_receipt(args.receipt, result)
    print(result["status"])


if __name__ == "__main__":
    main()