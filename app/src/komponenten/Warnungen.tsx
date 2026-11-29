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

const ereignisText = (e: string) => e.charAt(0) + e.slice(1).toLowerCase();

// Nur was jetzt gilt oder in den nächsten 24 Stunden beginnt, die schwerste zuerst
export function aktuelleWarnungen(liste: Warnung[] | undefined, jetzt: Date) {
  const t = jetzt.getTime();
  return (liste ?? [])
    .filter((w) => (!w.bis || new Date(w.bis).getTime() > t) && new Date(w.ab).getTime() < t + 24 * 3600e3)
    .sort((a, b) => RANG[b.schwere] - RANG[a.schwere] || a.ab.localeCompare(b.ab));
}

export function WarnBand(props: { warnungen: Warnung[]; jetzt: Date }) {
  const [offen, setOffen] = React.useState<Warnung | null>(null);
  const liste = aktuelleWarnungen(props.warnungen, props.jetzt);
  if (!liste.length) return null;
  return (
    <>
      <div className="warn-liste">
        {liste.map((w) => {
          const laeuft = new Date(w.ab).getTime() <= props.jetzt.getTime();
          return (
            <button key={w.id} className={"warn-band " + STUFE[w.schwere].klasse} onClick={() => setOffen(w)}>
              <span className="warn-zeichen" aria-hidden="true">⚠</span>
              <span className="warn-text">
                <b>{ereignisText(w.ereignis)}</b>
                <small>{laeuft ? "jetzt" : "ab " + zeit(w.ab)}{w.bis ? " bis " + zeit(w.bis) : ""}</small>
              </span>
              <span aria-hidden="true">›</span>
            </button>
          );
        })}
      </div>
      {offen && (
        <Dialog titel={STUFE[offen.schwere].name} unterzeile="Deutscher Wetterdienst" onSchliessen={() => setOffen(null)}>
          <div className="warn-details">
            <h3>{offen.titel}</h3>
            <p className="leise">{"Ab " + zeit(offen.ab)}{offen.bis ? " bis " + zeit(offen.bis) : ""}</p>
            <p>{offen.text}</p>
            {offen.hinweis && <p className="warn-hinweis">{offen.hinweis}</p>}
          </div>
        </Dialog>
      )}
    </>
  );
}
