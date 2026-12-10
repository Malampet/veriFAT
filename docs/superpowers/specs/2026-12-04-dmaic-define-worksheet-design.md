# Rancangan Lembar Kerja Define DMAIC

## Tujuan

Membuat satu berkas HTML mandiri yang dapat dipakai tanpa internet untuk mendefinisikan satu masalah pada satu waktu. Pengguna mengisi konteks, bukti, metrik kandidat, batas lingkup, dan rubrik; lalu menyimpan salinan kerja dalam JSON atau mencetak lembar tersebut sebagai PDF melalui dialog cetak peramban.

Lembar ini merupakan alat kerja berdasarkan sintesis sumber DMAIC Define. Ia tidak akan mengaku sebagai formulir resmi ASQ, ISO, atau lembaga sertifikasi. Skor yang diusulkan tetap diagnostik lokal karena riset tidak menemukan rubrik lintas industri yang tervalidasi untuk mutu definisi masalah DMAIC.

## Pengguna dan alur

Pengguna adalah praktisi perbaikan proses yang ingin menyusun atau meninjau satu masalah sebelum proyek berjalan. Mereka dapat mulai dari lembar kosong, mengisi bagian yang relevan, menambah baris bila memiliki beberapa metrik atau bukti, menyimpan JSON, kemudian mencetak satu kasus ke PDF.

Urutan kerja:

1. Catat nama masalah, pemilik, sponsor atau tim, tanggal, area, dan proses.
2. Susun rumusan masalah awal: kondisi yang terlihat, kesenjangan/pembanding, pihak yang terdampak, lokasi atau segmen, jangka waktu, dan dampak.
3. Catat bukti beserta sumber dan periode. Bila angka awal belum tersedia, tulis ukuran kandidat, cara dan pemilik pengumpulan data, serta tanggal rencana.
4. Hubungkan kondisi dengan kebutuhan pelanggan atau CTQ bila diketahui.
5. Tetapkan awal-akhir proses serta batas di dalam dan di luar proyek.
6. Isi rubrik 8 kriteria dan tinjau 4 gerbang minimum.
7. Ekspor JSON untuk melanjutkan di lain waktu, atau gunakan Cetak / Simpan PDF untuk membuat salinan kasus.

Tidak ada urutan wajib yang mengunci pengguna. Navigasi satu halaman membantu melompat ke bagian, dan bagian opsional tetap dapat dilewati.

## Susunan layar

1. **Kepala lembar dan tindakan utama.** Judul “Lembar Definisi Masalah”; label “DMAIC · Define”; ringkasan bahwa lembar ini memuat satu masalah. Tindakan: Simpan JSON, Buka JSON, Cetak / Simpan PDF, dan Lembar baru.
2. **Identitas masalah.** Nama, area atau unit, proses, tanggal, pemilik, sponsor/tim.
3. **Rumusan masalah.** Ruang tulis yang cukup dan panduan ringan untuk menyebut kondisi, pembanding, siapa/di mana/kapan, serta dampak. Kolom sebab dan solusi tidak menjadi bagian problem statement; dugaan yang sudah muncul dapat dicatat terpisah sebagai hal yang belum diuji.
4. **Bukti dan kematangan data.** Status: sinyal awal, angka sementara, atau belum tersedia. Setiap bukti memiliki uraian, sumber, periode, ukuran/satuan, catatan mutu, dan tombol tambah/hapus baris. Pada status data-gap, tampilkan rencana ukuran, metode, pemilik, dan tanggal rencana.
5. **Pelanggan dan lingkup.** Pihak terdampak, kebutuhan/CTQ bila ada, batas awal dan akhir proses, area termasuk/tidak termasuk. SIPOC ringkas boleh diisi bila membantu menetapkan batas.
6. **Metrik kandidat.** Baris yang dapat ditambah untuk nama metrik, tujuan, definisi operasional, satuan, pembilang/penyebut atau unit analisis bila relevan, sumber data, periode, serta pembanding.
7. **Rubrik definisi masalah.** Delapan kriteria dengan skor 0, 1, atau 2, jangkar yang terlihat, dan kolom bukti/catatan per kriteria. Jumlah maksimum 16. Hasil ditampilkan sebagai total dan profil tiap kriteria; tidak diberi label lulus/gagal atau kategori kematangan universal.
8. **Gerbang minimum.** Empat butir berstatus Belum dinilai / Memenuhi / Perlu dilengkapi: bukti atau rencana data yang dapat ditindaklanjuti; metrik atau ukuran kandidat yang bisa didefinisikan; lingkup proses yang terbatas; bahasa masalah yang tidak mematok sebab atau solusi. Status gerbang disajikan terpisah dari total rubrik.
9. **Catatan dan rujukan.** Asumsi, pertanyaan yang belum terjawab, serta ringkasan rujukan/ batas penggunaan. Bagian ini dicetak bersama lembar.

## Dasar rubrik yang akan diimplementasikan

Setiap kriteria memakai skala 0–2 yang sama: 0 berarti tidak tampak; 1 berarti ada tetapi belum lengkap atau belum didukung; 2 berarti jelas, relevan, dan dapat ditelusuri. Jangkar per kriteria memberi contoh agar skor tidak hanya bergantung pada kesan umum.

Kriteria yang direncanakan:

1. Kondisi atau hasil yang tidak diinginkan dirumuskan secara dapat diamati.
2. Pihak, proses, lokasi/segmen, dan waktu yang relevan disebutkan.
3. Kondisi berjalan ditopang bukti yang asal dan periodenya jelas, atau celah bukti dinyatakan.
4. Kesenjangan memiliki pembanding atau kebutuhan yang dapat dijelaskan.
5. Metrik kandidat memiliki unit dan definisi operasional yang cukup untuk direncanakan.
6. Dampak pada pelanggan, CTQ, atau tujuan bisnis dijelaskan dengan dasar yang tersedia.
7. Batas proses dan lingkup masalah cukup jelas untuk menjadi satu proyek.
8. Rumusan memisahkan fakta, dugaan, dan solusi; sebab yang belum diuji tidak dipastikan.

Total hanya membantu membandingkan kelengkapan unsur dalam lembar yang sama. Dampak pelanggan atau bisnis menjelaskan mengapa masalah perlu dipahami; urgensi, ROI, atau prioritas investasi tidak masuk total kelengkapan. Empat gerbang mengingatkan pengguna pada syarat penting yang tidak seharusnya tertutup oleh skor tinggi di kriteria lain. Nilai dan gerbang adalah rancangan alat ini, bukan standar atau instrumen tervalidasi.

## Simpanan dan privasi

Seluruh kode berjalan di peramban. HTML tidak memakai pustaka, fon, API, atau aset jaringan. Isian hanya berada di halaman aktif sampai diekspor; tidak ada akun, server, atau penyimpanan otomatis peramban.

Ekspor JSON mengunduh seluruh isian satu masalah dalam satu berkas. Nama berkas dibentuk dari judul yang telah dibersihkan dan tanggal. Impor JSON memuat kembali isian itu ke lembar aktif. Berkas impor divalidasi terhadap struktur dan versi skema sebelum dimuat. Pengguna dapat membuka ulang berkas HTML kapan pun dan mengimpor JSON kasus yang ingin dilanjutkan.

Tindakan Lembar baru meminta konfirmasi bila terdapat isian, supaya data aktif tidak terhapus karena salah klik. Berkas JSON tidak dienkripsi; formulir tidak meminta data pribadi yang tidak diperlukan.

## PDF dan tampilan cetak

Dialog cetak peramban menjadi jalur ekspor PDF. Pengguna memilih “Simpan sebagai PDF” di dialog yang tersedia pada sistemnya. CSS cetak memakai A4 potret, margin yang cukup, warna hemat tinta, pemisahan bagian yang rapi, dan mencegah baris tabel terbelah bila memungkinkan.

Kontrol navigasi, tombol, petunjuk layar, serta elemen khusus interaksi disembunyikan saat cetak. Isi yang ditulis, status bukti, metrik, skor, gerbang, dan rujukan tetap terbaca di hasil cetak. Lembar panjang boleh melanjutkan ke halaman berikutnya dengan judul bagian dan nomor halaman bila didukung peramban.

## Arah visual dan aksesibilitas

Gaya formal seperti kertas kerja operasional: latar putih, judul biru tua, bidang abu-abu lembut, garis pemisah tipis, dan satu aksen kuning redup untuk penanda perhatian. Tata letak rapat tetapi memberi ruang tulis; tidak ada hero, animasi, grafik hiasan, atau slogan.

Mengacu pada pola data-entry dan dashboard rapat dari katalog UI/UX lokal, disesuaikan untuk lembar kerja dan cetak. Fon memakai tumpukan sistem agar tetap tampil baik tanpa koneksi. Semua input punya label; tombol berfungsi dengan papan ketik; fokus terlihat; kontras teks dijaga; kontrol tidak bergantung pada hover; tampilan menyesuaikan layar sempit.

## Di luar cakupan

- Fase Measure, Analyze, Improve, dan Control sebagai materi atau proses kerja tersendiri.
- Diagnosis penyebab akar, rekomendasi solusi, dan rencana implementasi perubahan.
- Penyimpanan banyak kasus otomatis, sinkronisasi, akun, server, kolaborasi, atau integrasi organisasi.
- Membuat PDF tanpa dialog peramban.
- Klaim bahwa total skor, bobot, ambang, atau susunan kolom merupakan standar DMAIC.

## Kriteria tinjau sebelum implementasi

- HTML dibuka dari berkas lokal dan semua bagian dapat digunakan tanpa jaringan.
- Satu JSON memulihkan kembali teks, pilihan, skor, status gerbang, dan baris berulang.
- Pengguna dapat menambah dan menghapus bukti serta metrik tanpa mengubah kriteria rubrik tetap.
- Total dan profil skor selalu sesuai dengan pilihan 0–2; perubahan gerbang tidak mengubah total.
- Cetak/PDF menyertakan isi kasus dan menyembunyikan kontrol aplikasi.
- Pengguna dapat bekerja dengan papan ketik, melihat fokus, dan menggunakan form pada layar sempit.
