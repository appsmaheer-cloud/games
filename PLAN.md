# PLAN.md — Laskar Birrul Walidain (Main Sama Keluarga)

Melanjutkan game 3D co-op di `d:\Mabar\adventure-ayah-anak` (tanpa bangun ulang) menjadi **Laskar Birrul Walidain** (1–4 pemain di browser, online lewat VPS, ramah anak).

## Urutan Langkah (1 Langkah per Tugas — Commit & Tunggu "lanjut")

- [x] **Langkah 1 — PERFORMA**
  - Muat per area (*per-area streaming* & visibilitas zona aktif).
  - `InstancedMesh` untuk modul lantai, dinding, pilar, obor, dan dekorasi berulang.
  - Kompresi aset HTTP (`br`/`gzip` + `ETag`/`Cache-Control` tanpa dependensi tambahan).
  - Mode Rendah otomatis (deteksi HP/perangkat ringan + *dynamic FPS auto-scaler*) untuk target 30 fps di HP.
- [x] **Langkah 2 — LAYAR DAN KONTROL**
  - Layar penuh, PWA *landscape*, *safe area*, tanpa zoom atau scroll.
  - Kamera per pemain (putar 360°, zoom), joystick, tombol Pukul / Lompat / Aksi, teks minimal.
- [x] **Langkah 3 — KARAKTER**
  - 4 peran (Ayah, Ibu Tabib, Anak Bayang, Kakak/Adik Pemanah) + pendamping otomatis untuk peran kosong, minimal 8 tampilan.
- [x] **Langkah 4 — TARUNG**
  - Gelombang 4–6–8 musuh (maks 6 sekaligus di arena) lalu Bos.
  - Damage kecil seimbang (musuh 6–8 pukulan, pemain 12 kena), kombo, tangkis (*block*), jurus keluarga.
- [x] **Langkah 5 — KOLEKSI**
  - XP & Level 1–30 (XP dibagi rata seluruh keluarga), pohon jurus (6 jurus per peran), senjata & zirah (Biasa / Langka / Legendaris + upgrade), kosmetik non-stat, buku koleksi & inventaris berikon + pratinjau 3D.
- [ ] **Langkah 6 — SIMPAN**
  - Prasasti Cahaya + simpan otomatis, Lanjutkan / Baru / Pilih Bab, 3 slot, kode keluarga + PIN ter-hash (tanpa email), backup, seluruh koleksi tersimpan.
- [ ] **Langkah 7 — KASTIL TUA**
  - 5 area dalam & luar (durasi 45–60 menit), 5 misi utama, 3 sampingan, 5 teka-teki makin sulit (petunjuk 3 tingkat), Bos, dan api unggun dengan ajakan berterima kasih.
- [ ] **Langkah 8 — ADMIN**
  - Kelola soal, angka keseimbangan game, XP, barang, room aktif, dan simpanan.
- [ ] **Langkah 9 — VPS**
  - Docker, volume data persisten, domain, HTTPS, dan backup otomatis.
- [ ] **Langkah 10 — DUNIA LAIN (satu per satu)**
  - Hutan Kabut, Tebing Naga, Gua Kristal, Istana Bayangan.
