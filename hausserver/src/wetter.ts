// Wetter von Bright Sky (Daten des Deutschen Wetterdiensts) – Lernpfad Stufe 3.3.
import { E, db, log } from "./einstellungen";
import { heute, inBerlin, plusTage } from "./zeit";

type BrightSkyStunde = {
  timestamp: string;
  temperature: number | null;
  precipitation_probability: number | null;
  precipitation: number | null; // mm in dieser Stunde
  icon: string | null;
};

// Welches Symbol steht für einen ganzen Tag? Niederschlag gewinnt, wenn er
// mindestens 2 Stunden tagsüber vorkommt (das Schlimmste zuerst), sonst das
// häufigste Tagsymbol.
const WICHTIG = ["thunderstorm", "snow", "sleet", "hail", "rain"];
function tagesSymbol(stunden: BrightSkyStunde[]) {
  const tags = stunden.filter((w) => { const h = Number(inBerlin(new Date(w.timestamp)).zeit.slice(0, 2)); return h >= 7 && h <= 20; });
  const icons = (tags.length ? tags : stunden).map((w) => (w.icon || "cloudy").replace("-night", "-day"));
  for (const art of WICHTIG) if (icons.filter((i) => i === art).length >= 2) return art;
  const zaehler = new Map<string, number>();
  for (const i of icons) zaehler.set(i, (zaehler.get(i) ?? 0) + 1);
  return [...zaehler.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "cloudy";
}

const TEXTE: Record<string, string> = {
  "clear-day": "Sonnig", "clear-night": "Klar", "partly-cloudy-day": "Leicht bewölkt", "partly-cloudy-night": "Leicht bewölkt",
  cloudy: "Wolkig", fog: "Neblig", wind: "Windig", rain: "Regen", sleet: "Schneeregen", snow: "Schnee", hail: "Hagel", thunderstorm: "Gewitter",
};

export async function wetterHolen() {
  try {
    const url = `https://api.brightsky.dev/weather?lat=${E.lat}&lon=${E.lon}&date=${heute()}&last_date=${plusTage(heute(), 8)}&tz=Europe/Berlin`;
    const antwort = await fetch(url);
    if (!antwort.ok) throw new Error("Bright Sky antwortet mit " + antwort.status);
    const { weather } = (await antwort.json()) as { weather: BrightSkyStunde[] };

    const tag = heute();
    const heuteWerte = weather.filter((w) => inBerlin(new Date(w.timestamp)).datum === tag && w.temperature != null);
    const jetzt = Date.now() - 3600e3; // die laufende Stunde gehört noch dazu
    const naechste = weather.filter((w) => new Date(w.timestamp).getTime() >= jetzt).slice(0, 24);
    if (!heuteWerte.length || !naechste.length) throw new Error("Keine Vorhersage erhalten");

    const temps = heuteWerte.map((w) => w.temperature as number);
    const symbol = naechste[0].icon || "cloudy";
    const { error } = await db.from("wetter").upsert({
      id: 1,
      max: Math.max(...temps),
      min: Math.min(...temps),
      symbol,
      text: TEXTE[symbol] || "Wolkig",
      stunden: naechste.map((w) => ({
        zeit: inBerlin(new Date(w.timestamp)).zeit,
        temp: w.temperature ?? 0,
        regen: w.precipitation_probability ?? 0,
        symbol: w.icon || "cloudy",
      })),
      tage: [...Array(7)].flatMap((_, i) => {
        const datum = plusTage(tag, i);
        const werte = weather.filter((w) => inBerlin(new Date(w.timestamp)).datum === datum && w.temperature != null);
        if (!werte.length) return [];
        const t = werte.map((w) => w.temperature as number);
        return [{
          datum,
          max: Math.max(...t),
          min: Math.min(...t),
          symbol: tagesSymbol(werte),
          regen: Math.max(...werte.map((w) => w.precipitation_probability ?? 0)),
          menge: Math.round(werte.reduce((summe, w) => summe + (w.precipitation ?? 0), 0) * 10) / 10,
        }];
      }),
      aktualisiert: new Date().toISOString(),
    });
    if (error) throw new Error("Supabase: " + error.message);
    log(`Wetter: ${Math.round(Math.max(...temps))}° / ${Math.round(Math.min(...temps))}°, ${TEXTE[symbol] || symbol}`);
  } catch (e) {
    log("Wetter-Fehler:", (e as Error).message);
  }
}
