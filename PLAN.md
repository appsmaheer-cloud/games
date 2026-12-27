# PLAN.md — Adventure Ayah & Anak

Game 3D co-op orisinal di browser untuk 2–3 pemain (Ayah = Ksatria, Anak = Penyihir Cilik, Pemain 3 opsional = Pemanah). Gabungan petualangan teka-teki dua dunia (Dunia Cahaya & Dunia Bayang) dan beat 'em up ramah keluarga.

## Urutan Pengerjaan (Commit per Tahap)

- [x] **Tahap 1 — Satu aula dengan grafik lengkap, 3 pemain gerak bebas**
  - Setup proyek Node.js + Colyseus + Rapier3D + Three.js (tanpa dependensi di luar daftar).
  - Aset karakter KayKit Adventurers (`Knight`, `Mage`, `Rogue_Hooded`) + modul arsitektur KayKit Dungeon Remastered + HDRI/PBR Poly Haven (semua CC0).
  - Satu aula kuil bertingkat (lantai utama, tangga, balkon atas, pilar raksasa, gerbang, jalan rahasia pembuka, latar jauh, obor menyala, kabut atmosfer, bayangan lembut, bloom, partikel bara/debu cahaya).
  - Kamera sinematik bersama untuk 2–3 pemain, target 30 fps di HP + pilihan kualitas Rendah / Tinggi.
  - Gerakan otoritatif di server (Rapier3D): akselerasi, pengereman, belok bertahap, lompat & mendarat, transisi animasi halus tanpa kaki meluncur.
  - Kontrol keyboard & sentuh (virtual joystick + tombol lompat/lari).
  - Uji 3 pemain serentak + screenshot + commit Tahap 1, lalu tunggu penilaian pengguna.

- [ ] **Tahap 2 — Tarung dan tolong teman**
  - 3 pukulan beruntun (ancang-ancang + hentakan singkat / hitstop), jurus gabungan Ayah & Anak.
  - 3 jenis musuh (KayKit Skeletons), efek asap saat kalah (tanpa darah).
  - Sistem teman jatuh & tolong teman (revive), validasi pukulan & nyawa di server.

- [ ] **Tahap 3 — Dua dunia dan teka-teki**
  - Mekanik Dunia Bayang (khusus Anak melihat & masuk) + panduan obrolan untuk Ayah.
  - Teka-teki: dorong balok raksasa ke pelat, tuas ditahan, jembatan bayang, cermin cahaya ke kristal, kunci angka dua dunia.
  - Tombol petunjuk dan ulang agar tidak buntu; semua teka-teki dapat diselesaikan berdua atau bertiga.

- [ ] **Tahap 4 — Soal, admin, simpan progres**
  - Segel pintu bos berupa soal pelajaran (satu membaca, yang lain menjawab; salah tanpa hukuman, benar mendapat penjelasan singkat).
  - Panel Admin berpassword (ubah soal, lihat & tutup room, statistik soal yang sering salah).
  - Simpan progres petualangan.

- [ ] **Tahap 5 — Level lengkap, bos, suara**
  - Jalur berantai lengkap: Gerbang -> Halaman -> Aula Pilar -> Jembatan Jurang -> Ruang Bos.
  - Pertarungan Bos penjaga Kristal Cahaya.
  - Efek suara & musik atmosfer ramah keluarga.

- [ ] **Tahap 6 — VPS, domain, HTTPS**
  - Konfigurasi produksi di VPS, reverse proxy, domain, dan sertifikat HTTPS (setelah konfirmasi pengguna).
