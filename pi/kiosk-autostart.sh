#!/usr/bin/env bash
# Schreibt den labwc-Autostart fürs Flur-Display:
#  - Chromium im Kioskmodus, der sich selbst neu startet, wenn er beendet wird
#    (z. B. von pi/aktualisieren.sh, damit das Display die neue Version lädt)
#  - die Bildschirmtastatur bringt die App selbst mit (Squeekboard wird nicht gebraucht)
# Aufruf: bash ~/hausblick/pi/kiosk-autostart.sh   – danach: sudo reboot
# Andere Vergrößerung: SKALIERUNG=1.5 bash ~/hausblick/pi/kiosk-autostart.sh
#   (1.25 = 1536×864 Punkte Platz auf einem Full-HD-Monitor, 1.5 = 1280×720)
set -euo pipefail

browser="$(command -v chromium || command -v chromium-browser || true)"
[ -n "$browser" ] || { echo "✘ Chromium nicht gefunden"; exit 1; }
url="http://localhost:8080"
skalierung="${SKALIERUNG:-1.25}"
flags="--kiosk --noerrdialogs --disable-infobars --disable-session-crashed-bubble --password-store=basic --force-device-scale-factor=$skalierung --ozone-platform=wayland"

mkdir -p ~/.config/labwc
datei=~/.config/labwc/autostart
[ -f "$datei" ] && cp "$datei" "$datei.vorher"
cat > "$datei" <<AUTOSTART
# Hausblick – von pi/kiosk-autostart.sh geschrieben
# Chromium immer wieder starten, falls er beendet wird (z. B. beim Update)
( while true; do
    $browser $flags $url
    sleep 3
  done ) &
AUTOSTART

echo "✔ Autostart geschrieben: $datei (Skalierung $skalierung)"
echo "  Jetzt neu starten: sudo reboot"
