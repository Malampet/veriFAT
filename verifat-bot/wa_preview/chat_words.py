"""Padanan kata untuk menu teks. Nama unit hanya dicocokkan dengan daftar akses sesi."""
import re
from functools import lru_cache

UNIT_NAMES = {
    "bu_01_fnb": ("kuliner", "restoran"),
    "bu_02_retail": ("ritel", "retail"),
    "bu_03_services": ("jasa", "konsultasi"),
}


ALIASES = {
    "lap": "laporan", "lapor": "laporan", "lprn": "laporan", "hrn": "harian", "hr": "hari",
    "mgg": "minggu", "ming": "minggu", "mg": "minggu", "mggn": "mingguan", "bln": "bulan", "thn": "tahun",
    "tw": "triwulan", "q": "triwulan", "kmrn": "kemarin", "kmren": "kemarin",
    "skrg": "hari ini", "skrng": "hari ini", "ptgs": "petugas", "btl": "batal",
    "rnci": "rincian", "rinci": "rincian", "detail": "rincian", "kmbli": "kembali",
    "kss": "kas", "ksa": "kas", "ks": "kas", "kass": "kas", "tghn": "tagihan",
    "mn": "menu", "blnn": "bulanan", "thnn": "tahunan", "gnti": "ganti",
    "liat": "lihat", "melihat": "lihat", "daily": "harian", "weekly": "mingguan",
    "masuknya": "masuk", "keluarnya": "keluar", "rincinya": "rincian", "rinciannya": "rincian",
}
WORDS = set("""
laporan kas tagihan harian hari mingguan minggu pekan bulanan bulan triwulan triwulanan
tahunan tahun rincian menu batal bantuan kembali petugas ganti periode ubah kemarin
lihat cek ini lalu unit saldo kenapa mengapa halo hai dari tanggal tgl sampai hingga dengan belanja pada untuk dulu
masuk keluar pembelian beli bahan baku tempo faktur utang usaha lewat jatuh sekarang
oktober okt november nov desember des alur arus cashflow semua semuanya lengkap ringkasan berapa
""".split())
AFFIRMATIVE = set("ya y iya iy iyaa iyah ia yup yap yes setuju ok oke boleh silakan silahkan mau".split())
NEGATIVE = set("tidak t n no tdk tida enggak engga nggak ngga nggk gak ga g gk nda ndak tak".split())
READ_AGREEMENTS = {"blh", "bolh", "bole", "bolhe", "bleh", "saya mau", "aku mau", "sip", "siap", "gas", "k"}
SHOW = r"(?:(?:ya|iya|boleh|silakan) )?(?:(?:saya|aku|tolong|coba) )?(?:lihat|liat|tampilkan|tunjukkan|lanjut|lanjutkan)"
AGREE = r"(?:(?:ya|iya|ok|oke) )?boleh(?: juga| banget)?"


def distance(left, right):
    """Edit minimum, termasuk pertukaran dua huruf bersebelahan."""
    previous = list(range(len(right) + 1))
    older = None
    for i, char in enumerate(left, 1):
        row = [i]
        for j, other in enumerate(right, 1):
            cost = min(previous[j] + 1, row[j-1] + 1, previous[j-1] + (char != other))
            if i > 1 and j > 1 and char == right[j-2] and left[i-2] == other:
                cost = min(cost, older[j-2] + 1)
            row.append(cost)
        older, previous = previous, row
    return previous[-1]


def nearest(word, options):
    if len(word) < 3 or len(word) > 60:
        return set()
    limit = 2 if len(word) >= 8 else 1
    best = limit + 1
    choices = set()
    for option in options:
        if len(option) < 4 or abs(len(word) - len(option)) > limit:
            continue
        score = distance(word, option)
        if score < best:
            choices, best = {option}, score
        elif score == best and score <= limit:
            choices.add(option)
    return choices


@lru_cache(maxsize=512)
def command_word(word):
    if word in ALIASES:
        return ALIASES[word]
    if word in WORDS or word in ("ada", "data"):
        return word
    choices = nearest(word, WORDS)
    return choices.pop() if len(choices) == 1 else word


def command(text):
    # Pertahankan tanggal dan segala teks sesudah angka pertama secara harfiah.
    text = re.sub(r"^(?:(?:tolong|minta|boleh|(?:saya |aku )?(?:mau|ingin|pengen))[ ,]+)+", "", text)
    numeric = re.search(r"\d", text)
    head = text[:numeric.start()] if numeric else text
    tail = text[numeric.start():] if numeric else ""
    return re.sub(r"\b[a-z]+\b", lambda m: command_word(m[0]), head) + tail


def confirmation(text, *, reading=False):
    text = " ".join(text.replace(",", " ").split())
    text = re.sub(r"(?: (?:dong|deh|dulu|aja|saja|ya|makasih|terima kasih|tolong))+$", "", text)
    text = re.sub(r"(a|k)\1+$", r"\1", text)
    text = re.sub(r"\bbo+le+h+\b", "boleh", text)
    head, _, tail = re.sub(r"^(?:saya|aku) ", "", text).partition(" ")
    if head in NEGATIVE and tail in ("", "usah", "perlu", "boleh", "mau"):
        return "tidak"
    if text in ("jangan", "belum", "nanti", "boleh nanti", "boleh tapi nanti", "lain kali", "cukup"):
        return "tidak"
    if text in AFFIRMATIVE or re.fullmatch(AGREE, text):
        return "ya"
    if reading and (text in READ_AGREEMENTS or re.fullmatch(SHOW, text)):
        return "ya"
    choices = nearest(text, ("tidak", "konfirmasi"))
    return choices.pop() if len(choices) == 1 else text


def date_request(word, topic):
    word = word.removeprefix("data ")
    word = re.sub(r"\b(?:brp|yg|ready)\b", lambda m: {"brp":"berapa", "yg":"yang", "ready":"tersedia"}[m[0]], word)
    date_query = (r"(?:(?:ada|tersedia) )?(?:(?:untuk|di) )?(?:tanggal|tgl\.?)(?: (?:berapa|apa|mana))?"
                  r"(?: (?:saja|aja))?(?: (?:yang )?(?:ada|tersedia))?")
    if re.fullmatch(date_query, word) and topic in ("kas", "harian", "mingguan"):
        return "kas"
    suffix = re.fullmatch(rf"((?:(?:cek|lihat) )?(?:saldo )?(?:kas|harian)(?: [a-z]+)?) {date_query}", word)
    if suffix:
        return suffix[1]
    prefix = re.fullmatch(rf"(?:(?:daftar|pilihan) tanggal|{date_query}) (?:untuk )?((?:kas|harian)(?: [a-z]+)?)", word)
    return prefix[1] if prefix else None


def explanation_request(word):
    if re.fullmatch(r"(?:apa (?:itu |arti )?arus kas bersih|arus kas bersih (?:itu )?apa)", word):
        return "net_definition"
    movement = r"(?:turun|menurun|naik|meningkat|berubah|berkurang|bertambah|tetap)"
    balance = r"(?:saldo(?: kas)?|kas)(?:nya)?"
    if re.fullmatch(rf"(?:kenapa|mengapa|kok|apa penyebab(?:nya)?)(?: (?:{balance} )?{movement})?(?: ya)?", word):
        return "movement"
    payment = r"(?:(?:uang|kas)(?: yang)? keluar|pembayaran|pengeluaran|uang|kas)(?:nya)?"
    reason = r"(?:untuk apa|buat apa|(?:untuk )?(?:membayar|bayar) apa|(?:dibayar(?:kan)? )?(?:ke|kepada) siapa)"
    if re.fullmatch(
        rf"(?:(?:{payment}(?: itu)? )?{reason}(?: saja)?|{reason} {payment}(?: itu)?"
        rf"|(?:apa )?(?:tujuan|penerima) {payment}(?: itu)?(?: apa| siapa)?)", word
    ):
        return "purpose"
    return ""


def flow_request(word):
    if re.fullmatch(r"(?:berapa )?saldo awal(?:nya)?(?: berapa)?", word):
        return "saldo awal", "kas"
    match = re.fullmatch(
        r"(?:(?:coba )?(?:lihat|cek|tampilkan|tunjukkan|berapa) )?(?:rincian )?"
        r"kas (masuk|keluar)(?: dan (?:kas )?(masuk|keluar))?(?: (.+))?", word)
    if not match:
        return "", word
    direction, second, context = match.groups()
    if second and second != direction:
        direction = "masuk dan kas keluar"
    return direction, "kas " + context if context else "kas"


def unit_choice(text, entities):
    choices = {}
    for i, (key, name) in enumerate(entities.items(), 1):
        if text == str(i):
            return key
        for alias in (key.casefold(), name.casefold(), name.casefold().removeprefix("unit "), *UNIT_NAMES.get(key, ())):
            choices.setdefault(alias, set()).add(key)
    matches = choices.get(text)
    if matches is None and text.isalpha() and len(text) <= 3:
        matches = {unit for alias in choices if alias.startswith(text) for unit in choices[alias]} or None
    if matches is None:
        matches = {unit for match in nearest(text, choices) for unit in choices[match]}
    return next(iter(matches)) if len(matches) == 1 else None


def split_unit(text):
    first, _, rest = text.partition(" ")
    for key, aliases in UNIT_NAMES.items():
        if first in aliases:
            return key, rest
    return None, text


def unclear_unit(text, entities):
    prefix, _, tail = text.partition(" ")
    date_words = {"periode", "dari", "pada", "untuk", "tanggal", "tgl", "hari", "ini",
                  "kemarin", "dua", "pekan", "minggu", "bulan", "lalu", "sekarang",
                  "januari", "jan", "februari", "feb", "maret", "mar", "april", "apr",
                  "mei", "juni", "jun", "juli", "jul", "agustus", "agu", "ags", "agt",
                  "september", "sep", "sept", "oktober", "okt", "november", "nov", "desember", "des"}
    if not prefix.isalpha() or prefix in date_words:
        return "", text
    suggestion = unit_choice(prefix, entities)
    return suggestion or "?", tail
