# Indeks Ekosistem 7 Skill `agent-finance` (`SOT_veriFAT_2`)

**Status:** `approved`  
**Prinsip Muat (*Progressive Disclosure*):** Muat hanya satu skill inti FP&A per permintaan sesuai klasifikasi tugas, disertai skill pendukung ECC hanya ketika pemicunya aktif. Baca berkas pada folder `references/` hanya jika detail teknis tambahan diperlukan.

## 1. Koordinator Utama (`agent-finance`)

| Peran | Skill yang Dimuat | Berkas Utama |
| :--- | :--- | :--- |
| Orkestrasi 8 mode kerja, pemisahan tegas Ruang Analis Web dan Laporan Resmi Web per nama bisnis lengkap (`entity_name`), gerbang RBAC, `local-pii-guard`, dan Gerbang Promosi Perubahan. | `finance-supervisor-core` | `finance-supervisor-core/SKILL.md` |

## 2. Tiga Skill Utama FP&A (Ruang Analis Web vs Laporan Resmi Web)

| Cakupan Tugas | Skill yang Dimuat | Berkas Utama |
| :--- | :--- | :--- |
| **Laporan Resmi Web:** Paket resmi direksi 6 bab (Ikhtisar Eksekutif, Laba Rugi, Arus Kas, Proyeksi Kas, Neraca, Pajak) terkunci permanen di PostgreSQL 16, 6 *tie-out* `Rp 0`, cetak PDF A4 skala `1.00`, ekspor lokal Excel `.xlsx` 6 lembar, dan ringkasan WhatsApp. | `fpa-reporting-core` | `fpa-reporting-core/SKILL.md` |
| **Ruang Analis Web:** Papan Daftar Periksa Tutup Buku 4 tahap, Kartu Ringkasan Konteks, 4 kandidat Kurasi Temuan per laporan, *Drill-Down* akun hingga selisih `Rp 0`, 9 metode Anggaran & Prakiraan, serta Simulasi *What-If* terisolasi. | `fpa-analytical-forecasting-core` | `fpa-analytical-forecasting-core/SKILL.md` |
| **Konsolidasi Grup Multi-Unit:** Agregasi *bottom-up* lintas unit bisnis aktif, eliminasi transaksi antarunit per bulan (`blocked_mismatch` memblokir penerbitan), serta penerbitan Laporan Resmi Konsolidasi Grup di veriFAT Web. | `group-consolidation-core` | `group-consolidation-core/SKILL.md` |

## 3. Tiga Skill Pendukung Eksekutor (Adaptasi ECC)

| Pemicu Aktif | Skill yang Dimuat | Berkas Utama |
| :--- | :--- | :--- |
| Investigasi anomali margin, lonjakan biaya, atau pita kas `red`/`amber` di Ruang Analis dan konsolidasi yang belum terjawab oleh kueri putaran pertama (maksimal 3 putaran bukti). | `verifat-iterative-retrieval` | `verifat-iterative-retrieval/SKILL.md` |
| Eksekusi multi-unit (hingga 10 unit bisnis) untuk pemadatan konteks pada 3 batas fase aman tanpa memotong perhitungan *tie-out* atau audit JSON Pointer. | `verifat-strategic-compact` | `verifat-strategic-compact/SKILL.md` |
| Koreksi berulang dari operator atau direksi yang perlu dicatat sebagai *instinct* lokal per `company_id` pada `state/learning/<company_id>_instincts.json` sebelum melewati Gerbang Promosi Perubahan. | `verifat-continuous-learning` | `verifat-continuous-learning/SKILL.md` |

## 4. Aturan Pengarahan Ringkas

1. Pisahkan tegas draf kerja di **Ruang Analis Web** dari terbitan terkunci permanen pada **Laporan Resmi Web**.
2. Seluruh identitas entitas wajib memakai nama bisnis lengkap (`entity_name`) serta `Konsolidasi Grup`, dengan struktur siklus `Bulanan/<YYYY>/`, `Triwulanan/<YYYY>/`, dan `Tahunan/`.
3. Seluruh angka resmi wajib berasal dari lapisan Python deterministik (`engine/fat_statements.py`, `engine/group_5_fat_aggregator.py`, `web/backend/services/`) dan tervalidasi `auditor/analytics_auditor.py` serta lolos gerbang bahasa `/humanizer-indonesia`.
