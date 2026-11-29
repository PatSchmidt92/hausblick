// Datum und Uhrzeit in deutscher Zeit (Europe/Berlin), ohne Zusatzbibliothek.
const ZONE = "Europe/Berlin";

// Ein Zeitpunkt → { datum: "2026-11-30", zeit: "16:00" } in Berliner Zeit
export function inBerlin(d: Date): { datum: string; zeit: string } {
  const teile = new Intl.DateTimeFormat("de-DE", {
    timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(d);
  const t = (typ: string) => teile.find((p) => p.type === typ)?.value ?? "00";
  return { datum: `${t("year")}-${t("month")}-${t("day")}`, zeit: `${t("hour")}:${t("minute")}` };
}

// Berliner Datum + Uhrzeit → echter Zeitpunkt (UTC)
export function ausBerlin(datum: string, zeit: string): Date {
  const geraten = new Date(`${datum}T${zeit}:00Z`); // so tun, als wäre es UTC
  const b = inBerlin(geraten); // was zeigt die Uhr in Berlin zu diesem Zeitpunkt?
  const versatz = new Date(`${b.datum}T${b.zeit}:00Z`).getTime() - geraten.getTime(); // 1 h im Winter, 2 h im Sommer
  return new Date(geraten.getTime() - versatz);
}

export const heute = () => inBerlin(new Date()).datum;

export function plusTage(datum: string, n: number): string {
  const d = new Date(datum + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const tageZwischen = (von: string, bis: string) =>
  Math.round((new Date(bis + "T12:00:00Z").getTime() - new Date(von + "T12:00:00Z").getTime()) / 86400e3);
