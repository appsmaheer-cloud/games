# Panduan Deploy VPS, Domain & HTTPS — Adventure Ayah & Anak

Proyek ini sudah dilengkapi paket deploy otomatis untuk **VPS Ubuntu / Debian** di folder `deploy/`:

- `deploy/setup-vps.sh` — Script instalasi otomatis (Node.js 20, `systemd` auto-restart, penyimpanan progres `data/game_db.json`, serta HTTPS + WebSocket otomatis menggunakan **Caddy** atau **Nginx + Certbot**).
- `deploy/adventure-ayah-anak.service` — Unit `systemd` agar server Colyseus + Rapier3D menyala otomatis saat VPS reboot.
- `deploy/Caddyfile` — Konfigurasi HTTPS & WebSocket otomatis satu baris.
- `deploy/nginx-adventure.conf` — Konfigurasi Nginx + WebSocket (`Upgrade`/`Connection` + caching aset 3D `.glb`/`.hdr`).

## Langkah Cepat Deploy ke VPS

1. **Arahkan DNS Domain / Subdomain** (Record `A`, misal `mabar.domainanda.com`) ke **IP Publik VPS** Anda, dan pastikan port `80` serta `443` terbuka di firewall VPS.
2. **Kirim folder proyek ke VPS** (dari Windows PowerShell):
   ```powershell
   tar --exclude=node_modules --exclude=.git --exclude=screenshots -czf adventure-deploy.tar.gz -C d:\Mabar\adventure-ayah-anak .
   scp adventure-deploy.tar.gz root@IP_VPS:/root/
   ```
3. **Jalankan installer satu perintah di VPS**:
   ```bash
   ssh root@IP_VPS "mkdir -p /root/adventure-src && tar -xzf /root/adventure-deploy.tar.gz -C /root/adventure-src && cd /root/adventure-src && bash deploy/setup-vps.sh mabar.domainanda.com admin 'PasswordAdminAnda'"
   ```
4. **Cek Status Server & Log**:
   ```bash
   systemctl status adventure-ayah-anak
   journalctl -u adventure-ayah-anak -f
   curl -s https://mabar.domainanda.com/health
   ```
