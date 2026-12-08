# Laporan Riset 5 Opsi Pengembangan `verifat-bot` (Di Luar Pop-Up Auto-Text)

**Status Dokumen:** Riset dan Rekomendasi Pengembangan (`prototype` / `pilot`, tanggal riset: 8 Desember 2026)  
**Jenis Pertanyaan (`research-ops`):** Perbandingan opsi dan memo keputusan arsitektur (*comparison / decision memo*) serta identifikasi kandidat pemantauan berkala.  
**Kerangka Riset:** `search-first` (preflight ketersediaan alat, evaluasi kandidat, matriks *Adopt / Extend / Compose / Build*) dan `research-ops` (pemisahan tegas antara *Fakta Bersumber*, *Konteks Lokal*, *Inferensi*, dan *Rekomendasi*).  
**Batasan:** Laporan riset murni dalam format Markdown tanpa mengubah, menambah, atau mengurangi berkas kode maupun skrip yang sudah ada.

---

## 1. Preflight Ketersediaan Kanal Pencarian (`search-first` Langkah 0)

| Kanal | Status Pemeriksaan (8 Desember 2026) | Catatan |
| :--- | :--- | :--- |
| **Inspeksi Repositori Lokal** | Tersedia | Seluruh 25 modul `verifat-bot/wa_preview/`, 30 berkas uji, dan `engine/whatsapp_outbound.py` telah diaudit langsung. |
| **Inspeksi Lingkungan Python `.verifat-web`** | Tersedia | Terpasang: `fastapi`, `uvicorn`, `httpx`, `pydantic`, `duckdb`, `pandera`, `pytest`, `jsonschema`. Belum terpasang: `matplotlib`, `reportlab`, `weasyprint`, `PIL`, `apscheduler`, `pywa`, `faster_whisper`, `pytesseract`, `pytest-cov`, `ruff`, `mypy`. |
| **Inspeksi Gateway GoWA Lokal (`127.0.0.1:13011`)** | Tersedia | Terverifikasi mendukung 14 endpoint kirim: `/send/message`, `/send/poll`, `/send/interactive`, `/send/image`, `/send/file`, `/send/audio`, `/send/video`, `/send/link`, `/send/location`, `/send/contact`, `/send/sticker`, `/send/presence`, `/send/chat-presence`, dan `/send/schedules`. |
| **Pencarian Web Publik (PyPI, GitHub, Dokumentasi Meta)** | Tersedia | Digunakan untuk verifikasi kapabilitas WhatsApp Cloud API, batas harga 2025/2026, status `whatsmeow`, `GoWA`, dan pustaka PyPI. |
| **GitHub CLI (`gh`) & MCP `exa`/`firecrawl`** | Tidak terpasang | Dilewati secara transparan; seluruh verifikasi eksternal bertumpu pada pencarian web publik dan inspeksi runtime lokal. |

---

## 2. Batas Bukti Kunci (`research-ops`)

- **Fakta Bersumber (per 8 Desember 2026):**
  1. Pada protokol WhatsApp Web tidak resmi (`whatsmeow`, fondasi GoWA), tombol interaktif (`nativeFlowMessage`) bersifat eksperimental dan sering rusak saat Meta memperbarui aplikasi WhatsApp; sebaliknya fitur jajak pendapat (`/send/poll`), gambar (`/send/image`), dokumen (`/send/file`), indikator mengetik (`/send/chat-presence`), dan jadwal kirim (`/send/schedules`) merupakan protokol inti yang tersedia pada kontainer GoWA aktif.
  2. Meta WhatsApp Cloud API resmi mendukung penuh *Reply Buttons* (maks 3 tombol), *Interactive List Messages* (pop-up menu hingga 10 opsi), dan *WhatsApp Flows* (formulir pop-up di dalam WhatsApp), dengan skema tarif per pesan terkirim dan jatah **1.000 *service messages* gratis per bulan** per nomor bisnis di dalam jendela layanan 24 jam.
  3. Ekosistem PyPI menyediakan pustaka matang berlisensi permisif: `pywa` (MIT, *fully-typed* untuk Meta WhatsApp Cloud API), `faster-whisper` (MIT, transkripsi audio lokal berbasis CTranslate2), `matplotlib` (grafik in-memory PNG), `reportlab` (PDF), dan `apscheduler` (penjadwalan proses latar).
- **Konteks Lokal Pengguna:**
  1. Mesin finansial deterministik `SOT_veriFAT_2/engine/` (5 Laporan FAT, Konsolidasi Grup, 3 Siklus Aktual, `whatsapp_outbound.py`, `pii_guard.py`) dan pustaka `duckdb` serta `pandera` **sudah terpasang dan teruji** di mesin yang sama.
  2. `verifat-bot` sudah memiliki 7 *tool* deterministik, adapter `OpenAICompatProvider` siap Ollama lokal, format kartu tunggal (`card_formatters.py`), auditor angka 0% halusinasi (`auditor.py`), dan pembelajaran terkonfirmasi per `company_id` (`memory.py`), namun saat ini masih membaca cuplikan buku uji sintetis 3 unit (`examples/duckdb_snapshot.json` dan `daily_transactions.csv`).
- **Inferensi:**
  Pengembangan dengan rasio dampak bisnis tertinggi terhadap usaha teknis terkecil adalah memanfaatkan komponen yang **sudah ada di repositori** (`DuckDB`, `engine/`, endpoint media/jadwal GoWA, dan `OpenAICompatProvider`) sebelum memasang dependensi berat atau layanan eksternal baru.

---

## 3. Lima Opsi Pengembangan `verifat-bot` Selain Pop-Up Auto-Text

### Opsi 1: Integrasi Data Aktual DuckDB + Simulasi *What-If* Interaktif Multi-Unit
- **Nilai Bisnis:** Mengubah `verifat-bot` dari status `pilot` buku uji sintetis menjadi asisten eksekutif berbasis **data aktual perusahaan** (`verifat_history.duckdb`), membuka laporan **triwulanan, tahunan, dan konsolidasi grup**, sekaligus mengaktifkan simulasi *what-if* (dampak perubahan harga jual, volume, HPP, atau biaya operasional terhadap laba bersih dan arus kas) untuk seluruh unit bisnis, bukan hanya buku `Alpha`.
- **Keputusan `search-first`:** **Adopt + Extend** (0 dependensi eksternal baru; `duckdb`, `pandera`, `engine/sot_fat_5_reports_builder.py`, `engine/period_comparison.py`, dan `wa_preview/simulation.py` sudah ada di repositori).
- **Rancangan Ringkas:**
  - Definisikan antarmuka `FinanceDataProvider` dengan dua implementasi: `PilotSnapshotProvider` (buku uji saat ini) dan `DuckDBFinanceProvider` (membaca `verifat_history.duckdb` secara *read-only* dengan validasi Pandera).
  - Tambahkan 2 *tool* baru di `tools_registry.py`: `get_periodic_report(entity_id, cadence, period_id)` (mendukung `quarterly`, `annual`, dan `group` dengan blokir otomatis bila `consolidation_status == "blocked_mismatch"`) serta `run_what_if(entity_id, price_pct, volume_pct, cogs_pct, opex_pct)` berbasis `Decimal`.
- **Risiko & Mitigasi:** Risiko kebocoran data nyata ke LLM *free tier* cloud -> wajib dikombinasikan dengan Gemini berbayar (*pay-as-you-go*) atau Ollama lokal (Opsi 5) sebelum menyambungkan data nyata.

---

### Opsi 2: Peringatan Keuangan Proaktif Terjadwal + *Interactive Drill-Down*
- **Nilai Bisnis:** Saat ini bot masih bersifat pasif (menunggu pengguna bertanya), sedangkan `engine/whatsapp_outbound.py` bersifat satu arah (tidak bisa dibalas). Opsi ini menyatukan keduanya: sistem secara otomatis mengirim **peringatan dini** (misalnya kas mendekati lantai 14 hari, faktur pemasok jatuh tempo besok, atau lonjakan harga beli >5%), lalu direksi cukup **membalas (*reply/quote*) pesan peringatan tersebut** (misalnya *"rinciannya"* atau *"siapa pemasoknya?"*) untuk langsung masuk ke sesi analisis dua arah tanpa mengetik ulang unit maupun periode.
- **Keputusan `search-first`:** **Compose** (memadukan `engine/whatsapp_outbound.py` yang sudah ada + pencatatan ID pesan keluar ke tabel `turns` di `journal.sqlite3` + penjadwalan lewat Windows Task Scheduler bawaan OS, endpoint `/send/schedules` milik GoWA, atau `APScheduler` dari PyPI).
- **Rancangan Ringkas:**
  - Setiap pesan peringatan proaktif mencatat `(scope, message_id, entity, topic, period, last_context)` ke `journal.sqlite3` setelah menerima konfirmasi `SENT` dari GoWA.
  - Mekanisme *quoted reply* yang sudah ada di `backend.py` langsung mengenali konteks peringatan tersebut dan menyajikan daftar faktur, penyebab perubahan kas, atau langkah tindak lanjut secara instan.
- **Risiko & Mitigasi:** Risiko spam notifikasi berulang -> pertahankan kunci idempotensi harian `state/wa_delivery_receipts.json` dan jam kirim kerja yang dapat diatur per penerima.

---

### Opsi 3: Ekspor Grafik Eksekutif (PNG) & Ringkasan PDF A4 *On-Demand* via WhatsApp
- **Nilai Bisnis:** Angka deret waktu (tren kas 6 bulan, perbandingan pendapatan bulanan/triwulanan, atau komposisi umur tagihan 8 interval) jauh lebih cepat dipahami direksi secara visual daripada teks panjang. Pengguna cukup mengetik *"kirim grafik tren kas ritel"* atau *"kirim ringkasan PDF bulanan kuliner"* dan menerima gambar grafik PNG atau dokumen PDF A4 ringkas langsung di WhatsApp.
- **Keputusan `search-first`:** **Adopt** (`matplotlib` untuk merender grafik PNG di memori via `io.BytesIO` tanpa menyisakan berkas sampah di disk, serta `reportlab` untuk PDF A4 satu halaman; pengiriman langsung melalui endpoint `/send/image` dan `/send/file` yang sudah terverifikasi tersedia pada GoWA lokal).
- **Rancangan Ringkas:**
  - Grafik memakai palet korporat `veriFAT` (hijau/merah hanya untuk kolom pembanding *versus* sesuai `numeric_coloring_policy`) dan sumber angka 100% dari `tools_registry.py` (`Decimal`).
  - Pengiriman PDF menghormati penuh gerbang `preferensi_ekspor_pdf` (`ya`/`tidak`) di `Session` dan tidak pernah mengunggah berkas PDF ke Google Drive sesuai garis merah `AGENTS.md`.
- **Risiko & Mitigasi:** Risiko nama/PII masuk ke label grafik atau *caption* -> jalankan `find_pii_violations()` terhadap seluruh judul, label sumbu, dan *caption* sebelum gambar dirender.

---

### Opsi 4: Input Multimodal (Pesan Suara Direksi & Ekstraksi Foto Struk/Faktur Pembelian)
- **Nilai Bisnis:** Pemilik bisnis atau manajer operasional yang sedang di lapangan sering lebih nyaman mengirim **Voice Note** (*"tolong cek penjualan ritel minggu ini dibanding minggu lalu"*) atau memotret **faktur pembelian tempo pemasok** daripada mengetik teks panjang.
- **Keputusan `search-first`:** **Adopt + Extend** (`faster-whisper` berlisensi MIT untuk transkripsi suara 100% lokal di CPU/GPU tanpa mengirim suara ke cloud; untuk foto faktur gunakan pola hibrida `regex-vs-llm-structured-text` berupa `pytesseract` + regex ekstrak nomor faktur/tanggal/nominal + *confidence scorer* + validasi LLM hanya pada field berkeyakinan rendah).
- **Rancangan Ringkas:**
  - **Jalur Suara:** Unduh audio dari GoWA -> transkrip lokal via `faster-whisper` -> saring PII -> kirim teks hasil transkrip ke router 2 lapis eksisting + tampilkan baris konfirmasi *"Pertanyaan terbaca: ..."* di atas kartu jawaban agar transparan.
  - **Jalur Foto Faktur:** Ekstrak pemasok, tanggal beli, termin, jatuh tempo, dan nominal -> kirim kembali sebagai **draf konfirmasi** (`ya` untuk menyimpan ke antrean verifikasi tim keuangan, `batal` untuk membuang) sehingga tidak pernah mengubah buku besar secara otomatis tanpa persetujuan manusia.
- **Risiko & Mitigasi:** Risiko kesalahan baca OCR pada angka nominal -> wajib menerapkan *human-in-the-loop* (operator wajib mengetik konfirmasi nominal) dan membatasi ukuran berkas media pada `intake.py`.

---

### Opsi 5: Arsitektur *Dual-Transport* (WhatsApp Cloud API Resmi + LLM Lokal Ollama)
- **Nilai Bisnis:** Menyiapkan `verifat-bot` untuk **skala produksi perusahaan nyata** dengan menghilangkan dua risiko terbesar fase pilot:
  1. **Risiko pemblokiran nomor WhatsApp** dan rusaknya tombol pop-up pada protokol tidak resmi GoWA -> diselesaikan dengan adapter **Meta WhatsApp Cloud API resmi** (mendukung *Reply Buttons*, *Interactive List Pop-Up*, *WhatsApp Flows*, serta 1.000 *service messages* gratis per bulan).
  2. **Risiko privasi data perusahaan di cloud AI** -> diselesaikan dengan menjalankan **Ollama lokal** (`qwen2.5:7b` / `qwen3` / `gemma3`) pada adapter `OpenAICompatProvider` yang **sudah tersedia** di `wa_preview/llm/client.py`, sehingga 100% data aktual perusahaan tidak pernah keluar dari server internal.
- **Keputusan `search-first`:** **Adopt** (`pywa` berlisensi MIT untuk klien dan webhook *typed* WhatsApp Cloud API resmi + Ollama lokal dengan `Set-LlmPilotConfig.ps1 -Provider openai_compat`).
- **Rancangan Ringkas:**
  - Terapkan antarmuka `WhatsAppTransport` dengan 2 adapter: `GoWATransport` (untuk pilot lokal/biaya Rp 0) dan `CloudAPITransport` berbasis `pywa` (untuk produksi resmi dan pop-up interaktif penuh).
  - Tambahkan suite evaluasi otomatis 25+ skenario khusus untuk membandingkan akurasi *tool calling* model lokal Ollama (`qwen2.5:7b` vs `qwen3:8b`) terhadap `gemini-3.5-flash-lite` sebelum beralih penuh ke lokal.
- **Risiko & Mitigasi:** Kebutuhan perangkat keras lokal untuk Ollama (minimal 8 sampai 16 GB RAM atau GPU 8 GB VRAM) dan kewajiban HTTPS publik (*reverse proxy* / Cloudflare Tunnel) untuk menerima webhook Meta Cloud API.

---

## 4. Matriks Perbandingan 5 Opsi Pengembangan

| Opsi | Dampak Bisnis | Usaha Teknis | Dependensi Baru | Kesiapan Privasi Data Nyata | Rekomendasi Urutan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Opsi 1: DuckDB Aktual + *What-If* Multi-Unit** | Sangat Tinggi | Sedang | **0** (`duckdb` & `engine/` sudah ada) | Tinggi (lokal, butuh LLM aman) | **Prioritas 1** |
| **Opsi 2: Alert Proaktif + *Reply Drill-Down*** | Sangat Tinggi | Rendah-Sedang | 0 sampai 1 (`APScheduler` opsional) | Sangat Tinggi (100% deterministik) | **Prioritas 2** |
| **Opsi 5: Dual-Transport (Cloud API + Ollama Lokal)** | Tinggi (Fondasi Produksi & Pop-Up Stabil) | Sedang | 1 (`pywa`) + Ollama | **Tertinggi (*Zero-Cloud AI*)** | **Prioritas 3 (wajib sebelum go-live nyata)** |
| **Opsi 3: Grafik PNG & PDF *On-Demand*** | Sedang-Tinggi | Rendah-Sedang | 2 (`matplotlib`, `reportlab`) | Tinggi (render in-memory lokal) | **Prioritas 4** |
| **Opsi 4: Input Voice Note & Foto Faktur** | Sedang-Tinggi | Tinggi | 2 sampai 3 (`faster-whisper`, `Pillow`, `pytesseract`) | Tinggi bila lokal (butuh CPU/GPU) | **Prioritas 5** |

---

## 5. Rekomendasi Jalur Strategis & Pemantauan Berkala (`research-ops`)

### Rekomendasi Utama
1. **Untuk jangka pendek (di branch `beta` memakai GoWA lokal):** Jalankan fondasi audit kontrak (dari [audit-verifat-bot-dan-auto-text.md](./audit-verifat-bot-dan-auto-text.md)), uji pop-up lewat `GoWA /send/poll` (stabil) atau `interactive` dengan *fallback* teks bernomor, lalu lanjutkan ke **Opsi 1 (DuckDB + *What-If*)** dan **Opsi 2 (Alert Proaktif + *Reply Drill-Down*)** karena keduanya nyaris tanpa dependensi baru dan langsung meningkatkan nilai guna harian.
2. **Untuk persiapan data perusahaan nyata (Tahap 3 / Produksi):** Wajib jalankan **Opsi 5 (Meta WhatsApp Cloud API resmi + Ollama lokal atau Gemini berbayar)** sebelum menghubungkan pembukuan perusahaan sungguhan, agar fitur **pop-up auto-text** berjalan 100% resmi tanpa risiko *banned* serta kerahasiaan data keuangan terjamin.

### Kandidat Pemantauan Berkala (*Monitoring Candidate*)
Dua area pada riset ini bersifat cepat berubah dan layak ditinjau ulang secara berkala (minimal per triwulan) sebelum keputusan produksi:
1. **Kebijakan tarif dan fitur Meta WhatsApp Cloud API** (batas 1.000 *service messages* gratis per bulan, tarif per kategori di pasar Indonesia, serta dukungan *WhatsApp Flows*).
2. **Kompatibilitas protokol `go-whatsapp-web-multidevice` (`whatsmeow`)** terhadap perubahan rendering pesan interaktif WhatsApp serta tolok ukur akurasi *tool calling* model lokal Ollama terbaru (seri `Qwen` dan `Gemma`) pada perangkat keras Anda.
