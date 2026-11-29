// Pinnwand: kurze Zettel für alle, z. B. „Paket kommt“ oder „Bin beim Sport“.
import React from "react";
import type { Person, Zettel } from "../typen";
import { usePersonen } from "../daten/personen";
import { isoDatum, plusTage } from "../logik/termine";

const DAUER = [
  ["heute", "Heute"],
  ["morgen", "Bis morgen"],
  ["woche", "1 Woche"],
  ["immer", "Bis ich's abhänge"],
] as const;
type Dauer = (typeof DAUER)[number][0];

function bisDatum(d: Dauer): string | null {
  const heute = isoDatum(new Date());
  return d === "heute" ? heute : d === "morgen" ? plusTage(heute, 1) : d === "woche" ? plusTage(heute, 7) : null;
}

export function Pinnwand(props: { liste: Zettel[]; anheften: (text: string, person: Person, bis: string | null) => void; abhaengen: (z: Zettel) => void; kompakt?: boolean }) {
  const personen = usePersonen();
  const [text, setText] = React.useState("");
  const [person, setPerson] = React.useState<Person>("familie");
  const [dauer, setDauer] = React.useState<Dauer>("morgen");
  const [schreiben, setSchreiben] = React.useState(false);
  const [gewaehlt, setGewaehlt] = React.useState<string | null>(null);
  const heute = isoDatum(new Date());

  function absenden(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    props.anheften(text, person, bisDatum(dauer));
    setText("");
    setSchreiben(false);
  }

  return (
    <section className="karte pinnwand">
      <div className="kachel-kopf">
        <h2 className="kachel-titel">Pinnwand</h2>
        {!schreiben && <button className="knopf klein" onClick={() => setSchreiben(true)}>+ Zettel</button>}
      </div>

      {schreiben && (
        <form className="zettel-form" onSubmit={absenden}>
          <input autoFocus value={text} maxLength={120} placeholder="Was sollen alle wissen?" onChange={(e) => setText(e.target.value)} aria-label="Text für den Zettel" />
          <div className="filter">
            {personen.map((p) => (
              <button type="button" key={p.key} className={"filter-chip" + (person === p.key ? " an" : "")} aria-pressed={person === p.key} onClick={() => setPerson(p.key)}>
                <span className={"punkt p-" + p.key} />{p.name}
              </button>
            ))}
          </div>
          <div className="filter">
            {DAUER.map(([k, name]) => (
              <button type="button" key={k} className={"filter-chip" + (dauer === k ? " an" : "")} aria-pressed={dauer === k} onClick={() => setDauer(k)}>{name}</button>
            ))}
          </div>
          <div className="dialog-fuss">
            <button type="button" className="knopf leise" onClick={() => { setSchreiben(false); setText(""); }}>Abbrechen</button>
            <button type="submit" className="knopf haupt" disabled={!text.trim()}>Anheften</button>
          </div>
        </form>
      )}

      {props.liste.length === 0 && !schreiben && <p className="leise">Gerade hängt nichts an der Pinnwand.</p>}
      <div className="zettel-liste">
        {(props.kompakt ? props.liste.slice(0, 4) : props.liste).map((z, i) => (
          <div key={z.id} className={"zettel p-" + z.person} style={{ rotate: `${[-1.2, 0.8, -0.5, 1.1][i % 4]}deg` }}>
            <button className="zettel-text" onClick={() => setGewaehlt(gewaehlt === z.id ? null : z.id)}>
              {z.text}
              <small>{personen.find((p) => p.key === z.person)?.name}{z.bis === heute ? " · nur heute" : ""}</small>
            </button>
            {gewaehlt === z.id && <button className="knopf klein warn" onClick={() => { props.abhaengen(z); setGewaehlt(null); }}>Abhängen</button>}
          </div>
        ))}
      </div>
      {props.kompakt && props.liste.length > 4 && <p className="leise">+ {props.liste.length - 4} weitere</p>}
    </section>
  );
}
