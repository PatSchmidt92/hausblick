// Müllabfuhr: kleines Tonnen-Symbol und der Hinweis oben („Morgen: Gelbe Tonne“).
import React from "react";
import type { MuellArt, Muelltermin } from "../typen";
import { MUELL, muellHinweis } from "../logik/muell";

export function Tonne(props: { art: MuellArt; groesse?: number }) {
  const g = props.groesse ?? 22;
  const f = MUELL[props.art].farbe;
  return (
    <svg width={g} height={g} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="5" width="16" height="3" rx="1.2" fill={f} />
      <path d="M5.5 9h13l-1.2 11a1.6 1.6 0 0 1-1.6 1.4H8.3a1.6 1.6 0 0 1-1.6-1.4z" fill={f} />
      <path d="M10 2.5h4" stroke={f} strokeWidth="2" strokeLinecap="round" />
      <path d="M10 12v6M14 12v6" stroke="#fff" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

// Tonne mit Namen als Sprechblase: Maus drüber, antippen oder gedrückt halten.
export function TonneMitTipp(props: { termin: Muelltermin; groesse?: number }) {
  const [offen, setOffen] = React.useState(false);
  const timer = React.useRef<number | undefined>(undefined);
  const zeigen = (ms: number) => {
    setOffen(true);
    window.clearTimeout(timer.current);
    if (ms) timer.current = window.setTimeout(() => setOffen(false), ms);
  };
  React.useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <span
      className="tonne-tipp"
      role="img"
      aria-label={props.termin.name}
      tabIndex={0}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") zeigen(0); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setOffen(false); }}
      onPointerDown={(e) => { if (e.pointerType !== "mouse") zeigen(2500); }}
      onClick={(e) => { e.stopPropagation(); zeigen(2500); }}
      onContextMenu={(e) => e.preventDefault()}
      onFocus={() => zeigen(2500)}
    >
      <Tonne art={props.termin.art} groesse={props.groesse} />
      {offen && <span className="tipp-blase" style={{ "--tipp": MUELL[props.termin.art].grund, color: MUELL[props.termin.art].farbe } as React.CSSProperties}>{props.termin.name}</span>}
    </span>
  );
}

// Der Hinweis oben auf der Seite. Ab 15 Uhr für morgen, bis 9 Uhr für heute.
export function MuellBand(props: { liste: Muelltermin[]; jetzt: Date; onRaus: (t: Muelltermin[]) => void }) {
  const h = muellHinweis(props.liste, props.jetzt);
  if (!h) return null;
  return (
    <div className="muell-band" role="status">
      <span className="muell-band-tonnen">{h.termine.map((t) => <Tonne key={t.id} art={t.art} groesse={34} />)}</span>
      <span className="muell-band-text">
        <b>{h.wann}:</b> {h.termine.map((t) => t.name).join(" + ")}
        <small>{h.wann === "Morgen" ? "heute Abend rausstellen" : "schnell noch raus!"}</small>
      </span>
      <button className="knopf haupt" onClick={() => props.onRaus(h.termine)}>✓ Steht draußen</button>
    </div>
  );
}
