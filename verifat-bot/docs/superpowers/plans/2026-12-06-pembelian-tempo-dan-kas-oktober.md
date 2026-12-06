# Rencana Implementasi Pembelian Bahan Baku Tempo dan Kas Mingguan Oktober sampai Desember

> **Untuk pelaksana:** Eksekusi secara berurutan dengan disiplin TDD (tulis uji gagal lebih dulu, verifikasi gagal, implementasi minimal, verifikasi lulus) lalu tutup dengan verifikasi penuh dan tinjauan akhir independen.

**Tujuan:** Melengkapi buku uji `verifat-bot` dengan kas mingguan Oktober 2026 (bersambung tepat ke 2 November 2026) dan transaksi pembelian bahan baku tempo untuk Unit 1, 2, dan 3 di `examples/duckdb_snapshot.json`, beserta alur tanya jawab deterministik di WhatsApp dan terminal.

**Arsitektur:** Seluruh data tambahan disimpan terpusat di `verifat-bot/examples/duckdb_snapshot.json` (Pendekatan B) dengan metadata `"as_of": "2026-12-06"` dan `"pilot_extensions"`. Logika validasi, perhitungan umur utang, ringkasan pembelian tempo, dan pelunasan per rentang dipisahkan ke `wa_preview/credit_purchases.py` agar `business_chat.py` tetap ramping dan siap dipakai ulang sebagai *tool* pada tahap hibrida LLM.

**Tech Stack:** Python standar (`Decimal`, `datetime`, `json`, `re`, `unittest`), modul internal `verifat-bot/wa_preview/`, dan gerbang tata letak/PII `engine/whatsapp_outbound.py` serta `engine/pii_guard.py`.

**Spesifikasi:** `verifat-bot/docs/superpowers/specs/2026-12-06-pembelian-tempo-dan-kas-oktober-design.md`

## Batasan Global

- Status seluruh data uji adalah `pilot` (`prototype` dengan buku uji sintetis) dan wajib mencantumkan sumber uji.
- Presisi nominal uang wajib `Decimal` 2 angka di belakang koma; tampilan rupiah memakai satu spasi setelah `Rp` (`Rp 1.984.573.834`).
- Seluruh balasan WhatsApp wajib lolos `_assert_clean_wa_layout` (vertikal murni, tanpa `|`, tanpa emoji, tanpa tanda pisah *em/en dash*) dan `find_pii_violations`.
- Tidak boleh mengharuskan paket `duckdb` terpasang saat runtime.
- Saldo akhir `2026-11-29` dan `2026-12-06` serta data `fact_spend_monthly` November tidak boleh berubah.

## Fokus Tinjauan (Review Focus)

1. Pelunasan faktur tempo pada rentang harian (`30 Nov` sampai `6 Des`) maupun mingguan (`28 Sep` sampai `6 Des`) tidak pernah melebihi `cash_out` harian atau mingguan, dan data rusak langsung gagal tertutup (*fail-closed*).
2. Pintasan bulan `"bulan ini"`, `"desember"`, `"oktober sampai sekarang"`, dan `"oktober sampai desember"` saat `today = 2026-12-06` dibatasi sampai `2026-12-06`, sedangkan rentang eksplisit `"28 Des 2026 sampai 3 Jan 2027"` tetap bekerja.
3. Kueri tersaring (`tagihan lewat tempo`, `tagihan jatuh tempo`, `tagihan pekan lalu`) mempertahankan konteks saringannya saat pengguna membalas `"ya"`, `"boleh"`, `"gas"`, atau `"rincian"`.
4. Kueri penjelasan `"Kenapa saldo turun?"` dan `"Untuk apa pembayarannya?"` bekerja pada kas harian dan kas mingguan satu pekan, serta meminta pemilihan satu pekan bila konteks aktif mencakup lebih dari satu pekan.
5. Kondisi buku kosong tanpa `credit_purchases` tetap jatuh kembali ke penawaran rekap `fact_spend_monthly` November tanpa galat.

---

### Task 1: Modul `credit_purchases.py`, Data Oktober dan Faktur Tempo di `duckdb_snapshot.json`, dan Validasi Kontinuitas di `business_examples.py`

**Berkas:**
- Create: `verifat-bot/wa_preview/credit_purchases.py`
- Modify: `verifat-bot/examples/duckdb_snapshot.json`
- Modify: `verifat-bot/wa_preview/business_examples.py`
- Create: `verifat-bot/tests/test_credit_purchases.py`
- Modify: `verifat-bot/tests/test_business_examples.py`

**Antarmuka:**
- Produces (`wa_preview/credit_purchases.py`):
  - `validate_credit_purchases(records, *, as_of, daily_cash_out, weekly_cash_out) -> dict[str, tuple[dict, ...]]`
  - `summarize_open_ap(records, *, as_of) -> dict`
  - `summarize_due_week(records, *, start, end, as_of) -> dict`
  - `summarize_purchases(records, *, start, end, as_of) -> dict`
  - `payments_in_range(records, *, start, end) -> tuple[dict, ...]`
- Produces (`business_examples.py`):
  - `business_rows(snapshot, transactions)` menyertakan baris `cadence="credit_purchases"`, `period=as_of`, dengan `demo={"source": "credit_purchases", "as_of": as_of, "invoices": ...}` untuk tiap unit yang memiliki faktur tempo, serta memvalidasi rantai kontinuitas antarpekan.

- [ ] **Langkah 1:** Tulis uji gagal di `tests/test_credit_purchases.py` (validasi faktur tempo, semua 4 kelompok umur utang, batas pelunasan <= `cash_out` harian & mingguan, PII fail-closed, duplikasi ID, termin tidak cocok) dan perbarui `tests/test_business_examples.py` (13 baris `fact_cash_weekly` per unit, rantai saldo Oktober ke 2 November, dan uji fail-closed rantai saldo putus).
- [ ] **Langkah 2:** Jalankan `unittest` untuk memastikan uji baru gagal karena fitur belum ada.
- [ ] **Langkah 3:** Implementasikan `wa_preview/credit_purchases.py`, tambahkan 15 baris kas mingguan Oktober dan 33 faktur `credit_purchases` plus metadata `as_of`/`pilot_extensions` pada `examples/duckdb_snapshot.json`, serta perbarui `wa_preview/business_examples.py`.
- [ ] **Langkah 4:** Jalankan `unittest` dan pastikan seluruh uji pada Task 1 lulus.

---

### Task 2: Pintasan Tanggal Bulan dan Rentang pada `report_dates.py`

**Berkas:**
- Modify: `verifat-bot/wa_preview/report_dates.py`
- Create: `verifat-bot/tests/test_report_dates_extended.py`

**Antarmuka:**
- Produces (`wa_preview/report_dates.py`):
  - `report_period(topic, value, today)` mendukung pintasan bulan dan rentang antarbulan/sekarang untuk `mingguan` (pekan utuh Senin-Minggu, batas akhir dibatasi ke penutupan pekan `today` saat menyentuh bulan berjalan) dan `pembelian` (rentang tanggal kalender).

- [ ] **Langkah 1:** Tulis uji gagal di `tests/test_report_dates_extended.py` untuk `"oktober"`, `"okt"`, `"oktober 2026"`, `"bulan ini"`, `"desember"`, `"oktober sampai sekarang"`, `"oktober sampai desember"`, `"november"`, serta memastikan `"28 Des 2026 sampai 3 Jan 2027"` dan `"22 Nov sampai 6 Des 2026"` tetap tidak berubah.
- [ ] **Langkah 2:** Jalankan `unittest` untuk memastikan uji gagal.
- [ ] **Langkah 3:** Implementasikan dukungan pintasan bulan dan rentang pada `wa_preview/report_dates.py`.
- [ ] **Langkah 4:** Jalankan `unittest` dan pastikan lulus.

---

### Task 3: Pengenalan Topik `pembelian`, Saringan `tagihan`, dan Penjelasan Mingguan pada `chat_words.py` dan `dialogue.py`

**Berkas:**
- Modify: `verifat-bot/wa_preview/chat_words.py`
- Modify: `verifat-bot/wa_preview/dialogue.py`
- Create: `verifat-bot/tests/test_credit_dialogue.py`

**Antarmuka:**
- Consumes: `report_dates.report_period`
- Produces:
  - `TOPICS["pembelian"] = "credit_purchases"` dan `TOPIC_HELP["pembelian"]`
  - `Session.filter` (atau pelestarian `flow` aktif pada `Session` untuk `"rincian"`)
  - Routing `tagihan lewat tempo` (`flow="overdue"`), `tagihan jatuh tempo <unit>` (`flow="urgent"`), `tagihan <unit> pekan lalu` / rentang eksplisit (`flow="due_week"`), dan `pembelian bahan baku <unit> [periode]`.
  - Routing `explanation_request` untuk `session.topic in ("kas", "harian", "mingguan")`.

- [ ] **Langkah 1:** Tulis uji gagal di `tests/test_credit_dialogue.py` untuk semua frasa `pembelian`, saringan `tagihan`, pelestarian saringan pada `"rincian"`, serta `"Kenapa saldo turun?"` / `"Untuk apa pembayarannya?"` pada sesi `mingguan`.
- [ ] **Langkah 2:** Jalankan `unittest` untuk memastikan uji gagal.
- [ ] **Langkah 3:** Implementasikan perubahan di `wa_preview/chat_words.py` dan `wa_preview/dialogue.py`.
- [ ] **Langkah 4:** Jalankan `unittest` dan pastikan lulus.

---

### Task 4: Tampilan Kas Mingguan Adaptif (`>= 4` Pekan) dan Penjelasan Kas Harian/Mingguan di `business_chat.py`

**Berkas:**
- Modify: `verifat-bot/wa_preview/business_chat.py`
- Modify: `verifat-bot/tests/test_cash_conversation.py`
- Create: `verifat-bot/tests/test_weekly_adaptive.py`

**Antarmuka:**
- Consumes: `credit_purchases.payments_in_range`
- Produces:
  - `weekly()` menyajikan blok penuh untuk 1 sampai 3 pekan dan daftar ringkas plus total periode untuk `>= 4` pekan (`not q.detail`), serta membuka blok penuh saat `q.detail=True`.
  - `explain_cash()` menjelaskan pelunasan faktur bahan baku tempo pada tanggal harian maupun kas mingguan satu pekan, dan meminta pemilihan satu pekan saat rentang mingguan mencakup lebih dari satu pekan.

- [ ] **Langkah 1:** Tulis uji gagal di `tests/test_weekly_adaptive.py` (ringkas 5 pekan Oktober, ringkas 10 pekan Oktober sampai sekarang, aliran tunggal `kas masuk` Oktober, `rincian` membuka blok penuh, penjelasan kas mingguan satu pekan yang turun dan multi-pekan) serta perbarui `tests/test_cash_conversation.py` untuk perilaku penjelasan kas harian dengan dan tanpa pelunasan tempo.
- [ ] **Langkah 2:** Jalankan `unittest` untuk memastikan uji gagal.
- [ ] **Langkah 3:** Implementasikan perubahan `weekly()` dan `explain_cash()` pada `wa_preview/business_chat.py`.
- [ ] **Langkah 4:** Jalankan `unittest` dan pastikan lulus.

---

### Task 5: Balasan WhatsApp Topik `tagihan` dan `pembelian` di `business_chat.py`

**Berkas:**
- Modify: `verifat-bot/wa_preview/business_chat.py`
- Modify: `verifat-bot/tests/test_layouts.py`
- Create: `verifat-bot/tests/test_credit_chat.py`

**Antarmuka:**
- Consumes: `credit_purchases.summarize_open_ap`, `summarize_due_week`, `summarize_purchases`
- Produces:
  - Balasan ringkas dan rincian vertikal untuk 4 mode `tagihan` (`open_ap`, `overdue`, `urgent`, `due_week`) serta fallback ke `fact_spend_monthly` jika unit tidak memiliki `credit_purchases`.
  - Balasan ringkas dan rincian vertikal untuk `pembelian` (default seluruh periode `Oktober sampai 6 Desember 2026` atau bulan/rentang yang diminta).

- [ ] **Langkah 1:** Tulis uji gagal di `tests/test_credit_chat.py` (seluruh 4 mode `tagihan`, persetujuan `"ya"`/`"gas"`/`"rincian"`, fallback buku tanpa `credit_purchases`, rekap dan rincian `pembelian`, PII & layout clean) dan perbarui `tests/test_layouts.py` pada uji `tagihan ritel pekan ini`.
- [ ] **Langkah 2:** Jalankan `unittest` untuk memastikan uji gagal.
- [ ] **Langkah 3:** Implementasikan penyusun balasan `tagihan` dan `pembelian` pada `wa_preview/business_chat.py`.
- [ ] **Langkah 4:** Jalankan seluruh rangkaian `unittest` di `verifat-bot/tests` dan pastikan lulus 100%.

---

### Task 6: Verifikasi Menyeluruh dan Tinjauan Akhir Independen

**Berkas:**
- Inspect all modified/created files under `verifat-bot/`.

- [ ] **Langkah 1:** Jalankan seluruh rangkaian uji `unittest discover -s tests` di `verifat-bot` serta simulasi `--tur` pada `wa_preview.replay`.
- [ ] **Langkah 2:** Kirim paket tinjauan ke peninjau independen (`research` subagent) untuk memeriksa kepatuhan spesifikasi, seluruh 5 butir Review Focus, dan bebas regresi.
- [ ] **Langkah 3:** Jika ada temuan Critical/Important, perbaiki dalam satu putaran TDD dan jalankan ulang seluruh uji hingga 100% lulus.
