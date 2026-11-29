#!/usr/bin/env bash
# Holt die neueste Version von GitHub und spielt sie auf dem Raspi ein.
#   bash ~/hausblick/pi/aktualisieren.sh
# .env-Dateien bleiben unberührt (stehen nicht im Repository).
set -euo pipefail
cd "$(dirname "$0")/.."

# Falls der Ordner frisch umgestellt wurde: main mit origin/main verknüpfen
git rev-parse --abbrev-ref --symbolic-full-name @{u} >/dev/null 2>&1 || git branch -q --set-upstream-to=origin/main main

vorher="$(git rev-parse HEAD)"
git pull --ff-only --quiet
nachher="$(git rev-parse HEAD)"
geaendert="$(git diff --name-only "$vorher" "$nachher")"

if [ "$vorher" = "$nachher" ] && [ -f app/dist/index.html ]; then
  echo "✔ Schon aktuell ($(git log -1 --format='%h %s'))"
  exit 0
fi
echo "Neu: $(git log -1 --format='%h %s')"

if [ ! -d hausserver/node_modules ] || grep -q '^hausserver/package' <<<"$geaendert"; then
  echo "• Pakete für den Hausserver …"
  (cd hausserver && npm install --no-fund --no-audit --loglevel=error)
fi

if [ ! -f app/dist/index.html ] || grep -q '^app/' <<<"$geaendert"; then
  [ -f app/.env.local ] || { echo "✘ app/.env.local fehlt (Supabase-Werte für die App)"; exit 1; }
  echo "• App bauen (1–2 Minuten) …"
  (cd app && { [ -d node_modules ] && ! grep -q '^app/package' <<<"$geaendert" || npm install --no-fund --no-audit --loglevel=error; } && npm run build)
  app_neu=ja
fi

sudo -n systemctl restart hausserver
echo "✔ Hausserver neu gestartet"
# Das Display neu laden: Chromium beenden, lwrespawn startet es sofort wieder
if [ "${app_neu:-}" = ja ] && pgrep -f 'chromium.*--kiosk' >/dev/null; then
  pkill -f 'chromium.*--kiosk' && echo "✔ Display lädt neu"
fi
