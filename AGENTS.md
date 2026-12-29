# AGENTS.md — Laskar Birrul Walidain (Main Sama Keluarga)

Aturan wajib untuk seluruh pengembangan proyek **"Laskar Birrul Walidain"** (melanjutkan proyek yang ada di `d:\Mabar\adventure-ayah-anak`, **jangan bangun ulang**):

## 1. Visi Game
- Game 3D co-op **1–4 pemain** di browser, online lewat VPS, untuk **bonding keluarga**.
- **4 Peran Utama:**
  - **Ayah:** kuat (mendorong/menarik balok berat, garis depan).
  - **Ibu:** tabib (*healer*), membaca tulisan kuno.
  - **Anak:** masuk dan melihat **Dunia Bayang**.
  - **Kakak/Adik:** pemanah jarak jauh yang lincah.
- Peran yang kosong dibantu **pendamping otomatis (AI)** agar tetap bisa dimainkan 1–4 pemain tanpa buntu.

## 2. Koleksi dan Perkembangan
- **Experience & Level 1–30:** XP dari tarung, teka-teki, misi, dan menolong teman. **XP dibagi rata ke seluruh keluarga** agar anak tidak tertinggal.
- **Pohon Jurus:** tiap peran punya pohon jurus (**6 jurus**) yang dibuka dengan poin level.
- **Senjata & Zirah:** tingkat *Biasa*, *Langka*, *Legendaris* yang bisa ditingkatkan (*upgrade*).
- **Kosmetik:** skin, baju, helm, jubah, warna dari peti, bos, misi rahasia, dan pencapaian. **Kosmetik tidak mengubah kekuatan.**
- **Buku Koleksi & Inventaris:** berikon dengan pratinjau 3D. **Tanpa pembelian, tanpa hadiah acak berbayar (no pay-to-win / no gacha).**

## 3. Aturan Teknis & Keamanan
- **Orisinal.** Jangan mengambil nama, tokoh, peta, atau aset game berhak cipta lain.
- **Aset CC0 saja** (KayKit, Quaternius, Poly Haven) — catat sumber & lisensi di `CREDITS.md`.
- **Ramah anak:** tanpa darah (musuh lenyap jadi asap), **tanpa email**, dan **tanpa chat bebas** (gunakan kode keluarga + PIN ter-hash dan frasa/ikon panduan ramah keluarga).
- **Server-authoritative:** server menentukan hasil tarung, posisi, nyawa, XP, dan barang.
- **Verifikasi wajib:** jangan klaim selesai tanpa uji nyata (**4 pemain** dan **ukuran layar HP** + screenshot).
- **Tanya dulu** sebelum menyentuh: password, hapus data, dependensi baru di luar daftar, `git push`, dan operasi VPS.

## 4. Cara Kerja per Langkah
- Kerjakan **satu langkah per tugas** sesuai urutan di `PLAN.md`:
  1. Rencana singkat
  2. Kerjakan
  3. Uji 4 pemain dan ukuran layar HP
  4. Ambil & periksa screenshot
  5. Commit lokal + centang `PLAN.md`
  6. Berhenti dan tunggu instruksi **"lanjut"** dari pengguna.
