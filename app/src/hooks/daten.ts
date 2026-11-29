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
} from "../daten/beispiel";
import { PERSONEN, type Eintrag, type NeuerTermin, type Person, type Termin, type TerminAktion, type Vorrat, type Wetter } from "../typen";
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
type EinstellungenZeile = { id: number; personen: Record<Person, string>; titel?: string; ort?: string };
export type Allgemein = { personen: Record<Person, string>; titel: string; ort: string };

export function useEinstellungen() {
  const standard = Object.fromEntries(PERSONEN.map((p) => [p.key, p.name])) as Record<Person, string>;
  const { daten, setDemo } = useLiveTabelle<EinstellungenZeile>("einstellungen", [{ id: 1, personen: standard, titel: "Familie Muster", ort: "Musterhausen" }]);
  const namen = daten[0]?.personen ?? standard;
  // Überschrift und Ort stehen in Supabase, nicht im Code – so bleibt das Repository neutral
  const titel = daten[0]?.titel || "Unsere Familie";
  const ort = daten[0]?.ort ?? "";

  // Liefert null bei Erfolg, sonst die Fehlermeldung
  async function speichern(neu: Allgemein): Promise<string | null> {
    if (!supabase) {
      setDemo([{ id: 1, ...neu }]);
      return null;
    }
    const { error } = await supabase.from("einstellungen").upsert({ id: 1, ...neu });
    return error ? error.message : null;
  }

  return { namen, titel, ort, speichern };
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
