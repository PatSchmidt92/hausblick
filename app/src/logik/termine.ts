// Reine Rechenfunktionen ohne React – genau wie im Lernpfad, Stufe 1.1 bis 1.3.
import type { NeuerTermin, Person, Termin } from "../typen";

export const TAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

// Datum als "2026-11-30" – in lokaler Zeit, nicht UTC.
export function isoDatum(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const t = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${t}`;
}

// Die sieben Tage der Woche, in der "heute" liegt, ab Montag.
export function wocheVon(heute: Date): Date[] {
  const montag = new Date(heute);
  const abstand = (heute.getDay() + 6) % 7; // So=0 → 6, Mo=1 → 0
  montag.setDate(heute.getDate() - abstand);
  montag.setHours(0, 0, 0, 0);
  return TAGE.map((_, i) => {
    const d = new Date(montag);
    d.setDate(montag.getDate() + i);
    return d;
  });
}

// Wie termineAm im Lernpfad – nur mit Datum statt "Mo".
// Ganztägige Termine (zeit = null) kommen zuerst.
export function termineAm(liste: Termin[], datum: string): Termin[] {
  return liste
    .filter((t) => t.datum === datum)
    .sort((a, b) => (a.zeit ?? "").localeCompare(b.zeit ?? ""));
}

// Wie in Stufe 1.3: Personenfilter, Familientermine sind immer dabei.
export function sichtbareTermine(liste: Termin[], filter: Person | null): Termin[] {
  return liste.filter((t) => filter === null || t.person === filter || t.person === "familie");
}

// ---------- Rechnen mit ISO-Daten ("2026-11-30") ----------
// Gerechnet wird mit 12 Uhr UTC, damit die Zeitumstellung nichts verschiebt.
const alsDatum = (iso: string) => new Date(iso + "T12:00:00Z");
const alsIso = (d: Date) => d.toISOString().slice(0, 10);

export function plusTage(iso: string, n: number): string {
  const d = alsDatum(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return alsIso(d);
}

// Gleicher Tag n Monate später – oder null, wenn es den Tag nicht gibt (z. B. 31. April)
function plusMonate(iso: string, n: number): string | null {
  const d = alsDatum(iso);
  const tag = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  d.setUTCDate(tag);
  return d.getUTCDate() === tag ? alsIso(d) : null;
}

export const tageZwischen = (von: string, bis: string) => Math.round((alsDatum(bis).getTime() - alsDatum(von).getTime()) / 86400e3);

// Alle Starttage einer Serie bis zum Datum "grenze"
export function serienTage(n: Pick<NeuerTermin, "datum" | "wiederholung" | "wiederholung_bis">, grenze: string): string[] {
  const ende = n.wiederholung_bis && n.wiederholung_bis < grenze ? n.wiederholung_bis : grenze;
  if (n.wiederholung === "keine") return n.datum <= ende ? [n.datum] : [];
  const tage: string[] = [];
  for (let i = 0; i < 1000; i++) {
    let tag: string | null;
    if (n.wiederholung === "taeglich") tag = plusTage(n.datum, i);
    else if (n.wiederholung === "woechentlich") tag = plusTage(n.datum, 7 * i);
    else if (n.wiederholung === "zweiwoechentlich") tag = plusTage(n.datum, 14 * i);
    else if (n.wiederholung === "monatlich") tag = plusMonate(n.datum, i);
    else tag = plusMonate(n.datum, 12 * i); // jährlich
    if (tag === null) continue; // z. B. kein 31. in diesem Monat
    if (tag > ende) break;
    tage.push(tag);
  }
  return tage;
}

// Ein eingegebener Termin → einzelne Einträge für die Anzeige.
// Serien werden aufgeklappt, mehrtägige ganztägige Termine bekommen jeden Tag einen Eintrag.
export function ausklappen(n: NeuerTermin, uid: string, grenze: string): Termin[] {
  const dauer = n.zeit === null && n.bis_datum ? Math.max(0, tageZwischen(n.datum, n.bis_datum)) : 0;
  return serienTage(n, grenze).flatMap((start) =>
    Array.from({ length: dauer + 1 }, (_, i) => {
      const datum = plusTage(start, i);
      return {
        uid: `${uid}@${datum}`, titel: n.titel, datum, zeit: n.zeit, bis: n.bis, person: n.person,
        start_datum: start, bis_datum: dauer > 0 ? plusTage(start, dauer) : null,
        serie_start: n.datum, wiederholung: n.wiederholung, wiederholung_bis: n.wiederholung_bis,
        privat: !!n.privat,
      };
    }),
  );
}
