"""Tanggal yang diketik operator dan periode kanonis pada sesi lokal."""
import re
from calendar import monthrange
from datetime import date, timedelta
from .verifat import MONTH_NAMES_ID


MONTHS = {alias: number for number, names in enumerate((
    "januari jan", "februari feb", "maret mar", "april apr", "mei", "juni jun",
    "juli jul", "agustus agu ags agt", "september sep sept", "oktober okt",
    "november nov", "desember des"), 1) for alias in names.split()}

YEAR = r"(?:\d{4}|\d{2})"
DATE_TOKEN = (rf"(?:\d{{4}}-\d{{2}}-\d{{2}}|\d{{1,2}}-\d{{1,2}}-{YEAR}|\d{{1,2}}/\d{{1,2}}(?:/{YEAR})?|"
              rf"\d{{1,2}}(?:\s+(?:{'|'.join(MONTHS)})(?:\s+{YEAR})?)?)")
DATE_PREFIX = r"(?:(?:tanggal|tgl\.?)\s+)?"
INTERVAL = re.compile(rf"({DATE_TOKEN})\s*(?:sampai(?: dengan)?|hingga|s[./]?d\.?|\.\.|[-–—])\s*{DATE_PREFIX}({DATE_TOKEN})")


class DateHint(ValueError):
    """Pesan kalender yang aman ditampilkan ke pengguna."""


def long_date(value):
    d = date.fromisoformat(value)
    return f"{d.day} {MONTH_NAMES_ID[d.month]} {d.year:04d}"


def compact_period(first: date, last: date) -> str:
    end = long_date(last.isoformat())
    if first == last:
        return end
    start = long_date(first.isoformat())
    if first.year == last.year:
        start = str(first.day) if first.month == last.month else start.rsplit(" ", 1)[0]
    return f"{start} sampai {end}"


def display_period(period):
    if re.fullmatch(r"\d{4}-\d{2}", period):
        return long_date(period + "-01").split(" ", 1)[1]
    return " sampai ".join(long_date(day) for day in period.split(" sampai "))


def calendar_day(year, month, day):
    if 1 <= month <= 12 and 1 <= year <= 9999:
        last = monthrange(year, month)[1]
        if day > last:
            raise DateHint(f"{MONTH_NAMES_ID[month]} {year} hanya sampai tanggal {last}.")
    return date(year, month, day)


def date_parts(value):
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        d = date.fromisoformat(value)
        return d.day, d.month, d.year
    parts = re.split(r"[\s/-]+", value)
    day = int(parts[0])
    month = None
    if len(parts) >= 2:
        month = int(parts[1]) if parts[1].isdigit() else MONTHS[parts[1]]
    year = None
    if len(parts) == 3:
        year = int(parts[2]) + (2000 if len(parts[2]) == 2 else 0)
    return day, month, year


def range_label(start, end):
    return start.isoformat() if start == end else f"{start.isoformat()} sampai {end.isoformat()}"


def relative_week_ends(value, today):
    term = r"(ini|lalu|kemarin)"
    match = re.fullmatch(rf"(?:pekan|minggu) {term}(?:\s*,?\s+(?:dan|sama|serta) (?:(?:pekan|minggu) )?{term})?", value)
    if not match:
        return ()
    sunday = today + timedelta(days=6 - today.weekday())
    return tuple(dict.fromkeys(sunday if part == "ini" else sunday - timedelta(days=7)
                               for part in match.groups() if part))


def date_value(value):
    return re.sub(r"^(?:periode\s+)?(?:(?:dari|pada|untuk)\s+)?" + DATE_PREFIX, "", value)


def report_period(topic, value, today):
    value = date_value(value)
    offsets = {"hari ini": 0, "ini": 0, "kemarin": 1, "kemarin dulu": 2, "dua hari lalu": 2, "2 hari lalu": 2}
    if topic == "harian" and value in offsets:
        return (today - timedelta(days=offsets[value])).isoformat()
    if topic == "mingguan":
        weeks = relative_week_ends("pekan " + value if value in ("ini", "lalu") else value, today)
        if weeks:
            return range_label(min(weeks) - timedelta(days=6), max(weeks))
    if re.fullmatch(DATE_TOKEN, value):
        day, month, year = date_parts(value)
        end = calendar_day(year if year is not None else today.year, month if month is not None else today.month, day)
        return range_label(end - timedelta(days=6), end) if topic == "mingguan" else end.isoformat()
    if topic == "mingguan" and re.fullmatch(r"\d{1,2}-\d{1,2}", value):
        raise DateHint("Sebutkan tahun untuk tanggal penutupan atau tulis rentang dengan kata sampai.")
    match = INTERVAL.fullmatch(value)
    if not match:
        raise ValueError("Tanggal belum dikenali.")
    if topic == "harian":
        raise DateHint("Pilih satu tanggal untuk laporan harian.")
    day1, month1, year1 = date_parts(match[1])
    day2, month2, year2 = date_parts(match[2])
    month1 = month1 if month1 is not None else month2
    month2 = month2 if month2 is not None else month1
    if month1 is None or month2 is None:
        month1 = month2 = today.month
    if year1 is None:
        year1 = year2 - (month1 > month2) if year2 is not None else today.year
    if year2 is None:
        year2 = year1 + (month1 > month2)
    start, end = date(year1, month1, day1), date(year2, month2, day2)
    if start > end:
        raise ValueError("Tanggal awal sesudah tanggal akhir.")
    return range_label(start, end)


def bounds(period):
    start, separator, end = period.partition(" sampai ")
    first = date.fromisoformat(start)
    last = date.fromisoformat(end) if separator else first
    if last < first:
        raise ValueError("Rentang tidak berurutan.")
    return first, last
