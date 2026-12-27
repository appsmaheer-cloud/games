# AGENTS.md — Adventure Ayah & Anak

Panduan kerja agen untuk proyek **Adventure Ayah & Anak** (`d:\Mabar\adventure-ayah-anak`).

## Aturan Utama
1. **Orisinalitas Penuh**: Dilarang memakai nama, tokoh, peta, atau aset dari game lain (termasuk arsip Blood Omen atau proyek lain di `D:\Mabar`).
2. **Karakter Berkerangka Asli**: Dilarang membuat karakter dari MPFB atau bentuk primitif (kubus/kapsul/silinder). Gunakan model berkerangka KayKit (`Knight`, `Mage`, `Rogue`/`Ranger`, `Skeletons`).
3. **Sumber & Dependensi Disetujui**:
   - `three` (`github.com/mrdoob/three.js`)
   - `colyseus` (`github.com/colyseus/colyseus`)
   - `@dimforge/rapier3d-compat` (`github.com/dimforge/rapier`)
   - Aset KayKit CC0 (`github.com/KayKit-Game-Assets`: Adventurers, Skeletons, Dungeon Remastered)
   - Material PBR & HDRI CC0 (`polyhaven.com`)
   - Dilarang menambah plugin atau dependensi di luar daftar tanpa persetujuan pengguna.
4. **Otoritas Server**: Server Colyseus + Rapier3D menentukan posisi, gerak, lompatan, pukulan, nyawa, dan validasi jawaban.
5. **Animasi & Gerakan**:
   - Gunakan animasi bawaan KayKit terlebih dahulu (`Idle`, `Walking`, `Running`, `Jump`, `Land`, `Attack`, `Hit`, `Death`, dll.).
   - Transisi halus (`crossFadeTo`), tidak meluncur, akselerasi & pengereman halus, rotasi bertahap.
   - Jika ada klip animasi yang belum tersedia di KayKit (misalnya dorong balok khusus), usulkan animasi Mixamo dan tunggu persetujuan pengguna.
6. **Konfirmasi Pengguna**:
   - Wajib tanya pengguna terlebih dahulu sebelum: menetapkan password admin produksi, menghapus data, menambah dependensi di luar daftar, `git push`, atau deploy ke VPS.
7. **Verifikasi & Commit per Tahap**:
   - Jangan klaim tahap selesai tanpa pengujian nyata dan bukti (termasuk screenshot visual untuk tahap grafis).
   - Commit Git lokal untuk setiap tahap yang selesai.

## Urutan Tahap
1. Satu aula dengan grafik lengkap, 3 pemain gerak bebas.
2. Tarung dan tolong teman.
3. Dua dunia dan teka-teki.
4. Soal, admin, simpan progres.
5. Level lengkap, bos, suara.
6. VPS, domain, HTTPS.
