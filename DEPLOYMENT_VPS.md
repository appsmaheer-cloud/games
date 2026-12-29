# Panduan Deploy, SSH, Nginx & Cloudflare — Laskar Birrul Walidain

Domain aktif: **https://adventure.maheerapps.my.id**  
Repositori: **https://github.com/appsmaheer-cloud/games.git**  
Folder VPS: `/opt/maheerapps/adventure-ayah-anak`

---

## 1. Launcher Cepat CMD (Windows)
Cukup klik 2x file **`scripts\vps_menu.cmd`** (atau jalankan di CMD: `scripts\vps_menu.cmd`) untuk:
1. Masuk SSH Port `2222` + Tunnel Nginx Proxy Manager (`http://127.0.0.1:18181`).
2. Update game VPS dalam 1 klik (`git pull` + `docker compose up -d --build` + cek `/health`).
3. Cek status Docker, log error, backup database, dan tes port WiFi kantor vs rumah.

---

## 2. Perbedaan SSH WiFi Rumah vs WiFi Kantor
| Faktor | WiFi Rumah / Hotspot HP | WiFi Kantor / Publik | Solusi |
| :--- | :--- | :--- | :--- |
| **Blokir Port Keluar** | Port `22` & `2222` biasanya terbuka bebas | Banyak WiFi kantor hanya membuka port `80` (HTTP) & `443` (HTTPS), sehingga port `22`/`2222` langsung **Connection timed out** | Cek lewat Menu `[6]` di `vps_menu.cmd`. Jika terblokir di kantor, pakai **Hotspot HP** atau **Cloudflare WARP / VPN** |
| **IPv6 vs IPv4** | Kadang memakai rute IPv6 yang gagal ke VPS | Kadang memakai proxy/NAT kantor | Selalu pakai flag `-4` (`ssh -4 ...`) agar memaksa IPv4 |
| **Fail2ban / Firewall** | IP rumah normal | Jika ada beberapa kali salah login dari IP kantor yang sama, `fail2ban` VPS bisa memblokir sementara | Pastikan path key benar: `"%USERPROFILE%\.ssh\maheerapps_key.pem"` |

---

## 3. Aturan Semua Perintah CMD / SSH VPS

### A. Masuk SSH Manual dari CMD
```bat
ssh -4 -p 2222 -i "%USERPROFILE%\.ssh\maheerapps_key.pem" -L 18181:127.0.0.1:8181 maheer@139.190.109.197
```

### B. Update Game di VPS (Zero Data Loss)
Volume `./data:/app/data` menyimpan `game_db.json`, `.token_secret`, dan `data/backups/` secara permanen:
```bash
cd /opt/maheerapps/adventure-ayah-anak
git pull origin main
sudo docker compose up -d --build
sudo docker network connect proxy adventure_ayah_anak_app 2>/dev/null || true
curl -s http://127.0.0.1:2567/health
```
Pastikan output: `{"ok":true,"game":"Laskar Birrul Walidain","stage":9}`

### C. Cek Log, Restart, & Backup Manual
```bash
sudo docker ps --filter "name=adventure_ayah_anak_app"
sudo docker logs --tail 50 adventure_ayah_anak_app
sudo docker compose restart
bash /opt/maheerapps/adventure-ayah-anak/scripts/backup_vps.sh
```

---

## 4. Aturan Nginx Proxy Manager (NPM)
Akses panel NPM lewat tunnel SSH di **`http://127.0.0.1:18181`**:
- **Domain Names:** `adventure.maheerapps.my.id`
- **Scheme:** `http`
- **Forward Hostname / IP:** `adventure_ayah_anak_app`
- **Forward Port:** `2567`
- **Websockets Support:** **WAJIB ON** (agar multiplayer Colyseus `wss://` berjalan!)
- **Block Common Exploits:** ON
- **Jaringan Docker:** Container `adventure_ayah_anak_app` wajib terhubung ke network `proxy` (sudah otomatis di `docker-compose.yml`).

---

## 5. Aturan Cloudflare
- **DNS Record (`adventure`):** Type `A` / `CNAME` mengarah ke IP VPS `139.190.109.197` dengan status **Proxied (Awan Oranye)**.
- **SSL/TLS Overview:**
  - Jika di NPM hanya **HTTP Only** -> set Cloudflare ke **Flexible** (jika diset *Full*, akan muncul Error 521/525).
  - Jika di NPM sudah dipasang **SSL Let's Encrypt / Origin Cert** -> set Cloudflare ke **Full (Strict)**.
- **Network -> WebSockets:** **WAJIB ON** (untuk sinkronisasi multiplayer real-time).
- **Caching:** Setelah update kode frontend besar, klik **Purge Everything** di Cloudflare (atau `Ctrl + Shift + R` di browser) jika masih terlihat versi lama.
