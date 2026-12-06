# Pilihan balasan WhatsApp veriFAT

**Pilihan operator adalah menu A, kas harian dan mingguan B, serta tagihan C.** Ringkasan bulanan, triwulanan, dan tahunan mengikuti pilihan lanjutan yang memuat laba rugi, neraca, arus kas, dan pajak. Pilihan berikut mendokumentasikan contoh yang dibandingkan.

[Menu awal](#menu-awal) · [Kas harian](#kas-harian) · [Kas mingguan](#kas-mingguan) · [Bulanan](#laporan-bulanan) · [Triwulanan](#laporan-triwulanan) · [Tahunan](#laporan-tahunan) · [Tagihan](#tagihan)

## Saat ditanya tanggal mana yang tersedia

Pada uji ulang, kalimat persis dari WhatsApp menghasilkan “Tanggal belum terbaca”. Dalam sesi yang sama, “tanggal berapa saja yang tersedia?” membuka tujuh tanggal. Perbaikan yang saya usulkan adalah mengenali pertanyaan tentang ketersediaan saat bot sedang menunggu tanggal. Eksperimen nanti bisa mengukur berapa kali pengguna harus mengulang pertanyaan.

**Usulan percakapan setelah unit Ritel dipilih**

**Bot**　Kas Ritel mau dicek tanggal berapa?

**Anda**　ada di tgl brp saja yg ready ?

**Bot**　Untuk Ritel, datanya ada setiap hari dari 30 November sampai 6 Desember 2026. Mau lihat tanggal berapa?

**Anda**　6 Des

**Bot**　Saldo akhir Ritel pada 6 Desember 2026 sebesar Rp1.984.573.834. Mau lihat kas masuk dan keluarnya?

Pertanyaan pembuka cukup satu kalimat. Bot menerima `06-12-26`, `06-12-2026`, dan `6 Des`. Bantuan format muncul saat diminta. Jika ada tanggal kosong, bot menyebut tanggal atau rentang yang benar-benar terisi. Saat balasan berupa rentang tanpa nomor pilihan, `6` berarti tanggal 6 jika hanya satu yang cocok. Jika ada dua bulan yang cocok, bot menanyakan bulannya.

## Menu awal

**A. Pilih dengan angka** · paling cepat untuk pengguna baru

> Mau cek apa?\
> 1\. Kas hari ini\
> 2\. Tagihan\
> 3\. Laporan\
> 4\. Bantuan petugas
>
> Balas angka atau langsung ketik pertanyaan.

**B. Langsung ketik permintaan** · membantu pengguna melihat cara bertanya

> Mau mulai dari mana?\
> Ketik salah satu atau tulis pertanyaan sendiri.
>
> Kas Ritel kemarin\
> Tagihan pekan ini\
> Laporan bulanan\
> Bantuan petugas

**C. Mulai dengan satu pertanyaan** · singkat untuk pengguna yang sudah terbiasa

> Halo, hari ini mau cek apa?\
> Bisa tanya soal kas, tagihan, atau laporan.\
> Ketik bantuan untuk lihat semua pilihan.

Pada opsi C, balasan **bantuan** membuka daftar bernomor. Pilihan petugas menyiapkan draf pertanyaan untuk tim keuangan setelah unit dan periode dipilih.

## Kas harian

Contoh Ritel untuk 6 Desember 2026. Untuk semua laporan, **A** menampilkan satu angka utama, **B** memberi ringkasan dalam satu pesan, dan **C** menawarkan rincian lewat balasan singkat.

**A. Angka utama**

> Saldo akhir Rp1.984.573.834\
> Ritel, 6 Desember 2026\
> Sumber buku kas harian uji

**B. Ringkasan**

> Kas Ritel, 6 Desember 2026\
> Saldo akhir Rp1.984.573.834\
> Kas masuk Rp69.000.000\
> Kas keluar Rp85.000.000\
> Saldo turun Rp16.000.000 hari itu.\
> Sumber buku kas harian uji

**C. Tanya lanjut**

> Kas Ritel turun Rp16.000.000 pada 6 Desember 2026.\
> Saldo akhirnya Rp1.984.573.834.\
> Sumber buku kas harian uji
>
> Mau lihat kas masuk dan keluarnya?

## Kas mingguan

Contoh rentang 23 sampai 29 November 2026. Untuk permintaan beberapa pekan, bot menampilkan tiap pekan utuh dan menyebut tanggal yang belum tercakup.

**A. Angka utama**

> Saldo akhir pekan Rp1.984.573.834\
> Ritel, 23 sampai 29 November 2026\
> Sumber buku kas mingguan uji

**B. Ringkasan**

> Kas Ritel, 23 sampai 29 November 2026\
> Saldo akhir Rp1.984.573.834\
> Kas masuk Rp350.608.044\
> Kas keluar Rp330.762.306\
> Saldo naik Rp19.845.738 selama pekan itu.\
> Sumber buku kas mingguan uji

**C. Tanya lanjut**

> Kas Ritel naik Rp19.845.738.\
> Periode 23 sampai 29 November 2026\
> Saldo akhirnya Rp1.984.573.834.\
> Sumber buku kas mingguan uji
>
> Mau lihat kas masuk dan keluarnya?

## Laporan bulanan

Ketiga siklus berikut memakai **Unit Alfa**, buku uji terpisah untuk laporan resmi. Contohnya menggambarkan keadaan setelah pemeriksaan laporan dan izin distribusi terpenuhi. Pembanding pendapatan pada buku ini tampil sebagai `n.a.`. Untuk Ritel, bot saat ini memberi tahu bahwa laporan resmi periode tersebut belum tersedia di demo. Saat laporan November diminta, bot bisa menawarkan ringkasan belanja November.

**A. Angka utama**

> Laba bersih Rp450.000\
> Unit Alfa, November 2026\
> Sumber Laba Rugi uji, 05 - Reporting

**B. Ringkasan**

> Unit Alfa, November 2026\
> Pendapatan Rp6.000.000\
> Laba bersih Rp450.000\
> Perubahan pendapatan dibanding Oktober 2026 (n.a.)\
> Sumber Laba Rugi uji, 05 - Reporting

**C. Tanya lanjut**

> Unit Alfa, November 2026\
> Pendapatan tercatat Rp6.000.000.\
> Sumber Laba Rugi uji, 05 - Reporting
>
> Mau lihat laba bersihnya?

## Laporan triwulanan

**A. Angka utama**

> Laba bersih Rp1.500.000\
> Unit Alfa, Triwulan III 2026\
> Sumber Laba Rugi uji, 05 - Reporting

**B. Ringkasan**

> Unit Alfa, Triwulan III 2026\
> Pendapatan Rp18.000.000\
> Laba bersih Rp1.500.000\
> Perubahan pendapatan dibanding triwulan II 2026 (n.a.)\
> Sumber Laba Rugi uji, 05 - Reporting

**C. Tanya lanjut**

> Unit Alfa, Triwulan III 2026\
> Pendapatan tercatat Rp18.000.000.\
> Sumber Laba Rugi uji, 05 - Reporting
>
> Mau lihat laba bersihnya?

## Laporan tahunan

**A. Angka utama**

> Laba bersih Rp5.200.000\
> Unit Alfa, Tahun 2025\
> Sumber Laba Rugi uji, 05 - Reporting

**B. Ringkasan**

> Unit Alfa, Tahun 2025\
> Pendapatan Rp72.000.000\
> Laba bersih Rp5.200.000\
> Perubahan pendapatan dibanding tahun 2024 (n.a.)\
> Sumber Laba Rugi uji, 05 - Reporting

**C. Tanya lanjut**

> Unit Alfa, Tahun 2025\
> Pendapatan tercatat Rp72.000.000.\
> Sumber Laba Rugi uji, 05 - Reporting
>
> Mau lihat laba bersihnya?

## Tagihan

Ketika pengguna bertanya tentang pekan yang berakhir 6 Desember, buku Ritel hanya memiliki rekap tagihan November. Ketiga opsi menyampaikan periode yang tersedia lebih dulu.

> Ritel belum punya rincian jatuh tempo untuk pekan 30 November sampai 6 Desember 2026. Mau lihat rekap tagihan November?

Sesudah pengguna membalas **boleh**, pilih salah satu tampilan berikut.

**A. Total dulu**

> Tagihan Ritel, November 2026\
> Total terbuka Rp283.510.548\
> Termasuk lewat tempo Rp47.251.758\
> Sumber buku belanja bulanan uji

**B. Lewat tempo dulu**

> Rp47.251.758 sudah lewat tempo.\
> Total tagihan terbuka Rp283.510.548.\
> Ritel, November 2026\
> Sumber buku belanja bulanan uji

**C. Buka rincian kalau perlu**

> Tagihan terbuka Ritel Rp283.510.548.\
> November 2026\
> Sumber buku belanja bulanan uji
>
> Mau lihat berapa yang sudah lewat tempo?

Pada opsi C, balasan **boleh** menampilkan Rp47.251.758 yang sudah lewat tempo di Ritel pada November 2026. Nominal itu termasuk dalam total tagihan terbuka.

## Urutan uji setelah layout dipilih

1. Putar ulang pertanyaan “ada di tgl brp saja yg ready ?” saat bot menunggu tanggal. Daftar harus sesuai dengan buku unit yang sedang dibahas. Balas `6 Des` dan cek saldo Ritel Rp1.984.573.834.
2. Ulangi dengan `06-12-26` dan `06-12-2026`. Keduanya harus membuka hari yang sama. Coba juga unit dengan jeda data agar bot hanya menawarkan tanggal yang terisi.
3. Bandingkan isi balasan terminal dan webhook, lalu baca sekali di WhatsApp. Periksa periode, angka, sumber, dan apakah balasan `boleh` membuka rincian yang baru ditawarkan.

Angka harian berasal dari transaksi uji, kas mingguan dan tagihan dari cuplikan DuckDB, serta angka Unit Alfa dari buku uji laporan. [Transaksi harian](../examples/daily_transactions.csv) · [Cuplikan DuckDB](../examples/duckdb_snapshot.json) · [Buku uji Unit Alfa](../examples/sources.json)
