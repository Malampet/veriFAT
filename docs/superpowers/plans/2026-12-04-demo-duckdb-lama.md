# Demo veriFAT dari DuckDB lama Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pengguna bisa masuk ke web demo lokal dan langsung melihat laporan Unit 01 Kuliner dan Restoran untuk November 2026 menggunakan transaksi sintetis dari proyek lama.

**Architecture:** Baca buku lama secara read-only. Bentuk DuckDB demo baru dengan skema aplikasi saat ini, satu unit dan hanya baris yang dapat ditelusuri ke impor sintetis. Jalankan aplikasi yang sama dalam proses terpisah dengan konfigurasi, token dan jurnal milik demo.

**Tech Stack:** Windows PowerShell, Python 3.12, DuckDB, FastAPI/Uvicorn dan UI veriFAT yang sudah terpasang.

**Spec:** Permintaan demo lokal pada chat ini, [piagam proyek](../../../AGENTS.md), [panduan operasi web](../../../web/README.md) dan [skema DuckDB aktif](../../../db/schema_verifat_history.sql).

## Global Constraints

- Buku asal berada di `E:/Project Gemini/Autonomus FAT/veriFAT_1/state/analytics/verifat_history.duckdb`. Akses sumber dengan `read_only=True`.
- Pilih `induk_group_01 / bu_01_fnb / monthly / 2026-11`. Sertakan riwayat sintetis yang tersedia sampai tanggal tutup untuk pembanding.
- Pertahankan saldo, satuan, identitas impor, status provisional dan ketersediaan pembanding. Angka yang tidak tersedia tampil sebagai `n.a.`.
- Login perusahaan yang sudah disimpan pengguna adalah untuk **Mahkota Group**, unit **Catering**. Gunakan akun itu pada layanan utama di port 8765.
- Semua berkas runtime demo ditempatkan di `%LOCALAPPDATA%/veriFAT/demo-legacy/`. Gunakan berkas DuckDB fisik tersendiri bernama `induk_group_01_demo.duckdb`. Operator demo bernama `demo_kuliner`, dengan satu cakupan akses: `company_id=induk_group_01` dan `entity_id=bu_01_fnb`. Buat token acak khusus operator tersebut pada layanan demo lokal.

## Review Focus

1. Impor campuran atau baris tanpa jejak asal harus tersaring.
2. Perbedaan skema harus terdeteksi sebelum web memakai basis data demo.
3. Persiapan ulang harus mempertahankan token, draf dan buku demo sebelumnya.
4. Login demo hanya membuka unit demo. Setiap layanan memeriksa token terhadap daftar akun miliknya.
5. Laporan dengan rekonsiliasi belum lengkap tetap bisa diperiksa, dengan status penerbitan tertahan.

---

## Temuan pemeriksaan baca-saja

Buku lama mendaftarkan 10 unit. Dari 60 catatan impor, 30 memakai URI dengan awalan `synthetic://`. Generator lama mencatat impor uji menggunakan pola `synthetic://phase4/{eid}/...`. Untuk unit kuliner ada 122 baris buku besar yang terkait impor sintetis dari Desember 2024 sampai November 2026. November juga memiliki empat baris kas mingguan dan satu baris belanja sintetis. Lima baris buku besar dan empat baris kas Desember 2026 terkait impor lain. Identitas sumber Desember belum cukup untuk memasukkannya ke demo. Buku asal belum memiliki tabel `fact_ledger_plan_versions` dan `fact_tax_evidence`.

## Task 1. Siapkan satu buku demo yang dapat ditelusuri

**Berkas dan antarmuka.** Buat `tools/prepare_legacy_demo.py` dengan `prepare_demo(legacy_root: Path, demo_root: Path) -> Path`. Uji melalui `tests/test_prepare_legacy_demo.py`. Masukan berupa folder `veriFAT_1`. Keluaran adalah `<demo_root>/state/analytics/induk_group_01_demo.duckdb` dan dua konfigurasi unit, `config/entities/bu_01_fnb/{unit_driver_profile,group_coa_map}.json`. Pakai standar pelaporan yang disetujui proyek aktif. Siapkan buku pada direktori staging baru sebelum mengaktifkannya.

- [ ] Tulis uji dengan dua impor dalam unit yang sama, satu sintetis dan satu dari sumber lain, ditambah baris yatim. Pastikan hanya saldo dari impor sintetis yang masuk. Uji persiapan ulang pada tujuan yang sudah berisi buku dan jurnal, lalu pastikan isinya tetap utuh.
- [ ] Jalankan `python -m pytest tests/test_prepare_legacy_demo.py -q` dan pastikan uji gagal sebelum fungsi tersedia.
- [ ] Buat buku kosong melalui `engine.duckdb_loader.init_verifat_history_db`. Salin registrasi dan peta akun unit yang diperlukan. Pilih fakta buku besar, kas dan belanja dengan daftar kolom eksplisit, cakupan unit, periode, dan join ke ID impor generator unit tersebut. Masukkan metadata terkait saja. Bila kolom wajib tidak punya padanan yang sah, laporkan kolom dan tabelnya. Biarkan tabel prakiraan dan bukti pajak kosong jika tidak ada sumber yang sah.
- [ ] Jalankan ulang uji, lalu bandingkan jumlah baris dan jumlah nominal per bulan, akun serta basis antara seleksi sumber dan buku demo. Periksa empat baris kas November, nol transaksi Desember, dan keberadaan dua tabel baru. Pastikan checksum buku asal sama sebelum dan sesudah ekstraksi. Aktifkan hasil hanya setelah pemeriksaan lulus.

## Task 2. Buka dan periksa hasil lewat browser

**Berkas dan antarmuka.** Gunakan `web/backend/access.py` serta `web/backend/app.py:create_app`. Untuk proses demo, atur `VERIFAT_ROOT` ke `<demo_root>`, `VERIFAT_DB` ke berkas keluaran Task 1, `VERIFAT_WEB_STATE` ke `<demo_root>/state/web`, dan `VERIFAT_WEB_USERS` ke `<demo_root>/state/web/users.json`. Jurnal demo berada di `<demo_root>/state/web/workspace.sqlite3`.

- [ ] Di proses demo, jalankan `python -m web.backend.access --file "$env:VERIFAT_WEB_USERS" --user demo_kuliner --company induk_group_01 --entities bu_01_fnb --permissions read edit run`. Tampilkan token baru satu kali di terminal privat pengguna. Gunakan kembali akun demo pada peluncuran berikutnya.
- [ ] Uji isolasi dengan dua instance aplikasi sementara dan dua token uji. Untuk `GET /api/session`, harapkan HTTP 200 pada pasangan yang benar dan HTTP 401 saat kedua token ditukar. Pada sesi demo periksa daftar cakupan hanya memuat pasangan `induk_group_01 / bu_01_fnb`.
- [ ] Jalankan `python -m uvicorn web.backend.app:app --host 127.0.0.1 --port 8766` dari akar proyek aktif. Jika port terpakai oleh layanan lain, pilih port loopback kosong dan catat alamat aktual. Periksa halaman masuk layanan perusahaan dan demo secara terpisah.
- [ ] Login menggunakan token demo. Periksa `GET /api/session` hanya menawarkan unit kuliner, lalu buka November 2026 dengan pilihan PDF **Tidak** untuk pratinjau. Cocokkan satu saldo aktual di Analyst dengan hasil baca buku demo. Buka Simulasi dan Pemeriksaan. Catat cek yang lulus atau tertahan beserta alasannya. Jika dataset belum cukup untuk menerbitkan lima FAT, serahkan tampilan Analyst yang berfungsi dan rincian data yang kurang.
- [ ] Serahkan URL lokal, nama unit, periode awal dan petunjuk masuk langsung ke hasil. Verifikasi demo bisa dibuka ulang dengan akun yang sama. Simpan hanya kode penyiapan dan ujinya dalam commit proyek jika menggunakan Git.
