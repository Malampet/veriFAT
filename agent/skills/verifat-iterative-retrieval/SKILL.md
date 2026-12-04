---
name: verifat-iterative-retrieval
description: Prosedur penggalian bukti berulang maksimal 3 putaran (adaptasi ECC iterative-retrieval) bagi 04 - Analyst dan konsolidasi untuk menelusuri akar penyebab anomali margin, biaya, atau pita kas hingga berstatus supported, weakened, atau untested.
---

# `verifat-iterative-retrieval`

**Status:** `approved`  
**Pemilik Peran:** `agent-finance` dan `fpa-reporting-agent` (aktif saat investigasi `04 - Analyst` dan `Konsolidasi Grup`)

## 1. Kapan Skill Ini Dipicu

Aktifkan prosedur ini secara otomatis ketika salah satu kondisi berikut muncul:
- Margin bersih atau margin kotor unit turun melewati ambang batas sehat sektor pada `unit_driver_profile.json`.
- Pita ketahanan kas unit masuk kategori `red` atau `amber` (`runway_days < min_cash_runway_days`).
- Terdapat lonjakan biaya operasional atau beban pokok melebihi 15% secara `MoM` atau `YoY`, atau unit berstatus `PROVISIONAL`.

## 2. Siklus Penggalian Bukti Maksimal 3 Putaran

Seluruh kueri wajib berjalan pada mode baca saja (`?access_mode=read_only`) terhadap `state/analytics/verifat_history.duckdb` dan berkas bundel lokal tanpa pernah mengubah data sumber:

1. **Putaran 1 (Kueri Awal Ringkas):** Tarik metrik anomali dari `analytics_bundle.json` atau `group_consolidation_bundle.json` untuk merumuskan daftar kandidat penyebab awal (`candidates`).
2. **Putaran 2 (Identifikasi Celah & Kueri Susulan Terarah):** Periksa bukti yang belum terjawab pada Putaran 1, lalu lakukan kueri terarah ke `treasury_period_feed` (arus kas masuk/keluar, jatuh tempo kas) dan `monthly_spend_segment_pack` (konsentrasi segmen biaya dan pemasok).
3. **Putaran 3 (Konfirmasi Akhir & Penguncian Status):** Jika masih ada variabel yang menggantung, lakukan satu putaran verifikasi silang terakhir ke transaksi antar-unit (`intercompany_rules.json`) atau catatan musiman historis. Hentikan loop paling lambat pada akhir Putaran 3.

## 3. Penguncian Status Bukti pada `analytics_findings.json`

Setelah loop berhenti, setiap kandidat penyebab wajib dikunci dengan salah satu status resmi:
- `supported`: didukung minimal satu bukti JSON Pointer valid dari `analytics_bundle` atau umpan operasional terverifikasi.
- `weakened` atau `contradicted`: dibantah secara eksplisit oleh bukti terverifikasi.
- `untested`: data operasional yang dibutuhkan belum tersedia dan wajib dicantumkan di `missing_evidence` serta `limitations`.

## 4. Batasan Mutlak

- Dilarang melakukan lebih dari 3 putaran kueri pada satu temuan untuk mencegah pemborosan konteks dan loop tak berujung.
- Dilarang menyimpulkan akar penyebab bisnis hanya dari korelasi statistik `OLS` tanpa bukti operasional.
- Setiap angka yang dikutip dari hasil penggalian bukti wajib lolos verifikasi `auditor/analytics_auditor.py`.
