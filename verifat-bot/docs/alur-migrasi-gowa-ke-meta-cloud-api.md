# Alur Migrasi `verifat-bot` dari GoWA ke Meta WhatsApp Cloud API

**Status:** `approved`  
**Cakupan:** Panduan bertahap perpindahan lapisan transport WhatsApp dari GoWA lokal (`whatsmeow`) ke Meta WhatsApp Cloud API resmi, termasuk aktivasi *Ice Breakers* dan *Slash Commands* (`/`) dengan balasan bot berformat teks rapi.

---

## 1. Gambaran Arsitektur Migrasi

Logika inti `verifat-bot` (`dialogue.py`, `backend.py`, `tools_registry.py`, `card_formatters.py`, `llm/`, serta basis data sesi SQLite) tidak terikat pada GoWA. Hanya tiga titik tepi yang berubah saat berpindah ke Meta WhatsApp Cloud API:

| Komponen | Mode GoWA (Lokal) | Mode Meta WhatsApp Cloud API | Status di Kode |
| :--- | :--- | :--- | :--- |
| Pengirim pesan keluar | `GoWATransport` (`POST /send/message`) | `CloudAPITransport` (`POST /v22.0/<PHONE_NUMBER_ID>/messages`) | `CloudAPITransport` sudah tersedia di `wa_preview/transport.py` |
| Penerima webhook masuk | `POST /webhooks/gowa` | `GET` (verifikasi) dan `POST /webhooks/meta` | Perlu ditambah saat migrasi dimulai |
| Pengurai payload masuk | `intake.authorized_turn` (format GoWA) | Adapter normalisasi `entry[].changes[].value.messages[]` ke `Turn` | Perlu ditambah saat migrasi dimulai |
| Pemantik sebelum kirim | Tidak tersedia pada GoWA | *Ice Breakers* (4 tombol awal) dan *Slash Commands* (`/`) | Didaftarkan lewat endpoint `conversational_automation` |
| Format balasan bot | Teks vertikal rapi (`mode=text`) | Teks vertikal rapi (`mode=text`) | Sudah aktif sebagai bawaan |

---

## 2. Prasyarat Sebelum Memulai Migrasi

Siapkan seluruh komponen berikut sebelum menyentuh kode:

1. **Akun Meta Business Portfolio dan Aplikasi Meta Developers:**
   - Buat aplikasi bertipe **Business** di Meta for Developers dan tambahkan produk **WhatsApp**.
   - Siapkan **System User** dengan *Permanent Access Token* (izin `whatsapp_business_messaging` dan `whatsapp_business_management`).
2. **Nomor WhatsApp Bisnis:**
   - Gunakan satu nomor khusus baru yang belum terdaftar di WhatsApp reguler, atau aktifkan mode *Coexistence* jika ingin nomor WhatsApp Business App tetap dipakai bersamaan.
   - Catat `PHONE_NUMBER_ID`, `WABA_ID`, `APP_SECRET`, dan buat `META_VERIFY_TOKEN` acak (minimal 32 karakter).
3. **Metode Pembayaran Meta Business:**
   - Meta menyediakan kuota gratis 1.000 pesan layanan (*service messages*) per bulan per nomor untuk balasan yang dipicu pengguna.
   - Pasang metode pembayaran di Meta Business Manager agar pengiriman tidak terhenti otomatis apabila trafik melebihi 1.000 pesan per bulan.
4. **Alamat HTTPS Publik untuk Webhook:**
   - Meta Cloud API mewajibkan URL webhook berprotokol HTTPS dengan sertifikat TLS valid (misalnya melalui Cloudflare Tunnel, reverse proxy Nginx/Caddy di VPS, atau layanan tunnel lain yang mengarah ke `127.0.0.1:18765`).

---

## 3. Alur Migrasi Bertahap (6 Tahap)

```mermaid
flowchart TD
    A["1. Siapkan Meta App, Nomor, dan Token Permanen"] --> B["2. Pasang HTTPS Webhook Publik"]
    B --> C["3. Aktifkan Endpoint /webhooks/meta dan Adapter Turn"]
    C --> D["4. Sambungkan CloudAPITransport dan Mode Teks"]
    D --> E["5. Daftarkan Ice Breakers dan Slash Commands"]
    E --> F["6. Uji Ujung ke Ujung dan Cutover Produksi"]
```

### Tahap 1: Siapkan Konfigurasi Lingkungan (Rahasia Terpisah)
Simpan kredensial Meta di berkas konfigurasi terenkripsi (sejajar dengan `.pilot/connection/`) tanpa menaruh nilai asli di repositori Git:

```text
VERIFAT_BOT_PROVIDER=meta_cloud
VERIFAT_BOT_INTERACTIVE_MODE=text
VERIFAT_BOT_META_PHONE_NUMBER_ID=<PHONE_NUMBER_ID>
VERIFAT_BOT_META_ACCESS_TOKEN=<PERMANENT_ACCESS_TOKEN>
VERIFAT_BOT_META_APP_SECRET=<APP_SECRET>
VERIFAT_BOT_META_VERIFY_TOKEN=<RANDOM_32_BYTE_TOKEN>
VERIFAT_BOT_META_API_VERSION=v22.0
```

### Tahap 2: Ekspos Endpoint HTTPS Webhook
Arahkan domain HTTPS (misalnya `https://bot.domainanda.id/webhooks/meta`) ke layanan `uvicorn wa_preview.gateway:pilot_app` lokal pada port `18765`. Pastikan endpoint hanya membuka jalur `/webhooks/meta`, `/healthz`, dan `/readyz`.

### Tahap 3: Tambah Penerima Webhook Meta di `gateway.py` dan `intake.py`
Saat migrasi dikerjakan, lakukan tiga penambahan terarah tanpa mengubah logika bisnis di `dialogue.py` atau `tools_registry.py`:
1. **`GET /webhooks/meta`**: baca parameter `hub.mode`, `hub.verify_token`, dan `hub.challenge`. Jika cocok dengan `VERIFAT_BOT_META_VERIFY_TOKEN`, kembalikan `hub.challenge` dengan status `200` teks polos; jika tidak cocok, kembalikan `403`.
2. **`POST /webhooks/meta`**:
   - Validasi header `X-Hub-Signature-256` menggunakan HMAC-SHA256 atas *raw bytes* body memakai `VERIFAT_BOT_META_APP_SECRET` (wajib *fail-closed* dengan status `401` jika tidak cocok).
   - Abaikan payload status pengiriman (`statuses[]`) agar tidak memicu balasan ganda, lalu proses objek `messages[]` bertipe `text` (termasuk kiriman dari ketukan *Ice Breakers* dan *Slash Commands* yang otomatis tiba sebagai `messages[].text.body`).
   - Petakan nomor pengirim (`from`, format `628XXXXXXXXXX`) ke `directory` otorisasi operator yang sama, lalu bangun `Turn` dan masukkan ke `backend.enqueue()`.
3. **Dukungan Awalan `/` di `dialogue.py`**:
   - Petakan perintah slash agar langsung diarahkan ke perintah standar Lapis 1 (misalnya `/kas` menjadi `kas hari ini`, `/tagihan` menjadi `tagihan`, `/laporan` menjadi `laporan`, `/unit` menjadi `ganti unit`, `/menu` menjadi `menu`).

### Tahap 4: Aktifkan `CloudAPITransport` pada `Sender`
Di `wa_preview/gateway.py`, pilih transport berdasarkan `VERIFAT_BOT_PROVIDER`:
- Jika `gowa`: gunakan `GoWATransport(client, mode="text", metrics=metrics)`.
- Jika `meta_cloud`: gunakan `CloudAPITransport(phone_number_id=..., access_token=..., api_version=...)` yang sudah tersedia di [transport.py](file:///d:/Project/SOT_veriFAT_2/verifat-bot/wa_preview/transport.py).
- Pastikan `VERIFAT_BOT_INTERACTIVE_MODE=text` tetap aktif sehingga setiap balasan bot keluar sebagai teks vertikal rapi tanpa tombol atau pop-up.

### Tahap 5: Daftarkan Ice Breakers dan Slash Commands (`/`)
Setelah webhook Meta terverifikasi (centang hijau di Meta App Dashboard dan berlangganan field `messages`), daftarkan komponen pra-kirim sekali saja melalui endpoint Meta Graph API:

`POST https://graph.facebook.com/v22.0/<PHONE_NUMBER_ID>/conversational_automation`

Header:
- `Authorization: Bearer <PERMANENT_ACCESS_TOKEN>`
- `Content-Type: application/json`

Contoh isi JSON (maksimal 4 *Ice Breakers* hingga 80 karakter tanpa emoji, dan hingga 30 *Slash Commands*):

```json
{
  "prompts": [
    "Kas hari ini",
    "Tagihan pekan ini",
    "Laporan bulanan",
    "Buka menu utama"
  ],
  "commands": [
    {
      "command_name": "kas",
      "command_description": "Cek posisi kas harian unit aktif"
    },
    {
      "command_name": "tagihan",
      "command_description": "Cek tagihan dan utang usaha terbuka"
    },
    {
      "command_name": "laporan",
      "command_description": "Pilih siklus laporan keuangan"
    },
    {
      "command_name": "unit",
      "command_description": "Ganti unit bisnis aktif"
    },
    {
      "command_name": "menu",
      "command_description": "Tampilkan ringkasan menu bantuan"
    }
  ]
}
```

Untuk memverifikasi hasil pendaftaran, panggil:
`GET https://graph.facebook.com/v22.0/<PHONE_NUMBER_ID>?fields=conversational_automation`

### Tahap 6: Uji Ujung ke Ujung dan Cutover
1. Buka chat baru (kosong) ke nomor bisnis Meta dari HP uji: pastikan 4 tombol *Ice Breakers* tampil otomatis sebelum mengirim pesan.
2. Ketuk salah satu *Ice Breakers* (misalnya `Kas hari ini`): pastikan pesan terkirim otomatis dan bot membalas dalam format teks vertikal rapi tanpa pop-up.
3. Ketik `/` di kolom pesan pada chat yang sudah terisi: pastikan pop-up daftar perintah (`/kas`, `/tagihan`, `/laporan`, `/unit`, `/menu`) muncul otomatis sebelum dikirim.
4. Uji pesan duplikat, tanda tangan salah (`401`), pesan berisi PII (ditolak *fail-closed*), dan `GET /readyz` (`200`).
5. Setelah seluruh uji lulus, hentikan kontainer GoWA pilot jika tidak lagi digunakan.

---

## 4. Prosedur Kembali ke GoWA (*Rollback*)

Apabila terjadi kendala pada sisi Meta Cloud API atau tunnel HTTPS, layanan dapat langsung dikembalikan ke GoWA tanpa mengubah kode bisnis:
1. Ubah `VERIFAT_BOT_PROVIDER=gowa` dan pertahankan `VERIFAT_BOT_INTERACTIVE_MODE=text`.
2. Jalankan kembali [Start-WhatsAppPilot.ps1](file:///d:/Project/SOT_veriFAT_2/verifat-bot/tools/Start-WhatsAppPilot.ps1).
3. Pastikan `GET http://127.0.0.1:18765/readyz` mengembalikan status `200` (`ready`).
