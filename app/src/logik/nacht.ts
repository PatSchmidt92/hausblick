// Nachtmodus fürs Flur-Display: tagsüber normal, abends gedimmt, nachts fast schwarz.
import type { Nachtzeiten } from "../typen";

export type Helligkeit = "tag" | "abend" | "nacht";

const minuten = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };

// Liegt "jetzt" im Zeitraum von a bis b? (darf über Mitternacht gehen)
function zwischen(jetzt: number, a: number, b: number) {
  return a <= b ? jetzt >= a && jetzt < b : jetzt >= a || jetzt < b;
}

export function helligkeit(jetzt: Date, z: Nachtzeiten): Helligkeit {
  const t = jetzt.getHours() * 60 + jetzt.getMinutes();
  const dimmen = minuten(z.dimmen), nacht = minuten(z.nacht), morgen = minuten(z.morgen);
  if (zwischen(t, nacht, morgen)) return "nacht";
  if (zwischen(t, dimmen, nacht)) return "abend";
  return "tag";
}

// Nur das Flur-Display bekommt den Nachtmodus – es lädt die App von localhost.
export const istFlurDisplay = () => ["localhost", "127.0.0.1"].includes(location.hostname);
