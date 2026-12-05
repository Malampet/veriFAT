# Percakapan tiga unit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Buka contoh kas tiga unit lewat satu tanggal dan jawaban lanjutan dalam bahasa Indonesia.

**Architecture:** Ekspor cuplikan dari DuckDB baca saja. Susun saldo dari transaksi uji pada saat demo dimuat. Ikat tawaran berikut ke konteks sesi di jurnal lokal.

**Tech Stack:** Python 3.10+, Decimal, SQLite, unittest, DuckDB untuk ekspor.

**Spec:** [Opsi B](../specs/2026-12-05-percakapan-tiga-unit-design.md)

## Global Constraints

Simulasi lokal. Tanggal harian DD-MM-YY atau DD-MM-YYYY. Periksa PII dan tata letak. Hormati izin perusahaan dan unit, preferensi PDF, idempotensi serta gerbang penerbitan resmi. Semua perubahan di repositori bot.

## Review Focus

1. Tanggal mustahil, ambigu, atau rentang harian perlu koreksi satu tanggal. Periksa tahun pendek dan lompatan bulan.
2. Setiap saldo harus cocok dengan transaksi unit itu dan bukti dari sumber berlabel.
3. Hari kosong hanya menawarkan pekan yang mencakupnya. Angka muncul setelah persetujuan.
4. Balasan pendek harus mengikuti tawaran terakhir dalam sesi yang sama, termasuk sesudah ganti unit, kutipan atau pencabutan akses.
5. Laporan mingguan hanya memakai pekan utuh di rentang. Contoh bulanan harus terpisah dari laporan resmi yang ditahan.

### Task 1. Tanggal tunggal

Berkas `wa_preview/report_dates.py`, `dialogue.py`, `sources.py`, `tests/test_report_chat.py`. Antarmuka `report_period(topic, value, today) -> str` menghasilkan ISO untuk hari, rentang untuk pekan. `long_date(value: str) -> str` menulis nama bulan.

- [x] Ganti uji rentang harian dengan uji koreksi. Untuk sesi berunit dan PDF terisi, periksa `assert say("kas 29-11-26", session).query.period == "2026-11-29"`, rentang harian memberi pertanyaan dan tanggal mustahil tidak memberi query.
- [x] Jalankan `python -B -m unittest discover -s tests -p test_report_chat.py`. Harapkan kegagalan tahun pendek dan rentang.
- [x] Satukan pembaca tanggal kas dan harian. Gunakan 2000 + YY untuk dua digit. Pisahkan pesan salah kalender dari permintaan beberapa hari. Ubah perpindahan mingguan ke harian agar meminta satu tanggal.
- [x] Jalankan `python -B -m unittest discover -s tests`. Harapkan semua lulus. Commit perubahan tanggal.

### Task 2. Cuplikan dan transaksi

Berkas `wa_preview/business_examples.py`, `examples/duckdb_snapshot.json`, `examples/daily_transactions.csv`, `tests/test_business_examples.py`. `extract_snapshot(path: Path) -> dict`, `business_rows(snapshot, transactions) -> list[dict]` menghasilkan baris untuk `index_sources`. Kunci perusahaan, unit, siklus, periode.

- [x] Uji tiga unit, 24 pekan DuckDB, tiga baris belanja November, serta 21 saldo harian dari buku terpisah. Periksa saldo Kuliner penutupan 29 November `Decimal("1367188225.82")`. Tolak unit asing, hari kosong pada buku, transaksi ganda, dan saldo tak cocok.
- [x] Jalankan `python -B -m unittest discover -s tests -p test_business_examples.py`. Harapkan impor gagal.
- [x] Ekspor dari `verifat_history.duckdb` dengan `read_only=True`, pilih status actual dan pemuatan passed. Catat hash sumber. Tambahkan transaksi masuk dan keluar per tanggal 30 Nov sampai 6 Des. Hitung arus dan saldo memakai Decimal. Tandai sumber berbeda pada pekan hasil buku harian.
- [x] Bandingkan cuplikan dengan ekstraksi ulang dan jalankan suite. Harapkan isi identik, semua uji lulus. Commit paket data.

### Task 3. Percakapan dan demo

Berkas `wa_preview/dialogue.py`, `chat_words.py`, `sources.py`, `replay.py`, `examples/percakapan.json`, `README.md` dan tes percakapan. `respond(query, *, catalog, board_delivery_enabled) -> Reply` memuat teks dan tawaran terstruktur opsional. `answer` tetap menghasilkan str untuk pemakai lama.

- [x] Uji `kas ritel 29-11-26`, `tdk`, `y`, `rinci`. Periksa saldo Rp1.984.573.834 setelah persetujuan, lalu rincian. Tolak penyimpangan unit, izin dan kutipan lama. Uji dua pekan dan mode luring, serta contoh belanja terpisah dari distribusi resmi.
- [x] Jalankan `python -B -m unittest discover -s tests -p test_business_chat.py`. Harapkan rute contoh belum dikenali.
- [x] Muat tiga unit sebagai demo bawaan, beri satu pertanyaan spesifik setelah ringkasan, simpan tujuannya dalam sesi. Baca lagi sumber saat pengguna menjawab ya. Perbarui panduan dan kasus terminal.
- [x] Jalankan suite bot, `Mulai Bot.cmd --demo`, dan masukan interaktif. Harapkan label sumber dan tanggal sesuai. Commit alur, lakukan tinjauan akhir dan uji regresi komunikasi serta penerbitan.
