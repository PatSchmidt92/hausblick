// Darts-WM: schmales Band über der Woche (nur während des Turniers)
// und ein Fenster mit Spieltagen und Runden.
import React from "react";
import type { DartsSpiel, DartsSpieler, SportTurnier } from "../typen";
import { RUNDEN, fertig, naechsterTag, sessionsAm, uhrzeit } from "../logik/darts";
import { Flagge } from "./Flagge";
import { isoDatum, plusTage } from "../logik/termine";

const nachname = (s: DartsSpieler) => (s.offen ? s.name : s.name.split(" ").slice(-1)[0]);
const anwurf = (s: DartsSpiel) => s.uhrzeit ?? uhrzeit(s.beginn);
const tagText = (iso: string, jetzt: Date) => {
  const heute = isoDatum(jetzt);
  if (iso === heute) return "Heute";
  if (iso === plusTage(heute, 1)) return "Morgen";
  if (iso === plusTage(heute, -1)) return "Gestern";
  return new Date(iso + "T12:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" });
};

export function DartsScheibe(props: { groesse?: number }) {
  const g = props.groesse ?? 28;
  return (
    <svg width={g} height={g} viewBox="0 0 32 32" aria-hidden="true" className="darts-scheibe">
      <circle cx="16" cy="16" r="15" fill="#2b2b2b" />
      <circle cx="16" cy="16" r="12" fill="#e9dcc0" />
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} d={`M16 16 L${16 + 12 * Math.cos((i * 36 - 9) * Math.PI / 180)} ${16 + 12 * Math.sin((i * 36 - 9) * Math.PI / 180)} A12 12 0 0 1 ${16 + 12 * Math.cos((i * 36 + 9) * Math.PI / 180)} ${16 + 12 * Math.sin((i * 36 + 9) * Math.PI / 180)} Z`} fill="#2b2b2b" />
      ))}
      <circle cx="16" cy="16" r="12" fill="none" stroke="#c8453b" strokeWidth="1.6" strokeDasharray="3.77 3.77" />
      <circle cx="16" cy="16" r="7.5" fill="none" stroke="#2f7a3a" strokeWidth="1.4" strokeDasharray="2.36 2.36" />
      <circle cx="16" cy="16" r="2.6" fill="#2f7a3a" />
      <circle cx="16" cy="16" r="1.2" fill="#c8453b" />
    </svg>
  );
}

export function DartsBand(props: { turnier: SportTurnier; jetzt: Date; onOeffnen: () => void }) {
  const { turnier, jetzt } = props;
  const live = turnier.spiele.filter((s) => s.live);
  const heute = sessionsAm(turnier, isoDatum(jetzt));
  const offenHeute = heute.flatMap((s) => s.spiele).filter((s) => !fertig(s) && !s.live);
  const tag = naechsterTag(turnier, jetzt);

  let inhalt: React.ReactNode;
  if (live.length) {
    inhalt = live.slice(0, 2).map((s) => (
      <span key={s.id} className="darts-live"><i className="live-punkt" />{nachname(s.a)} <b>{s.saetzeA ?? 0}:{s.saetzeB ?? 0}</b> {nachname(s.b)}</span>
    ));
  } else if (offenHeute.length) {
    const naechste = offenHeute[0];
    const danach = offenHeute.slice(1, 3);
    inhalt = <span><b>{anwurf(naechste)}:</b> {nachname(naechste.a)} – {nachname(naechste.b)}{danach.map((s) => <span key={s.id} className="darts-danach"> · {anwurf(s)} {nachname(s.a)} – {nachname(s.b)}</span>)}</span>;
  } else if (heute.length) {
    const letzte = heute[heute.length - 1].spiele.filter(fertig).slice(-1)[0];
    inhalt = <span><b>Heute fertig.</b>{letzte && <> Zuletzt: {nachname(letzte.a)} {letzte.saetzeA}:{letzte.saetzeB} {nachname(letzte.b)}</>}</span>;
  } else if (tag) {
    const erstes = turnier.spiele.filter((s) => isoDatum(new Date(s.beginn)) === tag).sort((a, b) => a.beginn.localeCompare(b.beginn))[0];
    inhalt = tagText(tag, jetzt) === "Morgen"
      ? <span><b>Morgen {anwurf(erstes)}:</b> {nachname(erstes.a)} – {nachname(erstes.b)}</span>
      : <span><b>Spielpause.</b> Weiter am {tagText(tag, jetzt)}, {anwurf(erstes)} Uhr</span>;
  } else {
    const finale = turnier.spiele.find((s) => s.runde === 7 && fertig(s));
    if (!finale) return null;
    const sieger = (finale.saetzeA ?? 0) > (finale.saetzeB ?? 0) ? finale.a : finale.b;
    inhalt = <span><b>Weltmeister:</b> <Flagge land={sieger.land} /> {sieger.name} 🏆</span>;
  }

  return (
    <button className={"darts-band" + (live.length ? " live" : "")} onClick={props.onOeffnen}>
      <DartsScheibe />
      <b className="darts-band-titel">{turnier.titel}</b>
      <span className="darts-band-text">{inhalt}</span>
      <span aria-hidden="true">›</span>
    </button>
  );
}

function Spieler(props: { s: DartsSpieler; gewonnen: boolean; verloren: boolean; rechts?: boolean }) {
  const { s } = props;
  return (
    <span className={"darts-spieler" + (props.rechts ? " rechts" : "") + (props.gewonnen ? " sieger" : "") + (props.verloren ? " raus" : "") + (s.land === "DE" ? " deutsch" : "") + (s.offen ? " offen" : "")}>
      <Flagge land={s.land} />
      <span className="name">{s.offen && s.name !== "offen" ? "Sieger " + s.name : s.name}{s.setzung && <small> ({s.setzung})</small>}</span>
    </span>
  );
}

function SpielZeile(props: { s: DartsSpiel; mitTag?: boolean }) {
  const { s } = props;
  const ende = fertig(s);
  const aGew = ende && (s.saetzeA ?? 0) > (s.saetzeB ?? 0);
  const bGew = ende && !aGew;
  const begonnen = s.live || ende || s.saetzeA != null;
  return (
    <div className={"darts-spiel" + (s.live ? " live" : "")}>
      <Spieler s={s.a} gewonnen={aGew} verloren={bGew} />
      <span className="darts-stand">
        {props.mitTag && !begonnen && <small className="darts-tag">{new Date(s.beginn).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" })}</small>}
        {begonnen ? <span>{s.saetzeA ?? 0}<i>:</i>{s.saetzeB ?? 0}</span> : <small>{anwurf(s)}</small>}
        {s.live && <em><i className="live-punkt" />live</em>}
      </span>
      <Spieler s={s.b} gewonnen={bGew} verloren={aGew} rechts />
    </div>
  );
}

export function DartsFenster(props: { turnier: SportTurnier; jetzt: Date; demo?: boolean }) {
  const { turnier, jetzt } = props;
  const [ansicht, setAnsicht] = React.useState<"tage" | "runden">("tage");
  const spieltage = React.useMemo(() => [...new Set(turnier.spiele.map((s) => isoDatum(new Date(s.beginn))))].sort(), [turnier]);
  const startTag = naechsterTag(turnier, jetzt) ?? spieltage[spieltage.length - 1] ?? isoDatum(jetzt);
  const [tag, setTag] = React.useState(spieltage.includes(isoDatum(jetzt)) ? isoDatum(jetzt) : startTag);
  const runden = [...new Set(turnier.spiele.map((s) => s.runde))].sort();
  const aktuelleRunde = Math.max(1, ...turnier.spiele.filter((s) => s.live || fertig(s)).map((s) => s.runde));
  const [runde, setRunde] = React.useState(aktuelleRunde);
  const i = spieltage.indexOf(tag);

  return (
    <div className="darts-fenster">
      <div className="darts-tabs">
        <button className={ansicht === "tage" ? "an" : ""} onClick={() => setAnsicht("tage")}>Spieltage</button>
        <button className={ansicht === "runden" ? "an" : ""} onClick={() => setAnsicht("runden")}>Runden</button>
      </div>

      {ansicht === "tage" ? (
        <>
          <div className="darts-tagwahl">
            <button className="knopf klein" disabled={i <= 0} onClick={() => setTag(spieltage[i - 1])} aria-label="Spieltag davor">‹</button>
            <b>{tagText(tag, jetzt)}{tagText(tag, jetzt).length < 8 && <small> · {new Date(tag + "T12:00:00").toLocaleDateString("de-DE", { day: "numeric", month: "long" })}</small>}</b>
            <button className="knopf klein" disabled={i < 0 || i >= spieltage.length - 1} onClick={() => setTag(spieltage[i + 1])} aria-label="Spieltag danach">›</button>
          </div>
          {sessionsAm(turnier, tag).map((sess) => (
            <section key={sess.beginn} className="darts-session">
              <h3>{new Date(sess.beginn).getHours() < 17 ? "Nachmittag" : "Abend"} · {uhrzeit(sess.beginn)} Uhr
                <small> · {[...new Set(sess.spiele.map((s) => RUNDEN[s.runde].name))].join(", ")}</small></h3>
              {sess.spiele.map((s) => <SpielZeile key={s.id} s={s} />)}
            </section>
          ))}
          {!sessionsAm(turnier, tag).length && <p className="leise">An diesem Tag wird nicht gespielt.</p>}
        </>
      ) : (
        <>
          <div className="darts-tabs darts-runden">
            {Object.entries(RUNDEN).map(([nr, r]) => (
              <button key={nr} className={runde === Number(nr) ? "an" : ""} disabled={!runden.includes(Number(nr))} onClick={() => setRunde(Number(nr))}>{r.kurz}</button>
            ))}
          </div>
          <h3 className="darts-runde-titel">{RUNDEN[runde].name} <small className="leise">· Best of {RUNDEN[runde].bestOf} Sätze</small></h3>
          <section className="darts-session">
            {turnier.spiele.filter((s) => s.runde === runde).sort((a, b) => a.beginn.localeCompare(b.beginn))
              .map((s) => <SpielZeile key={s.id} s={s} mitTag />)}
          </section>
        </>
      )}
      <p className="leise darts-fuss">
        {props.demo ? "Beispieldaten" : "Quelle: darts1.de · Stand " + new Date(turnier.aktualisiert).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) + " Uhr"}
        {" · "}Zeiten in deutscher Zeit
      </p>
    </div>
  );
}
