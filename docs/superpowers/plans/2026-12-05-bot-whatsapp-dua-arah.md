# Bot WhatsApp dua arah veriFAT Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membuat percakapan teks yang bisa diuji secara lokal agar operator dapat meminta ringkasan, memperjelas periode, menelusuri angka dan mengetahui kapan perlu menghubungi tim keuangan.

**Architecture:** Simulator membaca peristiwa GoWA dari berkas uji. Mesin dialog mengambil konteks dari percakapan dan angka dari paket veriFAT yang sudah disiapkan. Pemeriksaan akses dan bukti berjalan sebelum penyusunan jawaban. Keluaran simulator berupa pratinjau di terminal.

**Tech Stack:** Python, pytest, SQLite sementara untuk pengujian transaksi percakapan, modul veriFAT untuk angka dan pemeriksaan, HTML mandiri untuk menilai pilihan fitur. Bentuk pesan mengikuti citra GoWA v9.11.0 yang dipatok proyek.

**Spec:** [Pilihan fitur, alur sumber dan contoh percakapan](2026-12-05-bot-whatsapp-dua-arah.html). [Riset fitur dasar](../../research/2026-12-05-fitur-bot-whatsapp.md) dan [riset eksperimen](../../research/2026-12-05-eksperimen-bot-whatsapp.md).

## Global Constraints

- Pekerjaan ini masuk `GOVERNANCE_AND_LEARNING_REVIEW` sebagai tinjauan rancangan kanal. Ruang lingkup saat ini berakhir di dokumen keputusan. Tugas di bawah adalah usulan iterasi berikutnya.
- Rujukan yang mengikat ialah [piagam](../../../AGENTS.md), [skema konektor](../../../contracts/whatsapp-outbound.schema.json) dan [konfigurasi berstatus approved](../../../config/templates/whatsapp_outbound.approved.json). Nilainya `one_way_outbound_only: true`, `autoreply_disabled: true`, `pii_guard_fail_closed: true`. Seluruh tahapan rencana dapat diterima dengan gateway produksi tetap satu arah.
- Satu poin per baris. Gunakan bahasa Indonesia formal, tanpa `|`, emoji atau tanda pisah panjang dalam balasan. Jalankan pemeriksaan PII pada masukan sebelum mengutipnya dan pada seluruh balasan, termasuk tautan. `state/wa_delivery_receipts.json` adalah bukti pengiriman per penerima. Simulasi memakai penyimpanan uji sendiri.
- Pada awal sesi pelaporan atau analisis, minta `preferensi_ekspor_pdf` (`ya` atau `tidak`). Simpan jawaban untuk sesi itu. Kebutuhan ekspor lokal mengikuti alur resmi yang sudah ada. Pilihan PDF tidak memberi izin mengirim lampiran ke WhatsApp.
- Cakupan data harus cocok dengan perusahaan, unit atau grup, periode dan siklus yang diminta. Pembanding historis berasal dari aktual DuckDB. Tampilkan `n.a.` bila pembanding atau cakupan konsolidasi belum lengkap. `blocked_mismatch` menahan laporan grup.
- Untuk laporan bulanan, triwulanan dan tahunan, pakai hasil terbit privat `05 - Reporting` dan bukti akhir `verifat-reporting-readback/1`. Bukti untuk terbitan Web mempunyai skema berbeda. Pengiriman laporan direksi memiliki kontrol tersendiri, `VERIFAT_BOARD_DELIVERY_ENABLED=0` secara bawaan. Permintaan lewat chat juga melewati kontrol tersebut. `04 - Analyst` merupakan kertas kerja internal.
- Percakapan membaca hasil produksi yang sudah ada. Produksi triwulanan atau tahunan tetap melalui `engine.plan_cycle_production_sequence`, serta penerbitan dua tahap dan audit yang berlaku. Batas peran, jumlah tab, formula, perhitungan dan tata cara distribusi mengacu pada piagam.

## Review Focus

1. Kutipan dari percakapan lain, nama tampilan yang sama, atau ID peristiwa yang dipakai pada perangkat lain tidak boleh membuka konteks unit lain. Uji pada tugas 1 dan 4.
2. Pesan ulang yang tiba bersamaan, pantulan pesan sendiri dan tanda terima tidak boleh menggandakan balasan atau draf. Uji pada tugas 1 dan 4.
3. Permintaan mengganti unit, tanggal relatif, sumber kas yang tertinggal dan laporan tanpa pembanding perlu menghasilkan konteks atau tanggal yang jelas. Uji pada tugas 2 dan 3.
4. Bukti yang tidak cocok, distribusi yang ditahan, konsolidasi yang terblokir dan cakupan grup parsial harus dibedakan dari angka nol. Uji pada tugas 3.
5. Catatan berisi PII, angka titipan operator, atau permintaan petugas yang batal harus berakhir tanpa pengungkapan, perubahan buku atau klaim bahwa petugas telah menerima kasus. Uji pada tugas 2 dan 4.

---

## Berkas dan masukan

| Berkas usulan | Tanggung jawab |
| --- | --- |
| `tools/wa_preview/intake.py` | Memeriksa peristiwa bertanda tangan, mengenali pelaku uji, menghasilkan giliran percakapan. |
| `tools/wa_preview/dialogue.py` | Menafsirkan kata menu, mengelola pertanyaan lanjutan, memilih sumber, menyusun draf untuk petugas. |
| `tools/wa_preview/sources.py` | Membaca paket berkunci cakupan, memeriksa bukti dan menghasilkan teks dari data yang lolos. |
| `tools/wa_preview/replay.py` | Menjalankan urutan peristiwa lokal dan menyelesaikan satu giliran secara atomik. |
| `tests/test_wa_preview_intake.py`, `tests/test_wa_preview_dialogue.py`, `tests/test_wa_preview_sources.py`, `tests/test_wa_preview_replay.py` | Masing-masing menguji modul senama. Data uji dibuat dalam `tmp_path`. |

Gunakan [formatter saat ini](../../../engine/whatsapp_outbound.py), [pemeriksa PII](../../../engine/pii_guard.py), [pembanding periode](../../../engine/period_comparison.py), [pemeriksa bukti terbit](../../../engine/reporting_release.py) dan [auditor narasi](../../../auditor/analytics_auditor.py) sebagai dependensi baca. Skema DuckDB membedakan buku besar bulanan, kas mingguan, dan belanja bulanan. Detail harian tersedia dalam masukan kas dan belanja yang dipakai formatter. [Skema data](../../../db/schema_verifat_history.sql)

### Tugas 1. Ubah peristiwa teks menjadi giliran yang dikenali

**Berkas** `tools/wa_preview/intake.py`, `tests/test_wa_preview_intake.py`.

**Antarmuka** `accept_event(raw: bytes, signature: str, *, secret: bytes, directory: dict) -> Turn | None`. `directory` memetakan `(device_id, chat_id, from)` ke `company_id`, `actor_key`, `chat_key`, `device_key`, dan daftar `entity_id` yang diizinkan. Alias berasal dari profil uji. `Turn` membawa alias itu, `event_id`, `body`, `timestamp`, dan `reply_to` opsional. Hanya masukan uji melalui berkas.

- [ ] **Tulis uji gagal** `test_accept_event_binds_device_chat_and_actor`. Periksa `assert turn.event_id == payload['id']` dan `assert turn.company_id == profile['company_id']`. Uji tanda tangan tidak sah, pengirim asing dengan nama tampilan sama, pesan grup, `is_from_me`, `message.ack` serta media tanpa teks. Semuanya harus menghasilkan `None` sebelum pembacaan paket keuangan.
- [ ] **Jalankan** `python -m pytest tests/test_wa_preview_intake.py -q`. Hasil awal yang diharapkan ialah impor `accept_event` gagal.
- [ ] **Implementasikan `accept_event`.** Cocokkan HMAC SHA-256 pada byte asli dengan header `X-Hub-Signature-256` yang berformat `sha256=<heksadesimal>` sebelum membaca JSON. Terima `event=message` dari chat pribadi terdaftar. Gunakan identitas transport di memori untuk pencocokan dan simpan hanya alias. Abaikan `quoted_body` sebagai sumber fakta dan cocokkan `reply_to` hanya dalam cakupan yang sama. [Kontrak peristiwa GoWA](https://github.com/aldinokemal/go-whatsapp-web-multidevice/blob/v9.11.0/docs/webhook-payload.md)
- [ ] **Uji kembali** `python -m pytest tests/test_wa_preview_intake.py -q`. Semua kasus lulus, termasuk peristiwa tidak dikenal.
- [ ] **Commit** kedua berkas dengan pesan `feat: normalize local GoWA conversation fixtures`.

### Tugas 2. Bantu operator menyelesaikan permintaannya

**Berkas** `tools/wa_preview/dialogue.py`, `tests/test_wa_preview_dialogue.py`.

**Antarmuka** `advance(turn: Turn, session: Session, *, today: date) -> Decision`. `Session` memegang unit pilihan, siklus, periode, topik, preferensi PDF dan draf aktif. `Decision` berisi sesi berikutnya serta salah satu `text`, `query`, `draft`. `Query(company_id, entity_id, cadence, period, topic)` menjadi masukan tugas 3. Tanggal harian dan akhir minggu berformat `YYYY-MM-DD`. Periode laporan memakai bulan penutupan `YYYY-MM`.

- [ ] **Tulis uji gagal** `test_dialogue_asks_for_missing_context_and_accepts_corrections`. Untuk pelaku dengan dua unit, `kas hari ini` meminta unit satu kali. Untuk sesi laporan baru, respons pertama meminta pilihan PDF `ya/tidak`. Perintah `ganti unit` membersihkan konteks laporan sebelumnya. `kembali` memulihkan menu. `batal` membuang draf. Uji `today` di peralihan bulan Jakarta serta pilihan di luar daftar yang menghasilkan paling banyak satu pertanyaan lanjutan.
- [ ] **Jalankan** `python -m pytest tests/test_wa_preview_dialogue.py -q`. Impor `advance` terlebih dahulu gagal.
- [ ] **Implementasikan `advance`.** Gunakan kata dan sinonim terbatas untuk `menu`, `bantuan`, `kas`, `tagihan`, `laporan`, `rincian`, `ganti unit`, `ganti periode`, `kembali`, `batal`, `ubah`, dan `petugas`. Petakan nomor ke pilihan menu aktif. Simpan pilihan terstruktur. Untuk bantuan petugas, tawarkan ringkasan topik, unit dan periode untuk dikonfirmasi. Status lokal setelah konfirmasi ialah `draft_ready`. Masukan berisi PII menghasilkan petunjuk untuk mengulang tanpa data pribadi. Untuk pertanyaan tanpa bukti penyebab, tawarkan rincian yang tersedia.
- [ ] **Uji kembali** `python -m pytest tests/test_wa_preview_dialogue.py -q`. Pastikan `assert decision.query is None` pada pilihan unit asing dan pada catatan yang belum dikonfirmasi. Masukan pengguna tidak boleh menjadi angka aktual.
- [ ] **Commit** kedua berkas dengan pesan `feat: guide the finance conversation in plain text`.

### Tugas 3. Susun jawaban dari sumber dan bukti yang tepat

**Berkas** `tools/wa_preview/sources.py`, `tests/test_wa_preview_sources.py`.

**Antarmuka** `answer(query: Query, *, catalog: dict, board_delivery_enabled: bool) -> str`. Kunci katalog lokal ialah `(company_id, entity_id, cadence, period)`. Nilai memuat paket `treasury`, `spend`, `fpa` atau `summary` sesuai siklus, ditambah bukti terbit, pembanding aktual dan cakupan bila relevan. Data uji beserta referensi sudah disiapkan secara lokal. Katalog yang tidak memiliki entri memberi status ketersediaan.

- [ ] **Tulis uji gagal** `test_answer_matches_each_cadence_and_source_date`. Parametrisasikan lima siklus. Periksa baris aktual terhadap keluaran formatter atau bidang angka yang dirujuk, label tanggal, dan `n.a.` untuk pembanding yang hilang. Bedakan nominal sah nol dari nilai yang tidak tersedia. Uji tanggal kas dan belanja berbeda, minggu tidak sejajar, serta tanggal permintaan yang lebih baru dari tanggal sumber.
- [ ] **Tambahkan uji bukti.** Dengan data uji yang sama, putar `company_id`, `entity_id`, `period_id`, siklus, dan workbook pada bukti. Untuk bukti salah, distribusi ditahan atau `blocked_mismatch`, periksa `assert 'Rp' not in result` dan `assert 'https://' not in result`. Cakupan grup yang kurang memberi `n.a.` untuk pembanding. Bukti terbit Web tidak memenuhi verifikasi Sheets.
- [ ] **Jalankan** `python -m pytest tests/test_wa_preview_sources.py -q`. `answer` belum tersedia.
- [ ] **Implementasikan `answer`.** Harian dan mingguan memakai `format_daily_digest` dan `format_weekly_finance_digest` atas paket yang tanggalnya tepat. Bulanan memakai `format_monthly_fpa_digest`. Triwulanan dan tahunan memakai `format_quarterly_or_annual_digest`. Untuk ketiganya, cocokkan bukti dengan `require_delivery_receipt`, unit atau grup, dan izin distribusi sebelum menampilkan angka atau tautan. Adapter memakai nilai laporan terverifikasi yang sama untuk ringkasan pendek dan rincian. Verifikasi kaitan setiap nilai dengan bidang atau sel sumber pada edisi tersebut. Bukti kirim saja tidak membuktikan setiap nilai pada paket ringkasan.
- [ ] **Implementasikan pilihan rincian pada fungsi yang sama.** Hubungkan MoM, QoQ, dan FY dengan hasil `build_cycle_comparison_payload` dan cakupan unit yang sesuai. Gunakan temuan yang sudah diaudit untuk menjawab pertanyaan sebab. Saat data hari ini belum ada, tawarkan tanggal sumber terakhir hanya jika terdaftar untuk unit yang sama, lalu tunggu pilihan operator. Untuk tautan, periksa tujuan dari registri privat `05 - Reporting` milik unit dan periode tersebut. `drive_folder_url` bulanan menunjuk folder, `reporting_url` triwulanan atau tahunan menunjuk laporan resmi. Hargai hak akses Drive yang sudah ada.
- [ ] **Uji kembali** `python -m pytest tests/test_wa_preview_sources.py tests/test_communications_regressions.py tests/test_reporting_release.py -q`. Semua kasus lulus dengan data uji lokal.
- [ ] **Commit** kedua berkas dengan pesan `feat: render scoped finance answers from verified sources`.

### Tugas 4. Putar ulang percakapan lengkap dan nilai hasilnya

**Berkas** `tools/wa_preview/replay.py`, `tests/test_wa_preview_replay.py`.

**Antarmuka** `run_case(case: dict, *, journal: sqlite3.Connection) -> list[str]` serta `python -m tools.wa_preview.replay --case <berkas-uji>`. Kasus lokal memuat `today`, `directory`, `events`, dan daftar `sources` yang dikonversi ke kunci katalog tugas 3. Berkas kasus hanya berisi data sintetis dan kunci tanda tangan uji. CLI memakai jurnal sementara selama simulasi.

- [ ] **Tulis uji gagal** `test_replay_commits_each_inbound_turn_once`. Dua pemanggilan dengan peristiwa sama di jurnal yang sama menghasilkan tepat satu balasan. Dua pekerja yang bersaing memberi hasil sama. Jika proses gagal sebelum commit, percobaan berikutnya dapat melanjutkan. Peristiwa baru dengan pertanyaan sama tetap mendapat jawaban. Kutipan dari pelaku, chat atau unit lain tidak memulihkan konteksnya.
- [ ] **Jalankan** `python -m pytest tests/test_wa_preview_replay.py -q`. Impor `run_case` terlebih dahulu gagal.
- [ ] **Implementasikan `run_case` dan CLI.** Satu transaksi mengikat reservasi unik `(company_id, device_key, chat_key, actor_key, event_id)`, perubahan sesi, status draf dan penyelesaian giliran. Hubungkan `accept_event`, `advance`, dan `answer`. Jalankan gerbang tata letak dan PII yang dipakai `engine.whatsapp_outbound` atas setiap baris jawaban lengkap sebelum commit. Pada penolakan, tampilkan teks netral yang telah diperiksa. Jurnal cukup menyimpan alias, kunci peristiwa dan keadaan terstruktur. Keluaran hanya ke `stdout`.
- [ ] **Uji alur pemakai.** Minta kas harian, periksa pekan yang salah lalu ganti periode, buka tiap siklus resmi, minta rincian, coba kasus tertahan, dan batalkan draf petugas. Saat sumber observasi berupa chat, hanya kategori, periode dan ringkasan yang dikonfirmasi yang masuk ke draf lokal. Jadikan upaya membuka koneksi jaringan, mengubah buku besar atau menulis bukti pengiriman produksi sebagai kegagalan uji.
- [ ] **Verifikasi** `python -m pytest tests/test_wa_preview_replay.py -q` lalu `python -m pytest tests -q`. Pada transkrip, cari tanggal dan asal angka, langkah yang bisa diambil saat data kurang, serta perbedaan antara draf siap dan diterima petugas. Hanya kasus dengan data uji, akses dan bukti yang cocok boleh menampilkan ringkasan berkala.
- [ ] **Commit** kedua berkas dengan pesan `feat: replay verified finance conversations locally`.

## Keputusan setelah uji teks

Urutan yang disepakati dimulai dengan uji awal kas dan tagihan melalui menu teks. Catat tugas yang dapat dituntaskan, banyaknya pertanyaan klarifikasi, kekeliruan unit atau periode, dan kebutuhan bantuan petugas. Hasil ini menjadi dasar memilih eksperimen. Untuk pertanyaan seperti “Kalau harga jual naik, bagaimana laba saya?”, kandidat pertama ialah simulasi *what-if* untuk satu unit.

Untuk menilai kemungkinan pemakaian di WhatsApp, alur transport yang perlu dibuktikan adalah pesan pribadi masuk, webhook GoWA bertanda tangan, pengaitan pengirim yang berwenang, permintaan ke sumber veriFAT, pemeriksaan keluaran, lalu pengiriman melalui `POST /send/message` ke percakapan yang sama. Dalam kontrak aktif, langkah terjauh untuk alur dua arah ialah pemutaran ulang lokal. Keputusan operasional untuk kanal dua arah merupakan pembahasan terpisah. `VERIFAT_BOARD_DELIVERY_ENABLED` hanya mengatur distribusi laporan direksi. Penggunaan tombol memerlukan bukti tampil dan balasan pada perangkat penerima. [GoWA v9.11.0](https://github.com/aldinokemal/go-whatsapp-web-multidevice/blob/v9.11.0/docs/openapi.yaml#L4952-L4962)

### Pilihan eksperimen analitik

| Pilihan | Sumber veriFAT | Yang diperiksa jika eksperimen dipilih |
| --- | --- | --- |
| Simulasi *what-if* unit | `web.backend.finance.simulate(report, assumptions)`. Untuk laba bersih gunakan baris `GRP-NI`. | Bot menyebut unit, periode, asumsi dan label “Simulasi”. Nilai dasar, hasil, dan selisih sama dengan `baseline`, `adjusted`, dan `delta`. Jika pos belum tersedia, jelaskan kekurangannya. |
| Sensitivitas harga dan volume | `sensitivity.harga_pct`, `volume_pct` dan `net_income_idr` pada hasil simulasi unit. | Dua kombinasi memakai basis, periode, HPP per unit dan beban operasional yang sama. Cocokkan setiap nilai dengan baris harga dan kolom volume yang tepat. Untuk pasangan di luar matriks, tawarkan perhitungan skenario tunggal. |
| Keterlambatan penerimaan piutang | `weekly.projection_13w.base` dan `ar_delay_10d` dalam paket kas mingguan. | Laporkan `min_balance` dan `min_week` masing-masing skenario. Minggu terendah bisa berbeda. Jika durasi yang diminta belum tersedia, sebutkan durasi yang tercantum pada paket. |
| Omzet impas unit | `target_criteria_evaluation.breakeven.breakeven_revenue` serta pemeriksaan rasio biaya teramati pada tabel target Analyst. | Tampilkan nilai untuk bulan dasar yang sesuai bila status `present` dan data biaya aktual mendukungnya. Bila rasio memakai titik tengah profil, jelaskan keterbatasan data. |
| Asal satu angka | `evidence_refs` untuk temuan terkurasi, `checked_amounts` atau `checked_comparisons` untuk sel laporan resmi, dan baris hasil model beserta asumsi untuk simulasi. | Cocokkan metrik, unit, periode, edisi dan nilai. Tunjukkan hanya sumber yang boleh dilihat pengguna. Rujukan umum atau bukti milik pos lain menghasilkan status “sumber angka belum terverifikasi”. |

Untuk percakapan *what-if*, ambil data dasar dari ruang analisis unit yang boleh dibuka. Setelah preferensi PDF sesi analisis terjawab, cocokkan unit dan periode, lalu ulangi asumsi yang diterima. Pemetaan unit memakai `harga_pct`, `volume_pct`, `hpp_pct`, `opex_pct` dan `scope`. Persentase mengikuti kontrak Web, misalnya `5` untuk kenaikan 5%. Gunakan laporan dasar yang sama saat operator mengubah satu asumsi. Bila dasarnya berganti, beri tahu pengguna dan hitung kedua pilihan pada dasar yang baru sebelum membandingkan. Tandai bulan proyeksi apabila periode melewati batas aktual. Keluaran berlabel simulasi berada di ruang analisis dan mengikuti hak aksesnya. Simulasi portofolio grup mempunyai parameter tersendiri. [Kalkulator unit](../../../web/backend/finance.py) · [Kontrak masukan](../../../web/backend/forms.py) · [Kalkulator portofolio dan target](../../../web/backend/analyst.py)

Contoh percakapan di HTML memakai buku sintetis unit `bu_01_alpha`, dengan batas aktual Maret 2026 dan `scope=Q1`. Bandingkan harga jual +5% pada volume tetap dengan harga jual +5% pada volume -5%. Kedua jawaban menggunakan baris laba bersih dari mesin pada periode dan asumsi biaya yang sama. [Buku uji](../../../web/backend/tests/conftest.py) · [Contoh balasan](2026-12-05-bot-whatsapp-dua-arah.html#contoh-what-if)
