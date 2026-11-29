// Öltank: aus der Füllhöhe in cm die Liter berechnen, Verbrauch und Reichweite schätzen.
import type { Ablesung, Tank } from "../typen";
import { plusTage, tageZwischen } from "./termine";

// Rechteckige Tanks (Batterie-/Kunststofftanks) sind linear: halbe Höhe = halbe Menge.
// Beim liegenden Zylinder (Stahltank) ist es unten und oben weniger, in der Mitte mehr.
export function literAus(cm: number, tank: Tank): number {
  const h = Math.min(Math.max(cm / tank.cm, 0), 1);
  if (tank.form === "zylinder") {
    const y = 2 * h; // Füllhöhe im Verhältnis zum Radius
    const anteil = (Math.acos(1 - y) - (1 - y) * Math.sqrt(2 * y - y * y)) / Math.PI;
    return tank.liter * anteil;
  }
  return tank.liter * h;
}

export type Auswertung = {
  aktuell: { datum: string; cm: number; liter: number } | null;
  proTag: number | null;            // Liter pro Tag (letzte ~90 Tage, ohne Tankfüllungen)
  reichtBis: string | null;         // Datum, an dem die Reserve erreicht wird
  tageBisReserve: number | null;
  monate: { monat: string; liter: number }[]; // Verbrauch der letzten Monate
  liste: (Ablesung & { liter: number; diff: number | null; getankt: boolean })[];
};

export function auswerten(ablesungen: Ablesung[], tank: Tank): Auswertung {
  // pro Tag nur die letzte Ablesung, aufsteigend sortiert
  const proTagMap = new Map<string, Ablesung>();
  [...ablesungen].sort((a, b) => (a.datum + (a.created_at ?? "")).localeCompare(b.datum + (b.created_at ?? "")))
    .forEach((a) => proTagMap.set(a.datum, a));
  const sortiert = [...proTagMap.values()];

  const liste = sortiert.map((a, i) => {
    const liter = literAus(a.cm, tank);
    const vorher = i > 0 ? literAus(sortiert[i - 1].cm, tank) : null;
    const diff = vorher == null ? null : liter - vorher;
    return { ...a, liter, diff, getankt: diff != null && diff > 50 };
  });

  const letzte = liste[liste.length - 1];
  const aktuell = letzte ? { datum: letzte.datum, cm: letzte.cm, liter: letzte.liter } : null;

  // Verbrauch: nur Abschnitte, in denen der Pegel gesunken ist
  let verbrauch = 0, tage = 0;
  const grenze = letzte ? plusTage(letzte.datum, -90) : "";
  const monate = new Map<string, number>();
  for (let i = 1; i < liste.length; i++) {
    const a = liste[i - 1], b = liste[i];
    const d = tageZwischen(a.datum, b.datum);
    if (d <= 0 || b.getankt) continue;
    const weg = Math.max(0, a.liter - b.liter);
    const monat = b.datum.slice(0, 7);
    monate.set(monat, (monate.get(monat) ?? 0) + weg);
    if (b.datum > grenze) { verbrauch += weg; tage += d; }
  }
  const proTag = tage >= 3 ? verbrauch / tage : null;

  let reichtBis: string | null = null, tageBisReserve: number | null = null;
  if (aktuell && proTag && proTag > 0) {
    tageBisReserve = Math.max(0, Math.floor((aktuell.liter - tank.reserve) / proTag));
    reichtBis = plusTage(aktuell.datum, tageBisReserve);
  }

  return {
    aktuell, proTag, reichtBis, tageBisReserve, liste: liste.reverse(),
    monate: [...monate.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-6).map(([monat, liter]) => ({ monat, liter })),
  };
}
