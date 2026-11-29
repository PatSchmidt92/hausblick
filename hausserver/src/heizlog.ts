// Brücke zu Heizlog. Heizlog selbst bleibt unverändert.
//  - Im WLAN: Der Webserver reicht /heizlog/... direkt an Heizlog weiter (siehe webserver.ts).
//  - Unterwegs: Status alle 15 s nach Supabase, Anfragen aus Supabase an Heizlog.
import { E, db, log } from "./einstellungen";

// Fragt Heizlog genauso wie die Heizlog-Oberfläche selbst – ohne Origin-Header,
// deshalb lässt Heizlog die Befehle durch.
async function heizlog(pfad: string, daten?: unknown) {
  const r = await fetch(E.heizlogUrl + pfad, daten === undefined ? {} : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(daten),
  });
  return r.json();
}

let letzterFehler = "";

export async function statusSpiegeln() {
  try {
    const status = await heizlog("/api/status");
    await db.from("heizlog").upsert({ id: 1, status, aktualisiert: new Date().toISOString() });
    letzterFehler = "";
  } catch (e) {
    const text = (e as Error).message;
    if (text !== letzterFehler) log("Heizlog nicht erreichbar:", text);
    letzterFehler = text;
  }
}

export async function anfragenBearbeiten() {
  const { data } = await db.from("heizlog_anfrage").select("*").is("antwort", null).order("created_at");
  for (const a of data ?? []) {
    let antwort: unknown;
    try {
      if (a.art === "befehl") antwort = await heizlog("/api/befehl", a.daten);
      else if (a.art === "verlauf") antwort = await heizlog(`/api/verlauf?raum=${encodeURIComponent(a.daten.raum)}&stunden=${Number(a.daten.stunden) || 24}`);
      else antwort = { fehler: "Unbekannte Anfrage" };
    } catch {
      antwort = { fehler: "Heizlog auf dem Raspi nicht erreichbar" };
    }
    await db.from("heizlog_anfrage").update({ antwort }).eq("id", a.id);
    if (a.art === "befehl") await statusSpiegeln(); // gleich den neuen Stand zeigen
  }
  // Liegengebliebene Anfragen nach 10 Minuten aufräumen
  await db.from("heizlog_anfrage").delete().lt("created_at", new Date(Date.now() - 600e3).toISOString());
}
