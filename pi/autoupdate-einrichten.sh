#!/usr/bin/env bash
# Richtet ein, dass der Raspi alle 15 Minuten nach einer neuen Version auf GitHub schaut
# und sie mit pi/aktualisieren.sh einspielt. Einmal ausführen:
#   bash ~/hausblick/pi/autoupdate-einrichten.sh
set -euo pipefail
ORDNER="$(cd "$(dirname "$0")/.." && pwd)"
ich="$(id -un)"

git -C "$ORDNER" rev-parse --is-inside-work-tree >/dev/null 2>&1 \
  || { echo "✘ $ORDNER ist noch kein git-Repository – erst die Umstellung aus der README machen."; exit 1; }

# 1) Das Update darf den Hausserver ohne Passwort neu starten – nur genau diesen einen Befehl
regel="$ich ALL=(root) NOPASSWD: /usr/bin/systemctl restart hausserver"
echo "$regel" | sudo tee /etc/sudoers.d/hausblick >/dev/null
sudo chmod 440 /etc/sudoers.d/hausblick
sudo visudo -cf /etc/sudoers.d/hausblick >/dev/null || { sudo rm -f /etc/sudoers.d/hausblick; echo "✘ sudoers-Regel ungültig"; exit 1; }
echo "✔ Neustart des Hausservers ohne Passwort erlaubt"

# 2) Dienst + Zeitplan
sudo tee /etc/systemd/system/hausblick-update.service >/dev/null <<UNIT
[Unit]
Description=Hausblick von GitHub aktualisieren
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
User=$ich
WorkingDirectory=$ORDNER
ExecStart=/usr/bin/bash $ORDNER/pi/aktualisieren.sh
UNIT

sudo tee /etc/systemd/system/hausblick-update.timer >/dev/null <<UNIT
[Unit]
Description=Alle 15 Minuten nach einer neuen Hausblick-Version schauen

[Timer]
OnBootSec=2min
OnUnitActiveSec=15min

[Install]
WantedBy=timers.target
UNIT

sudo systemctl daemon-reload
sudo systemctl enable --now hausblick-update.timer >/dev/null 2>&1
echo "✔ Automatisches Update aktiv (alle 15 Minuten)"
echo
echo "Jetzt einmal von Hand anstoßen und zusehen:"
echo "  sudo systemctl start hausblick-update && journalctl -u hausblick-update -n 20 --no-pager"
