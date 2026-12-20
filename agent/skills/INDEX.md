# Indeks Ekosistem 14 Skill Mandiri `veriFAT` (`SOT_veriFAT_2`)

**Status:** `approved`  
**Prinsip Muat (*Progressive Disclosure*):** Seluruh 14 *skill* tersimpan mandiri di dalam folder `agent/skills/` tanpa bergantung pada folder *skill* eksternal di luar repositori. Muat hanya *skill* yang relevan dengan peran dan permintaan aktif, serta baca berkas pada subfolder `references/` hanya saat detail teknis tambahan diperlukan.

## 1. `agent-orchestra` (Nahkoda Percakapan & Kendali Operasional Terpandu)

| Peran Utama | Skill Lokal | Berkas Utama |
| :--- | :--- | :--- |
| Pintu masuk tunggal pesan WhatsApp (`/api/v1/bot/whatsapp/*`) dan perintah Web (`/api/v1/bot/command`); klasifikasi maksud 2 lapis dan pengarahan ke `agent-finance` serta `verifat-bot Core`. | `verifat-orchestra-router` | `verifat-orchestra-router/SKILL.md` |
| Penyeragam keluaran vertikal formal EYD (nol pipa `|`, nol *em/en dash*, nol emoji) agar respons antar-pengguna dan antar-kanal konsisten. | `verifat-output-standardizer` | `verifat-output-standardizer/SKILL.md` |
| Isolasi memori singkat 3 sampai 5 giliran per `(user_id, company_id)` dengan validasi ulang RBAC. | `verifat-session-memory-guard` | `verifat-session-memory-guard/SKILL.md` |
| Evaluasi konsistensi intent dan kesamaan angka `Decimal` lintas variasi kalimat dan kanal. | `verifat-consistency-eval` | `verifat-consistency-eval/SKILL.md` |
| Pertahanan keamanan OWASP LLM/Agentic AI (anti injeksi prompt 4 tingkat, anti eksfiltrasi, *canary token*, dan sanitasi keluaran). | `llm-security` | `llm-security/SKILL.md` |
| Disiplin prioritas eksekutif, sintesis keputusan ringkas, dan pemisahan aksi otomatis vs konfirmasi manusia. | `chief-of-staff` | `chief-of-staff/SKILL.md` |

## 2. `agent-finance` (Verifikator Angka, RBAC, PII, & Gerbang Konfirmasi)

| Peran Utama | Skill Lokal | Berkas Utama |
| :--- | :--- | :--- |
| Koordinator 8 mode kerja resmi, pagar RBAC per unit/perusahaan, `pii_guard` (*fail-closed*), isolasi *Ephemeral Worker* per `entity_id`, dan Gerbang Promosi Perubahan. | `finance-supervisor-core` | `finance-supervisor-core/SKILL.md` |
| Agregasi *bottom-up* multi-unit, eliminasi transaksi antarunit (`blocked_mismatch` memblokir terbit), dan sub-konsolidasi cabang. | `group-consolidation-core` | `group-consolidation-core/SKILL.md` |
| Pencatatan koreksi berulang sebagai *instinct* lokal per `company_id` pada `state/learning/<company_id>_instincts.json`. | `verifat-continuous-learning` | `verifat-continuous-learning/SKILL.md` |
| Pemadatan konteks pada batas fase aman saat memproses hingga 10 unit bisnis tanpa memotong *tie-out*. | `verifat-strategic-compact` | `verifat-strategic-compact/SKILL.md` |

## 3. `verifat-bot Core` / `fpa-reporting-agent` (Pelaporan Resmi & Analisis Lanjutan)

| Peran Utama | Skill Lokal | Berkas Utama |
| :--- | :--- | :--- |
| Produksi Laporan Resmi Web 6 bab terkunci permanen di PostgreSQL 16, 6 *tie-out* `Rp 0`, cetak PDF A4 skala `1.00`, ekspor Excel `.xlsx` 6 lembar, dan ringkasan WhatsApp. | `fpa-reporting-core` | `fpa-reporting-core/SKILL.md` |
| Analisis lanjutan Ruang Analis Web (Daftar Periksa Tutup Buku 4 tahap, Kartu Ringkasan Konteks, 4 Kurasi Temuan, *Drill-Down* `Rp 0`, 9 metode Anggaran/Prakiraan, Simulasi *What-If*). | `fpa-analytical-forecasting-core` | `fpa-analytical-forecasting-core/SKILL.md` |
| Investigasi anomali margin, lonjakan biaya (>5%), atau pita kas `red`/`amber` (maksimal 3 putaran bukti). | `verifat-iterative-retrieval` | `verifat-iterative-retrieval/SKILL.md` |
| Penyuntingan akhir narasi laporan dan memo direksi agar berbahasa Indonesia sederhana, baik, mengalir, dan formal EYD. | `humanizer-indonesia` | `humanizer-indonesia/SKILL.md` |

## 4. Aturan Alur Kerja Tiga Agen Utama

1. Setiap percakapan atau proyek baru selalu masuk melalui **`agent-orchestra`** sebagai nahkoda tunggal.
2. Sebelum angka ditampilkan atau sinkronisasi dijalankan, **`agent-finance`** memeriksa izin RBAC, kesehatan data, eliminasi grup, dan batas konfirmasi mutasi permanen.
3. **`verifat-bot Core` / `fpa-reporting-agent`** hanya menghitung memakai lapisan Python deterministik `Decimal`, menghasilkan laporan resmi maupun analisis lanjutan, dan memvalidasi hasil dengan `auditor/analytics_auditor.py`.
4. Seluruh identitas entitas wajib menggunakan nama bisnis lengkap (`entity_name`) serta `Konsolidasi Grup`, dengan struktur siklus `Bulanan/<YYYY>/`, `Triwulanan/<YYYY>/`, dan `Tahunan/`.
