// Kalender: Infomaniak (CalDAV) ↔ Supabase – Lernpfad Stufe 3.2.
import { createDAVClient, type DAVCalendar } from "tsdav";
import { E, db, log } from "./einstellungen";
import { icalAusTermin, vorlageAusIcal, tagAusSerieEntfernen, type NeuerTermin } from "./ical";
import { termineImZeitraum } from "./serie";
import { heute, plusTage, tageZwischen } from "./zeit";

type Person = "papa" | "mama" | "maus" | "familie";
type Client = Awaited<ReturnType<typeof createDAVClient>>;

let client: Client | null = null;
let kalender: { person: Person; cal: DAVCalendar }[] = [];

const anzeigename = (c: DAVCalendar) => (typeof c.displayName === "string" ? c.displayName : "");

async function verbinden() {
  if (client) return client;
  client = await createDAVClient({
    serverUrl: E.caldavUrl,
    credentials: { username: E.caldavBenutzer, password: E.caldavPasswort },
    authMethod: "Basic",
    defaultAccountType: "caldav",
  });
  const alle = await client.fetchCalendars();
  kalender = (Object.entries(E.kalender) as [Person, string][])
    .map(([person, name]) => ({ person, cal: alle.find((c) => anzeigename(c) === name) }))
    .filter((k): k is { person: Person; cal: DAVCalendar } => !!k.cal);
  const fehlen = Object.values(E.kalender).filter((n) => !alle.some((c) => anzeigename(c) === n));
  log(`Kalender verbunden: ${kalender.map((k) => anzeigename(k.cal)).join(", ") || "keiner"}`);
  if (fehlen.length) log(`Diese Kalender gibt es bei Infomaniak nicht: ${fehlen.join(", ")}. Vorhanden: ${alle.map(anzeigename).join(", ")}`);
  return client;
}

type Zeile = {
  uid: string; titel: string; datum: string; zeit: string | null; bis: string | null; person: Person; privat: boolean;
  href: string; start_datum: string; bis_datum: string | null; serie_start: string;
  wiederholung: string; wiederholung_bis: string | null;
};

// Alle Termine im Zeitraum (Standard: 1 Monat zurück, 1 Jahr voraus, siehe .env) lesen und die Tabelle "termine" ersetzen.
// Serien klappen wir selbst auf (serie.ts) – nicht jeder Server macht das zuverlässig.
// Abgleiche laufen nacheinander (Warteschlange), nie gleichzeitig – sonst könnten
// sich zwei Durchläufe beim Löschen und Neuschreiben der Tabelle in die Quere kommen.
// Rückgabe: null = alles gut, sonst die Fehlermeldung.
let warteschlange: Promise<string | null> = Promise.resolve(null);
// Was zuletzt nach Supabase geschrieben wurde (uid → Zeile als JSON).
// null = unbekannt (z. B. nach dem Start) → beim nächsten Abgleich komplett ersetzen.
let letzterStand: Map<string, string> | null = null;
export function kalenderAbgleichen(): Promise<string | null> {
  warteschlange = warteschlange.then(abgleichen, abgleichen);
  return warteschlange;
}

async function abgleichen(): Promise<string | null> {
  if (!E.caldavBenutzer) return "Kein Infomaniak-Zugang in der .env";
  try {
    const c = await verbinden();
    const von = plusTage(heute(), -E.kalenderZurueck), bis = plusTage(heute(), E.kalenderVoraus);
    const zeilen: Zeile[] = [];
    for (const k of kalender) {
      const objekte = await c.fetchCalendarObjects({ calendar: k.cal, timeRange: { start: von + "T00:00:00Z", end: bis + "T23:59:59Z" } });
      for (const o of objekte) {
        const text = String(o.data ?? "");
        // Fehlersuche: DEBUG_TERMIN=Zahnarzt in der .env zeigt die Rohdaten aller Termine mit "Zahnarzt" im Text
        if (process.env.DEBUG_TERMIN && text.toLowerCase().includes(process.env.DEBUG_TERMIN.toLowerCase())) {
          log(`Rohdaten aus „${anzeigename(k.cal)}“:\n${text}`);
        }
        const v = vorlageAusIcal(text);
        for (const t of termineImZeitraum(text, von, bis)) {
          const { start, privat, ...rest } = t;
          // Bei mehrtägigen Terminen: Ende = Start + Dauer der Vorlage
          const dauer = v?.bis_datum ? tageZwischen(v.datum, v.bis_datum) : 0;
          zeilen.push({
            ...rest, person: k.person, href: o.url,
            privat: !!privat, // in der Wochenübersicht nur „Privat“, der echte Titel bleibt gespeichert
            start_datum: start, bis_datum: dauer > 0 ? plusTage(start, dauer) : null,
            serie_start: v?.datum ?? t.datum, wiederholung: v?.wiederholung ?? "keine", wiederholung_bis: v?.wiederholung_bis ?? null,
          });
        }
      }
    }
    // Doppelte UIDs vermeiden (kann bei verschobenen Einzelterminen vorkommen)
    const eindeutig = [...new Map(zeilen.map((z) => [z.uid, z])).values()];
    const neuerStand = new Map(eindeutig.map((z) => [z.uid, JSON.stringify(z)]));

    if (!letzterStand) {
      // Erster Abgleich nach dem Start: Tabelle einmal komplett ersetzen
      const geloescht = await db.from("termine").delete().neq("uid", "");
      if (geloescht.error) throw new Error("Supabase (löschen): " + geloescht.error.message);
      // In Paketen zu 500 speichern – ein Jahr mit Serien kann einige hundert Zeilen haben
      for (let i = 0; i < eindeutig.length; i += 500) {
        const neu = await db.from("termine").insert(eindeutig.slice(i, i + 500));
        if (neu.error) throw new Error("Supabase (speichern): " + neu.error.message);
      }
      const tage = [...new Set(eindeutig.map((z) => z.datum))].sort();
      log(`Kalender: ${eindeutig.length} Termine übernommen${tage.length ? ` (${tage[0]} bis ${tage[tage.length - 1]})` : ""}`);
    } else {
      // Danach nur noch schreiben, was sich wirklich geändert hat. Jede geschriebene
      // Zeile löst auf jedem Gerät eine Realtime-Meldung aus – alles neu zu schreiben
      // hat das Datenvolumen bei Supabase gesprengt.
      const vorher = letzterStand;
      const weg = [...vorher.keys()].filter((uid) => !neuerStand.has(uid));
      const geaendert = eindeutig.filter((z) => vorher.get(z.uid) !== neuerStand.get(z.uid));
      if (!weg.length && !geaendert.length) return null; // nichts Neues
      // Löschen in kleinen Paketen – die UIDs landen in der Adresse der Anfrage
      for (let i = 0; i < weg.length; i += 100) {
        const r = await db.from("termine").delete().in("uid", weg.slice(i, i + 100));
        if (r.error) throw new Error("Supabase (löschen): " + r.error.message);
      }
      for (let i = 0; i < geaendert.length; i += 500) {
        const r = await db.from("termine").upsert(geaendert.slice(i, i + 500), { onConflict: "uid" });
        if (r.error) throw new Error("Supabase (speichern): " + r.error.message);
      }
      log(`Kalender: ${geaendert.length} neu/geändert, ${weg.length} entfernt`);
    }
    letzterStand = neuerStand;
    return null;
  } catch (e) {
    client = null; // beim nächsten Mal neu verbinden
    letzterStand = null; // Stand in Supabase unklar → nächstes Mal komplett ersetzen
    log("Kalender-Fehler:", (e as Error).message);
    return (e as Error).message;
  }
}

// Neue Termine aus der App nach Infomaniak übertragen.
export async function neueTermineSenden() {
  if (!E.caldavBenutzer) return;
  const { data } = await db.from("termin_neu").select("*");
  if (!data?.length) return;
  try {
    const c = await verbinden();
    for (const t of data) {
      const ziel = zielKalender(t.person);
      if (!ziel) {
        log(`Kein Kalender für „${t.person}“ – Termin „${t.titel}“ bleibt in der Warteschlange`);
        continue;
      }
      const uid = `${t.id}@hausblick`;
      await c.createCalendarObject({ calendar: ziel.cal, filename: `${t.id}.ics`, iCalString: icalAusTermin(uid, t) });
      await db.from("termin_neu").delete().eq("id", t.id);
      log(`Termin „${t.titel}“ an Infomaniak übertragen`);
    }
    await kalenderAbgleichen();
  } catch (e) {
    client = null;
    log("Fehler beim Übertragen:", (e as Error).message);
  }
}

const zielKalender = (person: string) => kalender.find((k) => k.person === person) ?? kalender.find((k) => k.person === "familie");
const kalenderVon = (href: string) => kalender.find((k) => href.startsWith(k.cal.url));

// Änderungen aus der App (Tabelle termin_aenderung) bei Infomaniak ausführen.
//  aendern      – Termin bzw. ganze Serie überschreiben (gleiche UID), bei anderer Person umziehen
//  loeschen     – Termin bzw. ganze Serie löschen
//  tag_loeschen – nur diesen Tag aus der Serie nehmen (EXDATE)
export async function aenderungenAusfuehren() {
  if (!E.caldavBenutzer) return;
  const { data } = await db.from("termin_aenderung").select("*").order("created_at");
  if (!data?.length) return;
  try {
    const c = await verbinden();
    for (const a of data) {
      const quelle = kalenderVon(a.href);
      const [objekt] = quelle ? await c.fetchCalendarObjects({ calendar: quelle.cal, objectUrls: [a.href] }) : [];
      if (!quelle || !objekt?.data) {
        log("Termin zum Ändern nicht gefunden – vermutlich schon gelöscht");
      } else if (a.aktion === "loeschen") {
        await c.deleteCalendarObject({ calendarObject: { url: a.href, etag: objekt.etag } });
        log("Termin gelöscht");
      } else if (a.aktion === "tag_loeschen") {
        await c.updateCalendarObject({ calendarObject: { url: a.href, etag: objekt.etag, data: tagAusSerieEntfernen(String(objekt.data), a.datum) } });
        log(`Tag ${a.datum} aus Serie entfernt`);
      } else if (a.aktion === "aendern" && a.daten) {
        const t = a.daten as NeuerTermin & { person: string };
        const uid = vorlageAusIcal(String(objekt.data))?.uid ?? `${a.id}@hausblick`;
        const ziel = zielKalender(t.person);
        if (ziel && ziel.person !== quelle.person) {
          // Andere Person = anderer Kalender: dort neu anlegen, hier löschen
          await c.createCalendarObject({ calendar: ziel.cal, filename: `${a.id}.ics`, iCalString: icalAusTermin(uid, t) });
          await c.deleteCalendarObject({ calendarObject: { url: a.href, etag: objekt.etag } });
        } else {
          await c.updateCalendarObject({ calendarObject: { url: a.href, etag: objekt.etag, data: icalAusTermin(uid, t) } });
        }
        log(`Termin „${t.titel}“ geändert`);
      }
      await db.from("termin_aenderung").delete().eq("id", a.id);
    }
    await kalenderAbgleichen();
  } catch (e) {
    client = null;
    log("Fehler beim Ändern:", (e as Error).message);
  }
}
