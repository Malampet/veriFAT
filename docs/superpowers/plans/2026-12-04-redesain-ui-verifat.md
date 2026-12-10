# Rencana desain dan implementasi veriFAT Web

**Status** Draf untuk memilih arah desain. Implementasi menunggu persetujuan pengguna atas rancangan terpilih.

**Tujuan** Tim finance dapat membaca, mengisi bidang yang diizinkan, memeriksa angka, dan menerbitkan laporan melalui web. Direksi dapat membaca hasil yang sama dengan workbook rujukan dan menelusuri asal angkanya.

## Tiga pilihan UI/UX

Gunakan satu pekerjaan untuk membandingkan ketiganya. Seorang analis membuka November, memeriksa selisih penjualan terhadap anggaran, mencatat penyebab yang didukung bukti, lalu menyiapkan temuan untuk direksi.

| Pilihan | Yang pertama terlihat | Cara analis menyelesaikan pekerjaan | Yang dilihat direksi | Konsekuensi |
| --- | --- | --- | --- | --- |
| **1. Ruang Analis dan Laporan Direksi** | Di Analyst, nama unit, periode dan daftar akun. Di Reporting, edisi terakhir yang pengguna pilih dan daftar isi. | Buka Laba Rugi, pilih Pendapatan Usaha, ganti pembanding ke anggaran, buka bukti di sebelah baris dan simpan catatan. Pilih temuan lalu jalankan pemeriksaan. | Satu bab per laporan dengan indikator utama, grafik terkait, rincian dan tindak lanjut. | Paling mendukung pekerjaan berulang per akun sekaligus pembacaan laporan resmi. Pengguna perlu memilih salah satu dari dua ruang saat masuk. |
| **2. Ringkasan bisnis interaktif** | Grafik dan indikator periode terpilih. Pengguna bisa memilih indikator Penjualan, EBIT, atau Margin Bersih. | Pilih Penjualan lalu titik November, buka kontribusi akun, periksa selisih dan masukkan catatan di panel detail. | Ringkasan visual edisi terbit yang dapat ditelusuri sampai rincian angka. | Cepat menjawab “apa yang berubah?”. Menyunting beberapa akun berturut-turut memerlukan lebih banyak perpindahan. |
| **3. Alur tutup buku** | Daftar periode dan pekerjaan yang perlu diselesaikan, misalnya rekonsiliasi atau penelaahan temuan. | Buka November, periksa selisih, simpan temuan, jalankan pemeriksaan dan tinjau hasil sebelum terbit. | Paket laporan per periode dengan versi dan hasil pemeriksaan. Lima laporan dapat dibuka dari daftar isinya. | Cocok untuk serah terima operator dan penyelia. Eksplorasi akun di luar urutan tutup buku memerlukan pintasan. |

**Saran awal** Pilih opsi 1. Dua aktivitas tersering membutuhkan susunan layar yang berbeda. Saat menganalisis, pengguna harus bisa berganti antara anggaran, prakiraan, dan tahun lalu sambil mempertahankan posisi akun. Saat membaca laporan, orang perlu melihat besaran, konteks, dan tindak lanjut secara berurutan. Dari opsi 3, ambil penanda pemeriksaan pada langkah penerbitan. Tiga opsi ini memakai palet yang sudah disetujui.

### Contoh layar opsi 1

| Bagian layar | Analyst · Laba Rugi | Reporting · Laba Rugi |
| --- | --- | --- |
| Kepala halaman | Unit 01 Kuliner dan Restoran · November 2026 · status draf dan tombol Simpan | Nama unit · November 2026 · edisi dan tanggal verifikasi |
| Navigasi | Laporan, Data dan bukti, Simulasi, Pemeriksaan | Daftar isi lima laporan. Edisi konsolidasi dibuka dengan Ringkasan Grup. |
| Isi utama | Daftar akun dengan aktual dan pembanding terpilih. Nama akun tetap terlihat ketika berpindah antara anggaran dan prakiraan. | Penjualan, Laba Operasional (EBIT), Margin Bersih. Berikutnya grafik aliran laba serta tren pendapatan, laba, dan margin EBITDA. |
| Rincian | Pilih Pendapatan Usaha untuk membuka sumber, catatan dan temuan. Panel muncul di samping pada desktop dan memenuhi lebar layar di ponsel. | Rincian angka, temuan terpilih, rekomendasi, penanggung jawab dan target, lalu tautan ke bukti pada edisi yang sama. |

Gunakan latar krem dan teks gelap yang sudah ada. Gunakan teal untuk navigasi aktif dan tindakan utama. Beri ruang paling lebar kepada nama akun dan angka di Analyst. Di Reporting, tempatkan grafik di dekat pertanyaan yang dijawabnya. Pada ponsel, susun indikator dan grafik ke bawah serta pertahankan akses ke satuan, periode dan sumber.

## Apa yang diambil dari workbook

Empat berkas menjadi sampel desain. Struktur tab diperiksa pada keempatnya. Contoh akun, pembanding dan judul KPI diambil dari Laba Rugi unit November 2026. Sampel ini belum mencakup pemeriksaan setiap sel, angka, dan siklus. [Analyst unit](https://docs.google.com/spreadsheets/d/1VCxDt2eW5pBxPTp94GVPhMKn_Xw-4wW5MJzArnKQu4s/edit) · [Reporting unit](https://docs.google.com/spreadsheets/d/1GU1S_orb4q6ovHPZRgjhG9gU7KU42MkjP1cVSirhi3I/edit) · [Analyst grup Q3](https://docs.google.com/spreadsheets/d/1TfYvf4K8jIMXK1ES-gLs8cI0N0kKOO_C85yKq4TeTFM/edit) · [Reporting grup Q3](https://docs.google.com/spreadsheets/d/1GFI4Cu6cVXbcyjgvh2RZPuZpots3PSI5lfubgdqqO2U/edit)

| Cakupan | Isi yang harus dapat ditemukan di web | Penempatan yang disarankan |
| --- | --- | --- |
| Analyst unit, 11 tab | Lima laporan FAT, panduan, data fakta, analisis pendukung, skenario dan target, simulasi, deret historis | Lima laporan sebagai navigasi utama. Fakta dan deret dapat ditelusuri dari akun. Skenario dan simulasi mempunyai ruang kerja tersendiri. Panduan dapat dibuka di tempat pengguna membutuhkannya. |
| Analyst grup, 12 tab | Lima laporan FAT, panduan, fakta grup, eliminasi antarunit dan pemetaan akun, peringkat dan atribusi unit, analisis grup, simulasi portofolio dan deret historis | Sediakan rincian kontribusi, eliminasi dan sumber unit pada konteks grup. Simulasi memakai asumsi portofolio grup. |
| Reporting unit, 7 tab | Laba Rugi, Arus Kas, Proyeksi Kas, Neraca, Pajak, data sumber dan jejak audit | Lima bab yang dapat dibaca langsung. Data sumber dan jejak audit dapat dibuka dari versi terbit. |
| Reporting grup, 8 tab | Ringkasan Grup, lima laporan FAT, data sumber dan jejak audit | Ringkasan Grup mengawali edisi. Tampilkan kontribusi unit sesuai sumber dan hasil konsolidasi terverifikasi. |

Pertahankan identitas akun, angka, satuan, periode, pembanding, seri grafik, temuan, dan bukti. Ganti navigasi tab, huruf kolom, alamat sel dan tabel pembanding berulang dengan daftar isi, pilihan pembanding dan tautan ke bukti. Kertas kerja Analyst tetap terpisah dari edisi Reporting yang sudah terbit. Tampilan web dapat membungkus judul atau menumpuk grafik sesuai lebar layar. Kedekatan tata letak **cetak** dengan Sheets adalah keputusan pengguna.

## Pelaksanaan setelah persetujuan

**Arsitektur dan teknologi.** Gunakan HTML, TypeScript dan CSS yang ada. Web membaca ruang kerja dan salinan terbit melalui API Python yang terhubung ke mesin finance dan DuckDB. Angka dan status berasal dari respons untuk perusahaan, entitas, siklus, periode dan versi yang sedang dibuka.

Untuk Laba Rugi, pemeriksaan kode oleh `agent_backend` menemukan ketiga KPI di bagian `Laba_Rugi` pada salinan terbit. Penjualan memakai `GRP-4100` dan EBIT memakai `GRP-EBIT` dalam rupiah. Margin Bersih memakai `GRP-NM` dalam persen yang sudah dikalikan 100. Grafik tren memakai `comparison.trend_series`. Untuk grafik aliran laba, ikuti pemetaan workbook di `engine/opsi1_reporting_builder.py`. Ambil penjualan, HPP eksternal, HPP antarunit, beban operasional, pajak, dan total laba bersih dari baris salinan terbit. Tampilkan beban sebagai pengurang dalam Rp juta dan ambil total akhir dari `GRP-NI`. Kecocokan angka layar dan workbook masih harus diuji pada tahap implementasi.

**Pembagian peran.** Orchestrator mengelola keputusan desain dan mencocokkan hasil dengan workbook. `agent_frontend` memiliki interaksi, tampilan dan uji peramban. `agent_backend` memiliki pemetaan bidang API, konsistensi versi dan perubahan kontrak yang terbukti diperlukan. `agent-finance` menjalankan analisis dan reporting melalui skill finance saat hasil pembanding diperlukan.

### 1. Pilih arah lalu tinjau sketsa

- [ ] Pengguna memilih opsi dan menentukan kesetiaan hasil cetak terhadap Sheets.
- [ ] Orchestrator dan `agent_frontend` membuat sketsa layar Analyst dan Reporting dengan kasus Laba Rugi November yang sama. Sertakan tampilan desktop, ponsel, bidang yang dapat diisi, dan edisi terbit. Sketsa ini menjadi bahan persetujuan sebelum perubahan aplikasi.

### 2. Cocokkan isi dan kontrak data

- [ ] Petakan akun, indikator, pembanding, unit, seri grafik, hak edit dan bukti dari setiap bagian workbook ke `Section`, `ReportRow`, `Comparison`, `Draft`, atau `Publication` di `web/frontend/src/types.ts`. Periksa variasi bulanan, triwulanan, tahunan, unit dan grup pada sumber yang tersedia. Tandai cakupan yang masih memerlukan contoh.
- [ ] `agent_backend` membandingkan peta itu dengan `web/backend/API.md`, `web/backend/finance.py`, dan `web/backend/snapshot.py`. Jika ada data yang kurang, tambahkan kasus di `web/backend/tests/test_parity.py` sebelum mengubah produsen dan kontrak. Cek hasil terhadap mesin finance dan perlakukan versi lama sesuai isi arsipnya.

### 3. Implementasikan satu alur Analyst

- [ ] Tambahkan uji interaksi di `web/frontend/tests/browser.cjs`. Pilih Pendapatan Usaha, ganti pembanding, buka bukti, simpan catatan dan muat ulang. Akun yang dipilih dan fokus tetap benar saat berganti pembanding. Konflik revisi mempertahankan masukan pengguna. Hak baca saja membatasi tindakan edit.
- [ ] Jalankan uji tersebut hingga terlihat kegagalan fitur. Sesuaikan `web/frontend/src/app.ts` untuk navigasi dan status simpan, `ui.ts` untuk penyajian akun, `editor.ts` untuk isian, serta `web/frontend/styles.css` untuk tata letak. Kolom aktual bersumber dari mesin. Bidang sunting mencakup catatan, temuan, asumsi simulasi dan koreksi yang diizinkan. Jalankan kembali uji sampai lulus.

### 4. Implementasikan satu edisi Reporting

- [ ] Tambahkan kasus layar dan cetak di `web/frontend/tests/browser.cjs`. Cocokkan ketiga KPI Laba Rugi beserta satuannya, kedua grafik, rincian dan temuan dengan sumber. Setiap temuan yang dipilih menampilkan rekomendasi, penanggung jawab/target, dan bukti terkait. Sertakan nol, data pembanding kosong dan dua edisi dengan angka berbeda.
- [ ] Perbarui `publishedView` dan `preview` di `web/frontend/src/app.ts` serta `web/frontend/src/ui.ts`, berikut aturan cetak di `web/frontend/styles.css`. Arsip menampilkan angka dan rekomendasi dari edisinya sendiri sekalipun draf terbaru berubah. Uji cetak A4 sesuai pilihan PDF dan standar tata letak yang disetujui.

### 5. Lengkapi lima laporan dan konsolidasi, lalu verifikasi alur utuh

- [ ] Terapkan pemetaan per laporan setelah contoh Laba Rugi diterima. Neraca menampilkan tiga posisi periode, Proyeksi Kas menampilkan skenario dan lantai kas, Pajak menyertakan status bila tersedia. Tampilan grup mencakup kontribusi dan eliminasi. Penerbitan tetap terhalang saat konsolidasi berselisih.
- [ ] Bedakan nol aktual dari `n.a.`. Gunakan riwayat enam bulan aktual untuk siklus bulanan dan empat kuartal untuk triwulanan/tahunan sesuai kontrak. Pewarnaan angka hijau/merah terbatas pada BvA, FvA, YoY, FoF, dan Delta.
- [ ] Di `web/backend/tests/live_browser.cjs` dan `web/backend/tests/test_workflow.py`, uji simpan, periksa, terbit sesuai izin, dan buka edisi terdahulu. Uji ganti entitas/periode, konflik revisi, pengulangan perintah, cakupan token dan preferensi PDF. Gunakan data demo unit atau fixture grup terisolasi untuk masing-masing skenario.
- [ ] Dari `web/frontend`, jalankan `npm test`. Dari akar proyek, jalankan `python -m pytest web/backend/tests` dengan lingkungan proyek. Aktifkan `VERIFAT_BROWSER_TEST=1` untuk uji integrasi Chromium. Tinjau desktop, ponsel 390 px, navigasi keyboard dan pratinjau cetak. Selesaikan saat operator dapat menelusuri angka hingga bukti dan pembaca dapat membuka versi laporan yang benar.

**Keputusan yang diminta sekarang** Pilih opsi 1, 2, atau 3 sebagai dasar sketsa. Untuk cetak/PDF, pilih antara mempertahankan susunan visual Sheets atau membawa tata letak baru web ke halaman cetak. Saran awal adalah mempertahankan urutan dan posisi relatif blok utama Sheets pada PDF.
