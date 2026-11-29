// Einmal pro Stunde: abgelaufene Pinnwand-Zettel und alte Müll-Termine löschen.
import { db } from "./einstellungen";
import { heute, plusTage } from "./zeit";

export async function aufraeumen() {
  const h = heute();
  const zettel = await db.from("zettel").delete().lt("bis", h);
  if (zettel.error) throw new Error("Zettel: " + zettel.error.message);
  const muell = await db.from("muell").delete().lt("datum", plusTage(h, -14));
  if (muell.error) throw new Error("Müll: " + muell.error.message);
}
