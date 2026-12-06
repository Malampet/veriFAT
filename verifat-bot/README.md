# Bot WhatsApp Hibrida LLM `veriFAT` (`verifat-bot`)

**Status:** `pilot` / `prototype` (buku uji sintetis 3 unit, tanggal acuan `2026-12-06`, siap ditingkatkan ke DuckDB aktual pada Tahap 3)  
**Rujukan Arsitektur:** [verifat_architecture_blueprint.html](../verifat_architecture_blueprint.html) | [AGENTS.md](../AGENTS.md)

Modul ini menyediakan bot WhatsApp dua arah berbasis GoWA untuk pemantauan harian, mingguan, rentang tanggal bebas, tagihan jatuh tempo, pembelian tempo, laporan bulanan, perbandingan periode, dan peringkat pemasok. Seluruh angka dihitung secara deterministik dengan `Decimal` di Python sehingga risiko angka karangan adalah 0%.

---

## 1. Arsitektur Inti dan Peta Berkas untuk Agen Baru

Agen atau pengembang baru cukup membaca peta komponen berikut sebelum mengubah kode:

| Berkas | Peran Utama |
| :--- | :--- |
| `wa_preview/gateway.py` | Endpoint FastAPI `/webhooks/gowa` (verifikasi HMAC), antrean keluar idempoten, dan pabrik `pilot_app()`. |
| `wa_preview/backend.py` | Transaksi SQLite (`journal.sqlite3`), gerbang PII *fail-closed*, pemanggilan Lapis 1 lokal dan Lapis 2 LLM. |
| `wa_preview/dialogue.py` | Router deterministik Lapis 1 (menu 1 sampai 5, perintah rutin, sesi `Session` beserta `last_context`, `recent_turns`, dan `pending_rule`). |
| `wa_preview/business_chat.py` | Pembaca buku uji 3 unit (kas harian 70 hari, kas mingguan/rentang acak, tagihan 8 interval, pembelian tempo, laporan bulanan) serta `_format_invoice_list()`. |
| `wa_preview/card_formatters.py` | **Satu sumber format tunggal (*Single Source of Truth*)** untuk kartu perbandingan periode, peringkat pemasok, pembelian tempo berfilter, dan tagihan terbuka. Memanggil langsung `_format_invoice_list()`. |
| `wa_preview/tools_registry.py` | 7 *tool* JSON Schema deterministik (`get_cash_daily`, `get_cash_range`, `get_open_ap`, `get_credit_purchases`, `get_top_suppliers_ap`, `get_monthly_report`, `compare_periods`) dengan verifikasi hak akses `entity_id` di server dan daftar `allowed_numbers`. |
| `wa_preview/llm/client.py` | Adapter HTTP ringan (`httpx`) untuk `GeminiProvider` (header `x-goog-api-key`, default `gemini-3.5-flash-lite`) dan `OpenAICompatProvider` (siap Ollama lokal), timeout 8 detik, dan `DailyQuotaStore` terpisah (`llm_usage.sqlite3`). |
| `wa_preview/llm/router.py` | Router Lapis 2, memori 3 giliran terakhir, perintah pembelajaran (`ingat:`, `lihat aturan`, `hapus aturan`), tindak lanjut rincian/penyebab, dan delegasi 100% kartu ke `business_chat.py` / `card_formatters.py`. |
| `wa_preview/llm/narrator.py` | Narator Analis (Fase 2B, `Mode=analyst`) yang hanya menyusun 1 sampai 2 kalimat pembuka teraudit di atas kartu angka standar untuk pertanyaan analitik atau penyebab. |
| `wa_preview/llm/auditor.py` | Auditor angka otomatis yang mencocokkan setiap nominal rupiah, persentase, jumlah faktur, tata letak WhatsApp, dan PII terhadap JSON hasil *tool*. |
| `wa_preview/llm/memory.py` | `LearningStore` (`llm_learning.sqlite3`, terisolasi per `company_id`, wajib lolos Gerbang Promosi) dan `MistakeLogger` (`mistake_log.jsonl`, bebas PII). |

### Aturan Desain Mutlak
1. **Satu sumber format tunggal:** Seluruh kartu kas memakai label `Penjualan (kas masuk)` (transfer internal bank ke kas kecil tidak masuk ke `cash_in`). Seluruh kartu tagihan, pembelian tempo, dan peringkat pemasok menampilkan `*Total ...*` tanpa bullet di bagian atas serta daftar bernomor dengan sub-poin `- `.
2. **Nol angka karangan:** Semua perhitungan menggunakan `Decimal` di Python. Jika narasi LLM gagal audit angka, sistem otomatis hanya menampilkan kartu Python deterministik.
3. **Pemisahan data rahasia:** Folder `.pilot/` diabaikan penuh oleh `.gitignore` sehingga kunci API, sandi GoWA, nomor operator, dan SQLite lokal tidak pernah masuk ke Git.
4. **Pemisahan berkas SQLite:** `journal.sqlite3` (antrean/sesi), `llm_usage.sqlite3` (kuota harian), dan `llm_learning.sqlite3` (aturan terkonfirmasi) dipisah agar tidak pernah terjadi kunci tulis (*database locked*).

---

## 2. Konfigurasi LLM Terenkripsi (`tools/Set-LlmPilotConfig.ps1`)

Skrip `tools/Set-LlmPilotConfig.ps1` menyimpan konfigurasi dan kunci API secara terenkripsi menggunakan DPAPI Windows ke `.pilot\connection\llm.xml` (di luar Git). Skrip `tools/Start-WhatsAppPilot.ps1` otomatis memuat berkas ini saat layanan dijalankan.

### Aktivasi Gemini API (Mode Analis Fase 2B)
```powershell
powershell -ExecutionPolicy Bypass -File .\tools\Set-LlmPilotConfig.ps1 -Provider gemini -Model gemini-3.5-flash-lite -Mode analyst -Enable
```
Anda akan diminta memasukkan Gemini API Key secara tersembunyi (*SecureString*). Mode `router` (Fase 2A, tanpa narator 1 kalimat) juga tersedia lewat `-Mode router`.

### Beralih ke Ollama Lokal (Tanpa Cloud)
```powershell
powershell -ExecutionPolicy Bypass -File .\tools\Set-LlmPilotConfig.ps1 -Provider openai_compat -Model qwen2.5:7b -BaseUrl http://127.0.0.1:11434/v1 -Mode analyst -Enable
```

### Menonaktifkan Lapisan LLM (Kembali 100% Lokal Deterministik)
```powershell
powershell -ExecutionPolicy Bypass -File .\tools\Set-LlmPilotConfig.ps1 -Disable
```

---

## 3. Fitur Percakapan dan Perintah Pembelajaran Mandiri

### Menu dan Pertanyaan Standar (Lapis 1, 0 Panggilan LLM)
- Menu utama: `menu`, `1` (Kas hari ini), `2` (Tagihan), `3` (Laporan), `4` (Ganti unit), `5` (Bantuan petugas).
- Rentang kas bebas: `mingguan kuliner 3 okt sampai 9 okt 2026`, `kas kuliner 10 nov sampai 14 nov 2026`, lalu balas `rincian`.
- Tagihan tempo 8 interval (`7/14/21/21+`): `tagihan ritel`, `tagihan lewat tempo kuliner`, lalu balas `rincian`.
- Laporan bulanan uji: `bulanan ritel november`, `bulanan kuliner oktober`.

### Pertanyaan Bahasa Bebas dan Analitik (Lapis 2 Hibrida LLM)
- `Apakah penjualan ritel hari ini menurun ?`
- `komparasi laporan semua kas antara tgl 1 dan 2 desember` lalu balas `kenapa penjualan menurun ?`
- `berapa tagihan pada bulan ini yg belum dibayar?` lalu balas `aku minta rinciannya`
- `pemasok mana di ritel yang paling besar tagihannya?`
- `berapa laba unit ritel di bulan november ?`

### Pembelajaran Mandiri Terkonfirmasi (*Learning by Mistake*)
Seluruh perintah aturan berjalan lokal (0 panggilan LLM), terisolasi per `company_id`, menolak PII maupun upaya mengubah hak akses atau angka laporan, serta wajib melalui konfirmasi Gerbang Promosi:
- `ingat: <aturan singkat>` (misalnya `ingat: kalau aku sebut omzet harian maksudnya kas masuk`), lalu balas `ya` untuk mengaktifkan atau `tidak` untuk membatalkan.
- `lihat aturan` untuk meninjau daftar aturan aktif perusahaan.
- `hapus aturan <nomor>` untuk menghapus aturan tertentu.
- Koreksi langsung di tengah percakapan (seperti `salah, maksudku bulan November`) otomatis dibaca melalui memori 3 giliran terakhir dan dicatat bebas PII ke `.pilot/kas/mistake_log.jsonl`.

---

## 4. Cakupan Buku Uji Sintetis (`examples/`)

Tiga unit usaha (`bu_01_fnb` Kuliner dan Restoran, `bu_02_retail` Perdagangan Ritel Modern, `bu_03_services` Jasa Konsultasi Korporasi) serta buku simulasi `Alpha`:
- **Kas harian (`examples/daily_transactions.csv`):** 70 hari (`2026-09-28` sampai `2026-12-06`, 420 baris), tersambung penuh dengan kas mingguan pada `examples/duckdb_snapshot.json`.
- **Pembelian tempo & tagihan (`credit_purchases`):** 42 faktur uji (14 faktur per unit, `as_of = 2026-12-06`) mencakup 8 kelompok umur dan validasi pelunasan tidak melebihi kas keluar harian maupun mingguan.
- **Laporan bulanan (`monthly_reports`):** Oktober dan November 2026 per unit dengan pembanding `MoM` aktual (November) dan `n.a.` (Oktober).

---

## 5. Cara Menjalankan dan Verifikasi Otomatis

Jalankan perintah berikut dari folder `verifat-bot` di PowerShell (memakai lingkungan Python `%USERPROFILE%\.verifat-web`):

```powershell
# Uji penuh seluruh modul (harus 100% lulus sebelum rilis)
& "$env:USERPROFILE\.verifat-web\Scripts\python.exe" -B -m pytest tests -q -p no:cacheprovider

# Uji cepat interaktif di terminal tanpa WhatsApp / Docker
& '.\Mulai Bot.cmd' --tur
& '.\Mulai Bot.cmd' --demo
& '.\Mulai Bot.cmd' --alpha
```

Untuk penautan perangkat WhatsApp GoWA dan isolasi lingkungan uji, lihat [docs/whatsapp-perangkat.md](./docs/whatsapp-perangkat.md) dan [docs/uji-gowa.md](./docs/uji-gowa.md).
