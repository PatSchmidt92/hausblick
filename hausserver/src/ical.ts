// Minimaler iCal-Leser und -Schreiber – genug für Titel, Datum und Uhrzeit.
import { ausBerlin, inBerlin, plusTage } from "./zeit";

export type IcalTermin = { uid: string; titel: string; datum: string; zeit: string | null; bis: string | null; start: string; privat?: boolean };

export type NeuerTermin = {
  titel: string; datum: string; zeit: string | null; bis: string | null; bis_datum: string | null;
  wiederholung: string; wiederholung_bis: string | null; privat?: boolean;
};

// Lange Zeilen sind in iCal umgebrochen: Folgezeilen beginnen mit Leerzeichen.
export function zeilen(text: string): string[] {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

export function texte(v: string) {
  return v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1");
}

// DTSTART kann so aussehen:
//   DTSTART;VALUE=DATE:20261129            → ganztägig
//   DTSTART:20261130T150000Z               → UTC
//   DTSTART;TZID=Europe/Berlin:20261130T160000 → Ortszeit
export function startLesen(zeile: string): { datum: string; zeit: string | null } | null {
  const [schluessel, wert] = [zeile.slice(0, zeile.indexOf(":")), zeile.slice(zeile.indexOf(":") + 1).trim()];
  const m = wert.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{2}(Z)?)?$/);
  if (!m) return null;
  const datum = `${m[1]}-${m[2]}-${m[3]}`;
  if (!m[4] || /VALUE=DATE(?!-)/.test(schluessel)) return { datum, zeit: null };
  if (m[6]) return inBerlin(new Date(`${datum}T${m[4]}:${m[5]}:00Z`));
  return { datum, zeit: `${m[4]}:${m[5]}` }; // TZID oder "schwebende" Zeit: als Berliner Zeit nehmen
}

export function termineAusIcal(text: string): IcalTermin[] {
  const ergebnis: IcalTermin[] = [];
  let akt: { uid?: string; titel?: string; start?: { datum: string; zeit: string | null }; ende?: { datum: string; zeit: string | null } } | null = null;
  for (const z of zeilen(text)) {
    if (z === "BEGIN:VEVENT") akt = {};
    else if (z === "END:VEVENT" && akt) {
      if (akt.uid && akt.start) {
        const { start, ende } = akt;
        const titel = akt.titel || "(ohne Titel)";
        if (start.zeit === null) {
          // Ganztägig: DTEND ist der Tag NACH dem letzten Tag. Jeder Tag bekommt einen Eintrag.
          const letzter = ende && ende.datum > start.datum ? plusTage(ende.datum, -1) : start.datum;
          for (let tag = start.datum, i = 0; tag <= letzter && i < 60; tag = plusTage(tag, 1), i++) {
            ergebnis.push({ uid: `${akt.uid}@${tag}`, titel, datum: tag, zeit: null, bis: null, start: start.datum });
          }
        } else {
          // Bei wiederkehrenden Terminen hat jede Wiederholung dieselbe UID – das Datum macht sie eindeutig
          const bis = ende && ende.zeit && ende.datum === start.datum ? ende.zeit : null;
          ergebnis.push({ uid: `${akt.uid}@${start.datum}`, titel, datum: start.datum, zeit: start.zeit, bis, start: start.datum });
        }
      }
      akt = null;
    } else if (akt) {
      if (z.startsWith("UID:")) akt.uid = z.slice(4).trim();
      else if (z.startsWith("SUMMARY")) akt.titel = texte(z.slice(z.indexOf(":") + 1));
      else if (z.startsWith("DTSTART")) akt.start = startLesen(z) ?? undefined;
      else if (z.startsWith("DTEND")) akt.ende = startLesen(z) ?? undefined;
    }
  }
  return ergebnis;
}

const icalZeit = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

// Beschreibung der deutschen Zeitzone mit Sommer- und Winterzeit
const ZEITZONE = [
  "BEGIN:VTIMEZONE", "TZID:Europe/Berlin",
  "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
  "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
  "END:VTIMEZONE",
];

const REGELN: Record<string, string> = {
  taeglich: "FREQ=DAILY", woechentlich: "FREQ=WEEKLY", zweiwoechentlich: "FREQ=WEEKLY;INTERVAL=2",
  monatlich: "FREQ=MONTHLY", jaehrlich: "FREQ=YEARLY",
};

// Neuer Termin aus der App als iCal-Text – mit Endzeit und Wiederholung.
export function icalAusTermin(uid: string, t: NeuerTermin): string {
  const kompakt = (d: string) => d.replace(/-/g, "");
  const zeilen = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Hausblick//DE", "BEGIN:VEVENT",
    `UID:${uid}`, `DTSTAMP:${icalZeit(new Date())}`];
  if (t.zeit) {
    // In deutscher Ortszeit mit Zeitzone – so bleibt ein Serientermin auch nach
    // der Zeitumstellung um 16:00 (in UTC würde er eine Stunde wandern).
    const ortszeit = (z: string) => `${kompakt(t.datum)}T${z.replace(":", "")}00`;
    const ende = t.bis && t.bis > t.zeit ? t.bis : (Number(t.zeit.slice(0, 2)) < 23 ? String(Number(t.zeit.slice(0, 2)) + 1).padStart(2, "0") + t.zeit.slice(2) : "23:59");
    zeilen.splice(3, 0, ...ZEITZONE);
    zeilen.push(`DTSTART;TZID=Europe/Berlin:${ortszeit(t.zeit)}`, `DTEND;TZID=Europe/Berlin:${ortszeit(ende)}`);
  } else {
    const letzter = t.bis_datum && t.bis_datum > t.datum ? t.bis_datum : t.datum;
    zeilen.push(`DTSTART;VALUE=DATE:${kompakt(t.datum)}`, `DTEND;VALUE=DATE:${kompakt(plusTage(letzter, 1))}`);
  }
  const regel = REGELN[t.wiederholung];
  if (regel) {
    let rrule = "RRULE:" + regel;
    if (t.wiederholung_bis) {
      // UNTIL: bei ganztägig ein Datum, sonst das Ende dieses Tages in UTC
      rrule += ";UNTIL=" + (t.zeit ? icalZeit(ausBerlin(t.wiederholung_bis, "23:59")) : kompakt(t.wiederholung_bis));
    }
    zeilen.push(rrule);
  }
  if (t.privat) zeilen.push("CLASS:PRIVATE");
  zeilen.push(`SUMMARY:${escape(t.titel)}`, "END:VEVENT", "END:VCALENDAR");
  return zeilen.join("\r\n") + "\r\n";
}

// ---------- Für das Bearbeiten: die "Vorlage" eines Termins ----------
// Bei Serien ist das der erste Termin mit der Wiederholungsregel (RRULE).

export type Vorlage = {
  uid: string;
  datum: string;
  zeit: string | null;
  bis_datum: string | null;
  wiederholung: string; // "keine", "woechentlich" … oder "andere", wenn die App die Regel nicht darstellen kann
  wiederholung_bis: string | null;
};

function bloecke(text: string): string[][] {
  const ergebnis: string[][] = [];
  let akt: string[] | null = null;
  for (const z of zeilen(text)) {
    if (z === "BEGIN:VEVENT") akt = [];
    else if (z === "END:VEVENT" && akt) { ergebnis.push(akt); akt = null; }
    else if (akt) akt.push(z);
  }
  return ergebnis;
}

// RRULE → eine der Wiederholungen der App. Alles Kompliziertere ist "andere".
function regelLesen(rrule: string, start: string): { wiederholung: string; wiederholung_bis: string | null } {
  const teile = Object.fromEntries(rrule.split(";").map((p) => p.split("=")));
  const intervall = Number(teile.INTERVAL || 1);
  const erlaubt = Object.keys(teile).every((k) => ["FREQ", "INTERVAL", "UNTIL", "WKST", "BYDAY", "BYMONTHDAY", "BYMONTH"].includes(k));
  if (!erlaubt || teile.COUNT) return { wiederholung: "andere", wiederholung_bis: null };
  // BYDAY nur erlaubt, wenn es genau der Wochentag des Starts ist
  const wochentag = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][new Date(start + "T12:00:00Z").getUTCDay()];
  if (teile.BYDAY && teile.BYDAY !== wochentag) return { wiederholung: "andere", wiederholung_bis: null };
  if (teile.BYMONTHDAY && Number(teile.BYMONTHDAY) !== Number(start.slice(8))) return { wiederholung: "andere", wiederholung_bis: null };
  let w = "andere";
  if (teile.FREQ === "DAILY" && intervall === 1) w = "taeglich";
  else if (teile.FREQ === "WEEKLY" && intervall === 1) w = "woechentlich";
  else if (teile.FREQ === "WEEKLY" && intervall === 2) w = "zweiwoechentlich";
  else if (teile.FREQ === "MONTHLY" && intervall === 1 && !teile.BYDAY) w = "monatlich";
  else if (teile.FREQ === "YEARLY" && intervall === 1 && !teile.BYDAY) w = "jaehrlich";
  let bis: string | null = null;
  if (teile.UNTIL) {
    const u = startLesen("UNTIL:" + teile.UNTIL);
    bis = u ? u.datum : null;
  }
  return { wiederholung: w, wiederholung_bis: bis };
}

export function vorlageAusIcal(text: string): Vorlage | null {
  const master = bloecke(text).find((b) => !b.some((z) => z.startsWith("RECURRENCE-ID")));
  if (!master) return null;
  const wert = (name: string) => master.find((z) => z.startsWith(name + ":") || z.startsWith(name + ";"));
  const uid = wert("UID")?.slice(4).trim();
  const start = wert("DTSTART") ? startLesen(wert("DTSTART")!) : null;
  if (!uid || !start) return null;
  const ende = wert("DTEND") ? startLesen(wert("DTEND")!) : null;
  const rrule = wert("RRULE");
  const regel = rrule ? regelLesen(rrule.slice(rrule.indexOf(":") + 1).trim(), start.datum) : { wiederholung: "keine", wiederholung_bis: null };
  const bisDatum = start.zeit === null && ende && plusTage(ende.datum, -1) > start.datum ? plusTage(ende.datum, -1) : null;
  return { uid, datum: start.datum, zeit: start.zeit, bis_datum: bisDatum, ...regel };
}

// Einen Tag aus einer Serie herausnehmen: EXDATE im gleichen Format wie DTSTART
// ergänzen und eine eventuell vorhandene Ausnahme für diesen Tag entfernen.
export function tagAusSerieEntfernen(text: string, datum: string): string {
  const roh = text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
  const kompakt = datum.replace(/-/g, "");
  const ergebnis: string[] = [];
  let block: string[] | null = null;
  for (const z of roh) {
    if (z === "BEGIN:VEVENT") { block = [z]; continue; }
    if (block) {
      block.push(z);
      if (z !== "END:VEVENT") continue;
      const rid = block.find((x) => x.startsWith("RECURRENCE-ID"));
      if (rid && startLesen(rid.replace(/^RECURRENCE-ID/, "DTSTART"))?.datum === datum) { block = null; continue; } // Ausnahme für diesen Tag weg
      if (!rid) {
        const dtstart = block.find((x) => x.startsWith("DTSTART"));
        if (dtstart) {
          const schluessel = dtstart.slice(0, dtstart.indexOf(":")).replace(/^DTSTART/, "EXDATE");
          const w = dtstart.slice(dtstart.indexOf(":") + 1).trim();
          let neu = kompakt + w.slice(8); // gleiche Uhrzeit, anderer Tag
          if (w.endsWith("Z")) {
            // UTC: die Ortszeit des Serienstarts an diesem Tag in UTC umrechnen
            const ort = inBerlin(new Date(`${w.slice(0, 4)}-${w.slice(4, 6)}-${w.slice(6, 8)}T${w.slice(9, 11)}:${w.slice(11, 13)}:00Z`));
            neu = icalZeit(ausBerlin(datum, ort.zeit));
          }
          block.splice(block.length - 1, 0, `${schluessel}:${neu}`);
        }
      }
      ergebnis.push(...block);
      block = null;
      continue;
    }
    ergebnis.push(z);
  }
  return ergebnis.join("\r\n").replace(/(\r\n)*$/, "") + "\r\n";
}
