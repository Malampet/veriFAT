# Menguji GoWA pada Finance-bot

**Untuk mencoba sekarang, buka [Coba Alur Bot.cmd](../Coba%20Alur%20Bot.cmd).** Tur memakai buku sintetis dan pengirim tiruan. Permintaan bertanda tangan masuk ke aplikasi FastAPI di proses yang sama melalui [HTTPX ASGITransport](https://www.python-httpx.org/advanced/transports/#asgi-transport). Tidak ada server yang perlu dijalankan. Untuk mengetik sendiri lewat jalur ini, jalankan `& '.\Mulai Bot.cmd' --webhook` di PowerShell dari folder bot.

## Coba balasan singkat dan kutipan

Mulai sesi baru, lalu ketik satu pesan setiap kali bot selesai menjawab.

```text
kas ritel hari ini
balas 1 tdk
balas 2 boleh
kas jasa hari ini
balas 2 boleh
```

Balasan kedua membuka ringkasan Ritel. Balasan ketiga membuka rinciannya. Setelah berpindah ke Jasa, kutipan nomor 2 sudah kedaluwarsa. Bot meminta Anda memulai permintaan baru. Tanpa kutipan, `boleh` mengikuti tawaran yang aktif. Pada daftar tanggal, bot masih memerlukan nomor pilihan atau satu tanggal.

## Apa yang terjadi pada satu pesan?

1. [Penerima](../wa_preview/intake.py) memeriksa tanda tangan pada isi permintaan asli sesuai [format GoWA](https://github.com/aldinokemal/go-whatsapp-web-multidevice/blob/aaab790e16862a163965b9b33330e03aceac5ad5/docs/webhook-payload.md#security). Hanya pesan teks pribadi dari perangkat dan operator yang terdaftar yang dapat membuka sesi.
2. [Endpoint](../wa_preview/gateway.py) menyimpan pekerjaan di SQLite sebelum mengembalikan `202 queued`. Kiriman ulang dari pesan yang sama menghasilkan `202 duplicate`. Pesan di luar cakupan menghasilkan `202 ignored`. Tanda tangan yang keliru menghasilkan `401`. Respons HTTP tidak memuat jawaban keuangan.
3. [Inti percakapan](../wa_preview/backend.py) membaca urutan pesan, memeriksa akses, dan meminta hasil dari buku yang sesuai. `replied_to_id` dicocokkan dengan ID balasan terkonfirmasi milik sesi itu. Teks kutipan tidak dijadikan sumber angka. Perubahan izin diperiksa lagi sebelum pengiriman.
4. [Pengirim veriFAT](../../engine/whatsapp_outbound.py) memeriksa isi balasan dan menyimpan bukti per penerima. ID keluar yang terkonfirmasi mengaktifkan pertanyaan berikutnya. Distribusi laporan resmi kepada direksi tetap ditahan.

## Jika proses terputus

Dalam uji perangkat, jurnal dan bukti kirim tersimpan di `.pilot/<buku>/`. Saat proses berjalan kembali, pekerjaan `QUEUED` dilanjutkan. Pekerjaan `PENDING` dicocokkan dengan bukti `SENT` yang memiliki ID keluar. Jika bukti tidak ada, percakapan terkait tetap tertahan. Hentikan uji untuk operator itu dan cocokkan riwayat di perangkat dengan bukti kirim. Belum ada tombol penyelesaian manual untuk kasus tanpa bukti. Hindari menghapus jurnal atau memaksa pengiriman ulang karena pesan mungkin sudah diterima. Pekerjaan dengan akses yang dicabut sebelum pengiriman diberi status `REVOKED`.

Jurnal menyimpan teks permintaan yang lolos pemeriksaan data pribadi sampai pekerjaan disiapkan. Teks yang terdeteksi mengandung data pribadi tidak disimpan. Identitas percakapan dan ID pesan di jurnal disamarkan dengan hash. Sesi, status, dan berkas bukti tetap tersimpan pada uji perangkat. Batasi akses ke folder `.pilot`, termasuk `operator.json` yang berisi identitas tujuan. Folder ini dikecualikan dari Git. Tur menyimpan jurnal di folder sementara dan membersihkannya ketika sesi ditutup normal.

## Jalur perangkat khusus untuk tahap berikutnya

Untuk instalasi Docker Desktop pada komputer ini, ikuti [panduan perangkat WhatsApp](./whatsapp-perangkat.md). Bagian berikut menjelaskan konfigurasi manual.

**Mode ini dapat mengirim pesan sungguhan.** Kedua peluncur demo Windows tetap memakai mode lokal. Aplikasi `pilot_app` melayani satu perangkat, satu operator pribadi, dan satu buku sintetis. Grup, tombol, dan pesan media berada di luar cakupan uji. Jalur ini memakai konfigurasi dan berkas bukti kirim tersendiri.

Pada komputer uji dengan GoWA terpisah, tentukan pengaturan berikut di lingkungan proses. Jangan menaruh kredensial di repositori.

| Pengaturan | Isi |
| --- | --- |
| `VERIFAT_BOT_MODE` dan `VERIFAT_BOT_BOOK` | `device-pilot` dan pilihan `kas` atau `alpha` |
| `VERIFAT_BOT_SECRET` | Kunci acak privat minimal 32 bita, cocok dengan `WHATSAPP_WEBHOOK_SECRET` GoWA uji |
| `VERIFAT_BOT_DEVICE_JID` dan `VERIFAT_BOT_SLOT` | JID perangkat yang tertera di `device_id` pesan dan ID sesi GoWA yang dipakai untuk mengirim |
| `VERIFAT_BOT_GOWA_PORT`, `VERIFAT_BOT_USER`, `VERIFAT_BOT_PASSWORD` | Port REST GoWA di komputer yang sama dan kredensial khusus uji |
| `.pilot/<buku>/operator.json` | Satu string JSON berisi JID pribadi operator dengan akhiran `@s.whatsapp.net`. Hapus berkas atau isi `null` untuk mencabut izin. Pesan yang sudah diserahkan kepada GoWA tidak bisa ditarik dengan cara ini. |

Jika perangkat dan operator sudah siap, jalankan satu proses dari folder bot. Untuk GoWA yang berjalan langsung pada host yang sama, contoh di bawah memakai `http://127.0.0.1:8765/webhooks/gowa`. Skrip Docker Desktop di komputer ini memakai `http://host.docker.internal:18765/webhooks/gowa`. Akses dari kontainer telah diperiksa dengan permintaan bertanda tangan.

```powershell
& "$env:USERPROFILE\.verifat-web\Scripts\python.exe" -B -m uvicorn wa_preview.gateway:pilot_app --factory --host 127.0.0.1 --port 8765 --workers 1 --no-access-log
```

Pada uji perangkat, tanggal relatif mengikuti waktu pesan di Jakarta. Gunakan tanggal eksplisit `06-12-26` untuk membandingkan dengan tur. Buku dipilih saat aplikasi dimulai. Teks dari pengirim tidak dapat beralih ke buku perusahaan lain. Hentikan proses dengan Ctrl+C saat selesai.
