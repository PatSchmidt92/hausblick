// Amtliche Wetterwarnungen des DWD über Bright Sky (/alerts).
// Landen in der Zeile von "wetter" in der Spalte warnungen.
import { E, db, log } from "./einstellungen";

type BrightSkyWarnung = {
  alert_id: string; status: string; onset: string; expires: string | null;
  severity: "minor" | "moderate" | "severe" | "extreme" | null;
  event_de: string | null; headline_de: string; description_de: string; instruction_de: string | null;
};

let zuletzt = "";

export async function warnungenHolen() {
  const r = await fetch(`https://api.brightsky.dev/alerts?lat=${E.lat}&lon=${E.lon}`);
  if (!r.ok) throw new Error(`Bright Sky antwortet mit ${r.status}`);
  const { alerts } = (await r.json()) as { alerts: BrightSkyWarnung[] };
  const warnungen = (alerts ?? [])
    .filter((a) => a.status === "actual")
    .map((a) => ({
      id: a.alert_id,
      schwere: a.severity ?? "minor",
      ereignis: a.event_de ?? "WETTER",
      titel: a.headline_de,
      text: a.description_de,
      hinweis: a.instruction_de,
      ab: a.onset,
      bis: a.expires,
    }));
  const neu = JSON.stringify(warnungen);
  if (neu === zuletzt) return; // nichts geändert – nicht unnötig schreiben
  const { error } = await db.from("wetter").update({ warnungen }).eq("id", 1);
  if (error) throw new Error("Supabase: " + error.message);
  zuletzt = neu;
  log(warnungen.length ? `Wetterwarnungen: ${warnungen.map((w) => w.ereignis).join(", ")}` : "Wetterwarnungen: keine");
}
