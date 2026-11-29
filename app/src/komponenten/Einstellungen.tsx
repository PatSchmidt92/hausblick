// Einstellungen: Überschrift, Ort, Namen der Personen, Abmelden.
import React from "react";
import { Dialog } from "./Dialog";
import { supabase } from "../daten/supabase";
import { usePersonen } from "../daten/personen";
import type { Person } from "../typen";
import type { Allgemein } from "../hooks/daten";

export function Einstellungen(props: { titel: string; ort: string; onSpeichern: (neu: Allgemein) => Promise<string | null>; onSchliessen: () => void }) {
  const personen = usePersonen();
  const [namen, setNamen] = React.useState<Record<Person, string>>(
    Object.fromEntries(personen.map((p) => [p.key, p.name])) as Record<Person, string>,
  );
  const [titel, setTitel] = React.useState(props.titel);
  const [ort, setOrt] = React.useState(props.ort);
  const [gespeichert, setGespeichert] = React.useState(false);
  const geaendert = () => { setGespeichert(false); setFehler(""); };
  const [fehler, setFehler] = React.useState("");

  async function speichern(e: React.FormEvent) {
    e.preventDefault();
    const problem = await props.onSpeichern({ personen: namen, titel: titel.trim() || "Unsere Familie", ort: ort.trim() });
    setFehler(problem ? "Nicht gespeichert: " + problem : "");
    setGespeichert(!problem);
  }

  return (
    <Dialog titel="Einstellungen" onSchliessen={props.onSchliessen}>
      <form className="einst-abschnitt" onSubmit={speichern}>
        <h3>Allgemein</h3>
        <div className="felder-gruppe">
          <label className="feld">
            <span>Überschrift oben links</span>
            <input value={titel} maxLength={40} placeholder="z. B. Familie Muster" onChange={(e) => { setTitel(e.target.value); geaendert(); }} />
          </label>
          <label className="feld">
            <span>Ort (für „Wetter in …“)</span>
            <input value={ort} maxLength={40} placeholder="z. B. Musterhausen" onChange={(e) => { setOrt(e.target.value); geaendert(); }} />
          </label>
        </div>
        <h3>Namen</h3>
        <p className="leise">So heißen die Personen in der Woche, beim Filtern und beim Eintragen. Welcher Infomaniak-Kalender zu wem gehört, steht in der Einstellungsdatei des Hausservers.</p>
        <div className="namen-liste">
          {personen.map((p) => (
            <label key={p.key} className="namen-zeile">
              <span className={"punkt p-" + p.key} aria-hidden="true" />
              <input value={namen[p.key]} aria-label={"Name für " + p.name} maxLength={20}
                onChange={(e) => { setNamen({ ...namen, [p.key]: e.target.value }); geaendert(); }} />
            </label>
          ))}
        </div>
        <div className="dialog-fuss">
          {fehler && <span className="fehler">{fehler}</span>}
          {gespeichert && <span className="leise">Gespeichert ✓</span>}
          <button type="submit" className="knopf haupt">Speichern</button>
        </div>
      </form>

      {supabase && (
        <div className="einst-abschnitt">
          <h3>Konto</h3>
          <p className="leise">Abmelden, z. B. wenn dieses Gerät nicht mehr genutzt wird.</p>
          <div className="dialog-fuss">
            <button className="knopf" onClick={() => supabase!.auth.signOut()}>Abmelden</button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
