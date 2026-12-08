# Laporan Audit Teknis `verifat-bot` dan Kesiapan Fitur Pop-Up Auto-Text

**Status Dokumen:** Evaluasi Teknis dan Rekomendasi (`prototype` / `pilot`, tanggal audit: 8 Desember 2026)  
**Cakupan Audit:** `verifat-bot/` (25 modul produksi, ~4.980 baris kode, 30 berkas uji, 188 pengujian otomatis), integrasi `engine/whatsapp_outbound.py`, serta kapabilitas kontainer GoWA lokal (`127.0.0.1:13011`).  
**Kerangka Audit:** `python-patterns`, `python-testing`, `contract-first`, `api-design`, dan `regex-vs-llm-structured-text`.  
**Batasan:** Audit baca-saja tanpa mengubah, menambah, atau mengurangi berkas kode maupun skrip yang sudah ada.

---

## 1. Ringkasan Eksekutif

Arsitektur `verifat-bot` saat ini memiliki fondasi keandalan keuangan yang sangat kuat: perhitungan 100% deterministik memakai `Decimal`, isolasi hak akses unit di server, *fail-closed PII guard*, idempotensi pengiriman berbasis SQLite, pemformatan kartu satu sumber tunggal (`business_chat.py` dan `card_formatters.py`), serta 188 pengujian otomatis yang seluruhnya lulus.

Namun, audit menyeluruh terhadap kesiapan pengembangan **output pop-up yang mengirim auto-text** serta ketahanan produksi jangka panjang menemukan **5 kelompok celah utama**:

| Area Audit | Temuan Kuantitatif Utama | Dampak terhadap Pengembangan Pop-Up Auto-Text | Prioritas |
| :--- | :--- | :--- | :--- |
| **Kesiapan Pop-Up Auto-Text** | `intake.py:49-50` memblokir `interactive_reply` dan `poll`; `GoWAClient` hanya mendukung `POST /send/message` teks datar | Fitur pop-up tombol/daftar pilihan tidak dapat dikirim maupun diterima tanpa kontrak baru | Kritis |
| **Contract-First** | 0 berkas JSON Schema / OpenAPI di `verifat-bot/`; `Session` SQLite tanpa `schema_version` | Rawan *field drift* antara webhook, `tools_registry.py`, `card_formatters.py`, dan state tombol | Tinggi |
| **Regex vs LLM** | 73 pemanggilan regex; `is_layer1_fallback()` bergantung pada pencocokan teks balasan (tanpa *confidence score* dan metrik rasio) | Rapuh jika redaksi menu berubah; klik tombol pop-up harus dijamin masuk Lapis 1 (Rp 0) | Tinggi |
| **API Design** | Hanya 1 endpoint (`POST /webhooks/gowa`), tanpa `/health` atau `/ready`, *polling* SQLite 0,5 detik, tanpa `TransportAdapter` | Menyulitkan migrasi dari GoWA tidak resmi ke Meta WhatsApp Cloud API resmi | Menengah-Tinggi |
| **Python Patterns & Testing** | Cakupan *type hint* penuh baru 21,6% (50/232 fungsi); 12 fungsi >= 50 baris; 0 `conftest.py`, 0 `parametrize`, tanpa `pytest-cov`/`ruff`/`mypy` | Biaya perawatan tinggi saat menambah jalur interaktif dan pengujian regresi | Menengah |

---

## 2. Audit Khusus: Kesiapan Fitur "Output Pop-Up Mengirim Auto-Text"

Pada WhatsApp, pola **"pop-up mengirim auto-text"** secara teknis berarti pesan interaktif yang menampilkan tombol pilihan (*Reply Buttons*) atau menu pop-up (*Interactive List Message* / *WhatsApp Flow* / *Poll*) sehingga pengguna cukup mengetuk pilihan dan WhatsApp otomatis mengirimkan teks atau ID aksi kembali ke bot tanpa mengetik manual.

### 2.1 Empat Penghambat Teknis di Kode Saat Ini

1. **Penolakan Eksplisit pada Gerbang Masuk (`wa_preview/intake.py:49-50`):**
   Fungsi `authorized_turn()` secara eksplisit mengembalikan `None` jika payload webhook memuat kunci `"interactive_reply"` atau `"poll"`, serta mensyaratkan `p["body"]` berupa string non-kosong. Pada GoWA v9.9+, ketukan tombol atau daftar pilihan mengirim objek terstruktur pada `payload.interactive_reply` (dengan `id` dan `title`) dan sering kali memiliki `body` kosong.
2. **Klien Pengirim Terbatas pada Teks Datar (`engine/whatsapp_outbound.py:686-690`):**
   `GoWAClient` hanya memiliki metode `send_text_message()` menuju `POST /send/message`. Padahal hasil inspeksi langsung kontainer GoWA lokal (`127.0.0.1:13011`) membuktikan bahwa gateway tersebut sudah menyediakan `/send/interactive`, `/send/poll`, `/send/image`, `/send/file`, `/send/chat-presence`, dan `/send/schedules`.
3. **Antrean Outbox dan `Sender` Hanya Menyimpan String (`wa_preview/backend.py`, `wa_preview/gateway.py`):**
   `Sender.__call__(route, text, key)` dan hasil `_prepare()` hanya memproses `str` datar. Belum ada amplop pesan terstruktur (`OutboundMessage`) yang membawa daftar tombol, judul pop-up, ID aksi tervalidasi, serta teks cadangan (*text fallback*).
4. **Ketidakstabilan Protokol Tidak Resmi untuk Tombol Interaktif:**
   GoWA dibangun di atas pustaka `whatsmeow` (protokol WhatsApp Web tidak resmi). Berdasarkan temuan riset lapangan, Meta secara berkala memblokir atau mengubah *rendering* `nativeFlowMessage` (tombol dan daftar pop-up) pada klien tidak resmi, sehingga tombol eksperimental `/send/interactive` dapat tampil kosong atau gagal diketuk pasca pembaruan aplikasi WhatsApp.

### 2.2 Perbandingan 3 Jalur Implementasi Pop-Up Auto-Text

| Opsi Mekanisme | Cara Kerja di Layar Pengguna | Stabilitas di WhatsApp | Biaya | Rekomendasi Penggunaan |
| :--- | :--- | :--- | :--- | :--- |
| **A. Meta WhatsApp Cloud API Resmi (`interactive` List & Reply Buttons)** | Tombol cepat (maks 3) atau tombol "Pilih Menu" yang membuka pop-up daftar (maks 10 opsi). Ketukan otomatis mengirim teks dan `id` ke webhook. | Sangat tinggi (didukung resmi oleh Meta, aman dari pemblokiran *rendering*) | Gratis untuk 1.000 *service messages* pertama per bulan dalam jendela 24 jam | **Standar produksi (Tahap 3)** saat bot dipakai direksi dan tim operasional |
| **B. GoWA `POST /send/poll` (Native Poll)** | Menampilkan jajak pendapat asli WhatsApp dengan opsi pilihan; pengguna cukup mengetuk satu opsi. | Tinggi (fitur inti protokol WhatsApp Web dan seluler, tidak memakai *hack* `nativeFlow`) | Rp 0 (lokal) | **Pilihan paling stabil di GoWA lokal** untuk pilot gratis tanpa pindah API |
| **C. GoWA `POST /send/interactive` (Eksperimental)** | Mengirim tombol atau daftar pilihan lewat protokol *nativeFlow* tidak resmi. | Rendah-Sedang (rawan rusak saat Meta memperbarui aplikasi WhatsApp) | Rp 0 (lokal) | Hanya untuk uji coba internal dengan **wajib *fallback* otomatis ke menu bernomor** |

### 2.3 Solusi Arsitektur Pop-Up Auto-Text yang Direkomendasikan
Terapkan pola **Progressive Enhancement + Transport Adapter**:
1. Inti logika bisnis (`dialogue.py`, `business_chat.py`, `router.py`) tidak menghasilkan JSON spesifik GoWA atau Meta, melainkan objek kanonis `OutboundMessage(text=..., actions=(Action(id="ACT:CASH_TODAY", label="Kas hari ini", auto_text="kas hari ini"), ...))`.
2. Setiap adapter transport menerjemahkan `OutboundMessage` sesuai kemampuannya:
   - `WhatsAppCloudAdapter`: merender `actions` menjadi *Reply Buttons* (jika <= 3 opsi) atau *Interactive List Pop-Up* (jika 4 sampai 10 opsi).
   - `GoWAAdapter`: dapat memilih mode `poll` (`/send/poll`), mode `interactive` eksperimental dengan *fallback* otomatis ke menu bernomor apabila HTTP error, atau mode `text` murni.
3. Pada sisi masuk (`intake.py`), setiap klik `interactive_reply` (berdasarkan `id` atau `title`) atau pilihan `poll` dinormalisasi menjadi `Turn` dengan `action_id` eksplisit yang **langsung dieksekusi Lapis 1 deterministik (0 panggilan LLM)** sambil tetap memeriksa `turn.entities` di server.

---

## 3. Hasil Audit 5 Dimensi Berdasarkan Skill

### 3.1 Audit `python-patterns`

**Temuan Berbasis Bukti:**
1. **Cakupan *Type Hints* Rendah (21,6%):** Dari 232 fungsi di 25 modul `wa_preview/`, hanya 50 fungsi yang memiliki anotasi tipe lengkap pada argumen dan nilai balik. Modul inti lama (`dialogue.py`, `business_chat.py`, `backend.py`, `sources.py`, `gateway.py`, `chat_words.py`, `report_dates.py`) belum bertipe, sehingga kesalahan urutan argumen seperti pada konstruksi `Query` atau field yang hilang pada kamus `dict` baru terdeteksi saat *runtime*.
2. **Fungsi Monolitik Terlalu Panjang (12 fungsi >= 50 baris):**
   - `wa_preview/dialogue.py:247` (`advance`): **224 baris** (menangani normalisasi, pembatalan, menu, konfirmasi PDF, pemilihan unit, konfirmasi tawaran, dan *routing* topik dalam satu fungsi).
   - `wa_preview/llm/router.py:550` (`route_with_llm`): **125 baris**.
   - `wa_preview/tools_registry.py:620` (`_tool_compare_periods`): **103 baris** dan `_tool_get_cash_range`: **99 baris**.
   - `wa_preview/business_chat.py`: `weekly` (**101 baris**), `_tagihan_reply` (**99 baris**), `_custom_range_reply` (**90 baris**).
   Menambahkan logika pop-up interaktif langsung ke dalam `advance()` berisiko tinggi menimbulkan regresi.
3. **Penanganan Eksepsi Terlalu Luas (`except Exception`):** Ditemukan 4 titik (`backend.py:327`, `gateway.py:113`, `llm/client.py:290`, `llm/client.py:303`). Khusus `llm/client.py`, menangkap `Exception` secara umum menyatukan galat jaringan (`httpx.TimeoutException`, `httpx.ConnectError`) dengan bug pemrograman (`TypeError`, `KeyError`).
4. **Pemborosan Koneksi HTTP pada Klien LLM & GoWA:** `LLMClient.complete()` membuat dan menutup `httpx.Client` baru pada setiap panggilan LLM (memicu *TLS handshake* berulang). `GoWAClient` masih memakai `urllib.request` sinkron di dalam `asyncio.to_thread`.
5. **Ketiadaan Alat Analisis Statis:** `ruff` dan `mypy` belum terpasang di lingkungan `.verifat-web`.

**Rekomendasi Solusi:**
- Pecah `dialogue.py:advance()` menjadi *dispatcher* bertahap per *state* (`_handle_waiting_state`, `_handle_offer_reply`, `_handle_explicit_command`, `_handle_action_id`) sebelum menambah interaksi pop-up.
- Gunakan `Protocol` (seperti panduan `python-patterns`) untuk mendefinisikan `MessageTransport`, `LLMProvider`, dan `DataStore` agar GoWA, WhatsApp Cloud API, dan DuckDB Tahap 3 dapat ditukar tanpa menyentuh logika bisnis.
- Ganti `dict` mentah antar modul dengan `@dataclass(frozen=True)` atau `TypedDict` (misalnya `ToolExecutionResult`, `OutboundMessage`, `InteractiveAction`).
- Gunakan satu `httpx.Client` persisten (dengan *context manager* pada siklus hidup `lifespan` FastAPI) dan tangkap eksepsi spesifik (`httpx.TimeoutException`, `httpx.HTTPStatusError`, `json.JSONDecodeError`).
- Pasang `ruff` dan `mypy` pada lingkungan pengembangan sebagai gerbang pra-komit.

---

### 3.2 Audit `python-testing`

**Temuan Berbasis Bukti:**
1. **Gaya Pengujian Masih 100% `unittest.TestCase` tanpa Fitur `pytest`:** Dari 30 berkas uji (188 metode uji, 935 pemanggilan `self.assert*`), belum ada satu pun `tests/conftest.py`, `@pytest.fixture`, maupun `@pytest.mark.parametrize`. Akibatnya, inisialisasi katalog (`index_sources(read_case(...))`) dan database SQLite in-memory diulang secara manual di banyak berkas uji.
2. **Belum Ada Pengukuran *Code Coverage*:** Paket `pytest-cov` dan `coverage` belum terpasang di `.verifat-web`, sehingga belum tersedia laporan cakupan baris/cabang untuk memastikan target standar >= 80% keseluruhan dan 100% pada jalur kritis (`intake.py`, `backend.py`, `auditor.py`, `gateway.py`).
3. **Celah Pengujian Jalur Baru & Kontrak:**
   - Belum ada uji penerimaan payload `interactive_reply` dan `poll` pada `test_intake.py` dan `test_gateway.py`.
   - Belum ada uji validasi skema JSON (*contract test*) terhadap output seluruh 7 *tool* di `tools_registry.py`.
   - Terdapat `StarletteDeprecationWarning` pada `test_gateway.py` (`fastapi.testclient` dengan `httpx`).

**Rekomendasi Solusi:**
- Tambahkan `tests/conftest.py` berisi *fixture* bersama berlingkup `session`/`module` untuk `pilot_catalog` (memangkas waktu eksekusi uji dari ~26 detik menjadi jauh lebih cepat) serta *fixture* `memory_db`, `make_turn`, dan `fake_llm_client`.
- Migrasikan tabel skenario berulang (seperti 25 skenario di `test_hybrid_narrator.py` dan variasi format tanggal di `test_report_dates_extended.py`) ke `@pytest.mark.parametrize` dengan `ids` yang mudah dibaca, sehingga kegagalan langsung menunjuk satu kasus spesifik tanpa menghentikan kasus lain.
- Pasang `pytest-cov` dan tetapkan ambang batas `--cov=wa_preview --cov-fail-under=85` (dengan target 100% pada `intake.py`, `auditor.py`, dan `llm/memory.py`).
- Terapkan siklus TDD (RED -> GREEN -> REFACTOR) untuk seluruh skenario pop-up auto-text: ketukan tombol sah, `action_id` palsu/kadaluarsa, ketukan tombol milik unit di luar hak akses, serta *fallback* ke menu bernomor saat gateway menolak `/send/interactive`.

---

### 3.3 Audit `contract-first`

**Temuan Berbasis Bukti:**
1. **Tidak Ada Artefak Kontrak Kanonis di `verifat-bot/`:** Meskipun paket inti `SOT_veriFAT_2/contracts/` memiliki 11 skema JSON resmi (dan `jsonschema` serta `pydantic` sudah terpasang di `.verifat-web`), `verifat-bot/` belum memiliki satu pun berkas kontrak JSON Schema atau OpenAPI.
2. **Empat Batas Integrasi yang Rawan *Schema Drift*:**
   - **Batas 1 (Gateway -> Bot Intake):** Bentuk payload webhook GoWA (`message`, `interactive_reply`, `poll`) tidak dikunci dalam skema kanonis. Perubahan struktur payload pada versi GoWA baru atau migrasi ke WhatsApp Cloud API tidak akan terdeteksi otomatis.
   - **Batas 2 (Bot -> Gateway Outbound):** Belum ada kontrak `outbound-message.schema.json` untuk membedakan teks datar, daftar tombol cepat (maks 3), daftar pop-up (maks 10), jajak pendapat (`poll`), gambar grafik, dan dokumen PDF.
   - **Batas 3 (`tools_registry.py` -> `card_formatters.py` / `narrator.py` / `auditor.py`):** `TOOL_SCHEMAS` hanya memvalidasi *input* dari LLM, bukan *output* dari fungsi Python. Ketiadaan skema *output* membuat ketidakcocokan field (seperti ketiadaan `as_of` atau `term_days` pada `invoices`) rawan muncul saat sumber data diganti dari JSON uji ke DuckDB Tahap 3.
   - **Batas 4 (Persistensi `Session` di SQLite):** `journal.sqlite3` menyimpan `json.dumps(asdict(state))` tanpa kolom `schema_version`. Menambahkan field baru untuk daftar aksi pop-up aktif (`pending_actions`) berisiko merusak pembacaan sesi lama.

**Rekomendasi Solusi:**
- Buat direktori `verifat-bot/contracts/` dengan 4 berkas JSON Schema (Draft 2020-12) otoritatif:
  1. `inbound-webhook-event.schema.json` (mendukung `text`, `interactive_reply`, dan `poll_vote` dengan panjang maksimal dan pola `action_id` ketat).
  2. `outbound-message.schema.json` (amplop `version`, `kind`, `text`, `actions[]`, `fallback_text`, batas panjang label tombol WhatsApp <= 20 karakter dan baris list <= 24 karakter).
  3. `tool-result.schema.json` (mengunci bentuk output standar untuk seluruh 7 *tool*, termasuk `found`, `entity_id`, `as_of`, `allowed_numbers`, dan `source`).
  4. `session-state.schema.json` (memasukkan `schema_version: 2` dan aturan migrasi deterministik).
- Tambahkan uji kontrak otomatis (`test_contracts.py`) menggunakan pustaka `jsonschema` yang sudah terpasang di `.verifat-web` untuk memverifikasi *mock* maupun keluaran nyata *provider* terhadap skema yang sama.

---

### 3.4 Audit `api-design`

**Temuan Berbasis Bukti:**
1. **Permukaan HTTP Sangat Minim dan Tanpa Observabilitas:** `wa_preview/gateway.py` menonaktifkan dokumentasi (`openapi_url=None`), hanya memiliki satu rute `POST /webhooks/gowa` tanpa versi (`/api/v1/...`), dan belum menyediakan endpoint kesehatan operasional (`GET /healthz` untuk liveness serta `GET /readyz` yang mengecek koneksi SQLite dan keterjangkauan GoWA).
2. **Format Respons Galat Tidak Seragam:** `HTTPException(401/413/503)` mengembalikan `{"detail": "..."}` bawaan FastAPI tanpa kode galat terstruktur (`code`, `message`, `request_id`).
3. **Inefisiensi Loop Pengiriman (`gateway.py:90-99`):** Fungsi `_dispatch()` melakukan *polling* setiap 0,5 detik (`await asyncio.wait_for(stop.wait(), 0.5)`) yang membuka dan menutup koneksi SQLite terus-menerus walaupun antrean kosong.
4. **Belum Ada *Rate Limiting* dan *Typing Indicator*:** Endpoint `/webhooks/gowa` belum memiliki pembatas laju per IP/sesi untuk menahan banjir webhook berulang, serta belum memanfaatkan `POST /send/chat-presence` (`composing`) milik GoWA agar pengguna melihat indikator *"sedang mengetik..."* saat LLM membutuhkan 2 sampai 4 detik.
5. **Keterikatan Langsung pada Satu Gateway:** `gateway.py` dan `Sender` terikat langsung pada `GoWAClient` dan tanda tangan HMAC GoWA, belum memakai pola *adapter* berbasis versi webhook (`/api/v1/webhooks/gowa` dan `/api/v1/webhooks/whatsapp-cloud`).

**Rekomendasi Solusi:**
- Sediakan endpoint operasional internal lokal: `GET /healthz` (HTTP 200 saat proses hidup) dan `GET /readyz` (HTTP 200 saat SQLite dapat ditulis dan gateway merespons, HTTP 503 dengan header `Retry-After` bila belum siap).
- Standarkan amplop error HTTP: `{"error": {"code": "invalid_signature|payload_too_large|queue_unavailable", "message": "..."}}`.
- Ganti *polling* 0,5 detik di `_dispatch()` dengan `asyncio.Event` yang langsung dipicu saat `ingest()` mengantrekan pesan baru (dengan *fallback timeout* 5 detik untuk rekonsiliasi `PENDING`), sehingga penggunaan I/O disk saat diam mendekati nol.
- Tambahkan antarmuka `WhatsAppTransport` (dengan implementasi `GoWATransport` dan `CloudAPITransport`) serta dukungan opsional `send_typing(recipient)` sebelum pemanggilan Lapis 2 LLM.

---

### 3.5 Audit `regex-vs-llm-structured-text`

**Temuan Berbasis Bukti:**
1. **Pola Dasar Sudah Tepat (Hibrida *Regex-First*):** Pemisahan Lapis 1 deterministik (73 pemanggilan regex pada `dialogue.py`, `chat_words.py`, `report_dates.py`, `router.py`, `auditor.py`, `memory.py`) dan Lapis 2 LLM sudah menghemat biaya secara signifikan karena perintah rutin berjalan pada biaya Rp 0.
2. **Deteksi *Fallback* Rapuh Berbasis String (`router.py:96-121`):** `is_layer1_fallback()` menentukan apakah pesan harus diteruskan ke LLM dengan memeriksa potongan teks balasan seperti `"*Mau cek apa?*" in text` atau `"Bagian kas mana yang mau dicek?" in text`. Jika redaksi balasan diubah sedikit saja, *routing* ke Lapis 2 bisa berhenti bekerja diam-diam.
3. **Belum Ada *Confidence Scorer* Eksplisit:** `Decision` pada `dialogue.py` tidak membawa skor keyakinan (`confidence: float`) maupun sumber pencocokan (`route_source: "action_id" | "exact" | "regex" | "fallback"`). Akibatnya tidak ada ambang batas terukur (misalnya >= 0,95 langsung eksekusi lokal, < 0,95 teruskan ke LLM).
4. **Ketiadaan Metrik Rasio Lapis 1 vs Lapis 2:** Belum ada penghitung lokal (*telemetry* bebas PII di SQLite) yang mencatat berapa persen pesan selesai di Lapis 1, berapa persen masuk ke LLM, dan berapa persen narasi LLM yang ditolak `auditor.py`.
5. **Peluang Besar dari Pop-Up Auto-Text:** Sesuai kerangka `regex-vs-llm-structured-text`, setiap pilihan dari pop-up/tombol menghasilkan **input terstruktur 100% deterministik** (`action_id` atau frasa kanonis). Artinya, semakin banyak alur rutin dipindahkan ke tombol/pop-up auto-text (misalnya pilih unit, pilih siklus, lihat rincian faktur, cek kas hari ini), rasio penyelesaian Lapis 1 dapat naik menuju **85% sampai 95% (biaya LLM Rp 0, latensi instan)**, sementara LLM benar-benar dicadangkan untuk pertanyaan analitik bebas.

**Rekomendasi Solusi:**
- Tambahkan atribut eksplisit pada `Decision`: `confidence: float` (misalnya `1.0` untuk `action_id` pop-up dan perintah persis, `0.85` untuk koreksi *typo*, `0.0` untuk tidak dikenali) dan `needs_llm: bool`, lalu hapus seluruh pencocokan teks di `is_layer1_fallback()`.
- Tetapkan jalur khusus **`action_id` pop-up** dengan *confidence* `1.0` yang memetakan langsung ke `Query` atau `execute_tool()` tanpa melewati regex maupun LLM (selama lolos validasi `entity_id in turn.entities`).
- Catat metrik harian ringkas bebas PII pada tabel SQLite (`routing_metrics`: `day`, `layer1_action`, `layer1_regex`, `layer2_llm`, `auditor_fallback`) untuk memantau efisiensi biaya dan akurasi dari waktu ke waktu.

---

## 4. Peta Prioritas Solusi (Urutan Pelaksanaan yang Direkomendasikan)

Agar pengembangan fitur **pop-up mengirim auto-text** berjalan bersih tanpa regresi terhadap 188 pengujian yang sudah ada, urutan langkah yang direkomendasikan adalah sebagai berikut:

1. **Tahap P1 (Fondasi Kontrak & Uji):** Buat 4 skema JSON di `verifat-bot/contracts/`, tambah `tests/conftest.py` dan `pytest-cov`, serta tambahkan atribut `needs_llm` dan `confidence` pada `Decision`.
2. **Tahap P2 (Refaktor Modular Terarah):** Pecah `dialogue.py:advance()`, perkenalkan `OutboundMessage` dan antarmuka `WhatsAppTransport`, serta ganti *polling* 0,5 detik dengan `asyncio.Event` + endpoint `/healthz` dan `/readyz`.
3. **Tahap P3 (Implementasi Pop-Up Auto-Text Jalur Aman):**
   - Buka penerimaan `interactive_reply` dan `poll` secara selektif dan tervalidasi kontrak di `intake.py`.
   - Aktifkan `GoWAAdapter` dengan mode pilihan (`poll` stabil untuk pilot lokal, atau `interactive` eksperimental dengan *fallback* otomatis ke menu bernomor).
   - Siapkan `CloudAPITransport` (Meta WhatsApp Cloud API resmi) untuk *Reply Buttons* (<= 3) dan *List Message Pop-Up* (<= 10) saat beralih ke produksi.
4. **Tahap P4 (Observabilitas & Kualitas Berkelanjutan):** Aktifkan metrik rasio Lapis 1 vs Lapis 2, `typing indicator` saat panggilan LLM, serta gerbang `ruff` + `mypy` + `pytest --cov`.
