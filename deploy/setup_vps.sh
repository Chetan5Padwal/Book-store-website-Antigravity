#!/usr/bin/env bash
# ==============================================================================
# Chetan Stationers, Talegaon — One-Command AWS Lightsail (Ubuntu 24.04) Setup
# Usage:
#   sudo bash deploy/setup_vps.sh yourdomain.in your-email@gmail.com
# ==============================================================================
set -euo pipefail

DOMAIN="${1:-}"
ADMIN_EMAIL="${2:-}"
APP_DIR="/var/www/chetan-stationers"

if [ -z "$DOMAIN" ] || [ -z "$ADMIN_EMAIL" ]; then
    echo "Usage: sudo bash deploy/setup_vps.sh <domain> <email>"
    echo "Example: sudo bash deploy/setup_vps.sh chetanstationers.in chetanstationers.talegaon@gmail.com"
    exit 1
fi

echo "==> [1/7] Adding 1GB swap (for 512MB RAM instances) & installing system packages..."
if [ ! -f /swapfile ]; then
    fallocate -l 1G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
apt-get update -y
apt-get install -y python3 python3-venv python3-pip nginx certbot python3-certbot-nginx sqlite3 curl git ufw

if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 18 ]; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
fi

echo "==> [2/7] Setting up Python virtual environment and backend dependencies..."
cd "$APP_DIR"
mkdir -p "$APP_DIR/uploads"
chown -R ubuntu:www-data "$APP_DIR"
chmod -R 775 "$APP_DIR/uploads"

sudo -u ubuntu python3 -m venv "$APP_DIR/.venv"
sudo -u ubuntu "$APP_DIR/.venv/bin/pip" install --upgrade pip
sudo -u ubuntu "$APP_DIR/.venv/bin/pip" install -r "$APP_DIR/backend/requirements.txt"

echo "==> [3/7] Preparing production .env file..."
if [ ! -f "$APP_DIR/.env" ]; then
    cp "$APP_DIR/.env.example" "$APP_DIR/.env"
    RANDOM_SECRET=$(python3 -c "import secrets; print(secrets.token_hex(32))")
    sed -i "s|^SECRET_KEY=.*|SECRET_KEY=\"$RANDOM_SECRET\"|" "$APP_DIR/.env"
fi

grep -q '^ENVIRONMENT=' "$APP_DIR/.env" \
    && sed -i 's|^ENVIRONMENT=.*|ENVIRONMENT="production"|' "$APP_DIR/.env" \
    || echo 'ENVIRONMENT="production"' >> "$APP_DIR/.env"

grep -q '^ALLOWED_ORIGINS=' "$APP_DIR/.env" \
    && sed -i "s|^ALLOWED_ORIGINS=.*|ALLOWED_ORIGINS=\"https://$DOMAIN,https://www.$DOMAIN\"|" "$APP_DIR/.env" \
    || echo "ALLOWED_ORIGINS=\"https://$DOMAIN,https://www.$DOMAIN\"" >> "$APP_DIR/.env"

chown ubuntu:www-data "$APP_DIR/.env"
chmod 640 "$APP_DIR/.env"

echo "==> [4/7] Building React + Vite frontend..."
cd "$APP_DIR/frontend"
sudo -u ubuntu npm install
sudo -u ubuntu npm run build

echo "==> [5/7] Configuring systemd service for FastAPI backend..."
cp "$APP_DIR/deploy/chetan-backend.service" /etc/systemd/system/chetan-backend.service
systemctl daemon-reload
systemctl enable chetan-backend
systemctl restart chetan-backend

echo "==> [6/7] Configuring Nginx & Firewall..."
sed "s/YOUR_DOMAIN/$DOMAIN/g" "$APP_DIR/deploy/nginx.conf" > /etc/nginx/sites-available/chetan-stationers
ln -sf /etc/nginx/sites-available/chetan-stationers /etc/nginx/sites-enabled/chetan-stationers
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable nginx
systemctl reload nginx

ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo "==> [7/7] Scheduling daily SQLite backups & issuing free HTTPS SSL..."
chmod +x "$APP_DIR/deploy/backup_db.sh"
(crontab -u ubuntu -l 2>/dev/null | grep -v backup_db.sh; echo "30 20 * * * $APP_DIR/deploy/backup_db.sh") | crontab -u ubuntu -

echo "Requesting Let's Encrypt SSL certificate for $DOMAIN and www.$DOMAIN..."
certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" --non-interactive --agree-tos -m "$ADMIN_EMAIL" --redirect || {
    echo ""
    echo "NOTE: SSL certificate could not be issued yet (DNS A-record may still be propagating)."
    echo "Once DNS points to this server IP, run:"
    echo "  sudo certbot --nginx -d $DOMAIN -d www.$DOMAIN --redirect"
}

echo ""
echo "=================================================================="
echo " DEPLOYMENT COMPLETE!"
echo " Website:      https://$DOMAIN"
echo " Admin Portal: https://$DOMAIN/admin"
echo " Webhook URL:  https://$DOMAIN/api/payments/webhook"
echo ""
echo " Next Steps:"
echo "  1. Edit $APP_DIR/.env to add RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET,"
echo "     RAZORPAY_WEBHOOK_SECRET, and STORE_GSTIN"
echo "  2. Restart backend: sudo systemctl restart chetan-backend"
echo "  3. Create your private Admin account:"
echo "     cd $APP_DIR && ./.venv/bin/python create_admin.py"
echo "=================================================================="
