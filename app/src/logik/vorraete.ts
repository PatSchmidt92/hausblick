// Wie knappeVorraete im Lernpfad, Stufe 1.5.
import type { Vorrat } from "../typen";

export function knappeVorraete(liste: Vorrat[]): Vorrat[] {
  return liste.filter((v) => v.anzahl < v.mindestens);
}

export const ORTE = ["Schrank", "Keller", "Gefriertruhe"];
