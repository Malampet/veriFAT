# Rencana Implementasi Bullet Point dan Perbaikan Alur Kas

**Tujuan:** Menambahkan bullet point `- ` pada seluruh sajian angka WhatsApp (`harian`, `mingguan`, `tagihan`, `pembelian`, `belanja`, `bulanan`, `triwulanan`, `tahunan`) serta memperbaiki bug `"berapa alur kas pada 5 november"` dan balasan `"semua"`.

**Spesifikasi:** `verifat-bot/docs/superpowers/specs/2026-12-06-bullet-dan-alur-kas-design.md`

- [ ] **Task 1:** Tulis uji gagal di `tests/test_bullet_and_cashflow.py` dan verifikasi RED.
- [ ] **Task 2:** Terapkan perbaikan pengenalan `"berapa ..."`, `"alur kas"`/`"arus kas"`, dan `"semua"` pada `wa_preview/chat_words.py` dan `wa_preview/dialogue.py`.
- [ ] **Task 3:** Terapkan bullet point `- ` pada seluruh penyusun balasan di `wa_preview/business_chat.py` dan `wa_preview/sources.py`, lalu selaraskan asersi format pada uji lama yang memeriksa baris persis tanpa bullet.
- [ ] **Task 4:** Jalankan seluruh `pytest tests -q` di `.verifat-web` (0 gagal, 0 dilewati) dan mulai ulang daemon WhatsApp port `18765`.
