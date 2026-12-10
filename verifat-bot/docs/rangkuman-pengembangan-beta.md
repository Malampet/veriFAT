# Rangkuman Pengembangan `verifat-bot` (Cabang `beta`)

**Status:** `approved`  
**Cabang GitHub:** `beta` (commit `41c9e07`)

Dokumen ini merangkum pekerjaan yang telah selesai dikerjakan pada `verifat-bot`, mulai dari audit sistem, perbaikan dari hasil audit, sampai penambahan dua fitur utama: input multimodal dan peringatan keuangan proaktif.

---

## 1. Audit Sistem dan Perbaikan Fondasi

Pekerjaan dimulai dengan mengaudit keandalan layanan, kontrak data, dan jalur komunikasi WhatsApp pada `verifat-bot`, lalu langsung memperbaiki celah yang ditemukan:

- **Kontrak data dan skema JSON:** menambahkan tujuh berkas skema resmi di `verifat-bot/contracts/` beserta validasi saat proses berjalan di `wa_preview/contracts_runtime.py`.
- **Keandalan layanan gateway:** menambahkan endpoint `/healthz` dan `/readyz`, pembatasan laju permintaan (*rate limiter*), pencatatan metrik di `routing_metrics.sqlite3`, serta penjadwal antrean berbasis `asyncio.Event`.
- **Abstraksi jalur kirim WhatsApp:** memisahkan adapter `GoWATransport` dan `CloudAPITransport` di `wa_preview/transport.py`, mengembalikan mode balasan bawaan ke teks bersih (`VERIFAT_BOT_INTERACTIVE_MODE=text`), dan menyiapkan panduan migrasi resmi di `verifat-bot/docs/alur-migrasi-gowa-ke-meta-cloud-api.md`.
- **Standar mutu kode:** menambahkan `pyproject.toml` dengan pemeriksaan `ruff`, `mypy`, dan ambang cakupan uji `pytest-cov` minimal 85 persen.

---

## 2. Fitur Baru 1: Input Multimodal (Pesan Suara dan Foto Faktur)

Bot kini menerima pesan suara dan foto faktur pembelian tempo melalui alur kerja yang sama dengan pesan teks, lengkap dengan konfirmasi manusia sebelum data disimpan.

- **Unduh media GoWA di memori (`wa_preview/media.py`):** membaca media dua tahap dari `results.file_path` langsung di memori tanpa membuat berkas sementara, dilengkapi batas ukuran 2 MB untuk audio dan 5 MB untuk gambar, perbaikan rotasi EXIF, serta perlindungan *path traversal*.
- **Transkripsi pesan suara lokal (`wa_preview/voice.py`):** memakai `faster-whisper` model `small` (INT8) pada CPU secara bawaan agar stabil tanpa ketergantungan pustaka CUDA, dengan batas durasi 60 detik, percobaan ulang untuk klip pendek di bawah 15 detik, dan penyaringan PII.
- **Ekstraksi foto faktur tempo (`wa_preview/invoice_ocr.py` dan `wa_preview/invoice_store.py`):** mengekstrak pemasok, nomor faktur, tanggal, jatuh tempo, dan nominal menggunakan Gemini Vision dengan batas kuota harian, pemformatan nomor faktur panjang agar aman terhadap `pii_guard`, serta draf lokal pada `pending_invoices.sqlite3` yang bisa disunting cepat (`ubah ...`) sebelum dikonfirmasi.
- **Perbaikan audit tiga arah:** memindahkan unduh media dan transkripsi ke luar kunci transaksi SQLite `BEGIN IMMEDIATE` agar webhook tidak terkena galat 503, menambahkan pengenalan angka lisan bahasa Indonesia (`satu` sampai `sepuluh`, `unit 2`), serta menutup celah isolasi lintas entitas dan duplikasi faktur.

---

## 3. Fitur Baru 2: Peringatan Keuangan Proaktif dan Registri Konfigurasi

Bot kini dapat mengirim peringatan keuangan terjadwal secara otomatis, sekaligus menyediakan kerangka terpusat untuk menambah jenis peringatan baru di kemudian hari.

- **Penyimpanan dan idempotensi (`wa_preview/alert_store.py`):** mencatat riwayat peringatan pada `proactive_alerts.sqlite3` dengan masa simpan 7 hari, pencegahan kirim ganda harian per unit, serta fitur tunda (*snooze*).
- **Registri Python terpusat (`wa_preview/alerts.py`):** setiap jenis peringatan didaftarkan satu kali lewat dekorator `@register_alert` dan `AlertSpec`. Jenis yang sudah terdaftar meliputi `ap_due_urgent`, `cash_floor_warning`, `daily_digest`, dan `spend_price_spike` (kerangka kenaikan harga bahan baku di atas 5 persen tanpa angka karangan).
- **Konfigurasi JSON *fail-closed* (`config/alert_rules.json` dan `wa_preview/alert_config.py`):** mengatur status aktif atau nonaktif, jadwal kirim WIB, nilai ambang batas, penimpaan per unit (`entity_overrides`), dan bendera `include_reply_hint` yang disetel `false` secara bawaan agar footer kutipan tidak muncul sementara mesin kutipan tetap tersimpan utuh.
- **Integrasi dinamis dan panduan:** `gateway.py` (termasuk endpoint `GET /admin/alerts/rules`), `backend.py` (`tes peringatan`), dan `tools/Trigger-PilotAlert.ps1` (`-List` dan `-AlertType`) otomatis membaca daftar aturan dari registri. Prosedur penambahan jenis peringatan baru dicatat di `verifat-bot/docs/panduan-menambah-peringatan.md`.

---

## 4. Hasil Verifikasi Akhir

- `pytest tests --cov=wa_preview --cov-fail-under=85`: 279 uji lulus.
- `ruff check wa_preview tests`: nol pelanggaran.
- `mypy wa_preview`: nol galat pada 35 berkas sumber.
- `python tools/validate_phase1_contracts.py`: lulus.
- Pengiriman uji langsung pada perangkat pilot lokal (`127.0.0.1:18765` dan GoWA `127.0.0.1:13011`): pesan teks, suara, peringatan terjadwal, dan simulasi peringatan kenaikan harga bahan baku berjalan normal.
