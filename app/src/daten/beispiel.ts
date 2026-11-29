// Beispieldaten für den Demo-Modus (ohne Supabase).
import type { Eintrag, Termin, Vorrat, Wetter } from "../typen";
import { isoDatum, wocheVon } from "../logik/termine";

const w = wocheVon(new Date()).map(isoDatum); // w[0] = Montag dieser Woche

export const beispielTermine: Termin[] = [
  { uid: "1", titel: "Kinderturnen", datum: w[0], zeit: "16:00", bis: "17:00", person: "maus" },
  { uid: "2", titel: "Gelber Sack raus", datum: w[0], zeit: "19:00", bis: "20:00", person: "familie" },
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
