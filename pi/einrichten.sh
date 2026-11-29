#!/usr/bin/env bash
# Hausblick auf dem Raspi einrichten. Aufruf auf dem Raspi:
#   cd ~/hausblick && bash pi/einrichten.sh
# Darf beliebig oft laufen – was schon passt, wird übersprungen.
set -euo pipefail

ORDNER="$(cd "$(dirname "$0")/.." && pwd)"
ich="$(id -un)"
ok()   { echo "  ✔ $*"; }
info() { echo "  • $*"; }
halt() { echo; echo "  ✘ $*"; echo; exit 1; }
schritt() { echo; echo "== $* =="; }

schritt "1/7 System prüfen"
. /etc/os-release
ok "$PRETTY_NAME, Benutzer $ich, Projekt in $ORDNER"
lite=""
if command -v lightdm >/dev/null || [ -e /etc/systemd/system/display-manager.service ]; then
  # Raspberry Pi OS mit Desktop
  if command -v labwc >/dev/null; then oberflaeche=labwc
  elif command -v wayfire >/dev/null; then oberflaeche=wayfire
  else oberflaeche=x11; fi
else
  # Raspberry Pi OS Lite: kein ganzer Desktop, nur labwc (Fensterverwaltung),
  # Chromium und Schriften nachinstallieren – ca. 300 MB.
  lite=ja; oberflaeche=labwc
  if ! command -v labwc >/dev/null || ! { command -v chromium || command -v chromium-browser; } >/dev/null; then
    info "Kein Desktop (Lite) – installiere labwc, Chromium und Schriften …"
    sudo apt-get update -q
    sudo apt-get install -y --no-install-recommends labwc wlr-randr fonts-dejavu fonts-noto-color-emoji
    sudo apt-get install -y --no-install-recommends chromium || sudo apt-get install -y --no-install-recommends chromium-browser
  fi
fi
ok "Oberfläche: $oberflaeche${lite:+ (auf Lite nachinstalliert)}"
browser="$(command -v chromium || command -v chromium-browser || true)"
[ -n "$browser" ] || { info "Chromium fehlt – wird installiert"; sudo apt-get update -q && sudo apt-get install -y chromium || sudo apt-get install -y chromium-browser; browser="$(command -v chromium || command -v chromium-browser)"; }
ok "Browser: $browser"

schritt "2/7 Node.js"
if ! command -v node >/dev/null; then
  info "Node.js fehlt – wird installiert"
  sudo apt-get update -q && sudo apt-get install -y nodejs npm
fi
haupt="$(node -p 'process.versions.node.split(".")[0]')"
[ "$haupt" -ge 18 ] || halt "Node.js $(node -v) ist zu alt (mindestens 18). Schick Claude diese Meldung."
ok "Node.js $(node -v)"

schritt "3/7 Hausserver"
cd "$ORDNER/hausserver"
[ -f .env ] || halt "hausserver/.env fehlt. Kopier deine .env vom PC mit (siehe README)."
# Heizlog läuft auf diesem Raspi – also direkt über localhost, nicht über die IP
if grep -q '^HEIZLOG_URL=' .env && ! grep -q '^HEIZLOG_URL=http://127.0.0.1:8765' .env; then
  sed -i 's#^HEIZLOG_URL=.*#HEIZLOG_URL=http://127.0.0.1:8765#' .env
  ok "HEIZLOG_URL auf http://127.0.0.1:8765 gestellt"
fi
sed -i 's#^DEBUG_TERMIN=.*#DEBUG_TERMIN=#' .env
grep -q '^APP_ORDNER=' .env || echo 'APP_ORDNER=../app/dist' >> .env
info "Pakete installieren (dauert ein paar Minuten) …"
npm install --no-fund --no-audit --loglevel=error
ok "Pakete installiert"
if curl -fsS -m 5 http://127.0.0.1:8765/api/status >/dev/null; then ok "Heizlog antwortet"; else info "Heizlog antwortet gerade nicht auf Port 8765 – läuft heizlog.service?"; fi

schritt "4/7 App"
if [ -f "$ORDNER/app/dist/index.html" ]; then
  ok "Fertig gebaute App gefunden (app/dist)"
else
  [ -f "$ORDNER/app/.env.local" ] || halt "app/dist fehlt und app/.env.local auch. Bau die App am PC (npm run build) und kopier sie mit."
  info "App wird hier gebaut …"
  cd "$ORDNER/app" && npm install --no-fund --no-audit --loglevel=error && npm run build
  ok "App gebaut"
fi

schritt "5/7 Hausserver als Dienst"
npmpfad="$(command -v npm)"
sed -e "s#^User=.*#User=$ich#" \
    -e "s#^WorkingDirectory=.*#WorkingDirectory=$ORDNER/hausserver#" \
    -e "s#^ExecStart=.*#ExecStart=$npmpfad start#" \
    "$ORDNER/hausserver/hausserver.service" | sudo tee /etc/systemd/system/hausserver.service >/dev/null
sudo systemctl daemon-reload
sudo systemctl enable hausserver >/dev/null 2>&1
sudo systemctl restart hausserver
sleep 20
if systemctl is-active --quiet hausserver; then ok "Dienst läuft"; else halt "Dienst läuft nicht. Ausgabe von 'journalctl -u hausserver -n 40' an Claude schicken."; fi
if curl -fsS -m 5 http://127.0.0.1:8080/ >/dev/null; then ok "App unter http://localhost:8080 erreichbar"; else info "Port 8080 antwortet noch nicht"; fi
echo "  Letzte Meldungen:"
journalctl -u hausserver -n 8 --no-pager -o cat | sed 's/^/    /'

schritt "6/7 Kioskmodus"
url="http://localhost:8080"
# --password-store=basic: keine Schlüsselbund-Abfrage nach der automatischen Anmeldung
# --enable-wayland-ime: damit die Bildschirmtastatur in Eingabefeldern aufgeht
flags="--kiosk --noerrdialogs --disable-infobars --disable-session-crashed-bubble --password-store=basic --force-device-scale-factor=1.5"
neustart=""; command -v lwrespawn >/dev/null && neustart="$(command -v lwrespawn) "
case "$oberflaeche" in
  labwc)
    mkdir -p ~/.config/labwc
    datei=~/.config/labwc/autostart
    [ -f "$datei" ] && cp "$datei" "$datei.vorher"
    {
      echo "# Hausblick – von pi/einrichten.sh geschrieben"
      echo "command -v squeekboard >/dev/null && squeekboard &"
      echo "${neustart}$browser $flags --ozone-platform=wayland --enable-wayland-ime $url &"
    } > "$datei"
    ok "Autostart: $datei" ;;
  wayfire)
    datei=~/.config/wayfire.ini
    touch "$datei"
    sed -i '/^hausblick = /d' "$datei"
    grep -q '^\[autostart\]' "$datei" || printf '\n[autostart]\n' >> "$datei"
    sed -i "/^\[autostart\]/a hausblick = $browser $flags --ozone-platform=wayland --enable-wayland-ime $url" "$datei"
    ok "Autostart: $datei" ;;
  x11)
    mkdir -p ~/.config/lxsession/LXDE-pi
    datei=~/.config/lxsession/LXDE-pi/autostart
    [ -f "$datei" ] || cp /etc/xdg/lxsession/LXDE-pi/autostart "$datei" 2>/dev/null || touch "$datei"
    sed -i '/hausblick-kiosk/d' "$datei"
    echo "@$browser $flags $url # hausblick-kiosk" >> "$datei"
    ok "Autostart: $datei" ;;
esac
if [ -n "$lite" ]; then
  # Lite: automatisch an der Konsole anmelden und dort labwc starten (nur am Bildschirm, nicht per SSH)
  sudo raspi-config nonint do_boot_behaviour B2 && ok "Meldet $ich nach dem Start automatisch an"
  profil=~/.bash_profile
  [ -f "$profil" ] || { [ -f ~/.profile ] && echo '. ~/.profile' > "$profil"; }
  touch "$profil"
  if ! grep -q 'hausblick-kiosk' "$profil"; then
    echo '[ -z "$WAYLAND_DISPLAY" ] && [ "$(tty)" = /dev/tty1 ] && exec labwc  # hausblick-kiosk' >> "$profil"
  fi
  ok "labwc startet automatisch am Bildschirm ($profil)"
elif command -v raspi-config >/dev/null; then
  sudo raspi-config nonint do_boot_behaviour B4 && ok "Startet mit Desktop und meldet $ich automatisch an"
  sudo raspi-config nonint do_blanking 1 && ok "Bildschirm geht nicht mehr von selbst aus"
fi
command -v squeekboard >/dev/null || { info "Bildschirmtastatur (squeekboard) wird installiert"; sudo apt-get install -y --no-install-recommends squeekboard >/dev/null && ok "squeekboard installiert" || info "squeekboard nicht verfügbar – testen wir am Montag"; }

schritt "7/7 Fertig"
ok "Montag: Kabel an HDMI0 (neben dem Stromanschluss), USB für Touch, dann: sudo reboot"
info "Danach einmal am Display anmelden – Chromium merkt sich das."
info "Den Hausserver am PC jetzt beenden, sonst laufen zwei gleichzeitig."
echo
