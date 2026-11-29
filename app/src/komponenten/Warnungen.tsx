// Amtliche Wetterwarnungen des DWD als Band unter der Kopfzeile.
import React from "react";
import type { Warnung } from "../typen";
import { Dialog } from "./Dialog";

const STUFE: Record<Warnung["schwere"], { klasse: string; name: string }> = {
  minor: { klasse: "w-gelb", name: "Wetterwarnung" },
  moderate: { klasse: "w-orange", name: "Markante Wetterwarnung" },
  severe: { klasse: "w-rot", name: "Unwetterwarnung" },
  extreme: { klasse: "w-lila", name: "Extreme Unwetterwarnung" },
};
const RANG = { minor: 1, moderate: 2, severe: 3, extreme: 4 };

const zeit = (iso: string) => {
  const d = new Date(iso);
  const heute = new Date();
  const morgen = new Date(); morgen.setDate(morgen.getDate() + 1);
  const tag = d.toDateString() === heute.toDateString() ? "heute" : d.toDateString() === morgen.toDateString() ? "morgen" : d.toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" });
  return `${tag} ${d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} Uhr`;
};

// "MARKANTE GLÄTTE" → "Markante Glätte"; kurz: "Glätte" (die Stufe zeigt schon die Farbe)
const KLEIN = new Set(["und", "durch", "mit", "vor", "in"]);
const ereignisText = (e: string) =>
  e.toLowerCase().split(" ").map((w) => (KLEIN.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
const kurzName = (e: string) =>
  ereignisText(e.replace(/^((markante?s?|starke[rs]?|leichte[rs]?|extreme?s?|schwere?s?|ergiebige[rs]?|unwetter|gebietsweise)\s+)+/i, ""));

// Nur was jetzt gilt oder in den nächsten 24 Stunden beginnt, die schwerste zuerst
export function aktuelleWarnungen(liste: Warnung[] | undefined, jetzt: Date) {
  const t = jetzt.getTime();
  return (liste ?? [])
    .filter((w) => (!w.bis || new Date(w.bis).getTime() > t) && new Date(w.ab).getTime() < t + 24 * 3600e3)
    .sort((a, b) => RANG[b.schwere] - RANG[a.schwere] || a.ab.localeCompare(b.ab));
}

// Kleine Pille in der Kopfzeile: alle aktuellen Warnungen zusammengefasst, Farbe = schwerste Stufe.
// Antippen zeigt alle Warnungen mit Text.
export function WarnPille(props: { warnungen: Warnung[]; jetzt: Date }) {
  const [offen, setOffen] = React.useState(false);
  const liste = aktuelleWarnungen(props.warnungen, props.jetzt);
  if (!liste.length) return null;
  const namen = [...new Set(liste.map((w) => kurzName(w.ereignis)))];
  const ab = liste.map((w) => w.ab).sort()[0];
  const bisListe = liste.map((w) => w.bis).filter((b): b is string => !!b).sort();
  const bis = bisListe[bisListe.length - 1];
  const laeuft = new Date(ab).getTime() <= props.jetzt.getTime();
  return (
    <>
      <button className={"warn-pille " + STUFE[liste[0].schwere].klasse} onClick={() => setOffen(true)} aria-label={"Wetterwarnung: " + namen.join(", ")}>
        <span className="warn-zeichen" aria-hidden="true">⚠</span>
        <span>
          <b>{namen.join(" · ")}</b>
          <small>{laeuft ? "jetzt" : "ab " + zeit(ab)}{bis ? " bis " + zeit(bis) : ""}</small>
        </span>
      </button>
      {offen && (
        <Dialog titel={liste.length > 1 ? "Wetterwarnungen" : STUFE[liste[0].schwere].name} unterzeile="Deutscher Wetterdienst" onSchliessen={() => setOffen(false)}>
          {liste.map((w) => (
            <div key={w.id} className={"warn-details " + STUFE[w.schwere].klasse}>
              <h3>{ereignisText(w.ereignis)} <small>· {STUFE[w.schwere].name}</small></h3>
              <p className="leise">{"Ab " + zeit(w.ab)}{w.bis ? " bis " + zeit(w.bis) : ""}</p>
              <p>{w.text}</p>
              {w.hinweis && <p className="warn-hinweis">{w.hinweis}</p>}
            </div>
          ))}
        </Dialog>
      )}
    </>
  );
}
