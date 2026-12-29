# Panduan Deploy & Update VPS — Laskar Birrul Walidain

Domain aktif: **https://adventure.maheerapps.my.id**  
Repositori: **https://github.com/appsmaheer-cloud/games.git**

## 1. Update Cepat di VPS (Zero Data Loss)
Volume `./data:/app/data` tetap menyimpan `game_db.json`, `.token_secret`, dan `data/backups/` secara persisten saat container dibangun ulang:

```bash
cd /opt/maheerapps/adventure-ayah-anak
git pull origin main
sudo docker compose up -d --build
curl -s http://127.0.0.1:2567/health
```

Pastikan output:
`{"ok":true,"game":"Laskar Birrul Walidain","stage":9}`

## 2. Aktifkan Backup Otomatis Harian (Retensi 7 Hari — Ringan)
Jalankan sekali di VPS agar database keluarga (`game_db.json`) otomatis di-backup setiap jam 03:00 WIB:

```bash
chmod +x /opt/maheerapps/adventure-ayah-anak/scripts/backup_vps.sh
(crontab -l 2>/dev/null; echo "0 3 * * * /opt/maheerapps/adventure-ayah-anak/scripts/backup_vps.sh >> /var/log/lbw_backup.log 2>&1") | crontab -
```

## 3. Catatan Optimasi Ringan di VPS
- Image memakai `node:20-slim` + `npm ci --omit=dev` (tanpa `screenshots/`, `test/`, atau devDependencies).
- Aset 3D `.glb` otomatis dikompresi **Brotli/Gzip** (hemat ~69% bandwidth) + header cache `ETag 304`.
- Perangkat HP otomatis masuk **Mode Rendah** untuk menjaga 30+ FPS dan kuota ringan.
