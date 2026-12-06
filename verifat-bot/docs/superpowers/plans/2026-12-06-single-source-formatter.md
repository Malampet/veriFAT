# Rencana Penyatuan Format Tunggal (*Single Source of Truth*) (`verifat-bot`)

**Status:** `pilot` (`prototype` pada buku uji 3 unit, tanggal acuan `2026-12-06`)  
**Tujuan:** Menjadikan seluruh 7 jenis keluaran WhatsApp bot (baik jalur Lapis 1 lokal maupun jalur Lapis 2 LLM) memakai **satu sumber format tunggal** tanpa duplikasi di `router.py`.

## Keputusan Desain Terkunci

1. **Label penerimaan kas seragam:** Seluruh kartu kas (harian, mingguan, rentang acak, dan perbandingan) memakai **`Penjualan (kas masuk)`** (dan `Total penjualan (kas masuk)` untuk baris agregat rincian).
2. **Posisi dan gaya baris Total seragam:** Seluruh kartu **Tagihan**, **Pembelian Tempo** (ringkasan maupun rincian), dan **Peringkat Pemasok** menampilkan baris **`*Total ...*` tanpa bullet di bagian atas** sebagai angka utama, selaras dengan kartu Tagihan tempo pada `business_chat.py`.
3. **Daftar faktur dan daftar pemasok seragam:** Seluruh rincian faktur (dengan atau tanpa filter bulan/status/pemasok) wajib memanggil `_format_invoice_list()` dari `business_chat.py` (blok bernomor `1.`, `2.`, sub-poin `- Bahan:`, `- Nominal`, `- Tanggal beli`, `- Jatuh tempo (lewat/sisa X hari)`). Daftar peringkat pemasok memakai gaya blok bernomor yang sama (`1. <Nama Pemasok>`, sub-poin `- Total ...`, `- Jumlah ... faktur`) dengan tanggal format bahasa Indonesia (`Per 6 Desember 2026`).
4. **Zero duplikasi formatter di `router.py`:** Hapus seluruh formatter duplikat (`get_cash_daily`, `get_cash_range`, `get_monthly_report`, `get_open_ap`, `get_credit_purchases`) dari `router.py`. Seluruh rendering kartu dipusatkan pada `wa_preview/card_formatters.py` dan `wa_preview/business_chat.py`.

## Fokus Tinjauan (Review Focus)

1. `router.py` tidak lagi memiliki fungsi formatting mentah bertanggal ISO (`2026-12-06` / `2026-11`) atau format faktur 1 baris panjang.
2. Output `"rincian tagihan bulan desember"` dan `"aku minta rinciannya"` memiliki tata letak blok bernomor + sub-poin identik dengan `"tagihan ritel"` -> `"rincian"`.
3. Output `get_top_suppliers_ap` dan `compare_periods` 100% memakai tanggal bahasa Indonesia, label `Penjualan (kas masuk)`, serta baris `*Total ...*` di bagian atas.
4. Seluruh keluaran tetap lolos `_assert_clean_wa_layout` (vertikal murni, tanpa pipa/emoji/em-en dash) dan `find_pii_violations`.

---

### Task 1: Seragamkan Label `Penjualan (kas masuk)` di `business_chat.py`
**Berkas:**
- Modify: `verifat-bot/wa_preview/business_chat.py`
- Modify (sesuaikan ekspektasi label baru): `tests/test_bullet_and_cashflow.py`, `tests/test_business_chat.py`, `tests/test_cash_conversation.py`, `tests/test_custom_cash_range.py`, `tests/test_layouts.py`

**Langkah:**
- [ ] **Langkah 1:** Ubah label `cash_in` di `CASH_LABELS`, `explain_cash`, `_custom_range_reply`, dan `weekly` pada `business_chat.py` menjadi `Penjualan (kas masuk)` / `Total penjualan (kas masuk)`.
- [ ] **Langkah 2:** Perbarui ekspektasi label `Kas masuk` -> `Penjualan (kas masuk)` pada berkas uji terkait dan verifikasi lulus.

---

### Task 2: Buat Modul Formatter Tunggal `wa_preview/card_formatters.py`
**Berkas:**
- Create: `verifat-bot/wa_preview/card_formatters.py`
- Create: `verifat-bot/tests/test_card_formatters.py`

**Antarmuka:**
- Consumes: `business_chat._format_invoice_list`, `report_dates` (`compact_period`, `display_period`, `long_date`), `verifat._format_idr`
- Produces:
  - `format_compare_periods_card(result, *, unit) -> str`
  - `format_top_suppliers_card(result, *, unit) -> str`
  - `format_filtered_purchases_card(result, *, unit) -> str` (memanggil `_format_invoice_list` saat `detail=True`, `*Total ...*` tanpa bullet di atas!)
  - `format_open_ap_card(result, *, unit) -> str` (memanggil `_format_invoice_list` saat `detail=True`, `*Total ...*` tanpa bullet di atas!)

**Langkah:**
- [ ] **Langkah 1 (TDD):** Tulis uji di `tests/test_card_formatters.py` yang memastikan:
  - Rincian `get_credit_purchases(detail=True)` dan `get_open_ap(detail=True)` memakai format blok bernomor `1. PO-... · Nama Pemasok`, `- Bahan:`, `- Nominal`, `- Jatuh tempo ... (sisa/lewat X hari)`, dan `*Total ...*` tanpa bullet di atas.
  - `get_top_suppliers_ap` memakai tanggal Indonesia (`Per 6 Desember 2026`), `*Total ...*` tanpa bullet di atas, dan blok bernomor per pemasok.
  - `compare_periods` memakai tanggal Indonesia (`1 Desember 2026 vs 2 Desember 2026`), label `Penjualan (kas masuk)`, dan `Sumber:`.
- [ ] **Langkah 2:** Implementasikan `wa_preview/card_formatters.py` dengan memanggil langsung `_format_invoice_list()` dari `business_chat.py` (tanpa duplikasi format faktur).
- [ ] **Langkah 3:** Jalankan uji `tests/test_card_formatters.py` dan pastikan 100% lulus.

---

### Task 3: Hapus Duplikasi Formatter di `wa_preview/llm/router.py`
**Berkas:**
- Modify: `verifat-bot/wa_preview/llm/router.py`
- Modify: `verifat-bot/tests/test_learning_and_detail.py`

**Langkah:**
- [ ] **Langkah 1:** Ganti isi `format_tool_result_deterministic()` di `router.py` agar 100% mendelegasikan ke `card_formatters.py` dan jalur standar `respond()` (`business_chat.py`), menghapus seluruh format duplikat bertanggal ISO dan format faktur 1 baris panjang.
- [ ] **Langkah 2:** Perbarui `test_learning_and_detail.py` untuk memastikan `"aku minta rinciannya"` dan `"rincian tagihan bulan desember"` menghasilkan blok bernomor identik (`1. PO-RTL-202612-...`, `- Bahan:`, `- Nominal`, `- Tanggal beli`, `- Jatuh tempo`, `*Total belum dibayar Rp 95.800.000 (3 faktur)*`).
- [ ] **Langkah 3:** Jalankan seluruh rangkaian `pytest tests -q` dan pastikan 100% lulus.

---

### Task 4: Mulai Ulang Daemon WhatsApp dan Verifikasi Live
- Mulai ulang daemon `uvicorn` pada `127.0.0.1:18765` dan verifikasi port `18765`, `13011`, serta webhook `HTTP 401`.
