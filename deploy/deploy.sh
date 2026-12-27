#!/usr/bin/env bash
# Nasadí aktuálny pracovný priečinok na server. Predpokladá Docker, nginx a certbot.
set -euo pipefail

SERVER="${SERVER:?Nastav SERVER, napr. SERVER=user@example.com}"
KEY="${KEY:-$HOME/.ssh/id_hetzner}"
SSH=(ssh -i "$KEY" "$SERVER")

cd "$(dirname "$0")/.."

# Iba to, čo appka za behu potrebuje.
tar czf - package.json package-lock.json apps deploy \
  | "${SSH[@]}" 'mkdir -p /opt/skywatch && rm -rf /opt/skywatch/apps && tar xzf - -C /opt/skywatch'

"${SSH[@]}" 'set -e
  cd /opt/skywatch
  docker compose -f deploy/compose.yml up -d --build

  # Konfiguráciu kopírujeme len prvýkrát, certbot ju potom upravuje.
  if [ ! -e /etc/nginx/sites-available/skywatch ]; then
    cp deploy/nginx.conf /etc/nginx/sites-available/skywatch
    ln -s /etc/nginx/sites-available/skywatch /etc/nginx/sites-enabled/skywatch
    nginx -t
    systemctl reload nginx
  fi

  curl -fsS --retry 10 --retry-delay 1 --retry-all-errors http://127.0.0.1:3001/health'

echo
echo "Hotovo. Prvýkrát ešte spusti: certbot --nginx -d skywatch.mesiarm.sk"
