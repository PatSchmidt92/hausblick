// Nachtmodus fürs Flur-Display: tagsüber normal, abends gedimmt, nachts fast schwarz.
import type { Nachtzeiten, Sonne } from "../typen";
import { isoDatum } from "./termine";

export type Helligkeit = "tag" | "abend" | "nacht";

const minuten = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };

// Liegt "jetzt" im Zeitraum von a bis b? (darf über Mitternacht gehen)
function zwischen(jetzt: number, a: number, b: number) {
  return a <= b ? jetzt >= a && jetzt < b : jetzt >= a || jetzt < b;
}

export function helligkeit(jetzt: Date, z: Nachtzeiten, sonne?: Sonne[]): Helligkeit {
  const t = jetzt.getHours() * 60 + jetzt.getMinutes();
  const nacht = minuten(z.nacht), morgen = minuten(z.morgen);
  if (zwischen(t, nacht, morgen)) return "nacht";

  const heute = sonne?.find((s) => s.datum === isoDatum(jetzt));
  if (z.modus === "sonne" && heute) {
    // abends ab Sonnenuntergang (+ Versatz), morgens bis Sonnenaufgang gedimmt
    const unter = minuten(heute.unter) + z.versatz;
    const auf = minuten(heute.auf);
    if (zwischen(t, unter, nacht) || zwischen(t, morgen, auf)) return "abend";
    return "tag";
  }
  if (zwischen(t, minuten(z.dimmen), nacht)) return "abend";
  return "tag";
}

// Wann wird heute gedimmt? Für die Anzeige in den Einstellungen.
export function dimmZeit(jetzt: Date, z: Nachtzeiten, sonne?: Sonne[]): string | null {
  const heute = sonne?.find((s) => s.datum === isoDatum(jetzt));
  if (z.modus !== "sonne" || !heute) return null;
  const m = minuten(heute.unter) + z.versatz;
  return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

// Nur das Flur-Display bekommt den Nachtmodus – es lädt die App von localhost.
export const istFlurDisplay = () => ["localhost", "127.0.0.1"].includes(location.hostname);
