# Hausblick

Hausblick – der Blick aufs ganze Haus: Wochenansicht mit Farben pro Person, Einkaufsliste, Vorräte mit Stückzahlen, Wetter und eure Heizung (Heizlog). Läuft auf dem Raspberry Pi am Touchscreen und als App auf euren Android-Handys.

## Was wo liegt

```
hausblick/
├── app/                  Die React-App (Flur-Display und Handys)
│   └── src/
│       ├── typen.ts          alle Datentypen
│       ├── logik/            reine Rechenfunktionen (termineAm, knappeVorraete …)
│       ├── daten/            Supabase-Verbindung und Beispieldaten
│       ├── hooks/            Daten laden, live halten, ändern
│       ├── komponenten/      die Bausteine der Oberfläche
│       ├── heizung/          Heizlog 1:1 als React nachgebaut
│       ├── App.tsx           setzt alles zusammen
│       └── styles.css        der Look
├── hausserver/           Läuft auf dem Raspi: Kalender, Wetter, Heizlog-Brücke, Webserver
└── supabase/schema.sql   Die Datenbank-Tabellen
```

## So liest du den Code am besten

Fang dort an, wo du dich aus dem Lernpfad auskennst, und arbeite dich nach außen vor:

1. **`app/src/typen.ts`** – kennst du aus Stufe 1.1, nur mit echtem Datum statt „Mo“.
2. **`app/src/logik/termine.ts`** und **`vorraete.ts`** – dein `termineAm`, der Filter aus 1.3 und `knappeVorraete` aus 1.5.
3. **`app/src/komponenten/Wochenansicht.tsx`** – TagKarte und TerminChip wie in 1.2 und 1.3.
4. **`app/src/komponenten/Einkauf.tsx`** und **`Vorraete.tsx`** – Stufe 1.4 und 1.5.
5. **`app/src/hooks/daten.ts`** – neu: Jede Funktion schreibt entweder in Supabase oder, im Demo-Modus, nur in den lokalen State.
6. **`app/src/hooks/useLiveTabelle.ts`** – neu: lädt eine Tabelle und hört auf Änderungen (Lernpfad 2.4).
7. **`app/src/App.tsx`** – setzt alles zusammen: Anmeldung, großer Bildschirm oder Handy mit Reitern.
8. **`app/src/heizung/`** – der Heizlog-Nachbau. Den liest du am besten neben `heizlog_app.pyw` (ab Zeile 2082): Jede Funktion dort hat hier ein Gegenstück.
9. **`hausserver/src/`** – erst `index.ts`, dann die einzelnen Aufgaben.

## 1. Ausprobieren am PC (Demo-Modus)

Ohne Supabase-Zugang startet die App mit Beispieldaten. Alles ist klickbar, Änderungen gehen beim Neuladen verloren.

```
cd app
npm install
npm run dev
```

Dann http://localhost:5173 öffnen. Mach das Browserfenster schmal, um die Handy-Ansicht zu sehen.

**Mit dem echten Heizlog** (der Raspi muss im WLAN laufen):

```
HEIZLOG_URL=http://hausblick.local:8765 npm run dev
```

Unter Windows (PowerShell): `$env:HEIZLOG_URL="http://hausblick.local:8765"; npm run dev`

## 2. Supabase einrichten

1. Bei supabase.com ein Projekt anlegen, Region Frankfurt.
2. Im **SQL Editor** den Inhalt von `supabase/schema.sql` einfügen und ausführen. Danach gibt es alle Tabellen samt Sicherheitsregeln.
3. Unter **Authentication → Users** zwei Konten anlegen (für dich und deine Frau). Danach unter **Authentication → Sign In / Providers** neue Registrierungen abschalten.
4. In `app/` die Datei `.env.example` nach `.env.local` kopieren und URL und Publishable Key eintragen.
5. `npm run dev` neu starten – jetzt kommt die Anmeldung, und alles wird gespeichert.

## 3. App veröffentlichen (für die Handys unterwegs)

**Empfohlen: alles über GitHub.** Das ganze Projekt liegt in einem Repository. Bei jedem Push baut GitHub die App selbst und stellt sie auf Pages (`.github/workflows/pages.yml`). Der Raspi holt sich neue Versionen mit `bash pi/aktualisieren.sh`.

Einmalig:
1. Neues Repository `hausblick` (Public – Pages ist bei kostenlosen Konten nur dafür frei). `.gitignore` sorgt dafür, dass `.env`, `.env.local`, `node_modules` und `dist` nie hochgeladen werden.
2. Settings → Secrets and variables → Actions → **Variables**: `VITE_SUPABASE_URL` und `VITE_SUPABASE_PUBLISHABLE_KEY` (dieselben Werte wie in `app/.env.local`).
3. Settings → Pages → Source: **GitHub Actions**.
4. Projekt am PC mit GitHub Desktop hochladen (Add → Add existing repository → `D:\hausblick` → Publish).
5. Auf dem Raspi einmal umstellen (die .env-Dateien bleiben):
   ```
   cd ~/hausblick
   git init -b main
   git remote add origin https://github.com/DEIN-NAME/hausblick.git
   git fetch origin
   git reset --hard origin/main
   bash pi/aktualisieren.sh
   ```
6. Automatische Updates einschalten (schaut alle 15 Minuten auf GitHub):
   ```
   bash pi/autoupdate-einrichten.sh
   ```
   Protokoll ansehen: `journalctl -u hausblick-update -n 30`. Abschalten: `sudo systemctl disable --now hausblick-update.timer`.

Danach: am PC ändern → in GitHub Desktop **Commit** und **Push** → Handys bekommen die neue App von selbst, auf dem Raspi `bash ~/hausblick/pi/aktualisieren.sh`.

**Ohne GitHub-Automatik:**

```
cd app
npm run build
```

Den Inhalt von `app/dist` auf GitHub Pages hochladen, wie beim Manuskript-Editor. Wichtig: `.env.local` muss beim Bauen vorhanden sein, die Werte werden in die App eingebaut. Der Publishable Key darf öffentlich sein, die Sicherheit kommt von der Anmeldung und den Regeln in der Datenbank.

Auf dem Handy die Seite in Chrome öffnen → Menü → **App installieren**.

## 4. Der Raspi im Flur

Heizlog läuft dort schon und bleibt unverändert.

**Schnellweg:** `pi/einrichten.sh` erledigt alles unten (Pakete, Dienst, Kioskmodus, automatische Anmeldung, Bildschirm bleibt an). Am PC die App bauen (`npm run build`), den Ordner ohne `node_modules` auf den Raspi kopieren und dort `bash pi/einrichten.sh` ausführen. Das Skript darf beliebig oft laufen.

Von Hand geht es so:

```
# Projekt auf den Raspi kopieren, z. B. nach ~/hausblick
cd ~/hausblick/app
cp .env.example .env.local      # Werte eintragen
npm install && npm run build

cd ../hausserver
cp .env.example .env            # Werte eintragen – der Secret Key bleibt nur hier!
npm install
npm start                       # zum Testen; Strg+C beendet
```

Läuft alles, als Dienst einrichten: `hausserver.service` öffnen, Benutzer und Pfad anpassen (wie bei `heizlog.service`), dann

```
sudo cp hausserver.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now hausserver
journalctl -u hausserver -f     # Meldungen ansehen
```

**Was der Hausserver macht:**

| Aufgabe | Wie oft | Datei |
|---|---|---|
| Termine von Infomaniak nach Supabase | alle 10 Min. | `kalender.ts` |
| Neue Termine aus der App nach Infomaniak | jede Minute | `kalender.ts` |
| Wetter von Bright Sky | jede Stunde | `wetter.ts` |
| Heizlog-Status nach Supabase (für unterwegs) | alle 15 s | `heizlog.ts` |
| Heizlog-Befehle von unterwegs ausführen | alle 2 s | `heizlog.ts` |
| App für das Display ausliefern, `/heizlog/…` an Heizlog weiterreichen | ständig, Port 8080 | `webserver.ts` |

Im WLAN erreicht ihr die App auch unter **http://hausblick.local:8080**. Dann spricht die Heizungsansicht direkt mit Heizlog, ohne Umweg über Supabase.

## 5. Kioskmodus am Touchscreen

Touchscreen anschließen: Bild über Micro-HDMI an **HDMI0** (neben der Stromversorgung), Touch über USB.

Bei Raspberry Pi OS mit Desktop (labwc) startet Chromium so automatisch im Vollbild – in `~/.config/labwc/autostart` eintragen:

```
chromium --kiosk --noerrdialogs --disable-infobars --force-device-scale-factor=1.25 http://localhost:8080 &
```

`--force-device-scale-factor=1.25` vergrößert alles um 25 % (auf einem Full-HD-Monitor bleiben 1536×864 Punkte Platz). Wirkt dir alles zu groß oder zu klein, ändere nur diese Zahl (z. B. 1.5) – mit `pi/kiosk-autostart.sh` geht das so: `SKALIERUNG=1.5 bash pi/kiosk-autostart.sh`.

Je nach OS-Version heißt der Browser `chromium` oder `chromium-browser`. Beim ersten Start meldest du dich am Display einmal an, danach merkt es sich die Anmeldung.

Hat der Raspi kein Desktop-System (Lite), schick mir die Ausgabe von `cat /etc/os-release`, dann passe ich die Befehle an.

## Raspi umbenennen

Damit der Raspi im WLAN `hausblick.local` heißt (bisher `heizlog.local`):

```
sudo hostnamectl set-hostname hausblick
sudo sed -i 's/heizlog/hausblick/' /etc/hosts
sudo reboot
```

Heizlog und der Hausserver reden intern über `localhost` bzw. `127.0.0.1` miteinander, dort ändert sich nichts. Nur Lesezeichen auf Handy und PC zeigen danach auf die neue Adresse. Bis du umbenannt hast, nimm überall in dieser Anleitung `heizlog.local` statt `hausblick.local`.

## Gut zu wissen

- **Müllkalender:** Die .ics-Datei vom Landkreis unter ⚙ → Müllkalender hochladen (enthält die Adresse – deshalb nicht im Repository). Ab 15 Uhr erscheint der Hinweis für morgen, bis 9 Uhr für heute.
- **Pinnwand, Öltank, Wetterwarnungen, Nachtmodus:** Tabellen und Spalten dafür legt `supabase/update-pinnwand-muell-oel.sql` an. Außentemperaturen (für die Öl-Prognose nach Gradtagen) und Sonnenzeiten holt der Hausserver alle 6 Stunden von Open-Meteo, Warnungen alle 15 Minuten von Bright Sky.

- **Jetzt abgleichen (↻ oben rechts):** Die App legt eine Zeile in `abgleich` an, der Hausserver schaut alle 3 Sekunden nach (`hausserver/src/abgleich.ts`), überträgt offene Änderungen, holt Kalender und Wetter neu und meldet das Ergebnis zurück. Für bestehende Projekte einmal `supabase/update-abgleich.sql` ausführen.

- **Farben pro Person** kommen aus den Infomaniak-Kalendern: Die Namen in `hausserver/.env` (`KALENDER_PAPA` usw.) müssen genau so heißen wie eure Kalender. Der Hausserver schreibt beim Start ins Log, welche er gefunden hat.
- **Serientermine und Endzeiten** kannst du in der App eintragen. Der Hausserver legt sie bei Infomaniak als echte Serie an (in deutscher Zeit, damit sie nach der Zeitumstellung nicht wandern). Beim Lesen lässt er Infomaniak die Serien aufklappen (`expand: true`). Falls ein Serientermin nur einmal erscheint, sag Bescheid.
- **Mehrtägige ganztägige Termine** (z. B. Urlaub) erscheinen an jedem Tag.
- **Termine bearbeiten:** Tipp auf einen Termin. Einzeltermine und ganze Serien lassen sich ändern und löschen, aus einer Serie kann man einen einzelnen Tag löschen. Einen einzelnen Serientermin zu *ändern* geht noch nicht. Serien mit besonderen Regeln aus anderen Kalender-Apps (z. B. „jeden Mo und Mi“) kann man in Hausblick nur löschen.
- **Einstellungen** (Zahnrad oben rechts): Namen der Personen ändern, abmelden.
- **Vorräte verwalten:** In der Vorratsansicht auf „Verwalten“ tippen.
- **Bestehende Datenbank aktualisieren:** Wenn du schon eine ältere Fassung eingerichtet hast, führe die passende Datei `supabase/update-….sql` im SQL Editor aus.
- **Ohne Internet** zeigt das Display weiter die Oberfläche und die Heizung (die läuft lokal). Termine, Einkauf und Vorräte kommen aber aus Supabase und aktualisieren sich erst wieder, wenn das Netz zurück ist.
- **Heizlog-Downloads und „App beenden“** gibt es nur im WLAN, nicht über Supabase.
