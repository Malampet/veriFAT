# Rancangan Singkat Bullet Point dan Perbaikan Alur Kas (pilot)

**Status:** `pilot` (`prototype` dengan buku uji sintetis)  
**Tanggal:** 6 Desember 2026

- Tambahkan awalan bullet point `- ` (tanda hubung biasa diikuti spasi, otomatis menjadi daftar poin di WhatsApp dan lolos `_assert_clean_wa_layout`) pada seluruh baris angka di kas harian, kas mingguan (blok penuh dan ringkas adaptif), tagihan, pembelian tempo, belanja, serta laporan bulanan, triwulanan, dan tahunan (`business_chat.py` dan `sources.py`).
- Kenali awalan `"berapa "` serta padanan `"alur kas"`, `"arus kas"`, dan `"cashflow"` untuk membuka ringkasan kas lengkap, serta kenali `"semua"`, `"semuanya"`, `"lengkap"`, dan `"ringkasan"` pada konteks kas aktif (`chat_words.py` dan `dialogue.py`).
