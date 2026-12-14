// Alle Daten-Hooks der App. Jeder hat zwei Wege:
// mit Supabase → in die Datenbank schreiben (die Anzeige aktualisiert sich über Realtime),
// im Demo-Modus → nur den lokalen State ändern.
import React from "react";
import { supabase } from "../daten/supabase";
import {
  beispielEinkauf,
  beispielTermine,
  beispielVorraete,
  beispielWetter,
  beispielMuell,
  beispielZettel,
  beispielOel,
  beispielTemperaturen,
  beispielKlima,
  beispielTurniere,
} from "../daten/beispiel";
import { PERSONEN, type Klimatag, type Tagestemp, type Ablesung, type Eintrag, type Muelltermin, type Nachtzeiten, type NeuerTermin, type Person, type SportTurnier, type Tank, type Termin, type TerminAktion, type Vorrat, type Wetter, type Zettel } from "../typen";
import { muellAusIcs } from "../logik/muell";
import { useLiveTabelle } from "./useLiveTabelle";
import { ausklappen, isoDatum, plusTage } from "../logik/termine";

// ---------- Einkaufsliste (Lernpfad 1.4) ----------
export function useEinkauf() {
  const { daten: liste, setDemo, fehler } = useLiveTabelle<Eintrag>("einkauf", beispielEinkauf, "created_at");

  async function hinzufuegen(text: string) {
    const name = text.trim();
    if (name === "") return;
    if (liste.some((e) => e.name.toLowerCase() === name.toLowerCase())) return;
    if (supabase) await supabase.from("einkauf").insert({ name });
    else setDemo([...liste, { id: crypto.randomUUID(), name, erledigt: false }]);
  }

  async function umschalten(e: Eintrag) {
    if (supabase) await supabase.from("einkauf").update({ erledigt: !e.erledigt }).eq("id", e.id);
    else setDemo(liste.map((x) => (x.id === e.id ? { ...x, erledigt: !x.erledigt } : x)));
  }

  async function erledigteEntfernen() {
    const ids = liste.filter((e) => e.erledigt).map((e) => e.id);
    if (ids.length === 0) return;
    if (supabase) await supabase.from("einkauf").delete().in("id", ids);
    else setDemo(liste.filter((e) => !e.erledigt));
  }

  async function umbenennen(e: Eintrag, text: string) {
    const name = text.trim();
    if (name === "" || name === e.name) return;
    if (supabase) await supabase.from("einkauf").update({ name }).eq("id", e.id);
    else setDemo(liste.map((x) => (x.id === e.id ? { ...x, name } : x)));
  }

  async function loeschen(e: Eintrag) {
    if (supabase) await supabase.from("einkauf").delete().eq("id", e.id);
    else setDemo(liste.filter((x) => x.id !== e.id));
  }

  return { liste, hinzufuegen, umschalten, erledigteEntfernen, umbenennen, loeschen, fehler };
}

// ---------- Vorräte (Lernpfad 1.5) ----------
export function useVorraete() {
  const { daten: liste, setDemo, fehler } = useLiveTabelle<Vorrat>("vorraete", beispielVorraete, "name");

  async function aendern(v: Vorrat, plus: number) {
    const anzahl = Math.max(0, v.anzahl + plus);
    if (supabase) await supabase.from("vorraete").update({ anzahl }).eq("id", v.id);
    else setDemo(liste.map((x) => (x.id === v.id ? { ...x, anzahl } : x)));
  }

  // Neuer Vorrat (ohne id) oder geänderter Vorrat (mit id) speichern
  async function speichern(v: Omit<Vorrat, "id"> & { id?: string }) {
    if (supabase) {
      if (v.id) await supabase.from("vorraete").update(v).eq("id", v.id);
      else await supabase.from("vorraete").insert(v);
    } else if (v.id) setDemo(liste.map((x) => (x.id === v.id ? { ...x, ...v } as Vorrat : x)));
    else setDemo([...liste, { ...v, id: crypto.randomUUID() }]);
  }

  async function loeschen(v: Vorrat) {
    if (supabase) await supabase.from("vorraete").delete().eq("id", v.id);
    else setDemo(liste.filter((x) => x.id !== v.id));
  }

  return { liste, aendern, speichern, loeschen, fehler };
}

// ---------- Termine (Lernpfad 1.1–1.3, 3.2) ----------
// "termine" schreibt der Hausserver aus Infomaniak (Serien sind dort schon aufgeklappt).
// "termin_neu" sind Termine, die in der App angelegt wurden und noch auf die
// Übertragung warten, "termin_aenderung" Änderungen an bestehenden Terminen.
// Beides zeigen wir sofort an, auch bevor der Hausserver es erledigt hat.
type TerminNeuZeile = NeuerTermin & { id: string };
type AenderungZeile = { id: string; href: string; datum: string; aktion: TerminAktion; daten: NeuerTermin | null };

const grenze = () => plusTage(isoDatum(new Date()), 366); // ein Jahr voraus

export function useTermine() {
  const fest = useLiveTabelle<Termin>("termine", beispielTermine);
  const neu = useLiveTabelle<TerminNeuZeile>("termin_neu", []);
  const offen = useLiveTabelle<AenderungZeile>("termin_aenderung", []);

  // Was gerade geändert oder gelöscht wird, blenden wir aus …
  const ausgeblendet = (t: Termin) =>
    offen.daten.some((a) => a.href === t.href && (a.aktion !== "tag_loeschen" || a.datum === t.datum));
  // … und die geänderte Fassung zeigen wir schon an.
  const vorschau = offen.daten
    .filter((a) => a.aktion === "aendern" && a.daten)
    .flatMap((a) => ausklappen(a.daten!, "aenderung-" + a.id, grenze()));

  const termine: Termin[] = [
    ...fest.daten.filter((t) => !ausgeblendet(t)),
    ...vorschau,
    ...neu.daten.flatMap((n) => ausklappen(n, "neu-" + n.id, grenze()).map((t) => ({ ...t, neu_id: n.id }))),
  ];

  async function eintragen(t: NeuerTermin) {
    if (supabase) await supabase.from("termin_neu").insert(t);
    else fest.setDemo([...fest.daten, ...ausklappen(t, crypto.randomUUID(), grenze())]);
  }

  // Einen angezeigten Termin ändern oder löschen
  async function aendern(t: Termin, aktion: TerminAktion, daten?: NeuerTermin) {
    if (!supabase) {
      // Demo: direkt in der lokalen Liste. Zu einer Serie gehört alles mit derselben Grund-ID.
      const basis = t.uid.split("@")[0];
      const gleich = (x: Termin) => (aktion === "tag_loeschen" ? x.uid === t.uid : x.uid.split("@")[0] === basis);
      const rest = fest.daten.filter((x) => !gleich(x));
      fest.setDemo(aktion === "aendern" && daten ? [...rest, ...ausklappen(daten, basis, grenze())] : rest);
      return;
    }
    if (t.neu_id) {
      // Noch nicht übertragen: einfach die Zeile in termin_neu ändern oder löschen
      if (aktion === "aendern" && daten) await supabase.from("termin_neu").update(daten).eq("id", t.neu_id);
      else await supabase.from("termin_neu").delete().eq("id", t.neu_id);
      return;
    }
    if (!t.href) return;
    await supabase.from("termin_aenderung").insert({ href: t.href, datum: t.datum, aktion, daten: daten ?? null });
  }

  return { termine, eintragen, aendern, fehler: fest.fehler ?? neu.fehler ?? offen.fehler };
}

// ---------- Wetter (Lernpfad 1.6, 3.3) ----------
export function useWetter(): Wetter | null {
  const { daten } = useLiveTabelle<Wetter>("wetter", [beispielWetter]);
  return daten[0] ?? null;
}

// ---------- Einstellungen ----------
type EinstellungenZeile = { id: number; personen: Record<Person, string>; titel?: string; ort?: string; tank?: Tank; nacht?: Nachtzeiten };
export const STANDARD_TANK: Tank = { liter: 4300, cm: 150, form: "rechteck", reserve: 500, personen: 4, zirkulation: 6, grundlast: null };
export const STANDARD_NACHT: Nachtzeiten = { modus: "sonne", versatz: 30, dimmen: "20:00", nacht: "22:30", morgen: "06:00" };
export type Allgemein = { personen: Record<Person, string>; titel: string; ort: string };

export function useEinstellungen() {
  const standard = Object.fromEntries(PERSONEN.map((p) => [p.key, p.name])) as Record<Person, string>;
  const { daten, setDemo } = useLiveTabelle<EinstellungenZeile>("einstellungen", [{ id: 1, personen: standard, titel: "Familie Muster", ort: "Musterhausen" }]);
  const namen = daten[0]?.personen ?? standard;
  // Überschrift und Ort stehen in Supabase, nicht im Code – so bleibt das Repository neutral
  const titel = daten[0]?.titel || "Unsere Familie";
  const ort = daten[0]?.ort ?? "";
  const tank = { ...STANDARD_TANK, ...daten[0]?.tank };
  const nacht = { ...STANDARD_NACHT, ...daten[0]?.nacht };

  // Liefert null bei Erfolg, sonst die Fehlermeldung
  async function speichern(neu: Allgemein): Promise<string | null> {
    if (!supabase) {
      setDemo([{ id: 1, ...neu }]);
      return null;
    }
    const { error } = await supabase.from("einstellungen").upsert({ id: 1, ...neu });
    return error ? error.message : null;
  }

  // Einzelne Teile speichern (Tank, Nachtzeiten), ohne den Rest anzufassen
  async function teilSpeichern(teil: { tank?: Tank; nacht?: Nachtzeiten }): Promise<string | null> {
    if (!supabase) {
      setDemo([{ ...(daten[0] ?? { id: 1, personen: standard }), ...teil }]);
      return null;
    }
    const { error } = await supabase.from("einstellungen").update(teil).eq("id", 1);
    return error ? error.message : null;
  }

  return { namen, titel, ort, tank, nacht, speichern, teilSpeichern };
}

// ---------- Uhrzeit, die sich alle 20 Sekunden aktualisiert ----------
export function useJetzt(): Date {
  const [jetzt, setJetzt] = React.useState(new Date());
  React.useEffect(() => {
    const id = setInterval(() => setJetzt(new Date()), 20_000);
    return () => clearInterval(id);
  }, []);
  return jetzt;
}

// ---------- „Jetzt abgleichen“-Knopf ----------
// Wir legen eine Zeile in "abgleich" an und fragen jede Sekunde nach,
// ob der Hausserver sie erledigt hat. Nach 60 Sekunden geben wir auf.
export function useAbgleich() {
  const [laeuft, setLaeuft] = React.useState(false);
  const [fehler, setFehler] = React.useState<string | null>(null);

  async function starten() {
    if (laeuft) return;
    setLaeuft(true);
    setFehler(null);
    const db = supabase;
    if (!db) {
      // Demo: nur kurz drehen lassen
      await new Promise((r) => setTimeout(r, 800));
      setLaeuft(false);
      return;
    }
    const { data, error } = await db.from("abgleich").insert({}).select("id").single();
    if (error || !data) {
      setFehler(error?.message ?? "Anfrage nicht angelegt");
      setLaeuft(false);
      return;
    }
    const ende = Date.now() + 60_000;
    while (Date.now() < ende) {
      await new Promise((r) => setTimeout(r, 1000));
      const { data: zeile } = await db.from("abgleich").select("erledigt, fehler").eq("id", data.id).maybeSingle();
      if (zeile?.erledigt) {
        if (zeile.fehler) setFehler("Abgleich fehlgeschlagen: " + zeile.fehler);
        setLaeuft(false);
        return;
      }
    }
    setFehler("Der Hausserver antwortet nicht – läuft er?");
    setLaeuft(false);
  }

  return { laeuft, fehler, starten };
}

// ---------- Müllkalender ----------
export function useMuell() {
  const { daten: liste, setDemo, fehler } = useLiveTabelle<Muelltermin>("muell", beispielMuell, "datum");

  // „Steht draußen“: für alle Geräte ausblenden
  async function rausgestellt(termine: Muelltermin[]) {
    const ids = termine.map((t) => t.id);
    if (supabase) await supabase.from("muell").update({ rausgestellt: true }).in("id", ids);
    else setDemo(liste.map((m) => (ids.includes(m.id) ? { ...m, rausgestellt: true } : m)));
  }

  // Kalenderdatei einlesen und alle Termine ersetzen. Liefert eine Meldung.
  async function importieren(text: string): Promise<{ ok: boolean; meldung: string }> {
    const neu = muellAusIcs(text);
    if (!neu.length) return { ok: false, meldung: "In der Datei habe ich keine Abfuhrtermine gefunden." };
    const zeitraum = `${neu[0].datum.split("-").reverse().join(".")} bis ${neu[neu.length - 1].datum.split("-").reverse().join(".")}`;
    if (!supabase) {
      setDemo(neu.map((n) => ({ ...n, id: crypto.randomUUID(), rausgestellt: false })));
      return { ok: true, meldung: `${neu.length} Termine übernommen (${zeitraum}).` };
    }
    const weg = await supabase.from("muell").delete().gte("datum", "1900-01-01");
    if (weg.error) return { ok: false, meldung: weg.error.message };
    const rein = await supabase.from("muell").insert(neu);
    if (rein.error) return { ok: false, meldung: rein.error.message };
    return { ok: true, meldung: `${neu.length} Termine übernommen (${zeitraum}).` };
  }

  return { liste, rausgestellt, importieren, fehler };
}

// ---------- Pinnwand ----------
export function usePinnwand() {
  const { daten, setDemo, fehler } = useLiveTabelle<Zettel>("zettel", beispielZettel, "created_at");
  const heute = isoDatum(new Date());
  // Abgelaufene Zettel ausblenden (der Hausserver räumt sie später auf), neueste zuerst
  const liste = daten.filter((z) => !z.bis || z.bis >= heute).reverse();

  async function anheften(text: string, person: Person, bis: string | null) {
    const t = text.trim();
    if (!t) return;
    if (supabase) await supabase.from("zettel").insert({ text: t, person, bis });
    else setDemo([...daten, { id: crypto.randomUUID(), text: t, person, bis, created_at: new Date().toISOString() }]);
  }

  async function abhaengen(z: Zettel) {
    if (supabase) await supabase.from("zettel").delete().eq("id", z.id);
    else setDemo(daten.filter((x) => x.id !== z.id));
  }

  return { liste, anheften, abhaengen, fehler };
}

// ---------- Öltank ----------
export function useOeltank() {
  const { daten: liste, setDemo, fehler } = useLiveTabelle<Ablesung>("oeltank", beispielOel, "datum");

  async function eintragen(datum: string, cm: number) {
    if (supabase) await supabase.from("oeltank").insert({ datum, cm });
    else setDemo([...liste, { id: crypto.randomUUID(), datum, cm, created_at: new Date().toISOString() }]);
  }

  async function loeschen(a: Ablesung) {
    if (supabase) await supabase.from("oeltank").delete().eq("id", a.id);
    else setDemo(liste.filter((x) => x.id !== a.id));
  }

  return { liste, eintragen, loeschen, fehler };
}

// ---------- Außentemperaturen für die Öl-Prognose (schreibt der Hausserver) ----------
export function useTemperaturen() {
  const { daten: werte } = useLiveTabelle<Tagestemp>("aussentemp", beispielTemperaturen, "datum");
  const { daten: klima } = useLiveTabelle<Klimatag>("klima", beispielKlima, "tag");
  return React.useMemo(() => ({ werte, klima }), [werte, klima]);
}

// ---------- Sport-Turnier (Darts-WM) ----------
export function useTurnier(id: string) {
  const { daten } = useLiveTabelle<SportTurnier>("sport_turnier", beispielTurniere);
  return daten.find((t) => t.id === id) ?? null;
}
