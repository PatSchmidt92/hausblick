// Einstellungen: Überschrift, Ort, Namen, Müllkalender, Nachtmodus, Abmelden.
import React from "react";
import { Dialog } from "./Dialog";
import { supabase } from "../daten/supabase";
import { usePersonen } from "../daten/personen";
import type { Muelltermin, Nachtzeiten, Person } from "../typen";
import type { Allgemein } from "../hooks/daten";

export function Einstellungen(props: {
  titel: string; ort: string; onSpeichern: (neu: Allgemein) => Promise<string | null>; onSchliessen: () => void;
  muell: Muelltermin[]; onMuellImport: (text: string) => Promise<{ ok: boolean; meldung: string }>;
  nacht: Nachtzeiten; onNachtSpeichern: (z: Nachtzeiten) => Promise<string | null>; onNachtTesten: () => void;
}) {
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

      <MuellImport liste={props.muell} importieren={props.onMuellImport} />
      <NachtEinstellungen zeiten={props.nacht} speichern={props.onNachtSpeichern} testen={() => { props.onNachtTesten(); props.onSchliessen(); }} />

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

function MuellImport(props: { liste: Muelltermin[]; importieren: (text: string) => Promise<{ ok: boolean; meldung: string }> }) {
  const [meldung, setMeldung] = React.useState<{ ok: boolean; meldung: string } | null>(null);
  const letzter = props.liste[props.liste.length - 1]?.datum;
  async function gewaehlt(e: React.ChangeEvent<HTMLInputElement>) {
    const datei = e.target.files?.[0];
    if (!datei) return;
    setMeldung({ ok: true, meldung: "Lese Datei …" });
    setMeldung(await props.importieren(await datei.text()));
    e.target.value = "";
  }
  return (
    <div className="einst-abschnitt">
      <h3>Müllkalender</h3>
      <p className="leise">
        Kalenderdatei (.ics) vom Landkreis hier laden – eine neue Datei ersetzt alle bisherigen Abfuhrtermine.
        {letzter ? ` Gespeichert sind ${props.liste.length} Termine bis ${letzter.split("-").reverse().join(".")}.` : " Noch keine Termine gespeichert."}
      </p>
      <div className="dialog-fuss">
        {meldung && <span className={meldung.ok ? "leise" : "fehler"}>{meldung.meldung}</span>}
        <label className="knopf">📅 Datei wählen<input type="file" accept=".ics,text/calendar" hidden onChange={gewaehlt} /></label>
      </div>
    </div>
  );
}

function NachtEinstellungen(props: { zeiten: Nachtzeiten; speichern: (z: Nachtzeiten) => Promise<string | null>; testen: () => void }) {
  const [z, setZ] = React.useState(props.zeiten);
  const [meldung, setMeldung] = React.useState("");
  const feld = (k: keyof Nachtzeiten, name: string) => (
    <label className="feld"><span>{name}</span><input type="time" value={z[k]} onChange={(e) => { setZ({ ...z, [k]: e.target.value }); setMeldung(""); }} /></label>
  );
  return (
    <form className="einst-abschnitt" onSubmit={async (e) => { e.preventDefault(); const f = await props.speichern(z); setMeldung(f ? "Nicht gespeichert: " + f : "Gespeichert ✓"); }}>
      <h3>Nachtmodus</h3>
      <p className="leise">Nur fürs Flur-Display: abends wird es gedimmt, nachts fast schwarz mit kleiner Uhr. Antippen weckt es für zwei Minuten.</p>
      <div className="felder-gruppe">
        {feld("dimmen", "Dimmen ab")}
        {feld("nacht", "Nachtbild ab")}
        {feld("morgen", "Wieder hell ab")}
      </div>
      <div className="dialog-fuss">
        {meldung && <span className="leise">{meldung}</span>}
        <button type="button" className="knopf" onClick={props.testen}>🌙 Jetzt ausprobieren</button>
        <button type="submit" className="knopf haupt">Speichern</button>
      </div>
    </form>
  );
}
