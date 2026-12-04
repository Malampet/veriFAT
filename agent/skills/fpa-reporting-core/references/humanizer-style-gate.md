# Gerbang Gaya Bahasa Indonesia (`/humanizer-indonesia`)

**Status:** `approved`  
**Berlaku Untuk:** `fpa-reporting-core`, `fpa-analytical-forecasting-core`, `group-consolidation-core`, memo eksekutif, `group_brief.md`, dan ringkasan WhatsApp.

## 1. Aturan Wajib Sebelum Rilis Narasi

1. **Bahasa Indonesia Formal EYD Sederhana:** Gunakan kalimat aktif, jelas, langsung ke pokok masalah, dan mudah dipahami direksi tanpa terjemahan kaku.
2. **Nol Karakter Tanda Pisah AI:** Dilarang menggunakan *em dash* atau *en dash* di seluruh narasi, tabel, brief, maupun pesan WhatsApp. Gunakan koma, titik dua, atau tanda kurung biasa.
3. **Larangan Klise dan Verba Ringan AI:** Hindari pola klise seperti *bukan sekadar*, *secara signifikan*, *komprehensif*, *di era modern*, *dapat disimpulkan bahwa*, *perlu dicatat bahwa*, *melakukan analisis terhadap* (ganti langsung dengan *menganalisis*), dan *memberikan kontribusi terhadap* (ganti dengan *berkontribusi pada*).
4. **Kunci Integritas Angka saat Menyunting:** Saat merapikan bahasa melalui `/humanizer-indonesia`, **dilarang mengubah satu digit pun angka terverifikasi, tanda persen, nama `entity_id`, maupun rujukan JSON Pointer**.
5. **Validasi Otomatis Auditor:** Seluruh berkas `analytics_findings.json` dan memo keputusan wajib lolos `check_indonesian_prose_hygiene` pada `auditor/analytics_auditor.py` sebelum diterbitkan ke Google Sheets, arsip lokal, atau WhatsApp.
