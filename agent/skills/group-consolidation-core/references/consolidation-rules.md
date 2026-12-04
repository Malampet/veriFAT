# Aturan Konsolidasi Grup, Eliminasi Antarunit, dan Pemeringkatan Sektor

**Status:** `approved`  
**Rujukan Untuk:** `group-consolidation-core/SKILL.md`

## 1. Penyelarasan COA Unit ke COA Kanonik Grup

- Setiap unit bisnis menyimpan pemetaan akunnya sendiri di `config/entities/<entity_id>/group_coa_map.json`.
- Penyelarasan dilakukan pada lapisan kueri `DuckDB` dan modul Python `Decimal`, sehingga buku besar lokal setiap unit tetap utuh (*read-only*).
- Penambahan unit bisnis baru (misalnya `bu_11`) memerlukan folder konfigurasi unit, `group_coa_map.json`, `unit_driver_profile.json`, dan pendaftaran unit tersebut di `group_scope_entity_ids`. Periksa kembali aturan pasangan antarunit yang berlaku.

## 2. Pasangan transaksi antarunit

Eliminasi dijalankan terhadap seluruh pasangan `seller_entity_id` dan `buyer_entity_id` yang terdaftar pada `config/group/intercompany_rules.json` serta kolom `counterparty_entity_id` di `fact_ledger_monthly`:

1. **`revenue_cogs`:** Pendapatan antar-unit pada penjual dieliminasi terhadap beban pokok penjualan pada pembeli.
2. **`service_fee`:** Pendapatan jasa manajemen/logistik internal pada penjual dieliminasi terhadap beban jasa pada pembeli.
3. **`ar_ap`:** Piutang antar-unit pada penjual dieliminasi terhadap utang antar-unit pada pembeli.
4. **`loan_interest`:** Pendapatan bunga atau piutang pinjaman internal dieliminasi terhadap beban bunga atau utang pinjaman pihak lawan.

### Aturan Ketidakcocokan (*Mismatch*) dan Persamaan Rekonsiliasi

- Setiap pasangan dievaluasi melalui `mismatch_amount = abs(seller_amount - buyer_amount)`.
- Jika `mismatch_amount` berbeda dari nol, status baris dicatat sebagai `mismatch_blocked` dan dimasukkan ke daftar `intercompany_mismatches`.
- Persamaan wajib pada `tie_out_check`:
  `sum_entities_revenue - total_eliminated_revenue = consolidated_revenue`
  dengan `revenue_tie_out_diff = "0.00"` dan `passed = true`.
- Apabila `intercompany_mismatches` tidak kosong atau `tie_out_check.passed` bernilai `false`, sistem mengunci `consolidation_status = "blocked_mismatch"` dan menghentikan penerbitan ke `05 - Reporting/Konsolidasi Grup` hingga selisih diselesaikan operator.
- Pada siklus `Triwulanan` maupun `Tahunan` (`FY/YY`), eliminasi antarentitas dijalankan untuk setiap bulan sepanjang rentang akumulasi sehingga transaksi IC yang terjadi di bulan mana pun dalam tahun buku terhapus penuh pada Laba Rugi dan Neraca Konsolidasi.
- Pada komparasi periode sebelumnya (`period_comparison_policy`), gunakan data historis hanya bila setiap bulan memuat semua `group_scope_entity_ids`. Tampilkan `n.a.` jika ada unit yang belum lengkap.

## 3. Propagasi Status `PROVISIONAL`

- Sebelum status konsolidasi ditetapkan sebagai `final`, mesin memeriksa bendera `is_provisional` pada seluruh `entity_summaries`.
- Jika minimal satu unit berstatus `is_provisional = true`, unit tersebut wajib dicantumkan di `provisional_entities` dan `consolidation_status` ditetapkan sebagai `provisional_open_disclosure`.
- Narasi direksi wajib menampilkan daftar `provisional_entities` secara terbuka di bagian awal memo.

## 4. Pemeringkatan Adil Lintas Sektor

Unit pada sektor berbeda (misalnya F&B, perdagangan ritel, logistik, jasa, dan properti) memiliki struktur margin yang tidak seragam. Oleh karena itu:

- Setiap baris pada `unit_rankings` wajib memuat `sector`, `net_margin_pct`, dan `margin_vs_sector_benchmark_pp` (`net_margin_pct - sector_net_margin_min_pct` dari `unit_driver_profile.json`).
- Kinerja kas diklasifikasikan ke pita `green`, `amber`, atau `red` berdasarkan rasio `runway_days` terhadap batas minimum `min_cash_runway_days` unit.
- Peringatan ambang antarunit ke WhatsApp direksi memprioritaskan unit berstatus pita `red` atau `amber`, atau deviasi margin di bawah tolok ukur sehat sektornya.

## 5. Isolasi Konteks Tiap Unit

- Koordinator induk tidak pernah membaca transaksi mentah seluruh unit dalam satu prompt.
- Kueri kolumnar `DuckDB` menghitung ringkasan per unit dan tabel eliminasi terlebih dahulu, lalu agen hanya membaca `group_consolidation_bundle.json` yang terikat `bundle_sha256` dan diaudit via `auditor/analytics_auditor.py`.

## 6. Prosedur *Maker-Checker* Lintas Unit (Adaptasi `20-multi-agent-debate`)

Sebelum memo konsolidasi direksi diterbitkan:

1. **Cek Kesetaraan Sektor:** *Checker* menolak narasi yang membandingkan margin antar-sektor tanpa menyebut `margin_vs_sector_benchmark_pp` masing-masing unit.
2. **Cek Kejujuran Status:** *Checker* memverifikasi bahwa setiap unit pada `provisional_entities` disebut secara terbuka di tajuk memo dan bahwa `consolidation_status` bukan `blocked_mismatch`.
3. **Cek Prioritas Likuiditas:** *Checker* memastikan seluruh unit berstatus pita kas `red` dan `amber` memperoleh tindak lanjut konkret berbatas waktu.
4. **Cek Bahasa Formal:** Seluruh teks memo dan ringkasan WA wajib lolos `/humanizer-indonesia` (`check_indonesian_prose_hygiene`) tanpa mengubah angka terverifikasi.

## 7. Templat Kueri SQL Baca Saja Konsolidasi (Adaptasi `04-sql-query-agent`)

```sql
-- Ringkasan konsolidasi dan bukti tie_out_diff = 0.00
SELECT period_id, group_account_code, entity_count, any_unit_provisional,
       sum_entities_amount, total_eliminated_amount, consolidated_amount, tie_out_diff
FROM vw_group_consolidated_summary
WHERE period_id = ?
ORDER BY group_account_code;

-- Antrean selisih intercompany yang memblokir publikasi
SELECT rule_id, elim_type, seller_entity_id, buyer_entity_id, mismatch_amount, elim_status
FROM vw_intercompany_mismatch_queue
WHERE consolidation_period_id = ?;
```

## 8. Format Baku Memo Keputusan Direksi Induk (Adaptasi `11-stock-research-agent`)

Memo konsolidasi direksi dirender melalui `render_executive_decision_memo` dengan lima bagian tetap: Ringkasan Keputusan & Status `PROVISIONAL`, Angka Konsolidasi Terverifikasi (JSON Pointer), Analisis Penyebab & Tantangan *Maker-Checker*, Risiko Lintas Unit & Konteks Eksternal (`unverified`), serta Daftar Tindakan Berbatas Waktu.
