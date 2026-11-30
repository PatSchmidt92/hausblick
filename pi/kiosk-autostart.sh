#!/usr/bin/env bash
# Schreibt den labwc-Autostart fürs Flur-Display:
#  - Bildschirmtastatur (Squeekboard) einschalten und starten
#  - Chromium im Kioskmodus, der sich selbst neu startet, wenn er beendet wird
#    (z. B. von pi/aktualisieren.sh, damit das Display die neue Version lädt)
# Aufruf: bash ~/hausblick/pi/kiosk-autostart.sh   – danach: sudo reboot
set -euo pipefail

browser="$(command -v chromium || command -v chromium-browser || true)"
[ -n "$browser" ] || { echo "✘ Chromium nicht gefunden"; exit 1; }
url="http://localhost:8080"
# --enable-wayland-ime + text-input v3: damit Squeekboard in Eingabefeldern aufgeht
flags="--kiosk --noerrdialogs --disable-infobars --disable-session-crashed-bubble --password-store=basic --force-device-scale-factor=1.5 --ozone-platform=wayland --enable-wayland-ime --wayland-text-input-version=3"

mkdir -p ~/.config/labwc
datei=~/.config/labwc/autostart
[ -f "$datei" ] && cp "$datei" "$datei.vorher"
cat > "$datei" <<AUTOSTART
# Hausblick – von pi/kiosk-autostart.sh geschrieben
gsettings set org.gnome.desktop.a11y.applications screen-keyboard-enabled true
command -v squeekboard >/dev/null && squeekboard &
# Chromium immer wieder starten, falls er beendet wird (z. B. beim Update)
( while true; do
    $browser $flags $url
    sleep 3
  done ) &
AUTOSTART

echo "✔ Autostart geschrieben: $datei (alte Version: $datei.vorher)"
echo "  Jetzt neu starten: sudo reboot"
