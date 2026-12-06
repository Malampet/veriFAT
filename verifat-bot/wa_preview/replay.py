"""Run a signed conversation fixture or type messages in an offline session."""
import argparse
import hashlib
import hmac
import json
import sqlite3
from contextlib import ExitStack, closing, contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

from .backend import initialize, transact
from .business_examples import business_rows, load_books
from .report_dates import long_date
from .intake import accept_event
from .sources import index_sources


EXAMPLES = Path(__file__).resolve().parents[1] / "examples"
JAKARTA = timezone(timedelta(hours=7))


class LocalBot:
    def __init__(self, case, db):
        self.db = db
        initialize(db)
        self.secret = case["fixture_secret"].encode()
        self.directory = {(p["device_id"], p["chat_id"], p["from"]): p["profile"] for p in case["directory"]}
        self.catalog = index_sources(case["sources"])
        self.today = date.fromisoformat(case["today"]) if "today" in case else None
        self.board = case.get("board_delivery_enabled") is True

    def receive(self, entry):
        turn = accept_event(entry["raw"].encode(), entry["signature"], secret=self.secret, directory=self.directory)
        if turn is None:
            return None
        today = self.today or datetime.fromisoformat(turn.timestamp.replace("Z", "+00:00")).astimezone(JAKARTA).date()
        self.reply_id = turn.event_id
        return transact(self.db, turn, today, self.catalog, self.board)


def run_case(case: dict, *, journal: sqlite3.Connection) -> list[str]:
    bot = LocalBot(case, journal)
    return [reply for entry in case["events"] if (reply := bot.receive(entry)) is not None]


def read_case(path):
    case = json.loads(path.read_text(encoding="utf-8-sig"))
    if case.get("sources") == "demo":
        case["sources"] = json.loads((EXAMPLES / "sources.json").read_text(encoding="utf-8"))
    elif case.get("sources") == "business_demo":
        case["sources"] = business_rows(*load_books())
    return case


BOOKS = {"kas": "percakapan.json", "alpha": "alpha_simulation.json"}
TOUR = {
    "kas": ("Kas Ritel ada tanggal berapa?", "tdk", "6 Desember", "Kenapa saldo turun?",
            "Untuk apa pembayarannya?"),
    "alpha": ("Kalau harga naik 5%?", "tdk", "Kalau volumenya juga turun 5%?"),
}


@contextmanager
def open_session(case, webhook):
    if webhook:
        from .webhook_preview import open_preview
        with open_preview(case) as bot:
            yield bot
    else:
        with closing(sqlite3.connect(":memory:")) as db:
            yield LocalBot(case, db)


def message(case, text, reply_to=None):
    actor = case["directory"][0]
    payload = {"id": uuid4().hex, "chat_id": actor["chat_id"], "from": actor["from"], "is_from_me": False,
               "timestamp": case["today"] + "T09:00:00+07:00", "body": text}
    if reply_to:
        payload["replied_to_id"] = reply_to
    raw = json.dumps({"event": "message", "device_id": actor["device_id"], "payload": payload}, ensure_ascii=False)
    signature = "sha256=" + hmac.new(case["fixture_secret"].encode(), raw.encode(), hashlib.sha256).hexdigest()
    return {"raw": raw, "signature": signature}


def welcome(book, case):
    title = "Kas Kuliner, Ritel, dan Jasa" if book == "kas" else "Simulasi laba bersih Alpha, triwulan I 2026"
    print(f"\n{title}\nTanggal percakapan {long_date(case['today'])} (Jakarta).")
    print(f'Coba "{TOUR[book][0]}"')
    if book == "kas":
        print('Ketik "demo alpha" untuk mencoba simulasi harga dan volume.')
    else:
        print('Ketik "demo kas" untuk membuka kas tiga unit.')


def chat(book, webhook):
    print('Ketik "menu" untuk melihat pilihan, "balas 2 boleh" untuk mengutip jawaban nomor 2, atau "keluar".')
    refs = {}
    with ExitStack() as stack:
        def start(selected):
            stack.close()
            case = read_case(EXAMPLES / BOOKS[selected])
            bot = stack.enter_context(open_session(case, webhook))
            welcome(selected, case)
            return case, bot

        case, bot = start(book)
        while True:
            try:
                text = input("\nAnda> ").strip()
            except (EOFError, KeyboardInterrupt):
                break
            word = " ".join(text.lower().split())
            if word == "keluar":
                break
            if not word:
                continue
            if word in ("demo alpha", "demo kas"):
                case, bot = start(word.split()[1])
                continue
            quote = None
            parts = text.split(maxsplit=2)
            if parts[0].lower() == "balas" and len(parts) >= 2 and parts[1].isdigit():
                quote = refs.get(parts[1])
                if not quote or len(parts) != 3:
                    print('Pilih nomor balasan yang sudah tampil, lalu tulis pesannya. Contoh "balas 1 tdk".')
                    continue
                text = parts[2]
            reply = bot.receive(message(case, text, quote))
            if reply:
                number = str(len(refs) + 1)
                refs[number] = bot.reply_id
                print(f"\nBot ({number})> {reply}")
            else:
                print("\nPesan belum dapat dibaca. Coba teks yang lebih pendek.")
    print("\nSesi lokal selesai.")


def tour(webhook):
    for name, questions in TOUR.items():
        case = read_case(EXAMPLES / BOOKS[name])
        print(f"\nBuku uji {name.title()}")
        with open_session(case, webhook) as bot:
            for text in questions:
                print(f"\nAnda> {text}")
                print(f"Bot> {bot.receive(message(case, text))}")


def main():
    parser = argparse.ArgumentParser(description="Simulator percakapan veriFAT di terminal.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--chat", action="store_true", help="ketik pesan sendiri (bawaan)")
    mode.add_argument("--demo", action="store_true", help="putar ulang kasus contoh")
    mode.add_argument("--tur", action="store_true", help="tampilkan percakapan kas dan simulasi Alpha")
    mode.add_argument("--case", type=Path, help="putar ulang berkas uji JSON")
    parser.add_argument("--alpha", action="store_true", help="mulai dengan buku simulasi Alpha")
    parser.add_argument("--webhook", action="store_true", help="gunakan endpoint dan pengirim GoWA tiruan")
    args = parser.parse_args()
    book = "alpha" if args.alpha else "kas"
    channel = "Webhook GoWA tiruan" if args.webhook else "Terminal"
    print(f"veriFAT Bot Lokal ({channel}). Data uji sintetis.")
    try:
        if args.tur:
            tour(args.webhook)
        elif args.demo or args.case:
            case = read_case(args.case or EXAMPLES / BOOKS[book])
            with open_session(case, args.webhook) as bot:
                for i, entry in enumerate(case["events"], 1):
                    if reply := bot.receive(entry):
                        print(f"\nBot ({i})> {reply}")
        else:
            chat(book, args.webhook)
    except ImportError:
        parser.exit(2, "Modul belum tersedia. Gunakan lingkungan Python veriFAT Web.\n")
    except (KeyError, ValueError, OSError, TypeError, sqlite3.Error) as error:
        parser.exit(2, f"Sesi uji terhenti ({type(error).__name__}).\n")


if __name__ == "__main__":
    main()
