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
    let aktiv = true;
    let neuerVersuch: ReturnType<typeof setTimeout> | undefined;

    async function laden() {
      clearTimeout(neuerVersuch);
      let abfrage = db!.from(tabelle).select("*");
      if (sortierung) abfrage = abfrage.order(sortierung);
      const { data, error } = await abfrage;
      if (!aktiv) return;
      if (error) {
        setFehler(lesbar(error.message));
        // Nicht aufgeben: in 15 Sekunden noch mal (z. B. nach einem WLAN-Aussetzer)
        neuerVersuch = setTimeout(laden, 15_000);
      } else {
        setFehler(null);
        setDaten((data ?? []) as T[]);
      }
    }

    // Realtime meldet jede geänderte Zeile einzeln. Schreibt der Hausserver
    // 300 Termine auf einmal, kämen 300 Meldungen – und ohne Bremse würden wir
    // 300-mal die ganze Tabelle laden. Deshalb sammeln wir kurz und laden
    // danach nur einmal (kommen währenddessen weitere Meldungen, zählen sie mit).
    let sammeln: ReturnType<typeof setTimeout> | undefined;
    const gesammeltLaden = () => {
      if (sammeln) return;
      sammeln = setTimeout(() => {
        sammeln = undefined;
        laden();
      }, 300);
    };

    laden();
    // Realtime meldet Änderungen. War die Verbindung weg, haben wir vielleicht
    // etwas verpasst – deshalb nach jedem Wiederverbinden einmal komplett neu laden.
    let warVerbunden = false;
    const kanal = db
      .channel("live-" + tabelle + kanalName)
      .on("postgres_changes", { event: "*", schema: "public", table: tabelle }, gesammeltLaden)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          if (warVerbunden) laden();
          warVerbunden = true;
        }
      });

    // Auch neu laden, wenn das Netz zurück ist, das Handy die App wieder zeigt,
    // und sicherheitshalber jede Stunde. (Früher alle 10 Minuten – das Flur-Display
    // läuft rund um die Uhr, und jedes Nachladen aller Tabellen kostet Datenvolumen.
    // Änderungen kommen ohnehin sofort über Realtime.)
    const sichtbar = () => document.visibilityState === "visible" && laden();
    window.addEventListener("online", laden);
    document.addEventListener("visibilitychange", sichtbar);
    const regelmaessig = setInterval(laden, 60 * 60_000);

    return () => {
      aktiv = false;
      clearTimeout(neuerVersuch);
      clearTimeout(sammeln);
      clearInterval(regelmaessig);
      window.removeEventListener("online", laden);
      document.removeEventListener("visibilitychange", sichtbar);
      db.removeChannel(kanal);
    };
  }, [tabelle, sortierung, kanalName]);

  return { daten, setDemo: setDaten, fehler };
}

// "TypeError: Failed to fetch" versteht niemand – lieber sagen, was los ist
function lesbar(text: string) {
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(text))
    return "Keine Verbindung zum Internet – ich versuche es gleich noch mal …";
  return text;
}
