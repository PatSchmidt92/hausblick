// Hausserver für den Raspi im Flur. Start: npm start
import { db, log } from "./einstellungen";
import { aenderungenAusfuehren, kalenderAbgleichen, neueTermineSenden } from "./kalender";
import { wetterHolen } from "./wetter";
import { anfragenBearbeiten, statusSpiegeln } from "./heizlog";
import { webserverStarten } from "./webserver";
import { abgleichAnfragen } from "./abgleich";
import { warnungenHolen } from "./warnungen";
import { aufraeumen } from "./aufraeumen";
import { temperaturenHolen } from "./temperaturen";
import { dartsHolen } from "./darts";

// Führt eine Aufgabe jetzt und dann regelmäßig aus. Läuft sie noch, wird
// der nächste Durchlauf übersprungen statt doppelt gestartet.
function regelmaessig(name: string, sekunden: number, aufgabe: () => Promise<unknown>) {
  let laeuft = false;
  const lauf = async () => {
    if (laeuft) return;
    laeuft = true;
    try {
      await aufgabe();
    } catch (e) {
      log(`${name}:`, (e as Error).message);
    }
    laeuft = false;
  };
  lauf();
  setInterval(lauf, sekunden * 1000);
}

log("Hausserver startet …");
webserverStarten();
regelmaessig("Lebenszeichen", 300, () => db.from("status").upsert({ id: 1, zuletzt: new Date().toISOString() }));
regelmaessig("Kalender", 600, kalenderAbgleichen);
regelmaessig("Neue Termine", 60, neueTermineSenden);
regelmaessig("Geänderte Termine", 60, aenderungenAusfuehren);
regelmaessig("Wetter", 3600, wetterHolen);
regelmaessig("Heizlog-Status", 15, statusSpiegeln);
regelmaessig("Heizlog-Anfragen", 2, anfragenBearbeiten);
regelmaessig("Abgleich-Knopf", 3, abgleichAnfragen);
regelmaessig("Wetterwarnungen", 900, warnungenHolen);
regelmaessig("Aufräumen", 3600, aufraeumen);
regelmaessig("Außentemperaturen", 6 * 3600, temperaturenHolen);
regelmaessig("Darts-WM", 30, dartsHolen);
