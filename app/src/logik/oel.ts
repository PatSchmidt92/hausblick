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

// Grundlast schätzen – was die Heizung auch im Sommer verbraucht:
//  - Warmwasser: ~35 l je Person und Tag, von 10 auf 60 °C erwärmt ≈ 2 kWh
//  - Speicherverluste (älterer Warmwasserspeicher) ≈ 1,5 kWh am Tag
//  - Zirkulation: ~0,2 kWh je Stunde Pumpenlaufzeit (Wärmeverlust der Leitungen)
// Heizöl hat ~10 kWh je Liter; ein Ölkessel schafft im Sommerbetrieb nur ~65 %.
export const KWH_PERSON = 2, KWH_SPEICHER = 1.5, KWH_ZIRK_STUNDE = 0.2, KWH_LITER = 10, SOMMER_WIRKUNGSGRAD = 0.65;
export function grundlastSchaetzen(personen: number, zirkulationStunden: number): number {
  const kwh = personen * KWH_PERSON + KWH_SPEICHER + zirkulationStunden * KWH_ZIRK_STUNDE;
  return kwh / (KWH_LITER * SOMMER_WIRKUNGSGRAD);
}

export type Auswertung = {
  aktuell: { datum: string; cm: number; liter: number } | null;
  proTag: number | null;            // Liter pro Tag, Durchschnitt der letzten 30 Tage
  reichtBis: string | null;         // Datum, an dem die Reserve erreicht wird
  tageBisReserve: number | null;
  modell: "wetter" | "einfach" | null;
  proGradtag: number | null;        // Liter je Gradtag (nur Wetter-Modell)
  grundlast: number | null;         // Liter pro Tag unabhängig vom Wetter
  grundlastQuelle: "eingetragen" | "ablesungen" | "geschaetzt" | null;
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
  type Abschnitt = { start: string; tage: number; liter: number; gt: number | null; ende: string };
  const abschnitte: Abschnitt[] = [];
  for (let i = 1; i < liste.length; i++) {
    const a = liste[i - 1], b = liste[i];
    const tage = tageZwischen(a.datum, b.datum);
    if (tage <= 0 || b.getankt) continue;
    const weg = Math.max(0, a.liter - b.liter);
    let gt: number | null = 0;
    for (let k = 1; k <= tage; k++) {
      const t = tempAm(plusTage(a.datum, k));
      if (t == null) { gt = null; break; }
      gt += gradtag(t);
    }
    abschnitte.push({ start: a.datum, tage, liter: weg, gt, ende: b.datum });
  }

  // Wetter-Modell: Liter = Grundlast × Tage + Kennwert × Gradtage (letzte 365 Tage)
  //
  // Grundlast: selbst eingetragen > aus den Ablesungen (nur wenn stabil) > geschätzt.
  // „Stabil“ heißt: Verschiebt man eine Ablesung um ±½ cm, ändert sich die
  // berechnete Grundlast um weniger als 0,5 l/Tag. Sonst ist sie Zufall.
  let proGradtag: number | null = null, grundlast: number | null = null;
  let grundlastQuelle: Auswertung["grundlastQuelle"] = null;
  const grenze365 = letzte ? plusTage(letzte.datum, -365) : "";
  const passend = abschnitte.filter((x) => x.gt != null && x.ende > grenze365) as (Abschnitt & { gt: number })[];
  if (passend.length && passend.some((x) => x.gt > 0)) {
    const literProCm = tank.liter / tank.cm; // grob, reicht für den Test
    const loesen = (liter: number[]) => {
      let dd = 0, dg = 0, gg = 0, dv = 0, gv = 0;
      passend.forEach((x, i) => { dd += x.tage * x.tage; dg += x.tage * x.gt; gg += x.gt * x.gt; dv += x.tage * liter[i]; gv += x.gt * liter[i]; });
      const det = dd * gg - dg * dg;
      if (passend.length < 2 || Math.abs(det) < 1e-9) return null;
      return { a: (dv * gg - gv * dg) / det, k: (dd * gv - dg * dv) / det };
    };
    const basis = passend.map((x) => x.liter);
    const fit = loesen(basis);
    let stabil = false;
    if (fit && fit.a > 0 && fit.k > 0) {
      const varianten = passend.flatMap((_, i) => [-0.5, 0.5].map((cm) => loesen(basis.map((l, j) => (j === i ? l + cm * literProCm : l)))));
      const as = varianten.filter((v) => v != null).map((v) => v!.a);
      stabil = as.length > 0 && Math.max(...as) - Math.min(...as) < 0.5;
    }
    if (tank.grundlast != null && tank.grundlast >= 0 && !Number.isNaN(tank.grundlast)) { grundlast = tank.grundlast; grundlastQuelle = "eingetragen"; }
    else if (stabil && fit) { grundlast = fit.a; grundlastQuelle = "ablesungen"; }
    else { grundlast = grundlastSchaetzen(tank.personen ?? 4, tank.zirkulation ?? 6); grundlastQuelle = "geschaetzt"; }

    // Kennwert bei feststehender Grundlast: was übrig bleibt, verteilt auf die Gradtage
    let zaehler = 0, nenner = 0;
    for (const x of passend) { zaehler += x.gt * Math.max(0, x.liter - grundlast * x.tage); nenner += x.gt * x.gt; }
    proGradtag = nenner > 0 ? zaehler / nenner : null;
    if (proGradtag != null && proGradtag <= 0) proGradtag = null;
  }

  // Verbrauch pro Monat: Jeden Abschnitt auf seine Tage verteilen – nach Wetter
  // (Grundlast + Kennwert × Gradtag), ohne Temperaturen gleichmäßig. So landet
  // ein langer Abschnitt (z. B. Januar bis Oktober) nicht komplett im letzten Monat.
  const monate = new Map<string, number>();
  const proTagVerteilt = new Map<string, number>();
  for (const x of abschnitte) {
    const tage = [...Array(x.tage)].map((_, k) => plusTage(x.start, k + 1));
    const gewicht = tage.map((d) => {
      const t = tempAm(d);
      return proGradtag != null && t != null ? (grundlast ?? 0) + proGradtag * gradtag(t) : 1;
    });
    const summe = gewicht.reduce((s, g) => s + g, 0) || 1;
    tage.forEach((d, k) => {
      const l = (x.liter * gewicht[k]) / summe;
      monate.set(d.slice(0, 7), (monate.get(d.slice(0, 7)) ?? 0) + l);
      proTagVerteilt.set(d, l);
    });
  }

  // „Verbrauch zuletzt“: Durchschnitt der letzten 30 Tage vor der neuesten Ablesung
  const letzte30 = letzte ? [...Array(30)].map((_, k) => plusTage(letzte.datum, -k)).filter((d) => proTagVerteilt.has(d)) : [];
  const proTag = letzte30.length >= 3 ? letzte30.reduce((s, d) => s + proTagVerteilt.get(d)!, 0) / letzte30.length : null;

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
    aktuell, proTag, reichtBis, tageBisReserve, modell, proGradtag, grundlast, grundlastQuelle, naechste30,
    liste: liste.reverse(),
    monate: [...monate.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-12).map(([monat, liter]) => ({ monat, liter })),
  };
}
