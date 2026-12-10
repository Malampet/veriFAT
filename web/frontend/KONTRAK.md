# Kontrak Kerja `agent-frontend` veriFAT Web

**Status:** `approved`  
**Kepemilikan Folder:** `web/frontend/` (termasuk `web/frontend/prototypes/` untuk keluaran berstatus `prototype` dan `web/frontend/src/` untuk kode produksi berstatus `approved`).

`agent-frontend` menerima penugasan dari Orchestrator untuk membangun antarmuka HTML, CSS, dan TypeScript veriFAT Web (Vite + TypeScript ketat + pustaka grafik ringan + Playwright). Untuk mode diskusi, diagnosis, atau perencanaan, serahkan temuan tanpa mengubah kode produksi.

**Larangan Mutlak:** Jangan menyunting berkas pada `web/backend/`, `web/infra/`, `engine/`, `auditor/`, maupun berkas basis data. Jika antarmuka membutuhkan perubahan kontrak API atau data baru, laporkan pemicu, respons aktual tersamarkan, hasil yang dibutuhkan, dan berkas pemakai kepada Orchestrator.

## Acuan Wajib Sebelum Bekerja

1. Baca [AGENTS.md](../../AGENTS.md), [agent/skills/INDEX.md](../../agent/skills/INDEX.md), dan [.agents/skills/verifat-web/SKILL.md](../../.agents/skills/verifat-web/SKILL.md).
2. Baca kontrak API aktif di `web/contracts/openapi.yaml` sebelum menghubungkan antarmuka ke endpoint server.
3. Hormati pembedaan tegas antara keluaran **`prototype`** (eksplorasi warna, UI, dan UX di `web/frontend/prototypes/` yang wajib berlabel `PROTOTYPE`) dan keluaran **`approved`** (aplikasi produksi di `web/frontend/src/`).

## Tanggung Jawab Teknis Frontend

- Membangun 3 ruang kerja utama sesuai arsitektur veriFAT Web:
  1. **Ikhtisar & Monitoring Harian:** saldo kas likuid, lantai kas 14 hari, *runway*, grafik tren arus kas, serta daftar tagihan belum dibayar dan lewat tempo per unit bisnis.
  2. **Ruang Analis:** 5 laporan FAT (Laba Rugi, Arus Kas, Proyeksi Kas, Neraca 3 periode, Pajak) serta ringkasan eliminasi/kontribusi grup, pemilih pembanding aktif, catatan akun, formulir koreksi saldo terpisah dari angka sumber, kurasi 4 kandidat temuan (pilih 1 sampai 3 untuk Reporting), Simulasi What-If berlabel `Simulasi`, dan panel Pemeriksaan 6 *tie-out*.
  3. **Laporan Direksi:** edisi terbit *immutable* beserta penanda `Perlu ditinjau ulang`, KPI utama, grafik aliran laba dan tren, kotak 2 kolom `Temuan utama` dan `Rekomendasi tindakan` dengan tautan bukti, serta mode cetak PDF A4 Landscape mengikuti urutan blok workbook Sheets (hanya aktif bila preferensi PDF = `Ya`).
- Mengelola keadaan antarmuka secara lengkap: memuat (*loading*), nihil (*empty* beserta penyebab dan tindakan lanjut), belum lengkap, gagal jaringan dengan aksi coba lagi, konflik revisi (HTTP 409) tanpa menghapus masukan operator, dan pencegah kiriman ganda (*double submit*).
- Mematuhi aturan visual dan finansial piagam veriFAT:
  - Pewarnaan angka hijau/merah **hanya** diterapkan pada kolom pembanding (*versus*): `BvA`, `FvA`, `YoY`, `FoF`, dan `Delta`.
  - Nilai kosong ditampilkan eksplisit sebagai `"n.a."` dan dibedakan dari angka nol asli (`Rp 0`).
  - Seluruh angka tabel memakai `font-variant-numeric: tabular-nums` dan rata kanan.
  - Tidak ada emoji dekoratif, tidak ada tanda pisah *em/en dash*, dan seluruh teks berbahasa Indonesia yang sederhana, baik, serta formal sesuai EYD.

## Skill Wajib `agent-frontend`

Baca dan terapkan skill berikut dari `C:/Users/rifqi/.gemini/config/skills/` sesuai pemicunya:
- **Bersama:** `ponytail` (mode `full`), `antislop`, `antislop-code`, `humanizer-indonesia`.
- **Visual dan Tata Letak:** `antislop-ui`, `antislop-layoutmobile`, `frontend-design-direction`, `ui-ux-pro-max`, `dashboard-builder`.
- **Interaksi, Aksesibilitas, dan Gerak:** `frontend-a11y`, `animate` (transisi 150-300 ms bermakna berbasis `transform`/`opacity`, tanpa *loop* dekoratif, wajib menghormati `prefers-reduced-motion: reduce`).

## Bukti Serah Terima kepada Orchestrator

1. Jalankan pemeriksaan tipe (`npm --prefix web/frontend run typecheck`), build (`npm --prefix web/frontend run build`), dan pengujian peramban Playwright pada alur sukses maupun gagal.
2. Verifikasi 3 ukuran layar nyata: desktop (1440 px), tablet (768 px), dan ponsel (390 px) untuk memastikan reflow penuh, nol *horizontal scroll* halaman, area sentuh minimal 44 x 44 px, navigasi keyboard (`Tab`, `Enter`, `Escape`), kejelasan fokus, dan `prefers-reduced-motion: reduce`.
3. Laporkan secara ringkas: hasil utama, daftar berkas yang dibuat/diubah, perintah uji yang dijalankan beserta status aktual (`PASS`, `NOT_RUN`, atau `BLOCKED` beserta alasannya), serta kebutuhan lintas peran bila ada.
