# Rencana implementasi veriFAT Web

**Tujuan.** Operator dapat membaca angka, mengisi bagian Analyst, menyimpan koreksi dan asumsi, lalu menjalankan pemeriksaan dan penerbitan laporan unit atau grup melalui peramban. Peralihan operasional diputuskan per cakupan dan periode setelah membandingkan hasil aktual.

## Pemilihan acuan

| Acuan Fasihan | Penerapan di veriFAT | Alasan |
| --- | --- | --- |
| Dua profil `.codex/agents/agent-{frontend,backend}.toml` | Nama, model, penalaran dan pola perintah membaca kontrak diterapkan pada dua profil proyek. | Setiap tugas dapat diarahkan kepada pemilik berkas dan pengujian yang jelas. |
| `KONTRAK_FRONTEND.md` dan `references/frontend.md` | Frontend memiliki HTML, CSS, TypeScript, navigasi, formulir, aksesibilitas dan pengujian peramban. | Operator perlu memahami saldo, status, koreksi dan tindakan berikutnya di layar yang sama. Komponen materi pelajaran, gameplay, tema dan aplikasi Android khusus Fasihan dikeluarkan. |
| `KONTRAK_BACKEND.md` dan `references/backend.md` | Backend memiliki otorisasi, API, persistensi, mata uang, audit dan pengujian transaksi. | Buku aktual, mesin laporan dan konsolidasi veriFAT sudah berjalan dengan Python dan DuckDB. Stack aplikasi Fasihan tidak diperlukan. |
| `fasihan-fullstack/SKILL.md` dan `SOT_RENEW/panduan/AGENTS.md` | Koordinator pengembangan menetapkan kepemilikan berkas, menyepakati kontrak API dan memeriksa alur terpadu. | `agent-finance` dan `fpa-reporting-agent` tetap berwenang atas mode keuangan dan aturan keluaran. |

Gunakan [panduan penugasan dan skill bersama](../../../.agents/skills/verifat-web/SKILL.md), [kontrak frontend](../../../web/frontend/KONTRAK.md) dan [kontrak backend](../../../web/backend/KONTRAK.md). Kedua peran memakai `ponytail`, `antislop`, `antislop-code` dan `humanizer-indonesia`. Frontend memakai `stageshow`, `ui-ux-pro-max` dan `motionmaxxing`. Backend memakai `caveman` untuk serah terima. Higgsfield dan Notion dipicu oleh penugasan integrasi khusus. Koordinator memakai `ask-matt`, `codebase-design` dan `code-review` sesuai kebutuhan tugas.

## Urutan kerja dan kriteria penerimaan

| Tahap | Pemilik dan hasil | Cara menerima |
| --- | --- | --- |
| 1. Daftarkan agen | Koordinator membuat dua profil proyek, panduan penugasan dan kontrak di folder masing-masing. | Muat profil dari akar veriFAT, periksa nama dan model, ikuti tautan skill dari setiap kontrak. |
| 2. Hubungkan buku ke API | Backend membatasi akses per perusahaan dan unit. Mesin membaca DuckDB, menghitung lima FAT, perbandingan dan konsolidasi. | Uji penutup bulanan, triwulanan dan tahunan, pergantian tahun, cakupan grup, serta perbedaan data kosong dengan nol. |
| 3. Kerjakan dan simpan | Frontend membuat layar Analyst dan Simulasi. Backend memvalidasi revisi, bukti serta dampak satu paket koreksi sebelum mencatat persetujuan. | Buka ulang draf. Uji konflik penyuntingan, simulasi terisolasi, pembatalan transaksi gagal, dampak koreksi terhadap grup dan pembanding selanjutnya. |
| 4. Periksa dan terbitkan | Backend menyimpan hasil pemeriksaan, bukti baca balik dan versi. Frontend menampilkan prasyarat, temuan terpilih, arsip dan cetak A4. | Coba terbit saat belum cocok. Untuk kasus yang cocok, ulangi permintaan, buka arsip, lalu pastikan koreksi sesudahnya tidak mengubah isi versi lama. |
| 5. Uji paralel dan peralihan | Tim keuangan membandingkan versi dan bukti Sheets aktual, menindaklanjuti selisih dan mencatat keputusan. | Cakupan, siklus, periode dan versi pada kedua bukti cocok. Operator berwenang menyetujui periode yang hasilnya setara. |

Gunakan [panduan operasional](../../../web/README.md) untuk menjalankan dan menguji aplikasi. Untuk produksi, catat keputusan tahap kelima dari bukti perusahaan yang bersangkutan.
