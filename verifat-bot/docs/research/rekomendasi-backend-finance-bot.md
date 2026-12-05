# Backend yang saya pilih untuk Finance-bot

5 Desember 2026 · Rekomendasi pengembangan veriFAT

**Pakai GoWA sebagai satu-satunya penghubung WhatsApp dan bangun backend sebagai satu aplikasi Python di folder `verifat-bot`.** Terminal dan WhatsApp memakai alur percakapan yang sama. Mesin keuangan veriFAT tetap menjadi sumber perhitungan. Kalau besok kita memperbaiki cara bot memahami “boleh”, perbaikannya langsung berlaku untuk kedua kanal.

## Di mana tugas GoWA berakhir?

GoWA meneruskan pesan pengguna ke backend melalui *webhook*. Setelah backend menyiapkan jawaban, GoWA mengirimkannya ke WhatsApp. Untuk menentukan arti “boleh”, backend perlu tahu pertanyaan terakhir, unit yang dipilih, dan tanggal laporannya. Konteks itu sudah ada di simulator Python. [Pesan masuk GoWA](https://github.com/aldinokemal/go-whatsapp-web-multidevice/blob/aaab790e16862a163965b9b33330e03aceac5ad5/docs/webhook-payload.md#text-message) · [Sesi bot](../../wa_preview/dialogue.py)

Konfigurasi produksi veriFAT saat ini melayani pengiriman laporan satu arah. Saran saya, siapkan jalur dua arah di lingkungan uji, mulai dari teks. Tombol GoWA masih eksperimental dan perlu dicoba di ponsel. [Konfigurasi](../../../whatsapp_gateway/docker-compose.yml) · [Batas tombol](https://github.com/aldinokemal/go-whatsapp-web-multidevice/blob/aaab790e16862a163965b9b33330e03aceac5ad5/docs/interactive-messages.md#L69-L93)

## Empat keputusan arsitektur

### 1. Satu inti percakapan Python

Pisahkan fungsi yang menangani satu pesan dari pemutar kasus uji. Terminal dan penerima GoWA cukup memanggil fungsi itu. Gunakan kembali `advance` untuk memahami maksud dan `respond` untuk membaca sumber serta menyiapkan jawaban. Preferensi PDF, unit, periode, dan tawaran aktif mengikuti sesi operator. **Alasannya, kasus yang gagal di WhatsApp bisa diulang persis di terminal.** [Dialog](../../wa_preview/dialogue.py) · [Pembaca sumber](../../wa_preview/sources.py) · [Pemutar kasus](../../wa_preview/replay.py)

Dari Raganork, ambil pola memilih hasil lewat balasan. Dari BotsApp, ambil pola mencari lalu membuka hasil dan bantuan per topik. Terapkan di Python. Memakai kedua repo secara utuh akan menambah proses Node.js dan koneksi Baileys, padahal fungsi penghubung sudah ditangani GoWA. [Pilihan Raganork](https://github.com/souravkl11/raganork-md/blob/ec429f6fb2fb1691b4125a851b2a907c81d175d9/plugins/manage.js#L966-L990) · [Pencarian BotsApp](https://github.com/Prince-Mendiratta/BotsApp/blob/219a6ed4e59c9bcf2adf35282e9f4cf45574f38a/modules/news.ts#L66-L111) · [Kajian repo](./2026-12-05-perbandingan-repo-bot-finance.md)

### 2. FastAPI untuk menerima pesan GoWA

Tambahkan satu endpoint di aplikasi bot saat mulai menguji sambungan. Verifikasi tanda tangan pesan, lalu cocokkan pengirim dengan direktori akses untuk menentukan perusahaan dan unit yang boleh dibuka. Teruskan pesan ke inti percakapan. FastAPI sudah digunakan di veriFAT Web dan bisa diuji dengan permintaan tiruan tanpa akun WA. [Penerima lokal](../../wa_preview/intake.py) · [Backend web](../../../web/backend/app.py) · [Pengujian FastAPI](https://fastapi.tiangolo.com/tutorial/testing/)

### 3. SQLite untuk mengingat percakapan

Memori cukup untuk demo terminal. Pada uji GoWA satu komputer, gunakan berkas SQLite khusus bot agar sesi dan pekerjaan balasan bertahan ketika proses dimulai ulang. Pisahkan jurnal menurut perusahaan, perangkat, percakapan, dan operator. PostgreSQL baru layak dipertimbangkan ketika beberapa server perlu berbagi jurnal atau penulisan mulai menghambat balasan. [Jurnal lokal](../../wa_preview/replay.py) · [Transaksi SQLite](https://www.sqlite.org/lang_transaction.html)

**Bedakan ID pesan masuk dan ID pertanyaan keluar.** ID masuk dipakai untuk mengenali kiriman ulang. ID keluar dari GoWA dipakai untuk mencocokkan kutipan. Jika pengguna mengetik “boleh” tanpa kutipan, gunakan tawaran aktif di sesinya. Jika pengguna sudah pindah unit lalu mengutip pertanyaan lama, minta klarifikasi. Simulator saat ini memakai ID masuk sebagai penanda pertanyaan. Ini penyesuaian penting sebelum uji perangkat. [Jurnal simulator](../../wa_preview/replay.py) · [Kutipan GoWA](https://github.com/aldinokemal/go-whatsapp-web-multidevice/blob/aaab790e16862a163965b9b33330e03aceac5ad5/docs/webhook-payload.md#L260-L280)

Catat permintaan dan pekerjaan balasan dalam satu transaksi sebelum mengakui penerimaan. Proses berurutan per percakapan. Saat mengirim, pakai pemeriksaan data pribadi dan `send_with_idempotency` milik veriFAT. Aktifkan tawaran setelah ID keluar terkonfirmasi. Jika konfirmasi terputus, periksa status `PENDING` sebelum memutuskan apakah pesan perlu dikirim ulang. [Pengirim veriFAT](../../../engine/whatsapp_outbound.py#L751)

### 4. Angka berasal dari mesin veriFAT

Untuk kas, baca katalog tiga unit yang sudah ada. Saat data diperbarui, gunakan cuplikan DuckDB baca saja. Periksa akses dan gunakan satu versi buku untuk seluruh angka dalam jawaban. Untuk laporan resmi bulanan, triwulanan, dan tahunan, ikuti bukti baca balik, status konsolidasi, dan izin distribusi `05 - Reporting`. [Pembaca laporan](../../wa_preview/sources.py) · [Akses DuckDB](https://www.duckdb.org/docs/current/connect/concurrency) · [Piagam](../../../AGENTS.md)

Untuk *what-if*, gunakan alur analisis veriFAT yang memeriksa ruang kerja dan asumsi, lalu panggil mesin `simulate`. Tampilkan label “Simulasi”, nilai dasar, hasil, dan selisih. Dengan begitu, jawaban chat bisa dicocokkan dengan analisis web pada buku dan asumsi yang sama. [Alur simulasi](../../../web/backend/app.py#L357) · [Mesin veriFAT](../../../web/backend/finance.py)

## Apa yang dikerjakan lebih dulu?

1. **Sekarang, uji satu percakapan kas sampai tuntas.** “Kas Ritel ada tanggal berapa?” → “6 Desember” → “Kenapa saldo turun?” Pada 6 Desember 2026, Rp69 juta masuk dan Rp85 juta keluar, jadi saldo turun Rp16 juta. Ukur apakah pengguna mendapat jawaban tanpa mengulang unit atau tanggal. Jika ditanya tujuan pembayaran, jelaskan bahwa buku belum mencatatnya. [Transaksi Ritel](../../examples/daily_transactions.csv)
2. **Setelah uji awal, coba simulasi satu unit.** “Kalau harga naik 5%?” → “Kalau volumenya juga turun 5%?” Mulai dari buku uji Alpha triwulan I 2026 yang lulus 20 pemeriksaan. Untuk tiga unit lainnya, lima dari enam pemeriksaan dasar laporan November belum lengkap pada uji sebelumnya. Bandingkan kedua hasil dengan versi buku yang sama. [Hasil uji kelayakan](./2026-12-05-perbandingan-repo-bot-finance.md)
3. **Uji sambungan dengan pesan tiruan, lalu akun khusus.** Putar percakapan kas yang sama lewat terminal dan endpoint. Unit, periode, sumber, dan nominal harus cocok. Coba pesan ganda, kutipan lama, akses yang dicabut, dan proses yang berhenti saat mengirim. Begitu akun tersedia, uji teks di ponsel sebelum mencoba tombol.
