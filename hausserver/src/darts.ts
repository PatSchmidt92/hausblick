// Darts-WM von darts1.de holen und nach Supabase spiegeln (Tabelle sport_turnier).
// Nur während des Turniers: in laufenden Sessions jede Minute, sonst alle 15 Minuten.
// Die Teilnehmerliste (Flaggen, Setzliste) ändert sich kaum → einmal am Tag.
import { db, log } from "./einstellungen";
import { spielplanLesen, teilnehmerLesen, type Spieler } from "./darts1";

const TURNIER = { id: "darts-wm-2027", titel: "Darts-WM 2027", von: "2026-12-11", bis: "2027-01-03" };
const QUELLE = "https://www.darts1.de/dart-wm/";
const KOPF = { "User-Agent": "Hausblick/1.0 (privater Familienkalender, Abruf max. 1x pro Minute)" };

let teilnehmer = new Map<string, Spieler>();
let teilnehmerStand = 0;
let letzterAbruf = 0;
let letzteDaten = "";
let sessions: number[] = []; // Beginn der Sessions (ms), aus dem letzten Abruf

async function seite(name: string) {
  const antwort = await fetch(QUELLE + name, { headers: KOPF });
  if (!antwort.ok) throw new Error(`darts1.de antwortet mit ${antwort.status}`);
  return antwort.text();
}

// Läuft gerade eine Session? (Beginn bis 5 Stunden danach)
const inSession = (jetzt: number) => sessions.some((b) => jetzt >= b - 5 * 60_000 && jetzt <= b + 5 * 3600_000);

export async function dartsHolen() {
  const jetzt = Date.now();
  const heute = new Date().toISOString().slice(0, 10);
  if (heute < TURNIER.von || heute > "2027-01-04") return; // außerhalb des Turniers nichts tun
  const abstand = inSession(jetzt) ? 60_000 : 15 * 60_000;
  if (jetzt - letzterAbruf < abstand - 5_000) return;
  letzterAbruf = jetzt;

  if (jetzt - teilnehmerStand > 24 * 3600_000 || !teilnehmer.size) {
    teilnehmer = teilnehmerLesen(await seite("dart-wm-teilnehmer.php"));
    teilnehmerStand = jetzt;
  }
  const spiele = spielplanLesen(await seite("dart-wm-startzeiten.php"), teilnehmer);
  if (spiele.length < 10) throw new Error(`darts1.de: nur ${spiele.length} Spiele gefunden – Seite umgebaut?`);
  sessions = [...new Set(spiele.map((s) => Date.parse(s.beginn)))];

  const json = JSON.stringify(spiele);
  if (json === letzteDaten) return; // nichts Neues
  letzteDaten = json;
  const { error } = await db.from("sport_turnier").upsert({ ...TURNIER, spiele, aktualisiert: new Date().toISOString() });
  if (error) throw new Error(error.message);
  const live = spiele.filter((s) => s.live).map((s) => `${s.a.name} ${s.saetzeA}:${s.saetzeB} ${s.b.name}`);
  log(`Darts-WM: ${spiele.length} Spiele${live.length ? ", live: " + live.join(", ") : ""}`);
}
