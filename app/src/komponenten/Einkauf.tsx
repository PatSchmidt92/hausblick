// Einkaufsliste – Lernpfad Stufe 1.4, plus knappe Vorräte aus Stufe 1.5.
import React from "react";
import type { Eintrag, Vorrat } from "../typen";
import { Dialog } from "./Dialog";

type Props = {
  liste: Eintrag[];
  knapp: Vorrat[];
  hinzufuegen: (name: string) => void;
  umschalten: (e: Eintrag) => void;
  erledigteEntfernen: () => void;
  umbenennen: (e: Eintrag, name: string) => void;
  loeschen: (e: Eintrag) => void;
  onVorraete?: () => void; // nur auf dem großen Bildschirm, am Handy gibt es einen eigenen Reiter
};

export function Einkauf(props: Props) {
  const [text, setText] = React.useState("");
  const [bearbeiten, setBearbeiten] = React.useState<Eintrag | null>(null);
  // Knappe Vorräte, die nicht schon von Hand auf der Liste stehen
  const ausVorrat = props.knapp.filter((v) => !props.liste.some((e) => e.name.toLowerCase() === v.name.toLowerCase()));
  const offen = props.liste.filter((e) => !e.erledigt).length + ausVorrat.length;

  function absenden(e: React.FormEvent) {
    e.preventDefault();
    props.hinzufuegen(text);
    setText("");
  }

  return (
    <section className="karte einkauf" aria-label="Einkaufsliste">
      <div className="kachel-kopf">
        <h2 className="kachel-titel">Einkaufsliste</h2>
        <span className="kopf-rechts">
          <span className="leise">{offen} offen</span>
          {props.onVorraete && <button className="knopf rand klein" onClick={props.onVorraete}>Vorräte</button>}
        </span>
      </div>

      <form className="eingabe-zeile" onSubmit={absenden}>
        <input placeholder="Was fehlt?" value={text} onChange={(e) => setText(e.target.value)} aria-label="Neuer Eintrag" />
        <button className="knopf haupt" type="submit">Hinzufügen</button>
      </form>

      <div className="eintraege">
        {props.liste.map((e) => (
          <div key={e.id} className={"eintrag" + (e.erledigt ? " erledigt" : "")}>
            <label className="eintrag eintrag-text">
              <input type="checkbox" checked={e.erledigt} onChange={() => props.umschalten(e)} />
              <span>{e.name}</span>
            </label>
            <button type="button" className="knopf-mini" onClick={() => setBearbeiten(e)} aria-label={e.name + " bearbeiten"}>✎</button>
          </div>
        ))}
        {ausVorrat.map((v) => (
          <div key={v.id} className="eintrag">
            <span className="vorrat-punkt" aria-hidden="true" />
            <span>{v.name}</span>
            <span className="aus-vorrat">aus Vorrat</span>
          </div>
        ))}
        {props.liste.length === 0 && ausVorrat.length === 0 && <p className="leise">Alles da!</p>}
      </div>

      {props.liste.some((e) => e.erledigt) && (
        <button className="knopf leise klein" onClick={props.erledigteEntfernen}>Erledigte entfernen</button>
      )}
      {bearbeiten && (
        <EintragDialog eintrag={bearbeiten} onSchliessen={() => setBearbeiten(null)}
          onSpeichern={(name) => props.umbenennen(bearbeiten, name)} onLoeschen={() => props.loeschen(bearbeiten)} />
      )}
    </section>
  );
}

function EintragDialog(props: { eintrag: Eintrag; onSpeichern: (name: string) => void; onLoeschen: () => void; onSchliessen: () => void }) {
  const [name, setName] = React.useState(props.eintrag.name);
  function speichern(e: React.FormEvent) {
    e.preventDefault();
    props.onSpeichern(name);
    props.onSchliessen();
  }
  return (
    <Dialog titel="Eintrag bearbeiten" onSchliessen={props.onSchliessen}>
      <form className="formular" onSubmit={speichern}>
        <label className="feld">Name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div className="dialog-fuss">
          <button type="button" className="knopf leise" onClick={() => { props.onLoeschen(); props.onSchliessen(); }}>Löschen</button>
          <span className="spacer" />
          <button type="button" className="knopf leise" onClick={props.onSchliessen}>Abbrechen</button>
          <button type="submit" className="knopf haupt">Speichern</button>
        </div>
      </form>
    </Dialog>
  );
}
