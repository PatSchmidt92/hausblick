// Alle Datentypen der App an einem Ort.
// Die Felder heißen genauso wie die Spalten in supabase/schema.sql.

export type Person = "papa" | "mama" | "maus" | "familie";

export const PERSONEN: { key: Person; name: string }[] = [
  { key: "papa", name: "Papa" },
  { key: "mama", name: "Mama" },
  { key: "maus", name: "Maus" },
  { key: "familie", name: "Familie" },
];

export type Termin = {
  uid: string;
  titel: string;
  datum: string; // "2026-11-30" (ISO-Datum)
  zeit: string | null; // "16:00" oder null = ganztägig
  bis: string | null; // Endzeit "17:00" oder null
  person: Person;
  // Nur zum Bearbeiten – woher kommt der Termin, und wie sah er ursprünglich aus?
  href?: string | null; // Adresse bei Infomaniak (vom Hausserver)
  neu_id?: string; // noch nicht übertragen: Zeile in termin_neu
  start_datum?: string | null;
  bis_datum?: string | null;
  serie_start?: string | null;
  wiederholung?: Wiederholung | "andere" | null;
  wiederholung_bis?: string | null;
  privat?: boolean;
};

export type TerminAktion = "aendern" | "loeschen" | "tag_loeschen";

export type Wiederholung = "keine" | "taeglich" | "woechentlich" | "zweiwoechentlich" | "monatlich" | "jaehrlich";

export const WIEDERHOLUNGEN: { key: Wiederholung; name: string }[] = [
  { key: "keine", name: "Einmalig" },
  { key: "taeglich", name: "Täglich" },
  { key: "woechentlich", name: "Jede Woche" },
  { key: "zweiwoechentlich", name: "Alle 2 Wochen" },
  { key: "monatlich", name: "Jeden Monat" },
  { key: "jaehrlich", name: "Jedes Jahr" },
];

// So wird ein neuer Termin in der App eingegeben (Tabelle termin_neu)
export type NeuerTermin = {
  titel: string;
  datum: string;
  zeit: string | null;
  bis: string | null;
  bis_datum: string | null;
  person: Person;
  wiederholung: Wiederholung;
  wiederholung_bis: string | null;
  privat: boolean;
};

export type Eintrag = {
  id: string;
  name: string;
  erledigt: boolean;
};

export type Vorrat = {
  id: string;
  name: string;
  ort: string;
  einheit: string;
  anzahl: number;
  mindestens: number;
};

export type Stunde = {
  zeit: string;
  temp: number;
  regen: number;
  symbol: string;
};

export type Wettertag = {
  datum: string;   // "2026-11-28"
  max: number;
  min: number;
  symbol: string;
  regen: number;   // höchste Regenwahrscheinlichkeit des Tages in %
  menge: number;   // Niederschlag in mm über den Tag
};

export type Wetter = {
  max: number;
  min: number;
  text: string;
  symbol: string;
  stunden: Stunde[];
  tage?: Wettertag[];
  warnungen?: Warnung[];
  sonne?: Sonne[];
};

export type Sonne = { datum: string; auf: string; unter: string }; // "07:58", "16:27"

// Außentemperatur (Tagesmittel) und Klima-Normalwert je Kalendertag
export type Tagestemp = { datum: string; mittel: number; quelle: "gemessen" | "vorhersage" };
export type Klimatag = { tag: string; mittel: number }; // tag = "MM-DD"

// Amtliche Warnung des DWD (über Bright Sky)
export type Warnung = {
  id: string;
  schwere: "minor" | "moderate" | "severe" | "extreme";
  ereignis: string;      // z. B. "GLÄTTE"
  titel: string;         // z. B. "Amtliche WARNUNG vor GLÄTTE"
  text: string;
  hinweis: string | null;
  ab: string;            // ISO-Zeit
  bis: string | null;
};

// Müllabfuhr
export type MuellArt = "rest" | "papier" | "bio" | "gelb" | "garten" | "sonst";
export type Muelltermin = { id: string; datum: string; art: MuellArt; name: string; rausgestellt: boolean };

// Pinnwand
export type Zettel = { id: string; text: string; person: Person; bis: string | null; created_at?: string };

// Öltank
export type Ablesung = { id: string; datum: string; cm: number; created_at?: string };
export type Tank = {
  liter: number; cm: number; form: "rechteck" | "zylinder"; reserve: number;
  // für die Schätzung der Grundlast (Warmwasser, Speicher, Zirkulation)
  personen: number; zirkulation: number; // Stunden pro Tag
  grundlast: number | null;              // selbst eingetragen (l/Tag), sonst null
};

// Nachtmodus fürs Flur-Display (Uhrzeiten "HH:MM")
// modus "sonne": gedimmt ab Sonnenuntergang + versatz Minuten (und morgens bis Sonnenaufgang)
export type Nachtzeiten = { modus: "sonne" | "uhrzeit"; versatz: number; dimmen: string; nacht: string; morgen: string };

// Sport-Turnier zum Mitverfolgen (z. B. Darts-WM), schreibt der Hausserver
export type DartsSpieler = { name: string; setzung?: number; land?: string; offen?: boolean }; // offen = Sieger aus einem früheren Spiel
export type DartsSpiel = {
  id: string;
  runde: number;      // 1 … 7 (7 = Finale)
  beginn: string;     // Beginn der Session (ISO)
  uhrzeit?: string;   // geplanter Anwurf dieses Spiels, z. B. "21:15"
  a: DartsSpieler; b: DartsSpieler;
  saetzeA?: number; saetzeB?: number;
  live?: boolean;
};
export type SportTurnier = { id: string; titel: string; von: string; bis: string; spiele: DartsSpiel[]; aktualisiert: string };
