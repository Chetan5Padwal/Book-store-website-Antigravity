#!/usr/bin/env bash
# Daily SQLite backup for Chetan Stationers (keeps last 14 days)
set -euo pipefail

APP_DIR="/var/www/chetan-stationers"
BACKUP_DIR="/home/ubuntu/backups"
DATE=$(date +"%Y-%m-%d_%H-%M")

mkdir -p "$BACKUP_DIR"

if [ -f "$APP_DIR/chetan_stationers.db" ]; then
    sqlite3 "$APP_DIR/chetan_stationers.db" ".backup '$BACKUP_DIR/chetan_stationers_$DATE.db'"
    gzip -f "$BACKUP_DIR/chetan_stationers_$DATE.db"
    find "$BACKUP_DIR" -name "chetan_stationers_*.db.gz" -mtime +14 -delete
fi
