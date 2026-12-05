# Balasan keuangan Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sajikan pilihan tampilan operator dan jawaban keuangan langsung dari sumber terverifikasi.
**Architecture:** Gunakan fungsi dialog dan katalog Python yang sudah melayani terminal serta webhook. Simpan jenis pertanyaan dan periodenya di sesi.
**Tech Stack:** Python, unittest, SQLite, FastAPI.
**Spec:** docs/superpowers/specs/2026-12-05-balasan-keuangan-design.md

## Global Constraints

Ikuti hak akses, pilihan PDF, tanda tangan, PII, dan bukti distribusi veriFAT. Untuk semua perubahan, gunakan lingkungan pilot dan data uji.

## Review Focus

Tanggal yang berupa singkatan, tanggal di luar daftar, tawaran lama di SQLite, pekan dengan data kosong, dan angka nol yang sah dalam bukti laporan.

### Task 1. Menu, kas, kalender, dan tagihan

**Files:** wa_preview/dialogue.py, wa_preview/chat_words.py, wa_preview/business_chat.py, tests/test_layouts.py, tests/test_cash_conversation.py, tests/test_business_chat.py.

**Interfaces:** Pertahankan advance(turn, session, *, today) dan business_reply(q, catalog). Pilihan tanggal kalender dibedakan dari nomor tawaran lama memakai flow pada Offer.

- [ ] Tulis uji menu A, singkatan tanggal saat menunggu, pilihan hari dari rentang dengan jeda, kas harian dan pekanan B, tagihan November C dengan tawaran lewat tempo.
- [ ] Jalankan `pytest tests/test_layouts.py`. Expected: FAIL pada tampilan lama.
- [ ] Ubah balasan dari katalog yang sudah diverifikasi. Ubah ekspektasi lama untuk pilihan tanggal baru, pertahankan pengujian isolasi dan kutipan.
- [ ] Jalankan `python -B -m unittest discover -s tests -q`. Expected: OK.
- [ ] Commit perubahan dialog dan pengujian.

### Task 2. Ringkasan laporan resmi

**Files:** wa_preview/sources.py, tests/test_sources.py.
**Interfaces:** report(q, row, enabled, catalog) memakai receipt.checked_amounts dari paket yang lulus checked_amounts.

- [ ] Uji keempat bagian pada tiga siklus, nilai nol, izin ditahan, bukti lama yang kolomnya belum lengkap dan pembanding kosong.
- [ ] Jalankan `pytest tests/test_sources.py`. Expected: FAIL pada tiga bagian tambahan.
- [ ] Format pendapatan, laba bersih, total aset, CFO dan estimasi PPh badan dari alamat sel yang sama dengan kontrak penerbitan. Pertahankan pembanding dan pencegahan distribusi.
- [ ] Jalankan suite bot. Expected: OK.
- [ ] Commit laporan dan pengujian.
