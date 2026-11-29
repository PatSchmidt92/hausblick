// Öltank-Buch: Füllstand in cm eintragen → Liter, Verbrauch, wann nachbestellen.
import React from "react";
import type { Ablesung, Tank } from "../typen";
import { auswerten, grundlastSchaetzen, type Wetterdaten } from "../logik/oel";
import { isoDatum } from "../logik/termine";

const zahl = (n: number, stellen = 0) => n.toLocaleString("de-DE", { maximumFractionDigits: stellen, minimumFractionDigits: stellen });
const datumText = (iso: string, lang = false) =>
  new Date(iso + "T12:00:00").toLocaleDateString("de-DE", lang ? { day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short" });
const monatText = (m: string) => new Date(m + "-15T12:00:00").toLocaleDateString("de-DE", { month: "short" });

export function Oeltank(props: {
  liste: Ablesung[]; tank: Tank; wetter?: Wetterdaten;
  eintragen: (datum: string, cm: number) => void; loeschen: (a: Ablesung) => void;
  tankSpeichern: (t: Tank) => Promise<string | null>;
}) {
  const a = auswerten(props.liste, props.tank, props.wetter);
  const [cm, setCm] = React.useState<number>(a.aktuell?.cm ?? 0);
  const [datum, setDatum] = React.useState(isoDatum(new Date()));
  const [neu, setNeu] = React.useState(false);
  const [einstellen, setEinstellen] = React.useState(false);
  const [wegId, setWegId] = React.useState<string | null>(null);
  const fuellung = a.aktuell ? a.aktuell.liter / props.tank.liter : 0;
  const reserveAnteil = props.tank.reserve / props.tank.liter;
  const knapp = a.tageBisReserve != null && a.tageBisReserve < 45;
  const maxMonat = Math.max(1, ...a.monate.map((m) => m.liter));

  function speichern(e: React.FormEvent) {
    e.preventDefault();
    if (!(cm >= 0 && cm <= props.tank.cm)) return;
    props.eintragen(datum, cm);
    setNeu(false);
  }

  return (
    <div className="oel">
      <div className="oel-tankzeile">
        <span className="leise">Tank: {zahl(props.tank.liter)} l bei {zahl(props.tank.cm)} cm · {props.tank.form === "zylinder" ? "liegender Zylinder" : "eckig"} · nachbestellen ab {zahl(props.tank.reserve)} l</span>
        <button className="knopf klein" onClick={() => setEinstellen(!einstellen)}>✎ Tank einstellen</button>
      </div>
      {einstellen && <TankEinstellungen tank={props.tank} speichern={async (t) => { const f = await props.tankSpeichern(t); if (!f) setEinstellen(false); return f; }} />}
      <div className="oel-oben">
        <div className="oel-tank" aria-hidden="true">
          <div className={"oel-fuellung" + (knapp ? " knapp" : "")} style={{ height: `${fuellung * 100}%` }} />
          <div className="oel-reserve" style={{ bottom: `${reserveAnteil * 100}%` }} />
        </div>
        <div className="oel-zahlen">
          {a.aktuell ? (
            <>
              <b className="oel-liter">≈ {zahl(Math.round(a.aktuell.liter / 10) * 10)} l</b>
              <span className="leise">{zahl(a.aktuell.cm)} cm am {datumText(a.aktuell.datum)} · {zahl(fuellung * 100)} % voll</span>
              {a.reichtBis ? (
                <span className={"oel-prognose" + (knapp ? " knapp" : "")}>
                  {a.tageBisReserve === 0 ? "Reserve erreicht – bitte nachbestellen" : <>Reicht bis ca. <b>{datumText(a.reichtBis, true)}</b> <small>(noch ~{a.tageBisReserve} Tage bis zur Reserve)</small></>}
                </span>
              ) : (
                <span className="leise">Für eine Prognose brauche ich mindestens zwei Ablesungen ohne Tanken dazwischen.</span>
              )}
              {a.modell === "wetter" && a.naechste30 != null && (
                <span className="leise">Nächste 30 Tage voraussichtlich ~{zahl(Math.round(a.naechste30 / 10) * 10)} l (nach Wettervorhersage und 10-Jahres-Mittel)</span>
              )}
              {a.proTag != null && <span className="leise">Verbrauch zuletzt: ~{zahl(a.proTag, 1)} l/Tag · ~{zahl(a.proTag * 30.4)} l/Monat</span>}
              {a.modell === "wetter" && a.proGradtag != null && (
                <span className="leise oel-kennwert">
                  Euer Haus braucht ~{zahl(a.proGradtag, 2)} l je Gradtag + ~{zahl(a.grundlast ?? 0, 1)} l/Tag Grundlast
                  {a.grundlastQuelle === "geschaetzt" && ` (geschätzt: ${props.tank.personen} Personen, ${props.tank.zirkulation} h Zirkulation)`}
                  {a.grundlastQuelle === "ablesungen" && " (aus euren Ablesungen)"}
                  {a.grundlastQuelle === "eingetragen" && " (selbst eingetragen)"}
                </span>
              )}
              {a.modell === "einfach" && <span className="leise oel-kennwert">Prognose ohne Wetter – die Außentemperaturen kommen vom Hausserver.</span>}
            </>
          ) : (
            <span className="leise">Noch keine Ablesung. Trag den Füllstand in cm ein, wie er am Tank steht.</span>
          )}
          {!neu && <button className="knopf haupt" onClick={() => { setNeu(true); setCm(a.aktuell?.cm ?? 0); setDatum(isoDatum(new Date())); }}>+ Füllstand eintragen</button>}
        </div>
      </div>

      {neu && (
        <form className="oel-form karte" onSubmit={speichern}>
          <div className="oel-stepper">
            <button type="button" className="knopf rund" onClick={() => setCm(Math.max(0, cm - 1))} aria-label="1 cm weniger">−</button>
            <label className="feld oel-cm">
              <span>Füllstand in cm</span>
              <input type="number" inputMode="decimal" min={0} max={props.tank.cm} step="0.5" value={cm} onChange={(e) => setCm(Number(e.target.value))} />
            </label>
            <button type="button" className="knopf rund" onClick={() => setCm(Math.min(props.tank.cm, cm + 1))} aria-label="1 cm mehr">+</button>
          </div>
          <label className="feld"><span>Abgelesen am</span><input type="date" value={datum} max={isoDatum(new Date())} onChange={(e) => setDatum(e.target.value)} /></label>
          <p className="leise">Das sind ≈ {zahl(Math.round(auswerten([{ id: "x", datum, cm }], props.tank).aktuell!.liter))} l. Ist der Wert höher als vorher, zählt das als getankt.</p>
          <div className="dialog-fuss">
            <button type="button" className="knopf leise" onClick={() => setNeu(false)}>Abbrechen</button>
            <button type="submit" className="knopf haupt">Speichern</button>
          </div>
        </form>
      )}

      {a.monate.length > 0 && (
        <div className="oel-monate">
          <h3>Verbrauch pro Monat</h3>
          <div className="oel-balken">
            {a.monate.map((m) => (
              <div key={m.monat} className="oel-balken-spalte">
                <small>{zahl(m.liter)} l</small>
                <div style={{ height: `${(m.liter / maxMonat) * 100}%` }} />
                <span>{monatText(m.monat)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {a.liste.length > 0 && (
        <div className="oel-liste">
          <h3>Ablesungen</h3>
          {a.liste.slice(0, 12).map((z) => (
            <div key={z.id} className="oel-zeile">
              <span>{datumText(z.datum)}</span>
              <b>{zahl(z.cm, z.cm % 1 ? 1 : 0)} cm</b>
              <span>≈ {zahl(Math.round(z.liter))} l</span>
              <span className={z.getankt ? "oel-getankt" : "leise"}>{z.getankt ? `⛽ +${zahl(Math.round(z.diff!))} l` : z.diff != null ? `${zahl(Math.round(z.diff))} l` : ""}</span>
              {wegId === z.id
                ? <button className="knopf klein warn" onClick={() => { props.loeschen(z); setWegId(null); }}>Löschen</button>
                : <button className="knopf klein leise" onClick={() => setWegId(z.id)} aria-label="Ablesung löschen">✕</button>}
            </div>
          ))}
        </div>
      )}

    </div>
  );
}

function TankEinstellungen(props: { tank: Tank; speichern: (t: Tank) => Promise<string | null> }) {
  const [t, setT] = React.useState(props.tank);
  const [meldung, setMeldung] = React.useState("");
  return (
    <form className="karte oel-form" onSubmit={async (e) => { e.preventDefault(); const f = await props.speichern(t); setMeldung(f ? "Nicht gespeichert: " + f : "Gespeichert ✓"); }}>
      <div className="felder-gruppe">
        <label className="feld"><span>Inhalt voll (Liter)</span><input type="number" min={100} value={t.liter} onChange={(e) => setT({ ...t, liter: Number(e.target.value) })} /></label>
        <label className="feld"><span>Höhe voll (cm)</span><input type="number" min={10} value={t.cm} onChange={(e) => setT({ ...t, cm: Number(e.target.value) })} /></label>
        <label className="feld"><span>Nachbestellen ab (Liter)</span><input type="number" min={0} value={t.reserve} onChange={(e) => setT({ ...t, reserve: Number(e.target.value) })} /></label>
        <label className="feld"><span>Personen im Haushalt (Warmwasser)</span><input type="number" min={1} max={12} value={t.personen} onChange={(e) => setT({ ...t, personen: Number(e.target.value) })} /></label>
        <label className="feld"><span>Zirkulationspumpe (Stunden/Tag)</span><input type="number" min={0} max={24} step="0.5" value={t.zirkulation} onChange={(e) => setT({ ...t, zirkulation: Number(e.target.value) })} /></label>
        <label className="feld"><span>Grundlast selbst festlegen (l/Tag, leer = automatisch)</span>
          <input type="number" min={0} step="0.1" value={t.grundlast ?? ""} placeholder={`automatisch, geschätzt ~${zahl(grundlastSchaetzen(t.personen, t.zirkulation), 1)}`}
            onChange={(e) => setT({ ...t, grundlast: e.target.value === "" ? null : Number(e.target.value) })} />
        </label>
        <label className="feld"><span>Tankform</span>
          <select value={t.form} onChange={(e) => setT({ ...t, form: e.target.value as Tank["form"] })}>
            <option value="rechteck">Eckig (Batterie-/Kunststofftank)</option>
            <option value="zylinder">Liegender Zylinder (Stahltank)</option>
          </select>
        </label>
      </div>
      <p className="leise">Bei eckigen Tanks ist halbe Höhe = halbe Menge. Beim liegenden Zylinder rechnet die App die Rundung mit ein.
        Die Grundlast (Warmwasser, Speicher, Zirkulation) schätzt die App aus Personen und Pumpenlaufzeit, bis eure Ablesungen sie zuverlässig zeigen.</p>
      <div className="dialog-fuss">
        {meldung && <span className="leise">{meldung}</span>}
        <button type="submit" className="knopf haupt">Speichern</button>
      </div>
    </form>
  );
}
