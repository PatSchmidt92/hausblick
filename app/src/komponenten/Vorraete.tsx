// Vorräte mit Stückzahlen – Lernpfad Stufe 1.5. Mit „Verwalten“ lassen sie sich anlegen, ändern und löschen.
import React from "react";
import type { Vorrat } from "../typen";
import { ORTE } from "../logik/vorraete";
import { Dialog } from "./Dialog";

type Props = {
  liste: Vorrat[];
  aendern: (v: Vorrat, plus: number) => void;
  speichern: (v: Omit<Vorrat, "id"> & { id?: string }) => void;
  loeschen: (v: Vorrat) => void;
};

export function Vorraete(props: Props) {
  const [ort, setOrt] = React.useState<string | null>(null);
  const [verwalten, setVerwalten] = React.useState(false);
  const [dialog, setDialog] = React.useState<Vorrat | "neu" | null>(null);
  // Orte aus den Daten, damit auch selbst angelegte Orte als Filter auftauchen
  const orte = [...new Set([...ORTE, ...props.liste.map((v) => v.ort)])];
  const sichtbar = props.liste.filter((v) => ort === null || v.ort === ort);

  return (
    <div className="vorraete">
      <p className="leise">Unter dem Mindestbestand? Dann landet es automatisch auf der Einkaufsliste.</p>
      <div className="woche-fuss">
        <div className="filter">
          {[null, ...orte].map((o) => (
            <button key={o ?? "alle"} className={"filter-chip" + (ort === o ? " an" : "")} aria-pressed={ort === o} onClick={() => setOrt(o)}>{o ?? "Alle"}</button>
          ))}
        </div>
        <div className="kopf-rechts">
          {verwalten && <button className="knopf haupt" onClick={() => setDialog("neu")}>+ Neuer Vorrat</button>}
          <button className={"knopf" + (verwalten ? " aktiv" : " rand")} aria-pressed={verwalten} onClick={() => setVerwalten(!verwalten)}>
            {verwalten ? "Fertig" : "Verwalten"}
          </button>
        </div>
      </div>
      <div className="vorrat-raster">
        {sichtbar.map((v) => {
          const knapp = v.anzahl < v.mindestens;
          return (
            <div key={v.id} className={"vorrat" + (knapp ? " knapp" : "")}>
              <div className="vorrat-kopf"><b>{v.name}</b><small>{v.ort}</small></div>
              <div className="zaehler">
                <button className="knopf rund minus" onClick={() => props.aendern(v, -1)} aria-label={v.name + " eins weniger"}>−</button>
                <span className="anzahl"><b>{v.anzahl}</b><small>{v.einheit}</small></span>
                <button className="knopf rund plus" onClick={() => props.aendern(v, 1)} aria-label={v.name + " eins mehr"}>+</button>
              </div>
              <div className="vorrat-fuss">
                <small>mind. {v.mindestens}</small>
                {knapp && <span className="aus-vorrat">auf der Einkaufsliste</span>}
                {verwalten && <button className="knopf klein rand" onClick={() => setDialog(v)}>Bearbeiten</button>}
              </div>
            </div>
          );
        })}
      </div>
      {dialog && (
        <VorratDialog vorrat={dialog === "neu" ? null : dialog} orte={orte} vorschlagOrt={ort}
          onSpeichern={props.speichern} onLoeschen={props.loeschen} onSchliessen={() => setDialog(null)} />
      )}
    </div>
  );
}

function VorratDialog(props: {
  vorrat: Vorrat | null;
  orte: string[];
  vorschlagOrt: string | null;
  onSpeichern: Props["speichern"];
  onLoeschen: Props["loeschen"];
  onSchliessen: () => void;
}) {
  const v = props.vorrat;
  const [name, setName] = React.useState(v?.name ?? "");
  const [ort, setOrt] = React.useState(v?.ort ?? props.vorschlagOrt ?? "Schrank");
  const [einheit, setEinheit] = React.useState(v?.einheit ?? "Stück");
  const [anzahl, setAnzahl] = React.useState(String(v?.anzahl ?? 1));
  const [mindestens, setMindestens] = React.useState(String(v?.mindestens ?? 1));
  const [fehler, setFehler] = React.useState("");
  const [loeschenFragen, setLoeschenFragen] = React.useState(false);

  function speichern(e: React.FormEvent) {
    e.preventDefault();
    const a = Number(anzahl), m = Number(mindestens);
    if (name.trim() === "") return setFehler("Bitte einen Namen eingeben");
    if (!Number.isInteger(a) || a < 0 || !Number.isInteger(m) || m < 0) return setFehler("Anzahl und Mindestbestand: ganze Zahlen ab 0");
    props.onSpeichern({ id: v?.id, name: name.trim(), ort: ort.trim() || "Schrank", einheit: einheit.trim() || "Stück", anzahl: a, mindestens: m });
    props.onSchliessen();
  }

  return (
    <Dialog titel={v ? `${v.name} bearbeiten` : "Neuer Vorrat"} onSchliessen={props.onSchliessen}>
      <form className="formular" onSubmit={speichern}>
        <label className="feld">Name<input autoFocus={!v} value={name} placeholder="z. B. Nudeln" onChange={(e) => { setName(e.target.value); setFehler(""); }} /></label>
        <div className="felder">
          <label className="feld">Ort
            <input list="orte-liste" value={ort} onChange={(e) => setOrt(e.target.value)} />
            <datalist id="orte-liste">{props.orte.map((o) => <option key={o} value={o} />)}</datalist>
          </label>
          <label className="feld">Einheit<input value={einheit} placeholder="Packungen, Dosen …" onChange={(e) => setEinheit(e.target.value)} /></label>
          <label className="feld">Anzahl jetzt<input type="number" min="0" step="1" value={anzahl} onChange={(e) => setAnzahl(e.target.value)} /></label>
          <label className="feld">Mindestbestand<input type="number" min="0" step="1" value={mindestens} onChange={(e) => setMindestens(e.target.value)} /></label>
        </div>
        {fehler && <p className="fehler">{fehler}</p>}
        <div className="dialog-fuss">
          {v && (
            <button type="button" className={"knopf " + (loeschenFragen ? "warn" : "leise")}
              onClick={() => (loeschenFragen ? (props.onLoeschen(v), props.onSchliessen()) : setLoeschenFragen(true))}>
              {loeschenFragen ? "Wirklich löschen?" : "Löschen"}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="knopf leise" onClick={props.onSchliessen}>Abbrechen</button>
          <button type="submit" className="knopf haupt">Speichern</button>
        </div>
      </form>
    </Dialog>
  );
}
