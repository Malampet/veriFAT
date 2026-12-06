# Rencana Implementasi Opsi A: `gemini-3.5-flash-lite`, Mode Analis (Fase 2B), dan Penyelarasan Aturan Omzet Kas (`verifat-bot`)

**Status:** `pilot` (`prototype` pada buku uji 3 unit, tanggal acuan `2026-12-06`)  
**Tujuan:** Mengaktifkan model `gemini-3.5-flash-lite` pada mode `analyst` (Fase 2B), memperbaiki observabilitas dan pesan *fallback* saat galat API, serta menyelaraskan aturan bisnis bahwa **`kas masuk` = penjualan / omzet kas** (pemindahan internal bank ke kas kecil tidak dicatat sebagai kas masuk).

## Verifikasi Data & Aturan Bisnis

- **Aturan kas masuk = omzet kas:** Dalam aturan operasional pengguna, transfer internal antar rekening bank dan kas kecil tidak masuk ke kolom `cash_in`. Oleh karena itu, `cash_in` harian dan mingguan merepresentasikan penerimaan penjualan (omzet kas).
- **Pemisahan dengan pendapatan akrual bulanan:** Pada buku uji sintetis, total `cash_in` harian sebulan (`daily_transactions.csv`) berbeda 3% sampai 12% dari `revenue` neto pada `monthly_reports` (akrual/laporan laba rugi bulanan). Oleh karena itu:
  - Pertanyaan *"penjualan / omzet harian atau mingguan"* serta *"apakah penjualan hari ini menurun?"* menggunakan `cash_in` dari `get_cash_daily`, `get_cash_range`, dan `compare_periods(metric="cash")` dengan label jelas **Penjualan (kas masuk)**.
  - Pertanyaan *"pendapatan / laba bulanan"* tetap menggunakan `get_monthly_report` (`revenue` dan `net_income`).

## Fokus Tinjauan (Review Focus)

1. Tidak ada lagi kegagalan diam (*silent fallback*) saat API error: setiap `LLMError` dicatat melalui `LOG.warning` (tanpa kunci API/PII), kuota harian tidak terpotong pada galat konfigurasi HTTP 401/404, dan pengguna menerima pesan *fallback* teknis yang jelas alih-alih balasan Lapis 1 yang salah konteks.
2. Seluruh 6 pola pertanyaan aktual dari riwayat chat WhatsApp pengguna dipetakan ke *tool* yang tepat dan lulus audit angka 0% karangan.
3. Perintah rutin (`menu`, `1` sampai `5`, `tagihan kuliner`, `rincian`) dan pesan mengandung PII tetap mencatat **0 panggilan LLM**.

---

### Task 1: Perbarui Model Default & Pengaman Kuota/Log di `llm/client.py`
**Berkas:**
- Modify: `verifat-bot/wa_preview/llm/client.py`
- Modify: `verifat-bot/tools/Set-LlmPilotConfig.ps1`
- Modify: `verifat-bot/tests/test_llm_client.py`

**Langkah:**
- [ ] **Langkah 1 (TDD):** Tambahkan uji di `test_llm_client.py` bahwa default model adalah `gemini-3.5-flash-lite`, dan galat HTTP 404/401 tidak memotong kuota harian sementara batas kuota tetap memblokir sebelum HTTP request jika sudah penuh.
- [ ] **Langkah 2:** Perbarui default `LLMConfig.model` menjadi `"gemini-3.5-flash-lite"`, pisahkan `check_available()` dan `record_call()` pada `DailyQuotaStore` (potong kuota hanya jika panggilan bukan galat konfigurasi 401/404), serta perbarui default parameter di `Set-LlmPilotConfig.ps1` (`Model='gemini-3.5-flash-lite'`, `Mode='analyst'`).
- [ ] **Langkah 3:** Jalankan `pytest tests/test_llm_client.py -v` dan pastikan lulus.

---

### Task 2: Penyelarasan Aturan Omzet Kas dan Filter Status Pembelian di `tools_registry.py`
**Berkas:**
- Modify: `verifat-bot/wa_preview/tools_registry.py`
- Modify: `verifat-bot/tests/test_tools_registry.py`

**Langkah:**
- [ ] **Langkah 1 (TDD):** Tambahkan uji untuk `get_credit_purchases` dengan `status_filter="open"` dan `status_filter="overdue"` (memfilter daftar `invoices` dan ringkasan untuk pertanyaan *"tagihan bulan X yang belum dibayar"*), serta verifikasi perbandingan harian 1 hari vs 1 hari pada `compare_periods(metric="cash", period_a="2026-12-05", period_b="2026-12-06")`.
- [ ] **Langkah 2:** Perbarui deskripsi `TOOL_SCHEMAS` pada `get_cash_daily`, `get_cash_range`, `compare_periods`, dan tambahkan parameter opsional `status_filter` (`"all"`, `"open"`, `"overdue"`) pada `get_credit_purchases` (dengan penjelasan tegas bahwa `cash_in` = penjualan/omzet kas, tidak mencakup transfer internal bank ke kas kecil).
- [ ] **Langkah 3:** Jalankan uji `test_tools_registry.py` dan pastikan 100% lulus.

---

### Task 3: Perbaiki Fallback Jujur, Logging, dan Prompt Analis di `llm/router.py` dan `llm/narrator.py`
**Berkas:**
- Modify: `verifat-bot/wa_preview/llm/router.py`
- Modify: `verifat-bot/wa_preview/llm/narrator.py`
- Modify: `verifat-bot/tests/test_hybrid_router.py`
- Modify: `verifat-bot/tests/test_hybrid_narrator.py`

**Langkah:**
- [ ] **Langkah 1 (TDD):**
  - Tambahkan uji di `test_hybrid_router.py`: saat LLM mengembalikan `LLMError` (HTTP 404/429/500/timeout) pada sesi yang sebelumnya sedang membuka topik `kas`, bot mengembalikan pesan *fallback* teknis yang jelas (bukan `"Bagian kas mana yang mau dicek?"`).
  - Tambahkan uji 6 skenario chat aktual pengguna di `test_hybrid_narrator.py` (penjualan hari ini menurun, penjualan tgl 5 & 6 Des, tagihan bulan ini & bulan kemarin yang belum dibayar, laba Ritel November) pada mode `analyst` dengan audit angka ketat dan fallback deterministik.
- [ ] **Langkah 2:**
  - Di `router.py`: catat `LOG.warning("Lapisan LLM gagal (%s).", type(exc).__name__)`, kembalikan pesan *fallback* teknis yang sopan dan bebas salah konteks saat `LLMError`, perbarui `_router_system_prompt` dengan aturan `cash_in = penjualan / omzet kas`, serta izinkan narator Fase 2B menjawab langsung secara ringkas dan teraudit ketika `mode == "analyst"` (dengan fallback otomatis ke templat `business_chat.py` / `format_tool_result_deterministic` jika audit angka gagal).
  - Di `narrator.py`: perbarui `NARRATOR_SYSTEM_PROMPT` agar memakai istilah **Penjualan (kas masuk)** untuk `cash_in` dan langsung menjawab inti pertanyaan dalam 2 sampai 5 poin bullet yang 100% teraudit.
- [ ] **Langkah 3:** Jalankan seluruh rangkaian `pytest tests -q` dan pastikan 100% lulus tanpa galat.

---

### Task 4: Perbarui Konfigurasi Live (`llm.xml`) dan Mulai Ulang Daemon WhatsApp
**Berkas / Runtime:**
- Update lokal (di luar git): `verifat-bot/.pilot/connection/llm.xml` (`Model=gemini-3.5-flash-lite`, `Mode=analyst`, mempertahankan `ApiKey` terenkripsi yang sudah ada).
- Restart daemon `uvicorn` pada `127.0.0.1:18765` dan verifikasi port `18765`, `13011`, serta webhook `HTTP 401`.
