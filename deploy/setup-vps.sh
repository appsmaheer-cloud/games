#!/usr/bin/env bash
# Script Instalasi Produksi VPS Ubuntu/Debian — Adventure Ayah & Anak
# Penggunaan di VPS:
#   sudo bash deploy/setup-vps.sh mabar.domainanda.com "admin" "PasswordAdminKuat123"

set -euo pipefail

DOMAIN="${1:-}"
ADMIN_USER_VAL="${2:-admin}"
ADMIN_PASS_VAL="${3:-admin@123}"
APP_DIR="/opt/adventure-ayah-anak"

echo "=== [1/6] Memastikan Node.js 20+ terpasang ==="
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
node -v
npm -v

echo "=== [2/6] Menyalin proyek ke ${APP_DIR} & instalasi dependensi ==="
mkdir -p "${APP_DIR}"
cp -r ./package*.json ./server.js ./src ./public "${APP_DIR}/"
mkdir -p "${APP_DIR}/data"

cd "${APP_DIR}"
npm ci --omit=dev

if [ ! -f "${APP_DIR}/.env" ]; then
  RAND_SECRET="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
  cat > "${APP_DIR}/.env" <<EOF
NODE_ENV=production
HOST=127.0.0.1
PORT=2567
ADMIN_USER=${ADMIN_USER_VAL}
ADMIN_PASSWORD=${ADMIN_PASS_VAL}
TOKEN_SECRET=${RAND_SECRET}
EOF
  chmod 600 "${APP_DIR}/.env"
fi

chown -R www-data:www-data "${APP_DIR}"

echo "=== [3/6] Mengaktifkan systemd service adventure-ayah-anak ==="
cp "${OLDPWD}/deploy/adventure-ayah-anak.service" /etc/systemd/system/adventure-ayah-anak.service
systemctl daemon-reload
systemctl enable adventure-ayah-anak
systemctl restart adventure-ayah-anak
sleep 2
curl -fsS http://127.0.0.1:2567/health

echo "=== [4/6] Menyiapkan Reverse Proxy & HTTPS ==="
if [ -n "${DOMAIN}" ]; then
  if command -v nginx >/dev/null 2>&1; then
    echo "Nginx terdeteksi — memasang konfigurasi Nginx + Certbot untuk ${DOMAIN}..."
    apt-get update && apt-get install -y certbot python3-certbot-nginx
    sed "s/DOMAIN_ANDA.COM/${DOMAIN}/g" "${OLDPWD}/deploy/nginx-adventure.conf" > /etc/nginx/sites-available/adventure-ayah-anak
    ln -sf /etc/nginx/sites-available/adventure-ayah-anak /etc/nginx/sites-enabled/adventure-ayah-anak
    nginx -t && systemctl reload nginx
    certbot --nginx -d "${DOMAIN}" --non-interactive --agree-tos --register-unsafely-without-email --redirect || true
  else
    echo "Memasang Caddy untuk HTTPS otomatis (${DOMAIN})..."
    apt-get update && apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
    if ! command -v caddy >/dev/null 2>&1; then
      curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
      curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
      apt-get update && apt-get install -y caddy
    fi
    sed "s/DOMAIN_ANDA.COM/${DOMAIN}/g" "${OLDPWD}/deploy/Caddyfile" > /etc/caddy/Caddyfile
    systemctl enable caddy
    systemctl reload caddy || systemctl restart caddy
  fi
  echo "=== SELESAI! Game aktif di https://${DOMAIN} (Admin: https://${DOMAIN}/admin) ==="
else
  # Tanpa domain: ekspos port 2567 langsung untuk uji IP VPS
  sed -i 's/HOST=127.0.0.1/HOST=0.0.0.0/' "${APP_DIR}/.env"
  sed -i 's/Environment=HOST=127.0.0.1/Environment=HOST=0.0.0.0/' /etc/systemd/system/adventure-ayah-anak.service
  systemctl daemon-reload
  systemctl restart adventure-ayah-anak
  echo "=== SELESAI! Game aktif via IP VPS di port 2567 (http://IP_VPS:2567) ==="
fi
