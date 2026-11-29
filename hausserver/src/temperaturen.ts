// Außentemperaturen für die Öl-Prognose und Sonnenzeiten für den Nachtmodus.
// Quelle: Open-Meteo (frei, ohne Schlüssel, für private Nutzung).
//  - Klima-Normalwerte: Tagesmittel der letzten 10 Jahre je Kalendertag → Tabelle "klima"
//  - gemessene Tagesmittel der letzten ~2 Jahre + Vorhersage 16 Tage → Tabelle "aussentemp"
//  - Sonnenauf- und -untergang der nächsten Tage → wetter.sonne
import { E, db, log } from "./einstellungen";
import { heute, plusTage } from "./zeit";

type Tageswerte = { time: string[]; temperature_2m_mean: (number | null)[]; sunrise?: string[]; sunset?: string[] };

async function holen(url: string): Promise<Tageswerte> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Open-Meteo antwortet mit ${r.status}`);
  return ((await r.json()) as { daily: Tageswerte }).daily;
}
const ort = () => `latitude=${E.lat}&longitude=${E.lon}&timezone=Europe%2FBerlin`;

async function inPaketen(tabelle: string, zeilen: object[], konflikt: string) {
  for (let i = 0; i < zeilen.length; i += 500) {
    const { error } = await db.from(tabelle).upsert(zeilen.slice(i, i + 500), { onConflict: konflikt });
    if (error) throw new Error(`Supabase (${tabelle}): ${error.message}`);
  }
}

let normaleGeholt = 0;

export async function temperaturenHolen() {
  const h = heute();

  // 1) Klima-Normalwerte – nur alle 30 Tage neu, das ändert sich kaum
  if (Date.now() - normaleGeholt > 30 * 86400e3) {
    const jahr = Number(h.slice(0, 4));
    const d = await holen(`https://archive-api.open-meteo.com/v1/archive?${ort()}&start_date=${jahr - 10}-01-01&end_date=${jahr - 1}-12-31&daily=temperature_2m_mean`);
    const summe = new Map<string, { s: number; n: number }>();
    d.time.forEach((t, i) => {
      const v = d.temperature_2m_mean[i];
      if (v == null) return;
      const tag = t.slice(5); // "MM-DD"
      const e = summe.get(tag) ?? { s: 0, n: 0 };
      summe.set(tag, { s: e.s + v, n: e.n + 1 });
    });
    // über ±7 Tage glätten, sonst springt der Normalwert von Tag zu Tag
    const tage = [...summe.keys()].sort();
    const roh = tage.map((t) => summe.get(t)!.s / summe.get(t)!.n);
    const zeilen = tage.map((tag, i) => {
      let s = 0;
      for (let k = -7; k <= 7; k++) s += roh[(i + k + roh.length) % roh.length];
      return { tag, mittel: Math.round((s / 15) * 10) / 10 };
    });
    await inPaketen("klima", zeilen, "tag");
    normaleGeholt = Date.now();
    log(`Klima-Normalwerte: ${zeilen.length} Tage aus 10 Jahren`);
  }

  // 2) Gemessene Tagesmittel (Archiv hängt ein paar Tage hinterher) …
  const archiv = await holen(`https://archive-api.open-meteo.com/v1/archive?${ort()}&start_date=${plusTage(h, -730)}&end_date=${plusTage(h, -6)}&daily=temperature_2m_mean`);
  // … plus die letzten 14 Tage und die nächsten 16 aus der Vorhersage, dazu die Sonnenzeiten
  const vorhersage = await holen(`https://api.open-meteo.com/v1/forecast?${ort()}&past_days=14&forecast_days=16&daily=temperature_2m_mean,sunrise,sunset`);

  const werte = new Map<string, { datum: string; mittel: number; quelle: string }>();
  archiv.time.forEach((t, i) => { const v = archiv.temperature_2m_mean[i]; if (v != null) werte.set(t, { datum: t, mittel: v, quelle: "gemessen" }); });
  vorhersage.time.forEach((t, i) => {
    const v = vorhersage.temperature_2m_mean[i];
    if (v == null) return;
    if (t > h) werte.set(t, { datum: t, mittel: v, quelle: "vorhersage" });
    else if (!werte.has(t)) werte.set(t, { datum: t, mittel: v, quelle: "gemessen" });
  });
  await inPaketen("aussentemp", [...werte.values()], "datum");
  await db.from("aussentemp").delete().lt("datum", plusTage(h, -800));

  // 3) Sonnenzeiten für den Nachtmodus ("2026-11-29T07:58" → "07:58")
  const sonne = vorhersage.time.filter((t) => t >= h).map((t) => {
    const i = vorhersage.time.indexOf(t);
    return { datum: t, auf: vorhersage.sunrise![i].slice(11, 16), unter: vorhersage.sunset![i].slice(11, 16) };
  });
  const { error } = await db.from("wetter").update({ sonne }).eq("id", 1);
  if (error) throw new Error("Supabase (sonne): " + error.message);
  log(`Außentemperaturen: ${werte.size} Tage, Sonnenuntergang heute ${sonne[0]?.unter ?? "?"}`);
}
