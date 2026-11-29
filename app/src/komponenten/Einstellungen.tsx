// Einstellungen: Überschrift, Ort, Namen, Müllkalender, Nachtmodus, Abmelden.
import React from "react";
import { Dialog } from "./Dialog";
import { supabase } from "../daten/supabase";
import { usePersonen } from "../daten/personen";
import type { Muelltermin, Nachtzeiten, Person, Sonne } from "../typen";
import { dimmZeit } from "../logik/nacht";
import type { Allgemein } from "../hooks/daten";

export function Einstellungen(props: {
  titel: string; ort: string; onSpeichern: (neu: Allgemein) => Promise<string | null>; onSchliessen: () => void;
  muell: Muelltermin[]; onMuellImport: (text: string) => Promise<{ ok: boolean; meldung: string }>;
  nacht: Nachtzeiten; sonne?: Sonne[]; onNachtSpeichern: (z: Nachtzeiten) => Promise<string | null>; onNachtTesten: () => void;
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
      <NachtEinstellungen zeiten={props.nacht} sonne={props.sonne} speichern={props.onNachtSpeichern} testen={() => { props.onNachtTesten(); props.onSchliessen(); }} />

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

function NachtEinstellungen(props: { zeiten: Nachtzeiten; sonne?: Sonne[]; speichern: (z: Nachtzeiten) => Promise<string | null>; testen: () => void }) {
  const [z, setZ] = React.useState(props.zeiten);
  const [meldung, setMeldung] = React.useState("");
  const aendern = (neu: Partial<Nachtzeiten>) => { setZ({ ...z, ...neu }); setMeldung(""); };
  const feld = (k: "dimmen" | "nacht" | "morgen", name: string) => (
    <label className="feld"><span>{name}</span><input type="time" value={z[k]} onChange={(e) => aendern({ [k]: e.target.value })} /></label>
  );
  const heute = props.sonne?.[0];
  const ab = dimmZeit(new Date(), z, props.sonne);
  return (
    <form className="einst-abschnitt" onSubmit={async (e) => { e.preventDefault(); const f = await props.speichern(z); setMeldung(f ? "Nicht gespeichert: " + f : "Gespeichert ✓"); }}>
      <h3>Nachtmodus</h3>
      <p className="leise">Nur fürs Flur-Display: abends gedimmt, nachts fast schwarz mit kleiner Uhr. Antippen weckt es für zwei Minuten.</p>
      <div className="filter">
        <button type="button" className={"filter-chip" + (z.modus === "sonne" ? " an" : "")} aria-pressed={z.modus === "sonne"} onClick={() => aendern({ modus: "sonne" })}>🌇 Nach Sonnenuntergang</button>
        <button type="button" className={"filter-chip" + (z.modus === "uhrzeit" ? " an" : "")} aria-pressed={z.modus === "uhrzeit"} onClick={() => aendern({ modus: "uhrzeit" })}>🕗 Feste Uhrzeit</button>
      </div>
      <div className="felder-gruppe">
        {z.modus === "sonne" ? (
          <label className="feld"><span>Dimmen nach Sonnenuntergang</span>
            <select value={z.versatz} onChange={(e) => aendern({ versatz: Number(e.target.value) })}>
              {[0, 15, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m === 0 ? "sofort" : `${m} Minuten später`}</option>)}
            </select>
          </label>
        ) : feld("dimmen", "Dimmen ab")}
        {feld("nacht", "Nachtbild ab")}
        {feld("morgen", "Nachtbild bis")}
      </div>
      {z.modus === "sonne" && (
        <p className="leise">
          {heute ? `Heute: Sonnenuntergang ${heute.unter} Uhr → gedimmt ab ${ab} Uhr. Morgens bleibt es bis Sonnenaufgang (${heute.auf} Uhr) gedimmt.` : "Die Sonnenzeiten liefert der Hausserver – bis dahin gilt die feste Uhrzeit."}
        </p>
      )}
      <div className="dialog-fuss">
        {meldung && <span className="leise">{meldung}</span>}
        <button type="button" className="knopf" onClick={props.testen}>🌙 Jetzt ausprobieren</button>
        <button type="submit" className="knopf haupt">Speichern</button>
      </div>
    </form>
  );
}
