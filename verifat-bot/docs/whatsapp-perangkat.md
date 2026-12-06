# Menggunakan Finance-bot di WhatsApp

Gunakan nomor pribadi yang didaftarkan untuk mengirim **menu** ke nomor bot. Bot hanya menerima teks di chat pribadi. Pengujian ini memakai buku kas sintetis Kuliner, Ritel, dan Jasa. Simulasi Alpha tetap tersedia di terminal. Tidak ada laporan produksi yang dikirim oleh sambungan uji ini.

Untuk mengecek satu hari, ketik **Kas Ritel ada tanggal berapa?**. Balas **tdk** saat bot menanyakan PDF, pilih **6 Desember 2026**, lalu ketik **Kenapa saldo turun?**. Pada perangkat, kata **hari ini** mengikuti tanggal pesan di Jakarta.

## Menyalakan kembali di Windows

Docker Desktop dan komputer tempat backend berjalan perlu tetap aktif. Setelah komputer dimulai ulang, jalankan perintah ini dari folder bot. Skrip memakai kembali sesi perangkat yang tersimpan. Skrip tidak meminta kode baru atau mengirim pesan.

```powershell
& '.\tools\Start-WhatsAppPilot.ps1'
```

GoWA khusus bot memakai port lokal 13011 dan volume Docker `verifat-bot-pilot-session`. Backend mendengarkan pada 127.0.0.1 port 18765. Pengirim laporan lama menggunakan port yang terpisah. Kunci lokal dilindungi DPAPI Windows untuk akun pengguna yang menyiapkannya. Simpan folder `.pilot` secara privat.

## Penautan dan pencabutan

Pada perangkat utama, buka **Perangkat tertaut** untuk melihat atau melepas sesi bot. Di Android, menu ini tersedia melalui tombol ⋮. Di iPhone, buka Pengaturan WhatsApp. Jika perlu menautkan ulang dengan nomor telepon, masukkan kode delapan karakter dari komputer ke WhatsApp pada HP bot. Jangan bagikan kode SMS atau PIN. [Panduan WhatsApp](https://faq.whatsapp.com/1324084875126592/)

Untuk menahan balasan tanpa melepas perangkat, nonaktifkan izin operator dengan mengisi `.pilot/kas/operator.json` dengan `null`. Menghapus berkas tersebut juga mencabut izin untuk pesan berikutnya. Lihat [panduan jurnal dan bukti pengiriman](./uji-gowa.md) untuk menangani balasan yang belum terkonfirmasi.
