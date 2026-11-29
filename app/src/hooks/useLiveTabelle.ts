import React from "react";
import { supabase } from "../daten/supabase";

// Lädt eine ganze Tabelle aus Supabase und lädt neu, sobald sich dort
// etwas ändert (Realtime). Das ist das Muster aus Lernpfad-Stufe 2.4:
// beim Start abonnieren, Callback, beim Aufräumen abmelden.
//
// Im Demo-Modus (ohne Supabase) liefert der Hook die Beispieldaten,
// und mit setDemo kannst du sie lokal ändern.
export function useLiveTabelle<T>(tabelle: string, demoDaten: T[], sortierung?: string) {
  const [daten, setDaten] = React.useState<T[]>(supabase ? [] : demoDaten);
  const [fehler, setFehler] = React.useState<string | null>(null);
  // Eigener Kanalname je Hook – so darf dieselbe Tabelle an zwei Stellen geladen werden
  const kanalName = React.useId();

  React.useEffect(() => {
    const db = supabase;
    if (!db) return; // Demo-Modus: nichts zu laden

    async function laden() {
      let abfrage = db!.from(tabelle).select("*");
      if (sortierung) abfrage = abfrage.order(sortierung);
      const { data, error } = await abfrage;
      if (error) setFehler(error.message);
      else {
        setFehler(null);
        setDaten((data ?? []) as T[]);
      }
    }

    laden();
    const kanal = db
      .channel("live-" + tabelle + kanalName)
      .on("postgres_changes", { event: "*", schema: "public", table: tabelle }, () => laden())
      .subscribe();

    return () => {
      db.removeChannel(kanal);
    };
  }, [tabelle, sortierung, kanalName]);

  return { daten, setDemo: setDaten, fehler };
}
