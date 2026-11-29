// Öltank: aus der Füllhöhe in cm die Liter berechnen, Verbrauch und Reichweite schätzen.
//
// Die Prognose rechnet mit Gradtagen (VDI 3807, G20/15): Jeder Tag mit einem
// Außentemperatur-Mittel unter 15 °C zählt mit (20 − Tagesmittel). Ein kalter Tag
// kostet also mehr Öl als ein milder. Aus euren Ablesungen lernt die App, wie viele
// Liter ein Gradtag bei euch braucht (plus eine Grundlast, z. B. fürs Warmwasser),
// und rechnet dann mit Vorhersage bzw. 10-Jahres-Mittel in die Zukunft.
import type { Ablesung, Klimatag, Tagestemp, Tank } from "../typen";
import { isoDatum, plusTage, tageZwischen } from "./termine";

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

export const HEIZGRENZE = 15, RAUM = 20;
export const gradtag = (mittel: number) => (mittel < HEIZGRENZE ? RAUM - mittel : 0);

export type Wetterdaten = { werte: Tagestemp[]; klima: Klimatag[] };

export type Auswertung = {
  aktuell: { datum: string; cm: number; liter: number } | null;
  proTag: number | null;            // Liter pro Tag (letzte ~90 Tage, ohne Tankfüllungen)
  reichtBis: string | null;         // Datum, an dem die Reserve erreicht wird
  tageBisReserve: number | null;
  modell: "wetter" | "einfach" | null;
  proGradtag: number | null;        // Liter je Gradtag (nur Wetter-Modell)
  grundlast: number | null;         // Liter pro Tag unabhängig vom Wetter
  naechste30: number | null;        // erwarteter Verbrauch der nächsten 30 Tage
  monate: { monat: string; liter: number }[];
  liste: (Ablesung & { liter: number; diff: number | null; getankt: boolean })[];
};

export function auswerten(ablesungen: Ablesung[], tank: Tank, wetter?: Wetterdaten, heute = isoDatum(new Date())): Auswertung {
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

  // Temperatur eines Tages: gemessen/Vorhersage, sonst 10-Jahres-Mittel
  const temp = new Map((wetter?.werte ?? []).map((w) => [w.datum, Number(w.mittel)]));
  const normal = new Map((wetter?.klima ?? []).map((k) => [k.tag, Number(k.mittel)]));
  const tempAm = (d: string) => temp.get(d) ?? normal.get(d.slice(5)) ?? (d.slice(5) === "02-29" ? normal.get("02-28") : undefined);

  // Abschnitte zwischen zwei Ablesungen ohne Tanken
  type Abschnitt = { tage: number; liter: number; gt: number | null; ende: string };
  const abschnitte: Abschnitt[] = [];
  const monate = new Map<string, number>();
  for (let i = 1; i < liste.length; i++) {
    const a = liste[i - 1], b = liste[i];
    const tage = tageZwischen(a.datum, b.datum);
    if (tage <= 0 || b.getankt) continue;
    const weg = Math.max(0, a.liter - b.liter);
    monate.set(b.datum.slice(0, 7), (monate.get(b.datum.slice(0, 7)) ?? 0) + weg);
    let gt: number | null = 0;
    for (let k = 1; k <= tage; k++) {
      const t = tempAm(plusTage(a.datum, k));
      if (t == null) { gt = null; break; }
      gt += gradtag(t);
    }
    abschnitte.push({ tage, liter: weg, gt, ende: b.datum });
  }

  // Einfacher Durchschnitt der letzten 90 Tage
  const grenze90 = letzte ? plusTage(letzte.datum, -90) : "";
  const kurz = abschnitte.filter((x) => x.ende > grenze90);
  const tageSumme = kurz.reduce((s, x) => s + x.tage, 0);
  const proTag = tageSumme >= 3 ? kurz.reduce((s, x) => s + x.liter, 0) / tageSumme : null;

  // Wetter-Modell: Liter = Grundlast × Tage + Kennwert × Gradtage (letzte 365 Tage)
  let proGradtag: number | null = null, grundlast: number | null = null;
  const grenze365 = letzte ? plusTage(letzte.datum, -365) : "";
  const passend = abschnitte.filter((x) => x.gt != null && x.ende > grenze365) as (Abschnitt & { gt: number })[];
  if (passend.length && passend.some((x) => x.gt > 0)) {
    let dd = 0, dg = 0, gg = 0, dv = 0, gv = 0;
    for (const x of passend) { dd += x.tage * x.tage; dg += x.tage * x.gt; gg += x.gt * x.gt; dv += x.tage * x.liter; gv += x.gt * x.liter; }
    const det = dd * gg - dg * dg;
    if (passend.length >= 4 && Math.abs(det) > 1e-9) {
      grundlast = (dv * gg - gv * dg) / det;
      proGradtag = (dd * gv - dg * dv) / det;
    }
    // Zu wenig Daten oder unplausibel → ohne Grundlast rechnen
    if (grundlast == null || proGradtag == null || grundlast < 0 || proGradtag <= 0) {
      grundlast = 0;
      proGradtag = gv / gg;
    }
  }

  let reichtBis: string | null = null, tageBisReserve: number | null = null, naechste30: number | null = null;
  let modell: Auswertung["modell"] = null;
  if (aktuell && proGradtag != null && proGradtag > 0 && normal.size > 300) {
    modell = "wetter";
    let rest = aktuell.liter;
    naechste30 = 0;
    for (let k = 1; k <= 3 * 365; k++) {
      const d = plusTage(aktuell.datum, k);
      const t = tempAm(d) ?? 10;
      const verbrauch = grundlast! + proGradtag * gradtag(t);
      if (d > heute && d <= plusTage(heute, 30)) naechste30 += verbrauch;
      rest -= verbrauch;
      if (rest <= tank.reserve && !reichtBis) { reichtBis = d; tageBisReserve = Math.max(0, tageZwischen(heute, d)); }
      if (reichtBis && d > plusTage(heute, 30)) break;
    }
    if (aktuell.liter <= tank.reserve) { reichtBis = aktuell.datum; tageBisReserve = 0; }
  } else if (aktuell && proTag && proTag > 0) {
    modell = "einfach";
    const tage = Math.max(0, Math.floor((aktuell.liter - tank.reserve) / proTag));
    reichtBis = plusTage(aktuell.datum, tage);
    tageBisReserve = Math.max(0, tageZwischen(heute, reichtBis));
  }

  return {
    aktuell, proTag, reichtBis, tageBisReserve, modell, proGradtag, grundlast, naechste30,
    liste: liste.reverse(),
    monate: [...monate.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-6).map(([monat, liter]) => ({ monat, liter })),
  };
}
