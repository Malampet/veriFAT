# Alur tanya-jawab dan tampilan WhatsApp veriFAT Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bot menjawab sesuai pertanyaan terakhir dan menampilkan angka keuangan yang mudah ditemukan di HP.

**Architecture:** Terminal dan webhook tetap memakai percakapan Python dan katalog angka yang sama. Perbaiki pemilihan tanggal dan masa berlaku tawaran di sesi yang sudah ada. Terapkan penataan teks pada balasan bot sebelum pemeriksaan pesan dan pengiriman.

**Tech Stack:** Python, SQLite, FastAPI, GoWA, unittest dan pytest yang sudah dipakai bot.

**Spec:** [Dua contoh chat dan alasan pemilihan desain](../specs/2026-12-05-alur-dan-tampilan-whatsapp-design.md). Disetujui untuk perencanaan pada 5 Desember 2026.

**Status 5 Desember 2026.** Perubahan sudah aktif pada pilot GoWA dengan buku kas uji. Seluruh 140 uji otomatis lulus. Nominal terbaca utuh pada simulasi layar dengan huruf biasa dan besar. Pemeriksaan langsung pada aplikasi WhatsApp di HP masih terbuka. [Transkrip hasil uji](../../hasil-percakapan.md)

Dari repo yang dipelajari, ambil kondisi berhenti untuk setiap giliran dan uji yang memutar ulang percakapan. Di veriFAT keduanya bisa diterapkan pada pengolah dialog yang sudah melayani WhatsApp. [The Agent Loop](https://github.com/rohitg00/ai-engineering-from-scratch/blob/a9234b88276f26f6495a3a58d76ef8d504d60eea/phases/14-agent-engineering/01-the-agent-loop/code/main.py) · [Eval-Driven Agent Development](https://github.com/rohitg00/ai-engineering-from-scratch/blob/a9234b88276f26f6495a3a58d76ef8d504d60eea/phases/14-agent-engineering/30-eval-driven-agent-development/code/main.py)

## Global Constraints

- Tunggu persetujuan pengguna sebelum membuka rekap mingguan sebagai pengganti data harian yang kosong.
- Gunakan unit, periode, sumber, dan nominal terverifikasi. Berlakukan hak akses, pilihan PDF, kendali distribusi, pemeriksaan PII dan idempotensi veriFAT.
- Pertahankan menu A, kas harian dan mingguan B, tagihan C, serta empat bagian laporan periodik yang sudah dipilih. Rekap tagihan bulanan tetap berlabel bulanan.
- Gunakan font bawaan WhatsApp, satu angka per baris serta satu baris kosong antarkelompok. Pakai tebal bawaan WhatsApp untuk informasi utama. Pesan vertikal mengikuti aturan karakter yang sudah berlaku.

## Review Focus

1. Tanggal sah di luar daftar, tanggal mustahil, angka hari yang ambigu dan pilihan bernomor dari sesi lama.
2. Jawaban singkat, penolakan, jawaban rancu dua kali, dan pertanyaan baru saat tawaran masih aktif.
3. Sesi lama setelah mulai ulang, kutipan kedaluwarsa, perubahan akses, dan persetujuan khusus PDF atau draf.
4. Pesan yang diantar ulang, pantulan pesan bot sendiri, dan pengguna yang sengaja menulis pesan serupa dengan ID baru.
5. Rentang lintas bulan atau tahun, sumber yang kosong, angka nol yang sah, serta keterbacaan dengan ukuran huruf besar.

---

## Dua hasil yang dituju

**1. Pengguna bisa keluar dari daftar tanggal.** Ketika Ritel sedang dipilih dan pengguna mengetik `pada 29 Nov 2026`, bot menyebutkan bahwa data kas harian kosong dan menawarkan rekap 23 sampai 29 November. Bot menunggu. Jika pengguna setuju, ia membuka rekap itu sekali.

**2. Pengguna bisa langsung menemukan saldo.** Bagian atas rekap berbunyi “Kas mingguan Ritel”, diikuti periode. Blok angka diawali **Saldo akhir Rp1.984.573.834**. Kas masuk, kas keluar dan perubahannya masing-masing menempati satu baris. Sumber dan tawaran melihat saldo awal punya paragraf sendiri. [Lihat kedua pesan sebagaimana akan dibaca di HP](../specs/2026-12-05-alur-dan-tampilan-whatsapp-design.md)

## Task 1. Tanggapi tanggal dan jawaban lanjutan sesuai konteks

**Files:** `wa_preview/dialogue.py` untuk `advance`, `date_choice` dan `Offer`. `wa_preview/chat_words.py` untuk `confirmation`. `wa_preview/business_chat.py` untuk tawaran periode alternatif. Uji di `tests/test_layouts.py`, `tests/test_business_chat.py` dan `tests/test_cash_conversation.py`. Gunakan uji pengiriman yang sudah ada di `tests/test_backend.py` dan `tests/test_gateway.py`.

**Interfaces:** Pertahankan `advance(turn: Turn, session: Session, *, today: date) -> Decision`, `confirmation(text, *, reading=False)` dan `resolve(turn, session, detail=False)`. Tambahkan `clarified: bool = False` pada akhir dataclass `Offer`. Sesi lama tetap dapat dimuat oleh `Offer(**saved)`.

- [x] **Tulis uji tanggal di luar daftar.** Di `Layouts`, ganti dua ekspektasi lama yang mengharuskan daftar identik muncul lagi untuk 29 November. Jalur dari kalender dan perintah langsung harus menawarkan pekan yang sama. Uji dengan bantuan `talk` yang sudah ada.

  ```python
  def test_tanggal_di_luar_daftar(self):
      start = ("harian ritel", "tdk", "ada di tgl brp saja yg ready?", "pada 29 Nov 2026")
      for ack in ("gas", "ok", "k", "boleh"):
          dates, offer, week = talk(*start, ack)[-3:]
          self.assertNotEqual(dates, offer)
          self.assertIn("29 November", offer)
          self.assertNotIn("Rp", offer)
          self.assertIn("Kas masuk Rp350.608.044", week)
  ```

- [x] **Tulis uji penutupan tawaran.** Pada `test_retry_keeps_the_specific_offer`, dua pesan `hmm` menghasilkan satu klarifikasi lalu satu penutup tanpa pertanyaan. Sesudah penutup, `gas` menghasilkan nol nominal dan `kas masuk 06-12-26` mengambil Rp69.000.000 untuk Ritel. Uji `nggak dulu`, permintaan baru ke unit Jasa dan kutipan tawaran lama. Padanan baru `k` dan `gas` saat menunggu pilihan PDF atau konfirmasi draf tidak menyetujui tindakan tersebut.
- [x] **Jalankan uji dialog baru.** Dari folder `verifat-bot`, gunakan Python veriFAT Web untuk semua perintah di rencana ini.

  ```powershell
  $botPython = Join-Path $env:USERPROFILE '.verifat-web/Scripts/python.exe'
  & $botPython -B -m pytest tests/test_layouts.py tests/test_business_chat.py -q
  ```

  Sebelum perubahan, uji baru gagal karena daftar yang sama muncul lagi atau tawaran lama tetap terbuka.

- [x] **Perbaiki pemilihan tanggal di `advance`.** Gunakan `date_choice` untuk hari yang ada. Bila pengguna memberi tanggal kalender yang jelas di luar daftar, baca tanggal itu melalui `report_period("harian", ...)` dan alur kas harian biasa. `daily` memeriksa ketersediaan pekan untuk unit itu. Jika keduanya kosong, sebutkan status dan cara mencari tanggal tersedia. Untuk tanggal mustahil tampilkan petunjuk kalender. Untuk angka yang bisa berarti dua tanggal, tanyakan bulannya. Pertahankan arti nomor urut pada tawaran lama.
- [x] **Batasi klarifikasi pada tawaran baca.** Setelah pemeriksaan privasi, akses, dan kutipan, utamakan permintaan eksplisit. Terima padanan persetujuan baru melalui `reading=True` saat satu tindakan memang ditawarkan. Untuk daftar tanggal, persetujuan saja belum memilih hari. Respons rancu pertama menyimpan `clarified=True`. Respons rancu berikutnya menghapus tawaran, mempertahankan unit dan berhenti. Tawaran baru mulai dengan `False`.
- [x] **Periksa batas kalender dan sesi.** Tambahkan kasus 31 November, dua tanggal 6 dari bulan berbeda, satu tanggal tanpa buku harian maupun mingguan, dan tawaran bernomor lama tanpa `clarified`. Harapkan koreksi kalender, permintaan nama bulan, status kosong tanpa nominal, dan pilihan nomor lama yang tetap membuka hari yang benar.
- [x] **Uji percakapan dan pengiriman.** Jalankan `& $botPython -B -m pytest tests/test_layouts.py tests/test_business_chat.py tests/test_cash_conversation.py tests/test_backend.py tests/test_gateway.py -q`. Harus lulus untuk kutipan lama, akses yang dicabut, kiriman berulang dengan ID sama, pantulan pesan bot, serta dua masukan serupa dengan ID berbeda.
- [x] **Simpan perubahan dialog** dalam commit `Perbaiki pilihan tanggal dan akhir tawaran baca`.

## Task 2. Tata pesan keuangan untuk layar HP

**Files:** Buat `wa_preview/message_layout.py` untuk pemisah blok. Ubah `wa_preview/report_dates.py` untuk tanggal tampilan, `wa_preview/business_chat.py` untuk kas dan tagihan buku uji, `wa_preview/dialogue.py` untuk menu, dan `wa_preview/sources.py` untuk paket laporan. Gunakan `tests/test_layouts.py` dan `tests/test_sources.py` untuk hasil teks. Perbarui contoh yang terdampak di `docs/hasil-percakapan.md` setelah memutar ulang percakapannya.

**Interfaces:** `sections(*blocks: str) -> str` menggabungkan blok terisi dengan `"\n\n"`. `compact_period(first: date, last: date) -> str` hanya membentuk label baca. Angka tetap berasal dari `_format_idr`, dan `respond(query: Query, *, catalog: dict, board_delivery_enabled: bool) -> Reply` tetap menjadi titik masuk laporan.

- [x] **Tulis uji kartu kas dan tagihan.** Untuk kas mingguan Ritel 23 sampai 29 November, pastikan teks WhatsApp menggunakan satu bintang di tiap sisi baris utama, spasi antarkelompok, serta angka dan sumber yang sama dengan desain.

  ```python
  def test_kartu_kas_mingguan(self):
      text = talk("mingguan ritel 23 nov sampai 29 nov 2026", "tdk")[-1]
      head, numbers, source, followup = text.split("\n\n")
      self.assertEqual(head, "Kas mingguan Ritel\n23 sampai 29 November 2026")
      self.assertEqual(numbers.splitlines(), [
          "*Saldo akhir Rp1.984.573.834*", "Kas masuk Rp350.608.044",
          "Kas keluar Rp330.762.306", "Saldo naik Rp19.845.738"])
      self.assertEqual(source, "Angka dari buku kas mingguan uji.")
      self.assertEqual(followup, "Mau lihat saldo awalnya?")
  ```

- [x] **Perluas uji tampilan.** Pastikan menu tetap memiliki empat nomor. Uji ringkasan harian dengan judul satu tanggal, rentang lintas tahun dengan kedua tahun terlihat, serta permintaan satu metrik yang hanya menunjukkan metrik terkait. Untuk tagihan November Ritel, total Rp283.510.548 tampil dahulu dan Rp47.251.758 baru muncul ketika rincian lewat tempo diminta. Pada uji empat bagian di `SourceTests`, tegaskan pemisah blok, `n.a.` untuk angka kosong, `Rp0` untuk nol terverifikasi, serta nol nominal saat izin ditahan.
- [x] **Jalankan uji tampilan baru.** `& $botPython -B -m pytest tests/test_layouts.py tests/test_sources.py -q`. Uji kartu harus gagal pada jumlah blok atau penekanan angka sebelum penataan diterapkan.
- [x] **Terapkan format pada penyusun balasan.** Menu memisahkan judul, pilihan, dan instruksi. Kas B menebalkan satu saldo akhir per periode. Untuk buku uji gunakan nama singkat unit yang sudah dipetakan bot. Tulis bulan sekali bila kedua batas berada pada bulan dan tahun yang sama, dan kedua bulan bila berbeda. Tagihan C menebalkan total terbuka saat sumber menyediakan metrik itu. Laporan resmi mempertahankan empat kelompok, bukti angka, istilah tiap metrik, dan alamat sumber yang sah. Pisahkan sumber dan tawaran dari angka memakai `sections`. Periksa teks akhir melalui `_assert_clean_wa_layout` yang sudah ada.
- [x] **Putar ulang di simulator.** Jalankan `& $botPython -B -m pytest tests -q -p no:cacheprovider` termasuk uji kesamaan terminal dan webhook. Putar percakapan 29 November lewat `& '.\Mulai Bot.cmd' --webhook` dengan pengirim tiruan, cocokkan angka dan urutan dengan desain, lalu perbarui transkrip.
- [ ] **Baca di HP saat uji perangkat.** Periksa pesan yang sama dengan ukuran huruf biasa dan besar. Lulus bila saldo, periode, dan sumber mudah ditemukan, nominal utuh, serta pertanyaan lanjutan berada di paragraf tersendiri. Catat pemeriksaan HP saat benar-benar dilakukan.
- [x] **Simpan perubahan tampilan** dalam commit `Rapikan pesan keuangan untuk WhatsApp`.
