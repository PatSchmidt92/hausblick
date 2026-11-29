import type { Wetter } from "../typen";
import { WarnPille } from "./Warnungen";
import { WetterSymbol } from "./WetterSymbol";

export function Kopfzeile(props: { titel: string; jetzt: Date; wetter: Wetter | null; onWetter: () => void; onEinstellungen: () => void; onAbgleich: () => void; abgleichLaeuft: boolean; demo: boolean }) {
  const datum = props.jetzt.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const zeit = props.jetzt.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  const w = props.wetter;

  return (
    <header className="kopfzeile">
      <div>
        <h1 className="titel">{props.titel} <span className="herz" aria-hidden="true">♥</span></h1>
        <div className="datum">
          {datum}
          {props.demo && <span className="demo-hinweis">Demo-Modus</span>}
          {w?.warnungen && <WarnPille warnungen={w.warnungen} jetzt={props.jetzt} />}
        </div>
      </div>
      <div className="kopf-rechts">
        {w && (
          <button className="wetter-pille" onClick={props.onWetter} aria-label="Stündliche Wettervorhersage öffnen">
            <WetterSymbol symbol={w.symbol} groesse={52} />
            <span>
              <b className="wetter-temp">{Math.round(w.max)}° <span className="wetter-min">/ {Math.round(w.min)}°</span></b>
              <small>{w.text}</small>
            </span>
          </button>
        )}
        <div className="uhr">{zeit}</div>
        <button className={"zahnrad" + (props.abgleichLaeuft ? " dreht" : "")} onClick={props.onAbgleich} disabled={props.abgleichLaeuft} aria-label="Jetzt mit dem Kalender abgleichen">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
            <path d="M21 3v5h-5" />
          </svg>
        </button>
        <button className="zahnrad" onClick={props.onEinstellungen} aria-label="Einstellungen">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </button>
      </div>
    </header>
  );
}
