// Verbindung zu Heizlog. Heizlog selbst bleibt unverändert und läuft auf dem Raspi
// auf Port 8765 mit den Endpunkten /api/status, /api/verlauf und /api/befehl.
//
// Zwei Wege dorthin:
// 1. lokal: Die App wurde vom Hausserver auf dem Raspi geladen (Flur-Display,
//    oder Handy im WLAN über http://hausblick.local:8080). Der Hausserver reicht
//    alles unter ./heizlog/ an Heizlog durch.
// 2. über Supabase: Die App läuft von GitHub Pages (Handy unterwegs).
//    Die App legt eine Anfrage in die Tabelle heizlog_anfrage, der Hausserver
//    führt sie aus und schreibt die Antwort zurück.
import { demoModus, supabase } from "../daten/supabase";
import { demoStatus, demoVerlauf } from "./demo";
import type { KalenderArt } from "./helfer";

// ---------- Typen: so sieht /api/status von Heizlog aus ----------
export type Thermostat = { name: string; ventil: number | null; am_ventil: number | null; unerreichbar: boolean; batterie: boolean };

export type RaumStatus = {
  id: string; name: string; ist: number | null; soll: number | null; ziel: number | null;
  quelle: string; gesperrt: string | null; art: string; korrektur: number;
  regelhilfe: boolean; kamin: boolean; ueber: { art: string; label: string } | null;
  fenster: string | null; boost: boolean;
  naechster_wechsel: { zeit: string; wert: number } | null;
  plan_heute: [string, string, number][]; plan_basis: number | null;
  komfort: boolean; vorschau: string | null;
  raten: { auf: number; ab: number; n_auf: number; n_ab: number };
  thermostate: Thermostat[]; hinweise: string[];
};

export type KalenderEintrag = {
  id: string; art: KalenderArt; von: string; bis: string; temp: number | null;
  raeume: string[]; notiz: string; aktiv: boolean; vorbei: boolean;
};

export type Komfort = {
  an?: boolean; werktags?: [string, string, number | string][]; wochenende?: [string, string, number | string][];
  nacht?: number; max_vorheizen_h?: number; max_frueher_h?: number; ausgleich?: number;
  vorheizen?: boolean; frueher_aus?: boolean; zuschlag?: number; puenktlich?: boolean;
};

export type RaumEinst = { regelhilfe?: boolean; max_korrektur?: number; absenk?: number; vorlauf_h?: number; kamin?: boolean; komfort?: Komfort };

export type Einstellungen = {
  urlaub_temp: number; urlaub_vorlauf_h: number; zuhause_tag: number; waermer_k: number;
  kessel_von: string; kessel_bis: string; intervall: number; raeume: Record<string, RaumEinst>;
};

export type Status = {
  version: string; verbunden: boolean; fehler: string | null; steuerung: boolean; intervall: number;
  letzte: string | null; naechste_in: number | null; messungen: number;
  raeume: RaumStatus[]; verlauf_raeume: string[];
  urlaub: { typ: string; ende: string } | null;
  ohne_raum: { name: string; ventil: number | null }[];
  kalender: KalenderEintrag[];
  protokoll: { zeit: string; raum: string; text: string }[];
  einst: Einstellungen; adresse: string | null; windows: boolean;
  anfragen_stunde: number; pause_bis: string | null;
};

export type Verlauf = {
  punkte: { t: string; soll: number | null; ist: number | null; v: Record<string, number | null> }[];
  thermostate: string[];
};

// Ein Befehl an Heizlog, z. B. { typ: "waermer", raum: "…", stunden: 2 }
export type Befehl = Record<string, unknown> & { typ: string };

// ---------- Welcher Weg? ----------
// Läuft die App über http (nicht https), kommt sie vom Hausserver im WLAN.
export const heizlogLokal = location.protocol === "http:";

async function lokalHolen(pfad: string, daten?: unknown) {
  const r = await fetch("./heizlog" + pfad, daten === undefined ? {} : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(daten),
  });
  return r.json();
}

// Über Supabase: Anfrage eintragen und auf die Antwort warten (max. 20 s).
async function ueberSupabase(art: string, daten: unknown) {
  if (!supabase) throw new Error("Keine Verbindung");
  const { data, error } = await supabase.from("heizlog_anfrage").insert({ art, daten }).select("id").single();
  if (error || !data) throw new Error("Keine Verbindung");
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const { data: z } = await supabase.from("heizlog_anfrage").select("antwort").eq("id", data.id).single();
    if (z?.antwort) {
      supabase.from("heizlog_anfrage").delete().eq("id", data.id);
      return z.antwort;
    }
  }
  throw new Error("Zeitüberschreitung");
}

// ---------- Die Funktionen, die die Oberfläche benutzt ----------
// Im Demo-Modus ohne Heizlog-Verbindung kommen Beispieldaten.
// Willst du am PC mit dem echten Heizlog arbeiten, starte die App mit
// HEIZLOG_URL=http://hausblick.local:8765 npm run dev (siehe vite.config.ts).
let demoAktiv = false;
// Klappt der direkte Weg nicht, nehmen wir ab dann den Weg über Supabase
let ueberCloud = false;

async function statusUeberSupabase(): Promise<Status> {
  if (!supabase) throw new Error("Keine Verbindung");
  // Den Status schreibt der Hausserver alle 15 s in die Tabelle heizlog.
  const { data, error } = await supabase.from("heizlog").select("status").eq("id", 1).single();
  if (error || !data) throw new Error("Keine Verbindung");
  return data.status as Status;
}

export async function holeStatus(): Promise<Status> {
  if (demoAktiv) return demoStatus;
  if (heizlogLokal && !ueberCloud) {
    try {
      return await lokalHolen("/api/status");
    } catch (e) {
      if (demoModus) {
        demoAktiv = true;
        return demoStatus;
      }
      ueberCloud = true; // ab jetzt über Supabase
    }
  }
  return statusUeberSupabase();
}

export async function holeVerlauf(raum: string, stunden: number): Promise<Verlauf> {
  if (demoAktiv) return demoVerlauf(raum, stunden);
  if (heizlogLokal && !ueberCloud) return lokalHolen(`/api/verlauf?raum=${encodeURIComponent(raum)}&stunden=${stunden}`);
  return ueberSupabase("verlauf", { raum, stunden });
}

export async function sendeBefehl(b: Befehl): Promise<{ ok?: boolean; fehler?: string }> {
  if (demoAktiv) return { fehler: "Demo-Modus – Befehl „" + b.typ + "“ wird nicht ausgeführt" };
  if (heizlogLokal && !ueberCloud) return lokalHolen("/api/befehl", b);
  return ueberSupabase("befehl", b);
}

// Downloads und Beenden gibt es nur direkt im WLAN
export const nurLokal = () => heizlogLokal && !demoAktiv && !ueberCloud;

export async function beendeHeizlog() {
  if (nurLokal()) await lokalHolen("/api/beenden", {});
}
