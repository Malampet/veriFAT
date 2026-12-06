# Rancangan Tahap 2: Bot Keuangan Hibrida LLM di Atas Mesin Deterministik veriFAT

**Status:** `pilot` (`prototype` pada buku uji 3 unit, siap ditingkatkan ke DuckDB aktual pada Tahap 3)  
**Tanggal:** 6 Desember 2026  
**Ruang Lingkup:** `verifat-bot` (`wa_preview/llm/`, `wa_preview/tools_registry.py`, `wa_preview/dialogue.py`, `wa_preview/gateway.py`)

---

## 1. Tujuan dan Latar Belakang

Tahap 1 (`verifat-bot` deterministik) telah menyediakan menu WhatsApp, kas harian 70 hari, kas mingguan dan rentang acak, tagihan tempo 8 interval (`7/14/21/21+`), pembelian bahan baku tempo, dan laporan bulanan uji untuk Unit 1, 2, dan 3. Namun, pola aturan lokal tetap terbatas ketika pengguna mengajukan pertanyaan bebas, perbandingan lintas bulan, atau pemeringkatan pemasok dalam bahasa sehari-hari.

Tahap 2 menambahkan lapisan **Hibrida LLM** di atas mesin deterministik `veriFAT` dengan prinsip tegas:
- **Mesin Python (`Decimal`) tetap menjadi satu-satunya sumber angka.**
- **LLM hanya bertugas memahami kalimat bebas (*Tool Calling*) dan, pada Fase 2B, merangkai ringkasan analisis yang setiap angkanya diaudit secara otomatis sebelum dikirim ke WhatsApp.**

---

## 2. Keputusan Arsitektur Terkunci

1. **Penyedia LLM dan Portabilitas:**
   - **Utama:** Google **Gemini API** (`aistudio.google.com`, model cepat Gemini Flash; *free tier* hanya untuk buku uji sintetis pilot, *pay-as-you-go* saat beralih ke data perusahaan nyata agar data tidak dipakai melatih model).
   - **Portabilitas:** Dibangun di balik antarmuka adapter tipis (`LLMProvider`) sehingga penyedia bisa diganti ke **LLM lokal** (Ollama / endpoint OpenAI-compatible) cukup lewat variabel `.env` tanpa mengubah logika bisnis bot.
2. **Strategi Rute 2 Lapis dan Cadangan Lokal:**
   - **Lapis 1 (Lokal Deterministik, biaya Rp 0):** Menu angka (`1` sampai `5`), balasan singkat tawaran (`ya`, `boleh`, `gas`, `tidak`, `rincian`), perintah navigasi (`menu`, `ganti unit`, `batal`, `petugas`), serta pertanyaan rutin yang langsung cocok dengan aturan lokal tetap diselesaikan secara lokal tanpa memanggil LLM.
   - **Lapis 2 (Hibrida LLM, aktif via `VERIFAT_BOT_LLM_ENABLED=1`):** Hanya dipanggil ketika Lapis 1 tidak mengenali maksud pengguna atau pengguna menanyakan perbandingan/analisis lintas data.
   - **Gagal aman (*fail-safe*):** Jika API timeout (batas 8 detik), kuota harian tercapai, kunci API kosong, atau respons LLM tidak sah, bot tidak berhenti dan otomatis jatuh kembali ke pesan panduan deterministik lokal.
3. **Peluncuran Bertahap 2 Sub-fase:**
   - **Fase 2A (LLM sebagai *Tool Router* saja):** LLM menerjemahkan pesan bebas menjadi panggilan fungsi Python terverifikasi; jawaban tetap diformat 100% oleh templat Python (`business_chat.py`) sehingga risiko kesalahan angka adalah 0%.
   - **Fase 2B (LLM sebagai *Router + Narator Analis Teraudit*):** Untuk kueri analitik dan perbandingan (seperti *"bandingkan kas Oktober dan November"*, *"pemasok mana dengan tagihan terbuka terbesar?"*, *"pekan mana yang kasnya turun?"*), LLM menyusun ringkasan 2 sampai 4 kalimat ber-bullet dari JSON hasil *tool*, lalu wajib melewati **Auditor Angka Balasan** sebelum dikirim ke GoWA.
4. **Cakupan Data Tahap 2 (Siap Tahap 3 DuckDB):**
   - Seluruh *tools* membaca buku uji 3 unit yang sudah lengkap (kas harian, kas mingguan/rentang acak, tagihan 8 interval, pembelian tempo + rekap per pemasok, laporan bulanan, perbandingan antarperiode, dan simulasi *what-if* bila unit memilikinya).
   - Kontrak input/output JSON tiap *tool* dibuat terpisah dari media penyimpanan sehingga pada **Tahap 3** cukup menukar backend pembaca ke `verifat_history.duckdb` tanpa mengubah definisi *tool*, prompt, maupun auditor.

---

## 3. Pendekatan Teknis Klien LLM yang Dipertimbangkan

1. **Pendekatan A: Klien HTTP `httpx` Langsung + Antarmuka Adapter (`GeminiProvider` & `OpenAICompatProvider`) (Rekomendasi)**
   - Memanfaatkan paket `httpx` yang sudah terpasang di `.verifat-web` (`web/backend/requirements.txt`).
   - Tidak menambah SDK berat baru, sangat mudah diuji secara luring (*offline*) memakai transport tiruan `httpx.MockTransport` di `pytest`, dan langsung mendukung Gemini REST API (`generateContent` dengan `tools.functionDeclarations`) sekaligus endpoint lokal Ollama (`/v1/chat/completions`).
2. **Pendekatan B: SDK Resmi `google-genai` + Paket `openai` untuk Lokal**
   - Menambah dua dependensi eksternal baru ke `.verifat-web` dan membutuhkan pembungkus *mock* terpisah pada pengujian luring.

**Rekomendasi:** Pendekatan A (`httpx` + adapter tipis), karena menjaga lingkungan bot tetap ringan, mudah diaudit jaringan keluarnya, dan 100% dapat diuji luring.

---

## 4. Arsitektur Alur Pesan Tahap 2

```text
Pesan WhatsApp (GoWA HMAC + Hak Akses Server)
   |
   v
[Gerbang 1: PII Guard fail-closed] --(ada PII)--> Tolak pesan (tidak dikirim ke LLM)
   |
   v
[Lapis 1: Router Deterministik Lokal (dialogue.py)]
   |-- cocok perintah rutin / menu / konfirmasi --> Jawab langsung (Rp 0, instan)
   |
   v (tidak cocok / pertanyaan analitik bebas & LLM aktif)
[Lapis 2: LLM Tool Router (Fase 2A) -> Konteks sesi + Daftar unit berwenang + Skema Tools]
   |
   v (JSON function call, maks 3 tool call per giliran)
[Gerbang 2: Validasi Hak Akses entity_id & Parameter di Server]
   |
   v
[Eksekusi Fungsi Deterministik Python (Decimal) -> JSON Fakta Terverifikasi]
   |
   +--> Mode Fase 2A (atau kueri standar): Format langsung dengan templat business_chat.py
   |
   +--> Mode Fase 2B (kueri analitik/perbandingan):
           LLM Narator menyusun ringkasan dari JSON Fakta
              |
              v
           [Gerbang 3: Auditor Angka & Tata Letak WA]
              - Setiap angka rupiah/persen pada teks wajib cocok dengan JSON Fakta
              - Wajib lolos _assert_clean_wa_layout dan find_pii_violations
              - Jika gagal audit --> Fallback ke ringkasan templat Python deterministik
   |
   v
Kirim balasan ke GoWA dengan idempotensi SQLite
```

---

## 5. Katalog *Tools* Deterministik (`wa_preview/tools_registry.py`)

Semua *tool* menerima `entity_id` yang **divalidasi ulang terhadap `turn.entities`** di server sebelum eksekusi:

| Nama *Tool* | Parameter Utama | Keluaran JSON Inti |
| :--- | :--- | :--- |
| `get_cash_daily` | `entity_id`, `date` | `opening_balance`, `cash_in`, `cash_out`, `net_cash`, `closing_balance`, `paid_invoices`, `source` |
| `get_cash_range` | `entity_id`, `start_date`, `end_date`, `granularity` (`summary`/`weekly`/`daily`) | Ringkasan periode + daftar pekan/hari + `paid_invoices` + celah kosong bila ada |
| `get_open_ap` | `entity_id`, `mode` (`all`/`overdue`/`urgent`) | 8 kelompok umur (`7/14/21/21+`), `total_open`, daftar faktur terurut |
| `get_credit_purchases` | `entity_id`, `start_date`, `end_date`, `supplier_filter?` | `total`, `paid`, `open`, `overdue`, daftar faktur, ringkasan per pemasok |
| `get_top_suppliers_ap` | `entity_id`, `status` (`open`/`overdue`/`all`), `limit` | Pemeringkatan pemasok berdasarkan nominal faktur terbuka/lewat tempo dan jumlah faktur |
| `get_monthly_report` | `entity_id`, `period_id` (`YYYY-MM`) | `revenue`, `net_income`, `mom_delta`, `total_assets`, `operating_cashflow`, `estimated_cit` |
| `compare_periods` | `entity_id`, `metric` (`cash`/`purchases`/`monthly`), `period_a`, `period_b` | Angka periode A, angka periode B, selisih nominal, persentase perubahan (`Decimal`) |

---

## 6. Pengamanan, Privasi, dan Kontrol Biaya

1. **PII *Fail-Closed* sebelum keluar ke cloud:** Pesan pengguna yang memuat nomor telepon, rekening, NPWP, NIK, atau email ditolak sebelum pernah menyentuh klien HTTP LLM.
2. **Isolasi hak akses di server:** Daftar `entity_id` yang boleh diakses dikirim sebagai batas sistem, dan setiap *tool call* dari LLM diperiksa ulang terhadap `turn.entities`. Percobaan mengakses unit di luar izin ditolak tegas.
3. **Kunci konfigurasi lokal (`.env` / DPAPI):** `VERIFAT_BOT_LLM_ENABLED` (default `0`), `VERIFAT_BOT_LLM_PROVIDER` (`gemini` / `openai_compat`), `VERIFAT_BOT_LLM_MODEL` (mis. `gemini-2.5-flash`), `VERIFAT_BOT_LLM_API_KEY` (disimpan terenkripsi DPAPI seperti kredensial GoWA, tidak pernah ditulis ke log atau git), `VERIFAT_BOT_LLM_MAX_DAILY_CALLS` (batas pemakaian harian), `VERIFAT_BOT_LLM_TIMEOUT_SEC` (default `8`).
4. **Auditor Angka Balasan (Fase 2B):** Mengekstrak seluruh angka rupiah (`Rp ...`) dan persentase (`...%`) dari teks narasi LLM dan memastikan setiap nilai muncul pada himpunan nilai sah dari JSON hasil *tool* pada giliran tersebut. Jika ada angka tak berdasar, balasan dibuang dan diganti templat deterministik.
5. **Evaluasi otomatis sebelum nyala di HP:** Menyediakan himpunan kasus uji percakapan bahasa alami (minimal 25 skenario: kas bebas, perbandingan dua bulan, pemasok paling menunggak, percobaan bocor unit, percobaan suntik angka/prompt injection, dan simulasi API mati) yang dijalankan di `pytest` sebelum diaktifkan di `pilot_app()`.
