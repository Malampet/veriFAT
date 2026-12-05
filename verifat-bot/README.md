# Bot lokal veriFAT

Untuk chat di perangkat yang ditautkan, baca [panduan WhatsApp](./docs/whatsapp-perangkat.md).

Dari HP, baca [hasil percakapan Ritel dan Alpha](./docs/hasil-percakapan.md).

**Ingin melihat contohnya dulu?** Klik dua kali [Coba Alur Bot.cmd](./Coba%20Alur%20Bot.cmd). Dua percakapan akan diputar melalui endpoint FastAPI dan pengirim GoWA tiruan di komputer Anda. Jendela tetap terbuka sampai Anda menekan tombol. Tidak perlu akun WhatsApp, pemindaian QR, atau Docker.

**Ingin mengetik sendiri?** Buka [Mulai Bot.cmd](./Mulai%20Bot.cmd). Tanggal percakapan ditetapkan ke **6 Desember 2026** di Jakarta supaya `hari ini` dan `kemarin` selalu memberi hasil yang bisa dibandingkan. Pilihan PDF hanya dicatat selama sesi, tanpa membuat berkas. Ketik `keluar` untuk selesai.

## Cari tanggal, lalu tanyakan perubahan saldo

Ketik satu pesan per baris dan tunggu jawaban bot.

```text
Kas Ritel ada tanggal berapa?
tdk
6 Desember
Kenapa saldo turun?
Untuk apa pembayarannya?
```

Setelah pilihan PDF, bot menampilkan tanggal yang tersedia. Untuk Ritel, `6 Desember`, `06-12-26`, `06-12-2026`, dan balasan `6` pada pertanyaan tanggal membuka hari yang sama. **Saldo turun Rp 16.000.000** karena Rp 69.000.000 masuk dan Rp 85.000.000 keluar. Buku uji belum mencatat penerima atau tujuan pembayaran. Coba juga `kas ritel 29-11-26` untuk melihat tawaran pekan ketika data harian kosong. Balas `boleh` untuk menerima tawaran atau `nggak dulu` untuk melewatinya.

## Uji harga dan volume di buku Alpha

```text
demo alpha
Kalau harga naik 5%?
tdk
Kalau volumenya juga turun 5%?
```

Buku sintetis Alpha mencakup triwulan I 2026. **Laba bersih dasar Rp 135,00** menjadi **Rp 149,85** jika harga naik 5%. Jika volume juga turun 5%, hasilnya **Rp 139,66**, atau Rp 4,66 di atas laba dasar. Nominal kecil ini berasal dari buku pengujian veriFAT Web. Bot mempertahankan asumsi harga selama pertanyaan lanjutan dan menghitung ulang hasilnya dengan mesin yang sama. Ketik `batal` untuk memulai skenario baru.

`demo alpha` dan `demo kas` membuka sesi baru di terminal. Buku Alpha terpisah dari Kuliner, Ritel, dan Jasa. Perintah pindah buku tidak memberi hak akses di perangkat WhatsApp.

## Cara lain untuk bertanya

| Yang ingin dicoba | Pesan |
| --- | --- |
| Mengutip pesan sebelumnya | Ketik `balas 2 boleh` jika tawaran aktif ada pada pesan **Bot (2)**. Angka ini merujuk ke pesan bot. Saat memilih hari dari rentang tanggal, ketik tanggal kalender. |
| Meminta contoh | `bantuan kas`, `contoh laporan`, `bantuan simulasi` |
| Memilih satu tanggal | `lap hrian kuliner`, lalu `05-12-26` atau `05-12-2026` saat ditanya |
| Menjawab tawaran rincian | Setelah `kas ritel hari ini`, coba `boleh dong` atau `iya, boleh`. Balas `nggak dulu` untuk melewati tawaran. |
| Menanyakan satu angka | Setelah ringkasan, ketik `saya mau lihat kas masuk` atau `berapa kas keluarnya?`. Bot memakai unit dan periode yang sedang dibahas. |
| Mencoba salah ketik pada nama unit | `kas jsa 05-12-26`, lalu `y` jika unit yang dimaksud Jasa |
| Memakai bahasa sehari-hari | `kas jasa kemarin`, `kas ritel pada tanggal 5 Desember 2026` |
| Memperbaiki tanggal | `ganti tanggal`, lalu `6 Des 26` |
| Membandingkan pekan | `lap mgg jasa 23 Nov sampai 6 Des 2026` |
| Melihat belanja dan tagihan terbuka | `belanja kuliner bulan lalu`, lalu `iya` |
| Berpindah unit | `ganti unit`, lalu nama atau nomor dari daftar |
| Memilih siklus atau menanyakan status | `lap`, `bulan lalu`, `triwulan lalu`, `tahun lalu` |
| Menyiapkan pertanyaan untuk tim keuangan | `petugas` setelah ringkasan, lalu `ya` atau `batal` untuk draf lokal |

Untuk tanggal dengan dua digit tahun, `26` dibaca sebagai 2026. Gunakan empat digit untuk tahun sebelum 2000. Tanggal ISO dan nama bulan Indonesia juga diterima. Jika tahun dihilangkan, bot mengacu pada tahun simulasi. Untuk mingguan, kedua batas rentang ikut dihitung. Bot menampilkan tiap pekan utuh dan menyebut tanggal yang belum tercakup.

## Asal angka

**Kuliner dan Restoran**, **Perdagangan Ritel Modern**, dan **Jasa Konsultasi Korporasi** memiliki buku masing-masing. Sumber tercantum pada tiap hasil. Saldo dihitung sampai sen dan dibulatkan ke rupiah saat ditampilkan.

| Periode | Sumber |
| --- | --- |
| Pekan 2 sampai 29 November 2026 dan 7 Desember 2026 sampai 3 Januari 2027 | 24 catatan kas dari `fact_cash_weekly` DuckDB dummy |
| 30 November sampai 6 Desember 2026 | 42 transaksi dummy bertanggal dalam `examples/daily_transactions.csv`. Saldo awal tiap unit berasal dari penutupan 29 November. Total arus bersih sepekan sengaja dibuat nol agar saldo akhir cocok dengan pembukaan 7 Desember. |
| November 2026 | Tiga catatan `fact_spend_monthly` untuk belanja dan tagihan. Laporan keuangan resmi memerlukan bukti dan izin distribusi veriFAT. |

`examples/duckdb_snapshot.json` menyimpan cuplikan tetap dan SHA-256 berkas sumber. Cuplikan diambil secara baca saja dari `E:\Project Gemini\Autonomus FAT\veriFAT_1\state\analytics\verifat_history.duckdb`. Pembaruan data memerlukan ekspor ulang melalui `wa_preview.business_examples.extract_snapshot`. Paket DuckDB diperlukan saat ekspor. Demo memuat kedua buku dari folder bot dan memeriksa kecocokan saldo sebelum sesi dimulai.

Cuplikan [buku Alpha](./examples/alpha_simulation.json) memuat masukan simulasi dan 20 pemeriksaan dari buku uji veriFAT Web. Bot memeriksa versi dan kelengkapan buku sebelum menghitung laba. Untuk membuat ulang cuplikan dari data uji, jalankan `python -B -m wa_preview.build_alpha_case` di lingkungan veriFAT Web.

## Menjalankan ulang

Peluncur memilih Python dari `%USERPROFILE%\.verifat-web` yang sudah terpasang di komputer ini. Kas lokal dapat berjalan dengan Python bawaan Codex. Tur lengkap memerlukan [dependensi veriFAT Web](../web/backend/requirements.txt). Jalankan perintah berikut dari folder bot di PowerShell.

```powershell
& '.\Mulai Bot.cmd' --webhook              # ketik sendiri lewat GoWA tiruan
& '.\Mulai Bot.cmd' --tur                  # putar kedua alur di terminal
& '.\Mulai Bot.cmd' --demo                 # kasus awal tiga unit
& '.\Mulai Bot.cmd' --alpha                # langsung buka Alpha
& "$env:USERPROFILE\.verifat-web\Scripts\python.exe" -B -m pytest tests -q -p no:cacheprovider
```

Terminal memakai SQLite dalam memori. Mode `--webhook` memakai berkas sementara yang dibersihkan saat sesi ditutup normal. Keduanya memanggil inti percakapan yang sama. Pengiriman resmi dan aturan veriFAT tetap mengikuti konfigurasi yang sudah ada. Untuk rincian teknis, lihat [panduan pengujian GoWA](./docs/uji-gowa.md) dan [keputusan arsitektur](./docs/research/rekomendasi-backend-finance-bot.md).
