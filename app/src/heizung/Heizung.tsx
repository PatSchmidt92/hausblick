// Die Heizlog-Oberfläche als React-Komponente – gleiche Bereiche, gleiche Befehle,
// gleiche Schnittstelle wie http://hausblick.local:8765, nur im Hausblick-Look.
import React from "react";
import { holeStatus, sendeBefehl, type Befehl, type Status } from "./api";
import { kurz, raumTemperatur, uhr } from "./helfer";
import { Raeume } from "./Raeume";
import { Kalender, WegDialog, hausAbwesend } from "./Kalender";
import { Verlauf } from "./Verlauf";
import { Einstellungen, Protokoll } from "./Einstellungen";

export type BefehlFn = (b: Befehl, meldung?: string) => Promise<boolean>;

const TABS = [
  ["raeume", "Räume"],
  ["kalender", "Kalender"],
  ["verlauf", "Verlauf"],
  ["protokoll", "Protokoll"],
  ["einst", "Einstellungen"],
] as const;
type Tab = (typeof TABS)[number][0];

export function Heizung() {
  const [st, setSt] = React.useState<Status | null>(null);
  const [nichtErreichbar, setNichtErreichbar] = React.useState(false);
  const [tab, setTab] = React.useState<Tab>("raeume");
  const [toastText, setToastText] = React.useState<string | null>(null);
  const [weg, setWeg] = React.useState(false);
  const pause = React.useRef(false);
  const toastTimer = React.useRef<number>(0);

  const toast = React.useCallback((t: string) => {
    setToastText(t);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastText(null), 3200);
  }, []);

  const laden = React.useCallback(async () => {
    try {
      setSt(await holeStatus());
      setNichtErreichbar(false);
    } catch {
      setNichtErreichbar(true);
    }
  }, []);

  const befehl: BefehlFn = React.useCallback(async (b, meldung) => {
    try {
      const r = await sendeBefehl(b);
      if (r.fehler) {
        toast(r.fehler);
        return false;
      }
      if (meldung) toast(meldung);
    } catch {
      toast("Keine Verbindung zu Heizlog");
      return false;
    }
    await laden();
    return true;
  }, [laden, toast]);

  // Wie in Heizlog: alle 4 Sekunden neu laden, außer während ein Dialog offen ist
  React.useEffect(() => {
    laden();
    const id = setInterval(() => { if (!pause.current) laden(); }, 4000);
    return () => clearInterval(id);
  }, [laden]);

  const setPause = React.useCallback((p: boolean) => { pause.current = p; }, []);
  React.useEffect(() => setPause(weg), [weg, setPause]);

  if (!st)
    return <div className="leer">{nichtErreichbar ? "Heizlog nicht erreichbar" : "Lade Heizlog …"}</div>;

  const abwesend = hausAbwesend(st);
  const punkt = nichtErreichbar || st.fehler ? "err" : st.verbunden ? "an" : "";
  const zustand = nichtErreichbar ? "nicht erreichbar" : st.fehler ? "Fehler" : st.verbunden ? (st.steuerung ? "verbunden · Steuerung an" : "verbunden · nur Anzeige") : "verbinde …";
  const info: string[] = [];
  if (st.letzte) info.push("Stand " + uhr(new Date(st.letzte)));
  if (st.pause_bis) info.push(`Pause bis ${st.pause_bis}`);
  else if (st.naechste_in != null) info.push(`nächste Messung in ${Math.floor(st.naechste_in / 60)}:${String(st.naechste_in % 60).padStart(2, "0")}`);
  info.push(`${st.messungen.toLocaleString("de-DE")} Messungen`);
  info.push(`${st.anfragen_stunde} Cloud-Anfragen/h`);

  const p = { st, befehl, toast, setPause };

  return (
    <div className="heizung">
      <div className="hl-kopf">
        <span className="hl-pill"><span className={"hl-dot " + punkt} />{zustand}</span>
        <span className="spacer" />
        <button className={"knopf" + (abwesend ? " warm" : "")} onClick={() =>
          abwesend ? befehl({ typ: "kalender_beenden", id: abwesend.id }, "Willkommen zurück – Heizung läuft wieder nach Plan") : setWeg(true)}>
          {abwesend ? "🏠 Wir sind zurück" : "🚪 Wir gehen weg"}
        </button>
        <button className="knopf leise" title="Werte sofort neu abfragen" onClick={async () => { await befehl({ typ: "lesen" }); setTimeout(laden, 3000); }}>↻ Aktualisieren</button>
        <label className="schalter" title="Hauptschalter: App greift in die Heizung ein">
          <input type="checkbox" checked={st.steuerung}
            onChange={(e) => befehl({ typ: "steuerung", an: e.target.checked }, e.target.checked ? "Steuerung an" : "Steuerung aus – Homematic regelt allein")} />
          <i /><span>Steuerung</span>
        </label>
      </div>

      <nav className="hl-nav">
        {TABS.map(([k, name]) => <button key={k} className={k === tab ? "an" : ""} onClick={() => setTab(k)}>{name}</button>)}
      </nav>

      {st.fehler && <div className="hl-banner err">⚠ {st.fehler}</div>}
      {st.urlaub && <div className="hl-banner weg">🧳 Homematic-Urlaubsmodus aktiv{st.urlaub.ende ? " bis " + st.urlaub.ende : ""}</div>}
      {abwesend && (
        <div className="hl-banner tags">🚪 Alle unterwegs bis {kurz(abwesend.bis)} – Räume heizen vorher wieder vor.
          <span className="spacer" />
          <button className="knopf klein" onClick={() => befehl({ typ: "kalender_beenden", id: abwesend.id }, "Willkommen zurück")}>Wir sind zurück</button>
        </div>
      )}
      <p className="hl-info">{info.join(" · ")}</p>

      {tab === "raeume" && <Raeume {...p} />}
      {tab === "kalender" && <Kalender {...p} />}
      {tab === "verlauf" && <Verlauf st={st} />}
      {tab === "protokoll" && <Protokoll st={st} />}
      {tab === "einst" && <Einstellungen {...p} />}

      {weg && <WegDialog {...p} zu={() => setWeg(false)} />}
      {toastText && <div className="hl-toast" role="status">{toastText}</div>}
    </div>
  );
}

// Kleine Kachel für die Startseite: Raumtemperaturen auf einen Blick
export function ZuhauseKachel(props: { onOeffnen: () => void; oel?: { liter: number; reichtBis: string | null; knapp: boolean } | null; onOel?: () => void }) {
  const [st, setSt] = React.useState<Status | null>(null);
  React.useEffect(() => {
    const holen = () => holeStatus().then(setSt).catch(() => setSt(null));
    holen();
    const id = setInterval(holen, 30000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="karte zuhause-kachel">
      <button className="kachel" onClick={props.onOeffnen} aria-label="Heizung öffnen">
        <span className="kachel-kopf"><span className="kachel-titel">Unser Zuhause</span><span aria-hidden="true">›</span></span>
        {st ? (
          <span className="raumwerte">
            {st.raeume.slice(0, 4).map((r) => {
              const t = raumTemperatur(r);
              return (
                <span key={r.id} className="raumwert">
                  <small>{r.name}{t.amVentil && " · am Heizkörper"}</small>
                  <b>{t.wert == null ? "–" : t.wert.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} °C</b>
                </span>
              );
            })}
          </span>
        ) : (
          <span className="leise">Heizlog nicht erreichbar</span>
        )}
      </button>
      {props.onOel && (
        <button className={"oel-zeile-kachel" + (props.oel?.knapp ? " knapp" : "")} onClick={props.onOel}>
          <span aria-hidden="true">🛢️</span>
          {props.oel
            ? <span>Öl: <b>≈ {(Math.round(props.oel.liter / 10) * 10).toLocaleString("de-DE")} l</b>{props.oel.reichtBis && <> · reicht bis ca. {new Date(props.oel.reichtBis + "T12:00:00").toLocaleDateString("de-DE", { month: "long", year: "numeric" })}</>}</span>
            : <span>Öltank: Füllstand eintragen</span>}
          <span aria-hidden="true">›</span>
        </button>
      )}
    </div>
  );
}
