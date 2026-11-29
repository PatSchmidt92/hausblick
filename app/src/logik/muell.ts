// Müllkalender: Kalenderdatei (.ics) vom Landkreis lesen und auswerten.
import type { MuellArt, Muelltermin } from "../typen";
import { isoDatum, plusTage } from "./termine";

export const MUELL: Record<MuellArt, { name: string; farbe: string; grund: string }> = {
  rest:   { name: "Restmüll",      farbe: "#5f5f5f", grund: "#ececec" },
  papier: { name: "Altpapier",     farbe: "#2f6db5", grund: "#dce9f8" },
  bio:    { name: "Biotonne",      farbe: "#2f7a3a", grund: "#ddf2e3" },
  gelb:   { name: "Gelbe Tonne",   farbe: "#d9a800", grund: "#fff0b3" },
  garten: { name: "Gartenabfälle", farbe: "#7a4a1e", grund: "#f1e2d3" },
  sonst:  { name: "Abfuhr",        farbe: "#6b4e55", grund: "#f3e6dc" },
};

// Aus dem Titel im Kalender die Art erkennen ("LKG Gelbe Tonne" → gelb)
export function muellArt(titel: string): MuellArt {
  const t = titel.toLowerCase();
  if (/rest/.test(t)) return "rest";
  if (/papier|pappe|\bpap\b/.test(t)) return "papier";
  if (/bio/.test(t)) return "bio";
  if (/gelb|wertstoff|leichtverpack|\blvp\b/.test(t)) return "gelb";
  if (/garten|grün|gruen|baum|astwerk/.test(t)) return "garten";
  return "sonst";
}

// Einfache .ics-Auswertung: nur DTSTART und SUMMARY jedes Termins.
// Fortsetzungszeilen (beginnen mit Leerzeichen/Tab) werden vorher angehängt.
export function muellAusIcs(text: string): Omit<Muelltermin, "id" | "rausgestellt">[] {
  const zeilen = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const ergebnis: Omit<Muelltermin, "id" | "rausgestellt">[] = [];
  let datum = "", titel = "", drin = false;
  for (const z of zeilen) {
    if (z === "BEGIN:VEVENT") { drin = true; datum = ""; titel = ""; }
    else if (z === "END:VEVENT" && drin) {
      drin = false;
      if (datum && titel) {
        const art = muellArt(titel);
        ergebnis.push({ datum, art, name: art === "sonst" ? titel.replace(/^LKG\s+/, "") : MUELL[art].name });
      }
    } else if (drin && z.startsWith("DTSTART")) {
      const m = z.slice(z.indexOf(":") + 1).match(/^(\d{4})(\d{2})(\d{2})/);
      if (m) datum = `${m[1]}-${m[2]}-${m[3]}`;
    } else if (drin && z.startsWith("SUMMARY")) {
      titel = z.slice(z.indexOf(":") + 1).replace(/\\,/g, ",").trim();
    }
  }
  // doppelte (gleicher Tag, gleiche Art) nur einmal
  const gesehen = new Set<string>();
  return ergebnis.filter((e) => { const k = e.datum + e.art; if (gesehen.has(k)) return false; gesehen.add(k); return true; })
    .sort((a, b) => a.datum.localeCompare(b.datum));
}

export const muellAm = (liste: Muelltermin[], datum: string) => liste.filter((m) => m.datum === datum);

// Wann zeigen wir den Hinweis oben? Ab 15 Uhr für morgen, bis 9 Uhr für heute.
export function muellHinweis(liste: Muelltermin[], jetzt: Date): { wann: "Heute" | "Morgen"; termine: Muelltermin[] } | null {
  const h = jetzt.getHours();
  const heute = isoDatum(jetzt);
  const [wann, datum] = h >= 15 ? ["Morgen", plusTage(heute, 1)] as const : h < 9 ? ["Heute", heute] as const : [null, null];
  if (!wann || !datum) return null;
  const termine = muellAm(liste, datum).filter((m) => !m.rausgestellt);
  return termine.length ? { wann, termine } : null;
}
