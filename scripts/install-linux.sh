#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NODE_BIN="$(command -v node || true)"

if [ -z "$NODE_BIN" ]; then
  echo "[Netvoy] Node.js not found. Install Node.js 20+ first."
  exit 1
fi

cd "$APP_DIR"
echo "[Netvoy] Installing dependencies..."
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi

echo "[Netvoy] Building production bundle..."
npm run build

SERVICE_FILE="/etc/systemd/system/netvoy.service"
echo "[Netvoy] Registering systemd service at $SERVICE_FILE (requires sudo)..."
sudo tee "$SERVICE_FILE" >/dev/null <<EOF
[Unit]
Description=Netvoy Hotspot & Voucher Manager
After=network.target

[Service]
Type=simple
WorkingDirectory=$APP_DIR
Environment=NODE_ENV=production
Environment=NEXT_TELEMETRY_DISABLED=1
ExecStart=$NODE_BIN $APP_DIR/node_modules/next/dist/bin/next start -H 0.0.0.0 -p 3000
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now netvoy
echo "[Netvoy] Done. Service is running on port 3000 and will auto-start on boot."
