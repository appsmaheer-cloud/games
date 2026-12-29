#!/usr/bin/env bash
# Backup otomatis harian untuk Laskar Birrul Walidain (ringan, retensi 7 hari)
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/maheerapps/adventure-ayah-anak}"
DATA_DIR="$APP_DIR/data"
OUT_DIR="$DATA_DIR/backups/daily"
STAMP="$(date +%Y%m%d_%H%M%S)"

mkdir -p "$OUT_DIR"

if [ -f "$DATA_DIR/game_db.json" ]; then
  tar -czf "$OUT_DIR/lbw_backup_${STAMP}.tar.gz" -C "$DATA_DIR" game_db.json
  # Hapus backup harian yang lebih tua dari 7 hari agar disk VPS tetap ringan
  find "$OUT_DIR" -name "lbw_backup_*.tar.gz" -mtime +7 -delete
  echo "[OK] Backup tersimpan: $OUT_DIR/lbw_backup_${STAMP}.tar.gz"
else
  echo "[SKIP] $DATA_DIR/game_db.json belum ada."
fi
