// Hilfsfunktionen 1:1 aus der Heizlog-Oberfläche übernommen.

export const fmt = (v: number | string | null | undefined, n = 1) =>
  v == null || v === "" ? "–" : Number(v).toLocaleString("de-DE", { minimumFractionDigits: n, maximumFractionDigits: n });

export const uhr = (d: Date) => d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

// Datum für <input type="datetime-local">: "2026-11-28T14:30"
export const lokal = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export const kurz = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" }) + " " + uhr(d);
};

// <input type="time"> kennt kein "24:00"
export const zeitWert = (v?: string) => (v === "24:00" ? "00:00" : v || "");
export const zeitZurueck = (v: string) => (v === "00:00" ? "24:00" : v);

export type KalenderArt = "weg" | "zuhause" | "tagsueber";

export const ARTEN: Record<KalenderArt, { name: string; text: string }> = {
  weg: { name: "Urlaub – weg", text: "Alle Räume auf Urlaubstemperatur (Homematic-Urlaubsmodus). Vor der Rückkehr wird rechtzeitig wieder geheizt." },
  zuhause: { name: "Urlaub zu Hause / Feiertag", text: "Jeder Tag läuft nach dem Wochenend-Plan – morgens später warm, tagsüber durchgehend." },
  tagsueber: { name: "Abwesend (Stunden)", text: "Räume für den Zeitraum absenken, vor der Rückkehr vorheizen." },
};

// Raumtemperatur: vom Raumthermometer, sonst der Mittelwert der Ventile (am Heizkörper gemessen)
export function raumTemperatur(r: { ist: number | null; thermostate: { am_ventil: number | null }[] }): { wert: number | null; amVentil: boolean } {
  if (r.ist != null) return { wert: r.ist, amVentil: false };
  const werte = r.thermostate.map((t) => t.am_ventil).filter((v): v is number => v != null);
  if (!werte.length) return { wert: null, amVentil: false };
  return { wert: Math.round((werte.reduce((a, b) => a + b, 0) / werte.length) * 10) / 10, amVentil: true };
}
