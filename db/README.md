# Sumber angka saat tutup buku

Jalankan `init_verifat_history_db(db_path)` ketika memasang atau memperbarui paket. Pada basis data lama, versi anggaran dan prakiraan yang masih ada memperoleh tanggal impor aslinya. Versi yang sudah tertimpa sebelum pembaruan perlu dimuat kembali dari arsip.

**Buku aktual dan pembanding.** Gunakan `ingest_ledger_records` dengan header perusahaan, unit, dan bulan. Registrasi unit menentukan mata uang. Laporan direksi dalam rupiah memerlukan buku IDR. Pada baris `basis_type="budget"` atau `"forecast"`, isi `effective_from` dengan tanggal berlaku versi pada arsip. Tanpa tanggal itu, sistem memakai tanggal impor. Untuk laporan September, sistem mengambil versi terakhir yang berlaku sampai 30 September. Dua nilai berbeda dengan akun, pihak lawan, periode, basis, dan tanggal berlaku yang sama memerlukan koreksi sumber.

**Kontrol angka.** Petakan akun lokal ke kode grup yang mewakili pos tersebut. Isi nilai nol hanya jika sumber memang menunjukkan nol. Arus investasi dan pendanaan mengikuti tanda arus buku, sehingga pengeluaran bersih bernilai negatif.

| Pemeriksaan | Sumber pertama | Sumber pembanding |
|---|---|---|
| Laba bersih | Pendapatan dikurangi biaya dan pajak | Laba berjalan di neraca `GRP-3300` |
| Kas akhir | Saldo akhir aktual dari treasury | Kas di buku besar `GRP-1100` |
| Kas awal proyeksi | Prakiraan `CP-OPEN` untuk bulan berikutnya yang sudah berlaku saat tutup buku | Kas akhir aktual treasury |
| Keseimbangan neraca | Total aset `BS-TA` | Total liabilitas `BS-TL` ditambah ekuitas `BS-EQ` |
| Beban PPh | Beban pajak `GRP-7100` | Beban PPh pada kertas kerja pajak `TX-PPH` |
| Utang pajak | Saldo utang pajak `BS-TAX` | Cadangan terutang pada rekonsiliasi pajak `TX-RESERVE` |

Isi `CF-CFO`, `CF-CFI` dan `CF-CFF` dari rincian arus kas. Saldo akhir, saldo awal, penerimaan, dan pengeluaran treasury berasal dari baris mingguan berstatus `actual`. Cantumkan akun beban penyusutan pada `GRP-6300` agar EBITDA dan EBIT menunjukkan perlakuan yang sesuai.

**Bukti pajak.** Saat mengimpor buku, isi argumen opsional `tax_evidence` dengan daftar bukti. Setiap bukti memerlukan `company_id`, `entity_id`, `period_id`, `tax_type`, dan `evidence_date` dalam format YYYY-MM-DD. Gunakan jenis `pph_badan`, `pph_25`, `ppn_keluaran`, `ppn_masukan`, atau `pph_potong`. Sertakan nominal `paid_idr` dan nomor bukti `payment_reference` untuk setoran. Sertakan `filing_status` dan `filing_reference` untuk pelaporan.

Sistem menjumlahkan setoran berbeda untuk jenis dan masa pajak yang sama. Impor ulang dengan referensi sama menghitung setoran satu kali. Laporan menampilkan bukti yang telah tersedia pada tanggal penutupan. Nilai triwulan dan tahun memerlukan bukti setiap bulan dalam siklusnya.
