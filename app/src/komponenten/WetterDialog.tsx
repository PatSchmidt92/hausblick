import React from "react";
import type { Wetter, Wettertag } from "../typen";
import { Dialog } from "./Dialog";
import { WetterSymbol } from "./WetterSymbol";

const WOCHENTAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const tagName = (datum: string, i: number) =>
  i === 0 ? "Heute" : i === 1 ? "Morgen" : WOCHENTAGE[new Date(datum + "T12:00:00").getDay()];

// Wetter beim Tipp auf die Wetter-Pille – Lernpfad Stufe 1.6.
// Zwei Ansichten: 24 Stunden zum Wischen und die Woche als Liste.
export function WetterDialog(props: { wetter: Wetter; ort: string; onSchliessen: () => void }) {
  const [ansicht, setAnsicht] = React.useState<"stunden" | "woche">("stunden");
  const tage = props.wetter.tage ?? [];

  return (
    <Dialog titel={props.ort ? `Wetter in ${props.ort}` : "Wetter"} unterzeile="Daten: Deutscher Wetterdienst über Bright Sky" onSchliessen={props.onSchliessen}>
      <div className="filter">
        <button type="button" className={"filter-chip" + (ansicht === "stunden" ? " an" : "")} aria-pressed={ansicht === "stunden"} onClick={() => setAnsicht("stunden")}>24 Stunden</button>
        <button type="button" className={"filter-chip" + (ansicht === "woche" ? " an" : "")} aria-pressed={ansicht === "woche"} onClick={() => setAnsicht("woche")}>Woche</button>
      </div>

      {ansicht === "stunden" ? (
        <>
          <div className="stunden">
            {props.wetter.stunden.map((s, i) => (
              <div key={i} className={"stunde" + (i === 0 ? " jetzt" : "") + (s.zeit === "00:00" && i > 0 ? " neuer-tag" : "")}>
                <span className="stunde-zeit">{i === 0 ? "Jetzt" : s.zeit}</span>
                <WetterSymbol symbol={s.symbol} groesse={44} />
                <b>{Math.round(s.temp)}°</b>
                <div className="regen-balken" aria-hidden="true"><div style={{ height: s.regen + "%" }} /></div>
                <small>{s.regen} %</small>
              </div>
            ))}
          </div>
          <p className="leise">Zur Seite wischen für mehr Stunden · Blaue Balken = Regenwahrscheinlichkeit</p>
        </>
      ) : tage.length ? (
        <Woche tage={tage} />
      ) : (
        <p className="leise">Die Wochenvorhersage kommt mit dem nächsten Wetter-Abruf des Hausservers.</p>
      )}
    </Dialog>
  );
}

function Woche(props: { tage: Wettertag[] }) {
  // Der Temperatur-Balken zeigt, wo min–max eines Tages in der ganzen Woche liegt
  const unten = Math.min(...props.tage.map((t) => t.min));
  const oben = Math.max(...props.tage.map((t) => t.max));
  const spanne = Math.max(oben - unten, 1);
  const pos = (wert: number) => ((wert - unten) / spanne) * 100 + "%";

  return (
    <div className="wetter-woche">
      {props.tage.map((t, i) => (
        <div key={t.datum} className={"wetter-tag" + (i === 0 ? " jetzt" : "")}>
          <span className="wetter-tag-name">{tagName(t.datum, i)}</span>
          <WetterSymbol symbol={t.symbol} groesse={44} />
          <span className="wetter-tag-regen">{t.regen >= 20 ? <>💧 {t.regen} %{t.menge >= 0.5 && <small> · {t.menge.toLocaleString("de-DE")} mm</small>}</> : ""}</span>
          <span className="wetter-tag-min">{Math.round(t.min)}°</span>
          <span className="temp-skala" aria-hidden="true"><span style={{ left: pos(t.min), right: `calc(100% - ${pos(t.max)})` }} /></span>
          <b className="wetter-tag-max">{Math.round(t.max)}°</b>
        </div>
      ))}
    </div>
  );
}
