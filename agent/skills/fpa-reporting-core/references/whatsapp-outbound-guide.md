# Panduan Konektor WhatsApp Satu Arah (`GoWA`) dan `local-pii-guard`

**Status:** `approved`  
**Kontrak Terikat:** `contracts/whatsapp-outbound.schema.json` dan `config/templates/whatsapp_outbound.approved.json`  
**Modul Eksekusi:** `engine/whatsapp_outbound.py` dan `engine/pii_guard.py`

## 1. Prinsip Pengiriman Satu Arah

1. **Gateway Lokal Terisolasi:** Menggunakan `aldinokemal2104/go-whatsapp-web-multidevice` (GoWA) pada `127.0.0.1:3010` dengan Basic Auth, header `X-Device-Id`, `--autoreply=`, `--auto-mark-read=false`, dan `--auto-download-media=false`.
2. **Format Vertikal Murni:** Satu poin per baris, tanpa karakter pipa (`|`), tanpa emoji, dan tanpa tanda pisah *em/en dash*.
3. **Fail-Closed PII Guard (`engine/pii_guard.py`):** Seluruh teks wajib lolos `assert_pii_safe` sebelum keluar ke GoWA. Nomor telepon, nomor rekening bank, NPWP, NIK, dan alamat email mentah otomatis memblokir pengiriman (`PIILeakError`). Pada tautan Google resmi, hanya ID dokumen alfanumerik yang dikecualikan. Parameter dan fragmen tetap diperiksa, termasuk alamat email yang dikodekan.
4. **Idempotensi Per Penerima:** Sebelum menghubungi GoWA, simpan reservasi `PENDING` di `state/wa_delivery_receipts.json`. Pengiriman yang terkonfirmasi menjadi `SENT`. Jika koneksi putus setelah reservasi, periksa riwayat gateway secara manual. Permintaan berikutnya dengan kunci dan penerima yang sama tetap ditahan.
5. Pengiriman laporan bulanan, triwulanan, dan tahunan memerlukan `--readback-receipt` dari pembacaan akhir workbook. `company_id`, `entity_id`, `period_id`, dan `reporting_spreadsheet_id` pada ringkasan harus sesuai bukti tersebut.
6. Distribusi laporan direksi ditahan secara bawaan (`VERIFAT_BOARD_DELIVERY_ENABLED=0`). Operator dapat menetapkannya ke `1` pada lingkungan proses atau berkas `.env` setelah tim keuangan menyetujui pembukaan distribusi. Pratinjau serta ringkasan harian dan mingguan tetap tersedia.

## 2. Cakupan Siklus Pesan

- **Harian (`--cadence daily`):** Arus kas harian, posisi saldo bank dan kas likuid, belanja harian, serta 3 kenaikan harga beli tertinggi (>5%).
- **Mingguan (`--cadence weekly`):** Arus kas mingguan, proyeksi kas 13 minggu (dasar dan skenario tunda piutang), disiplin *cash opname*, tagihan pemasok aktif vs nota lama lewat >21 hari, serta tren belanja WoW.
- **Bulanan (`--cadence monthly`):** Realisasi pendapatan, HPP, laba bersih vs anggaran dan proyeksi (*forecast*), posisi kas akhir bulan, struktur belanja, simulasi cadangan kas pajak indikatif, 3 catatan kunci, dan tautan folder `05 - Reporting`.
- **Triwulanan / Tahunan (`--cadence quarterly` / `--cadence annual`):** Ringkasan eksekutif per unit atau Konsolidasi Grup (pendapatan, margin, saldo kas, ketahanan kas, TTC, status eliminasi antarentitas, dan tautan laporan resmi).

## 3. Contoh Perintah CLI Operasional

```bash
# Cek status perangkat GoWA
python engine/whatsapp_outbound.py --env whatsapp_gateway/.env --check-status

# Pratinjau (dry-run) laporan harian tanpa mengirim
python engine/whatsapp_outbound.py --env whatsapp_gateway/.env --cadence daily --company-id perusahaan_a --entity-name "Unit Operasional" --treasury-json treasury.json --spend-json spend.json --dry-run

# Pengiriman langsung ke grup internal (setelah dry-run bersih)
python engine/whatsapp_outbound.py --env whatsapp_gateway/.env --cadence daily --company-id perusahaan_a --entity-name "Unit Operasional" --treasury-json treasury.json --spend-json spend.json --send
```
