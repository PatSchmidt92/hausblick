// „Jetzt abgleichen“-Knopf in der App.
// Die App legt eine Zeile in "abgleich" an. Wir schauen alle 3 Sekunden nach,
// übertragen offene Änderungen, holen den Kalender neu und tragen das Ergebnis ein.
import { db, log } from "./einstellungen";
import { aenderungenAusfuehren, kalenderAbgleichen, neueTermineSenden } from "./kalender";
import { wetterHolen } from "./wetter";

export async function abgleichAnfragen() {
  const { data, error } = await db.from("abgleich").select("id").is("erledigt", null);
  if (error) throw new Error(error.message);
  if (!data?.length) return;

  log("Abgleich aus der App angefordert");
  await neueTermineSenden();
  await aenderungenAusfuehren();
  const fehler = await kalenderAbgleichen();
  await wetterHolen().catch(() => {}); // Wetter ist Bonus, darf den Abgleich nicht scheitern lassen

  const ids = data.map((z: { id: string }) => z.id);
  await db.from("abgleich").update({ erledigt: new Date().toISOString(), fehler }).in("id", ids);
  // Alte Zeilen aufräumen (älter als 10 Minuten)
  await db.from("abgleich").delete().lt("created_at", new Date(Date.now() - 10 * 60_000).toISOString());
}
