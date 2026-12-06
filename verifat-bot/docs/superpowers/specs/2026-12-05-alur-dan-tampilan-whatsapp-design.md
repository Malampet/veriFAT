# Alur tanya-jawab dan tampilan WhatsApp veriFAT

Rancangan pilot ini disetujui sebagai acuan rencana teknis pada 5 Desember 2026. Dua contoh di bawah adalah target balasan. Angkanya berasal dari buku uji Ritel.

## 1. Saat pengguna memilih tanggal di luar daftar

**Masalah yang bisa diulang.** Di terminal, setelah `harian ritel` dan pilihan PDF, pertanyaan `ada di tgl brp saja yg ready?` berhasil. Ketika pengguna kemudian mengetik `pada 29 Nov 2026`, bot mengirim daftar tanggal dan pertanyaan yang sama lagi. Jika tanggal itu diminta lewat `kas ritel 29-11-26`, bot sudah menemukan rekap pekannya. [Uji kalender](../../../tests/test_layouts.py) · [Pemrosesan tawaran tanggal](../../../wa_preview/dialogue.py)

**Target percakapan.** Unit Ritel sudah dipilih dan daftar tanggal sudah tampil.

**Kamu**　pada 29 Nov 2026

**Bot**

> Data kas harian Ritel untuk 29 November belum tersedia.
>
> Ada rekap 23 sampai 29 November. Mau lihat kas mingguannya?

**Kamu**　gas

Bot menampilkan rekap pada contoh kedua.

**Pilihan pendekatan.** Menambah padanan kata membantu membaca jawaban singkat. Perubahan alur juga diperlukan karena tanggal yang diketik sudah sah. Pilihan operator adalah menawarkan rekap mingguan dan menunggu persetujuan. Menampilkan rekap otomatis akan menghemat satu balasan, tetapi pengguna sedang meminta data harian.

Tanggal yang jelas langsung dibaca dari buku unit aktif. Jika pekannya juga kosong, sampaikan periode yang kosong dan cara melihat tanggal yang tersedia. Saat pengguna mengganti topik, layani permintaan baru sesuai aksesnya. Jika jawaban untuk tawaran baca masih rancu, beri satu klarifikasi singkat. Bila respons berikutnya masih rancu, tutup tawaran dan biarkan pengguna melanjutkan dari unit yang sama. Padanan persetujuan baru berlaku ketika ada satu tawaran baca aktif. Tanggapan negatif menutupnya. Pilihan PDF dan persetujuan draf mengikuti aturan yang sudah berlaku.

## 2. Saat rekap mingguan dibuka

**Masalah yang terlihat.** Di balasan sekarang, periode, empat angka, sumber, dan pertanyaan lanjutan menempati tujuh baris berturut-turut sesudah nama unit. Semua baris mendapat penekanan yang sama. [Penyusun ringkasan kas](../../../wa_preview/business_chat.py)

**Target tampilan di HP setelah implementasi**

> Kas mingguan Ritel  
> 23 sampai 29 November 2026
>
> **Saldo akhir Rp1.984.573.834**  
> Kas masuk Rp350.608.044  
> Kas keluar Rp330.762.306  
> Saldo naik Rp19.845.738
>
> Angka dari buku kas mingguan uji.
>
> Mau lihat saldo awalnya?

Gunakan font bawaan WhatsApp. Ukuran mengikuti pengaturan pembaca. Usulan tampilannya memakai satu baris kosong saat isi berganti fungsi, satu angka per baris, dan tebal hanya pada informasi utama. Di pesan yang dikirim, `*teks*` menghasilkan tebal dan `_teks_` menghasilkan miring. WhatsApp tidak menyediakan garis bawah untuk teks chat biasa. [Cara memformat pesan](https://faq.whatsapp.com/539178204879377/?cms_platform=web&locale=id_ID) · [Pengaturan ukuran font](https://faq.whatsapp.com/463979618911091/?cms_platform=iphone&locale=id_ID)

Menu A tetap bernomor. Kas harian dan mingguan B mengutamakan saldo akhir. Tagihan C mengutamakan total terbuka dan membuka bagian lewat tempo sesuai permintaan. Laporan bulanan, triwulanan, serta tahunan memakai empat kelompok ringkas untuk laba rugi, neraca, arus kas, dan pajak. Angka, sumber, izin distribusi, serta keterangan data uji mengikuti buku masing-masing. [Pilihan tampilan sebelumnya](../../pilihan-balasan-whatsapp.md)

## Urutan uji yang diusulkan

1. Putar ulang percakapan 29 November di terminal. Pastikan bot memberi satu tawaran yang menjelaskan periode. Jawaban pendek yang jelas membukanya sekali. Setelah penolakan atau pergantian topik, tawaran lama selesai.
2. Periksa juga pesan WhatsApp dengan ID yang sama lewat webhook uji. Targetnya satu balasan untuk satu pesan masuk meskipun GoWA mengantar ulang. Dua pesan yang sengaja dikirim pengguna tetap dua giliran terpisah. [Uji pengiriman](../../../tests/test_gateway.py)
3. Bandingkan teks terminal dan webhook tiruan. Pada tampilan HP, pembaca harus bisa menemukan unit, periode, saldo akhir, dan sumber. Periksa juga dengan ukuran huruf besar. Uji memakai buku yang sudah tersedia. Data tagihan bulanan hanya menjawab pertanyaan untuk periode bulanan.

## Pelajaran dari repositori

Contoh `AgentLoop.run` mengembalikan hasil saat tindakan selesai dan membatasi jumlah langkah. Adaptasinya di veriFAT adalah mengakhiri setiap giliran setelah menjawab, meminta satu informasi yang belum ada, atau menawarkan data lain. [The Agent Loop, kode yang dibaca](https://github.com/rohitg00/ai-engineering-from-scratch/blob/a9234b88276f26f6495a3a58d76ef8d504d60eea/phases/14-agent-engineering/01-the-agent-loop/code/main.py)

Contoh evaluasi menyimpan hasil per kasus dan membandingkan hasil gabungan dengan acuan. Untuk veriFAT, percakapan yang macet menjadi uji tersendiri. Periksa isi dan jumlah balasannya sebelum menilai tampilan di HP. [Eval-Driven Agent Development, kode yang dibaca](https://github.com/rohitg00/ai-engineering-from-scratch/blob/a9234b88276f26f6495a3a58d76ef8d504d60eea/phases/14-agent-engineering/30-eval-driven-agent-development/code/main.py)
