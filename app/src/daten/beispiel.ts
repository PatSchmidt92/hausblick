// Beispieldaten für den Demo-Modus (ohne Supabase).
import type { SportTurnier, Ablesung, Eintrag, Klimatag, Muelltermin, Tagestemp, Termin, Vorrat, Wetter, Zettel } from "../typen";
import { isoDatum, plusTage, wocheVon } from "../logik/termine";

const w = wocheVon(new Date()).map(isoDatum); // w[0] = Montag dieser Woche

export const beispielTermine: Termin[] = [
  { uid: "1", titel: "Kinderturnen", datum: w[0], zeit: "16:00", bis: "17:00", person: "maus" },
  { uid: "3", titel: "Zahnarzt", datum: w[1], zeit: "10:30", bis: "11:30", person: "mama" },
  { uid: "4", titel: "Krafttraining", datum: w[1], zeit: "19:00", bis: "20:00", person: "papa" },
  { uid: "5", titel: "Spielgruppe", datum: w[2], zeit: "09:30", bis: "10:30", person: "maus" },
  { uid: "6", titel: "Yoga", datum: w[3], zeit: "19:30", bis: "20:30", person: "mama" },
  { uid: "7", titel: "Krafttraining", datum: w[4], zeit: "18:30", bis: "19:30", person: "papa" },
  { uid: "8", titel: "Pizza-Abend", datum: w[4], zeit: "19:30", bis: "20:30", person: "familie" },
  { uid: "9", titel: "Weihnachtsmarkt", datum: w[5], zeit: "15:00", bis: "16:00", person: "familie" },
  { uid: "10", titel: "Oma & Opa zum Kaffee", datum: w[6], zeit: "15:00", bis: "16:00", person: "familie" },
];

export const beispielEinkauf: Eintrag[] = [
  { id: "e1", name: "Milch", erledigt: false },
  { id: "e2", name: "Bananen", erledigt: false },
  { id: "e3", name: "Brezeln", erledigt: true },
];

export const beispielVorraete: Vorrat[] = [
  { id: "v1", name: "Nudeln", ort: "Schrank", einheit: "Packungen", anzahl: 4, mindestens: 2 },
  { id: "v2", name: "Reis", ort: "Schrank", einheit: "Packungen", anzahl: 1, mindestens: 2 },
  { id: "v3", name: "Mehl", ort: "Schrank", einheit: "Packungen", anzahl: 2, mindestens: 1 },
  { id: "v4", name: "Wasser", ort: "Keller", einheit: "Kisten", anzahl: 2, mindestens: 1 },
  { id: "v5", name: "Klopapier", ort: "Keller", einheit: "Rollen", anzahl: 8, mindestens: 6 },
  { id: "v6", name: "Windeln", ort: "Keller", einheit: "Packungen", anzahl: 1, mindestens: 2 },
  { id: "v7", name: "Erbsen", ort: "Gefriertruhe", einheit: "Beutel", anzahl: 2, mindestens: 1 },
  { id: "v8", name: "Pizza", ort: "Gefriertruhe", einheit: "Stück", anzahl: 1, mindestens: 2 },
];

export const beispielWetter: Wetter = {
  max: 7,
  min: 2,
  text: "Wolkig",
  symbol: "cloudy",
  stunden: [6, 5, 5, 4, 4, 3, 3, 2, 2, 2, 3, 4, 5, 6, 7, 7, 6, 5, 4, 3, 2, 1, 1, 0].map((temp, i) => ({
    zeit: String((20 + i) % 24).padStart(2, "0") + ":00",
    temp,
    regen: [30, 45, 60, 50, 20, 10, 10, 5, 5, 10, 10, 20, 30, 40, 40, 30, 20, 10, 10, 20, 50, 70, 80, 80][i],
    symbol: i < 4 ? "rain" : i < 12 ? "clear-night" : i < 20 ? "partly-cloudy-day" : "snow",
  })),
  tage: [
    [7, 2, "rain", 80, 4.2], [5, 0, "partly-cloudy-day", 20, 0.1], [3, -1, "snow", 90, 6.5], [2, -3, "sleet", 60, 2.0],
    [4, -2, "clear-day", 5, 0], [6, 1, "cloudy", 30, 0.4], [8, 3, "thunderstorm", 70, 9.8],
  ].map(([max, min, symbol, regen, menge], i) => {
    const d = new Date(); d.setDate(d.getDate() + i);
    const datum = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { datum, max: max as number, min: min as number, symbol: symbol as string, regen: regen as number, menge: menge as number };
  }),
};

// Müll: heute und morgen je etwas, damit man den Hinweis im Demo sieht
const h = isoDatum(new Date());
export const beispielMuell: Muelltermin[] = [
  { id: "m1", datum: plusTage(h, 1), art: "gelb", name: "Gelbe Tonne", rausgestellt: false },
  { id: "m2", datum: plusTage(h, 1), art: "bio", name: "Biotonne", rausgestellt: false },
  { id: "m3", datum: plusTage(h, 4), art: "papier", name: "Altpapier", rausgestellt: false },
  { id: "m4", datum: plusTage(h, 8), art: "rest", name: "Restmüll", rausgestellt: false },
  { id: "m7", datum: plusTage(h, 4), art: "garten", name: "Gartenabfälle", rausgestellt: false },
  { id: "m5", datum: plusTage(h, 11), art: "gelb", name: "Gelbe Tonne", rausgestellt: false },
  { id: "m6", datum: plusTage(h, 11), art: "bio", name: "Biotonne", rausgestellt: false },
];

export const beispielZettel: Zettel[] = [
  { id: "z1", text: "Paket für die Nachbarn liegt im Flur 📦", person: "mama", bis: plusTage(h, 1), created_at: "2026-01-01T08:00:00Z" },
  { id: "z2", text: "Bin bis 20 Uhr beim Sport 💪", person: "papa", bis: h, created_at: "2026-01-01T09:00:00Z" },
  { id: "z3", text: "Maus hat heute toll gegessen 🥦", person: "maus", bis: h, created_at: "2026-01-01T10:00:00Z" },
];

// Öl: eine lange Lücke (Januar bis Oktober), dann öfter abgelesen
export const beispielOel: Ablesung[] = [
  [-332, 102], [-32, 50], [-18, 46], [0, 41],
].map(([tage, cm], i) => ({ id: "o" + i, datum: plusTage(h, tage), cm }));

export const beispielWarnungen = [
  {
    id: "w1", schwere: "moderate" as const, ereignis: "MARKANTE GLÄTTE", titel: "Amtliche WARNUNG vor MARKANTER GLÄTTE",
    text: "Es tritt verbreitet Glätte durch überfrierende Nässe auf.", hinweis: "Achtung auf Gehwegen und Straßen.",
    ab: new Date(Date.now() + 3 * 3600e3).toISOString(), bis: new Date(Date.now() + 15 * 3600e3).toISOString(),
  },
  {
    id: "w2", schwere: "minor" as const, ereignis: "FROST", titel: "Amtliche WARNUNG vor FROST",
    text: "Es tritt leichter Frost um -3 °C auf.", hinweis: null,
    ab: new Date(Date.now() + 1 * 3600e3).toISOString(), bis: new Date(Date.now() + 17 * 3600e3).toISOString(),
  },
];

beispielWetter.warnungen = beispielWarnungen;

// Klima: grobe Jahreskurve für Mittelhessen (Januar ~1 °C, Juli ~19 °C)
export const beispielKlima: Klimatag[] = [...Array(366)].map((_, i) => {
  const d = new Date(Date.UTC(2024, 0, 1 + i));
  const tag = d.toISOString().slice(5, 10);
  return { tag, mittel: Math.round((10 - 9 * Math.cos(((i - 15) / 366) * 2 * Math.PI)) * 10) / 10 };
});
// Gemessen: die letzten 90 Tage etwas kälter als normal, dazu 7 Tage Vorhersage
export const beispielTemperaturen: Tagestemp[] = [...Array(97)].map((_, i) => {
  const datum = plusTage(h, i - 89);
  const normal = beispielKlima.find((k) => k.tag === datum.slice(5))?.mittel ?? 8;
  return { datum, mittel: Math.round((normal - 1 + Math.sin(i / 3) * 2.5) * 10) / 10, quelle: i > 89 ? "vorhersage" : "gemessen" };
});
beispielWetter.sonne = [0, 1, 2].map((k) => ({ datum: plusTage(h, k), auf: "07:58", unter: "16:27" }));

// Darts-WM: Beispielspiele rund um heute (gestern Abend, heute Nachmittag/Abend, morgen)
function beispielDartsWm(): SportTurnier {
  const um = (tage: number, std: number, min: number) => { const d = new Date(); d.setDate(d.getDate() + tage); d.setHours(std, min, 0, 0); return d.toISOString(); };
  const heute = isoDatum(new Date());
  const p = (name: string, land: string, setzung?: number) => ({ name, land, setzung });
  const spiele = [
    // gestern Abend
    { a: p("Joe Cullen", "ENG", 32), b: p("Tommy Morris", "ENG"), sa: 3, sb: 1, t: um(-1, 20, 0) },
    { a: p("Max Hopp", "DE"), b: p("Greg Ritchie", "ENG"), sa: 3, sb: 2, t: um(-1, 20, 0) },
    { a: p("Jeffrey de Graaf", "SE"), b: p("David Fidler", "ENG"), sa: 3, sb: 0, t: um(-1, 20, 0) },
    // heute Nachmittag
    { a: p("Scott Williams", "ENG"), b: p("Jeffrey de Zwaan", "NL"), sa: 2, sb: 3, t: um(0, 13, 30) },
    { a: p("Mike De Decker", "BE"), b: p("Nitin Kumar", "IN"), sa: 3, sb: 0, t: um(0, 13, 30) },
    { a: p("Damon Heta", "AU", 22), b: p("Anton Östlund", "SE"), sa: 3, sb: 1, t: um(0, 13, 30) },
    // heute Abend
    { a: p("Dave Chisnall", "ENG"), b: p("Lisa Ashton", "ENG"), sa: 1, sb: 1, live: true, t: um(0, 20, 0) },
    { a: p("Chris Dobey", "ENG", 16), b: p("Cor Dekker", "NL"), t: um(0, 20, 0) },
    { a: p("Luke Littler", "ENG", 1), b: p("Christian Kist", "NL"), t: um(0, 20, 0) },
    // morgen
    { a: p("Wessel Nijman", "NL", 11), b: p("Jamai van den Herik", "NL"), t: um(1, 13, 30) },
    { a: p("Maik Kuivenhoven", "NL"), b: p("Adam Sevada", "US"), t: um(1, 20, 0) },
  ];
  return {
    id: "darts-wm-2027", titel: "Darts-WM 2027", von: plusTage(heute, -3), bis: plusTage(heute, 20),
    aktualisiert: new Date().toISOString(),
    spiele: spiele.map((s, i) => ({ id: "b" + i, runde: 1, beginn: s.t, a: s.a, b: s.b, saetzeA: s.sa, saetzeB: s.sb, live: s.live })),
  };
}
export const beispielTurniere: SportTurnier[] = [beispielDartsWm()];
