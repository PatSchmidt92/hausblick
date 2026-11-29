// Serientermine selbst aufklappen (RRULE), weil nicht jeder CalDAV-Server das übernimmt.
// Unterstützt: täglich, wöchentlich (auch mehrere Wochentage), monatlich (Tag oder z. B.
// "2. Montag" / "letzter Freitag"), jährlich – jeweils mit INTERVAL, UNTIL oder COUNT,
// ausgelassenen Tagen (EXDATE) und verschobenen Einzelterminen (RECURRENCE-ID).
import { startLesen, zeilen, texte, type IcalTermin } from "./ical";
import { plusTage, tageZwischen } from "./zeit";

type Zeitpunkt = { datum: string; zeit: string | null };
type Ereignis = {
  uid: string; titel: string; start: Zeitpunkt; ende: Zeitpunkt | null;
  rrule: Record<string, string> | null; exdates: Set<string>; recurrenceId: string | null; privat: boolean;
};

const WOCHENTAGE = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const wochentag = (datum: string) => new Date(datum + "T12:00:00Z").getUTCDay(); // 0 = Sonntag
const monatsLaenge = (j: number, m: number) => new Date(Date.UTC(j, m, 0)).getUTCDate(); // m: 1–12
const iso = (j: number, m: number, t: number) => `${j}-${String(m).padStart(2, "0")}-${String(t).padStart(2, "0")}`;

function ereignisseLesen(text: string): Ereignis[] {
  const liste: Ereignis[] = [];
  let akt: string[] | null = null;
  for (const z of zeilen(text)) {
    if (z === "BEGIN:VEVENT") akt = [];
    else if (z === "END:VEVENT" && akt) {
      const finde = (n: string) => akt!.find((x) => x.startsWith(n + ":") || x.startsWith(n + ";"));
      const uid = finde("UID")?.slice(4).trim();
      const start = finde("DTSTART") ? startLesen(finde("DTSTART")!) : null;
      if (uid && start) {
        const ende = finde("DTEND") ? startLesen(finde("DTEND")!) : null;
        const rr = finde("RRULE");
        const exdates = new Set<string>();
        for (const x of akt.filter((x) => x.startsWith("EXDATE"))) {
          const kopf = x.slice(0, x.indexOf(":"));
          for (const w of x.slice(x.indexOf(":") + 1).split(",")) {
            const d = startLesen(`${kopf.replace("EXDATE", "DTSTART")}:${w.trim()}`);
            if (d) exdates.add(d.datum);
          }
        }
        const rid = finde("RECURRENCE-ID");
        const summary = finde("SUMMARY");
        const klasse = finde("CLASS")?.slice(6).trim().toUpperCase();
        liste.push({
          uid,
          titel: summary ? texte(summary.slice(summary.indexOf(":") + 1)) : "(ohne Titel)",
          start, ende,
          rrule: rr ? Object.fromEntries(rr.slice(rr.indexOf(":") + 1).trim().split(";").map((p) => p.split("=") as [string, string])) : null,
          exdates,
          recurrenceId: rid ? startLesen(rid.replace(/^RECURRENCE-ID/, "DTSTART"))?.datum ?? null : null,
          privat: klasse === "PRIVATE" || klasse === "CONFIDENTIAL",
        });
      }
      akt = null;
    } else if (akt) akt.push(z);
  }
  return liste;
}

// "2MO" → { n: 2, tag: 1 }, "MO" → { n: 0, tag: 1 }, "-1FR" → { n: -1, tag: 5 }
function bydayLesen(wert: string) {
  return wert.split(",").map((x) => {
    const m = x.match(/^([+-]?\d+)?([A-Z]{2})$/);
    return { n: m && m[1] ? Number(m[1]) : 0, tag: m ? WOCHENTAGE.indexOf(m[2]) : -1 };
  }).filter((x) => x.tag >= 0);
}

// Tage eines Monats für BYDAY mit Ordnungszahl (z. B. 2. Montag, letzter Freitag)
function tageImMonat(j: number, m: number, byday: { n: number; tag: number }[]): string[] {
  const laenge = monatsLaenge(j, m);
  const ergebnis: string[] = [];
  for (const b of byday) {
    const passend: number[] = [];
    for (let t = 1; t <= laenge; t++) if (wochentag(iso(j, m, t)) === b.tag) passend.push(t);
    if (b.n === 0) passend.forEach((t) => ergebnis.push(iso(j, m, t)));
    else {
      const t = b.n > 0 ? passend[b.n - 1] : passend[passend.length + b.n];
      if (t) ergebnis.push(iso(j, m, t));
    }
  }
  return ergebnis.sort();
}

// Alle Starttage einer Serie bis "bis" (ohne EXDATE). Gezählt wird ab dem ersten Termin, wegen COUNT.
export function serienDaten(start: string, regel: Record<string, string>, bis: string, startZeit: string | null = null): string[] {
  const freq = regel.FREQ;
  const intervall = Math.max(1, Number(regel.INTERVAL || 1));
  const anzahl = regel.COUNT ? Number(regel.COUNT) : Infinity;
  const untilWert = regel.UNTIL ? startLesen("DTSTART:" + regel.UNTIL) : null;
  const until = untilWert?.datum ?? null;
  const ende = until && until < bis ? until : bis;
  // Am letzten Tag zählt auch die Uhrzeit: endet die Serie um 00:59, fällt ein Termin um 19:00 weg
  const zuSpaet = (d: string) => !!(until && d === until && startZeit && untilWert?.zeit && startZeit > untilWert.zeit);
  const byday = regel.BYDAY ? bydayLesen(regel.BYDAY) : [];
  const bymonthday = regel.BYMONTHDAY ? regel.BYMONTHDAY.split(",").map(Number) : [];
  const [sj, sm, st] = start.split("-").map(Number);

  const ergebnis: string[] = [];
  const nimm = (d: string) => {
    if (d < start || ergebnis.length >= anzahl || zuSpaet(d)) return;
    ergebnis.push(d);
  };

  for (let k = 0; k < 20000 && ergebnis.length < anzahl; k++) {
    let kandidaten: string[] = [];
    if (freq === "DAILY") kandidaten = [plusTage(start, k * intervall)];
    else if (freq === "WEEKLY") {
      // Montag der Startwoche + k Wochen, dann die gewünschten Wochentage
      const montag = plusTage(start, -((wochentag(start) + 6) % 7) + k * 7 * intervall);
      const tage = byday.length ? byday.map((b) => b.tag) : [wochentag(start)];
      kandidaten = tage.map((t) => plusTage(montag, (t + 6) % 7)).sort();
    } else if (freq === "MONTHLY" || freq === "YEARLY") {
      const monate = freq === "MONTHLY" ? k * intervall : k * intervall * 12;
      const gesamt = sm - 1 + monate;
      const j = sj + Math.floor(gesamt / 12), m = (gesamt % 12) + 1;
      if (byday.length) kandidaten = tageImMonat(j, m, byday);
      else {
        const laenge = monatsLaenge(j, m);
        kandidaten = (bymonthday.length ? bymonthday : [st])
          .map((t) => (t < 0 ? laenge + 1 + t : t))
          .filter((t) => t >= 1 && t <= laenge) // z. B. kein 31. im April
          .map((t) => iso(j, m, t)).sort();
      }
    } else return [start]; // unbekannte Regel: nur der erste Termin
    if (kandidaten.length && kandidaten[0] > ende) break;
    kandidaten.filter((d) => d <= ende).forEach(nimm);
  }
  return ergebnis;
}

// Ein Kalenderobjekt → einzelne Termine im Zeitraum von–bis (für die Tabelle "termine").
export function termineImZeitraum(text: string, von: string, bis: string): IcalTermin[] {
  const ereignisse = ereignisseLesen(text);
  const ergebnis: IcalTermin[] = [];

  const ausgeben = (e: Ereignis, startTag: string) => {
    if (e.start.zeit === null) {
      // ganztägig: DTEND ist der Tag nach dem letzten Tag
      const dauer = e.ende && e.ende.datum > e.start.datum ? tageZwischen(e.start.datum, e.ende.datum) - 1 : 0;
      for (let i = 0; i <= Math.min(dauer, 60); i++) {
        const tag = plusTage(startTag, i);
        if (tag >= von && tag <= bis) ergebnis.push({ uid: `${e.uid}@${tag}`, titel: e.titel, datum: tag, zeit: null, bis: null, start: startTag, privat: e.privat });
      }
    } else if (startTag >= von && startTag <= bis) {
      const endzeit = e.ende && e.ende.zeit && e.ende.datum === e.start.datum ? e.ende.zeit : null;
      ergebnis.push({ uid: `${e.uid}@${startTag}`, titel: e.titel, datum: startTag, zeit: e.start.zeit, bis: endzeit, start: startTag, privat: e.privat });
    }
  };

  const ausnahmen = ereignisse.filter((e) => e.recurrenceId);
  for (const e of ereignisse.filter((x) => !x.recurrenceId)) {
    if (!e.rrule) {
      ausgeben(e, e.start.datum);
      continue;
    }
    const verschoben = new Set(ausnahmen.filter((a) => a.uid === e.uid).map((a) => a.recurrenceId!));
    for (const tag of serienDaten(e.start.datum, e.rrule, bis, e.start.zeit)) {
      if (!e.exdates.has(tag) && !verschoben.has(tag)) ausgeben(e, tag);
    }
  }
  // Verschobene oder geänderte Einzeltermine einer Serie an ihrem neuen Platz
  for (const a of ausnahmen) ausgeben(a, a.start.datum);
  return ergebnis;
}
