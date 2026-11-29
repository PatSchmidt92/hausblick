// Müllabfuhr: kleines Tonnen-Symbol und der Hinweis oben („Morgen: Gelbe Tonne“).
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
