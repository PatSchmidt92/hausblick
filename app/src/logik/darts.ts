// Darts-WM: Runden, Tage, „Heute“-Auswahl
import type { DartsSpiel, SportTurnier } from "../typen";
import { isoDatum } from "./termine";

export const RUNDEN: Record<number, { name: string; kurz: string; bestOf: number }> = {
  1: { name: "1. Runde", kurz: "R1", bestOf: 5 },
  2: { name: "2. Runde", kurz: "R2", bestOf: 5 },
  3: { name: "3. Runde", kurz: "R3", bestOf: 7 },
  4: { name: "Achtelfinale", kurz: "AF", bestOf: 7 },
  5: { name: "Viertelfinale", kurz: "VF", bestOf: 9 },
  6: { name: "Halbfinale", kurz: "HF", bestOf: 11 },
  7: { name: "Finale", kurz: "F", bestOf: 13 },
};

export const fertig = (s: DartsSpiel) => {
  const ziel = Math.ceil(RUNDEN[s.runde].bestOf / 2);
  return !s.live && ((s.saetzeA ?? 0) >= ziel || (s.saetzeB ?? 0) >= ziel);
};

// Läuft das Turnier (inkl. einem Tag danach, damit man das Finale noch sieht)?
export function turnierAktiv(t: SportTurnier | null, jetzt: Date) {
  if (!t) return false;
  const heute = isoDatum(jetzt);
  const bisPlus = new Date(t.bis + "T12:00:00");
  bisPlus.setDate(bisPlus.getDate() + 1);
  return heute >= t.von && heute <= isoDatum(bisPlus);
}

export type Session = { beginn: string; spiele: DartsSpiel[] };
export function sessionsAm(t: SportTurnier, tag: string): Session[] {
  const nach = new Map<string, DartsSpiel[]>();
  for (const s of t.spiele) if (isoDatum(new Date(s.beginn)) === tag) {
    if (!nach.has(s.beginn)) nach.set(s.beginn, []);
    nach.get(s.beginn)!.push(s);
  }
  return [...nach.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([beginn, spiele]) => ({ beginn, spiele }));
}

// Nächster Spieltag ab heute (für Pausen wie Weihnachten)
export function naechsterTag(t: SportTurnier, jetzt: Date): string | null {
  const heute = isoDatum(jetzt);
  const tage = [...new Set(t.spiele.map((s) => isoDatum(new Date(s.beginn))))].filter((d) => d >= heute).sort();
  return tage[0] ?? null;
}

export const uhrzeit = (iso: string) => new Date(iso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
// Ländercode → Flagge. England, Schottland, Wales haben eigene Flaggen (ENG, SCO, WLS).
const TEILFLAGGEN: Record<string, string> = { ENG: "gbeng", SCO: "gbsct", WLS: "gbwls" };
export function flagge(land?: string) {
  if (!land) return "";
  const teil = TEILFLAGGEN[land];
  if (teil) return "\u{1F3F4}" + [...teil].map((c) => String.fromCodePoint(0xe0000 + c.charCodeAt(0))).join("") + "\u{E007F}";
  if (land === "NIR") return "\u{1F1EC}\u{1F1E7}";
  return /^[A-Z]{2}$/.test(land) ? String.fromCodePoint(...[...land].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "";
}
