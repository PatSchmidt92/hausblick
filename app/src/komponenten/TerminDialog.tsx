import React from "react";
import { Dialog } from "./Dialog";
import { usePersonen } from "../daten/personen";
import { WIEDERHOLUNGEN, type NeuerTermin, type Person, type Termin, type TerminAktion, type Wiederholung } from "../typen";
import { isoDatum } from "../logik/termine";

// "16:00" + 60 Minuten → "17:00" (höchstens bis 23:59)
function plusMinuten(zeit: string, minuten: number): string {
  const [h, m] = zeit.split(":").map(Number);
  const gesamt = Math.min(h * 60 + m + minuten, 23 * 60 + 59);
  return `${String(Math.floor(gesamt / 60)).padStart(2, "0")}:${String(gesamt % 60).padStart(2, "0")}`;
}

// Aus einem angezeigten Termin die Eingabewerte zurückgewinnen.
// Bei einer Serie beginnt sie am ersten Serientermin, nicht am angetippten Tag.
function vorlageVon(t: Termin): NeuerTermin {
  const serie = !!t.wiederholung && t.wiederholung !== "keine" && t.wiederholung !== "andere";
  return {
    titel: t.titel,
    datum: serie ? t.serie_start ?? t.datum : t.start_datum ?? t.datum,
    zeit: t.zeit,
    bis: t.bis,
    bis_datum: t.bis_datum ?? null,
    person: t.person,
    wiederholung: serie ? (t.wiederholung as Wiederholung) : "keine",
    wiederholung_bis: serie ? t.wiederholung_bis ?? null : null,
    privat: !!t.privat,
  };
}

type Props = {
  termin?: Termin; // gesetzt = bearbeiten, leer = neu
  onSpeichern: (t: NeuerTermin) => void;
  onAendern: (t: Termin, aktion: TerminAktion, daten?: NeuerTermin) => void;
  onSchliessen: () => void;
};

export function TerminDialog(props: Props) {
  const personen = usePersonen();
  const alt = props.termin;
  const v: NeuerTermin = alt ? vorlageVon(alt) : {
    titel: "", datum: isoDatum(new Date()), zeit: "16:00", bis: "17:00", bis_datum: null, person: "familie", wiederholung: "keine", wiederholung_bis: null, privat: false,
  };

  const istSerie = !!alt?.wiederholung && alt.wiederholung !== "keine";
  const regelUnbekannt = alt?.wiederholung === "andere";
  // Bei Serien: nur diesen Tag oder die ganze Serie? Noch nicht übertragene Serien gibt es nur ganz.
  const [umfang, setUmfang] = React.useState<"tag" | "serie">(istSerie && !alt?.neu_id ? "tag" : "serie");

  const [titel, setTitel] = React.useState(v.titel);
  const [datum, setDatum] = React.useState(v.datum);
  const [ganztaegig, setGanztaegig] = React.useState(v.zeit === null);
  const [zeit, setZeit] = React.useState(v.zeit ?? "16:00");
  const [bis, setBis] = React.useState(v.bis ?? plusMinuten(v.zeit ?? "16:00", 60));
  const [bisDatum, setBisDatum] = React.useState(v.bis_datum ?? v.datum);
  const [person, setPerson] = React.useState<Person>(v.person);
  const [wiederholung, setWiederholung] = React.useState<Wiederholung>(v.wiederholung);
  const [serieBis, setSerieBis] = React.useState(v.wiederholung_bis ?? "");
  const [privat, setPrivat] = React.useState(v.privat);
  const [fehler, setFehler] = React.useState("");
  const [loeschenFragen, setLoeschenFragen] = React.useState(false);

  // Felder nur bearbeitbar bei neuen Terminen, Einzelterminen und ganzen Serien mit bekannter Regel
  const bearbeitbar = !alt || (umfang === "serie" && !regelUnbekannt) || !istSerie;

  function beginnAendern(neu: string) {
    const [h1, m1] = zeit.split(":").map(Number), [h2, m2] = bis.split(":").map(Number);
    const dauer = Math.max(15, h2 * 60 + m2 - (h1 * 60 + m1));
    setZeit(neu);
    if (neu) setBis(plusMinuten(neu, dauer));
  }
  function datumAendern(neu: string) {
    setDatum(neu);
    if (bisDatum < neu) setBisDatum(neu);
  }

  function speichern(e: React.FormEvent) {
    e.preventDefault();
    if (titel.trim() === "") return setFehler("Bitte einen Titel eingeben");
    if (!ganztaegig && bis <= zeit) return setFehler("Das Ende muss nach dem Beginn liegen");
    if (ganztaegig && bisDatum < datum) return setFehler("Der letzte Tag darf nicht vor dem ersten liegen");
    if (wiederholung !== "keine" && serieBis && serieBis < datum) return setFehler("Die Serie kann nicht vor dem ersten Termin enden");
    const daten: NeuerTermin = {
      titel: titel.trim(),
      datum,
      zeit: ganztaegig ? null : zeit,
      bis: ganztaegig ? null : bis,
      bis_datum: ganztaegig && bisDatum > datum ? bisDatum : null,
      person,
      wiederholung,
      wiederholung_bis: wiederholung !== "keine" && serieBis ? serieBis : null,
      privat,
    };
    if (alt) props.onAendern(alt, "aendern", daten);
    else props.onSpeichern(daten);
    props.onSchliessen();
  }

  function loeschen() {
    if (!alt) return;
    if (!loeschenFragen) return setLoeschenFragen(true);
    props.onAendern(alt, istSerie && umfang === "tag" ? "tag_loeschen" : "loeschen");
    props.onSchliessen();
  }

  const loeschenText = !istSerie ? "Termin löschen" : umfang === "tag" ? "Nur diesen Termin löschen" : "Ganze Serie löschen";

  return (
    <Dialog titel={alt ? "Termin bearbeiten" : "Termin eintragen"} onSchliessen={props.onSchliessen}>
      <form className="formular" onSubmit={speichern}>
        {istSerie && (
          <div className="filter" role="group" aria-label="Was bearbeiten?">
            {!alt?.neu_id && (
              <button type="button" className={"filter-chip" + (umfang === "tag" ? " an" : "")} aria-pressed={umfang === "tag"} onClick={() => { setUmfang("tag"); setLoeschenFragen(false); }}>
                Nur dieser Termin ({new Date(alt!.datum + "T12:00").toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" })})
              </button>
            )}
            <button type="button" className={"filter-chip" + (umfang === "serie" ? " an" : "")} aria-pressed={umfang === "serie"} onClick={() => { setUmfang("serie"); setLoeschenFragen(false); }}>
              Ganze Serie
            </button>
          </div>
        )}
        {istSerie && umfang === "tag" && <p className="leise">Einen einzelnen Termin einer Serie kannst du löschen. Zum Ändern nimm „Ganze Serie“ – oder lösch ihn hier und leg einen neuen an.</p>}
        {regelUnbekannt && umfang === "serie" && <p className="leise">Diese Serie wurde in einer anderen Kalender-App mit einer besonderen Regel angelegt. Ändern kannst du sie dort, löschen auch hier.</p>}

        <fieldset className="felder-gruppe" disabled={!bearbeitbar}>
          <label className="feld">Was?
            <input autoFocus={!alt} value={titel} placeholder="z. B. Kinderturnen" onChange={(e) => { setTitel(e.target.value); setFehler(""); }} />
          </label>

          <div className="filter">
            <label className="schalter"><input type="checkbox" checked={ganztaegig} onChange={(e) => setGanztaegig(e.target.checked)} /><i /><span>ganztägig</span></label>
            <label className="schalter"><input type="checkbox" checked={privat} onChange={(e) => setPrivat(e.target.checked)} /><i /><span>privat (in der Übersicht nur „Privat“)</span></label>
          </div>

          {ganztaegig ? (
            <div className="felder">
              <label className="feld">Von<input type="date" value={datum} onChange={(e) => datumAendern(e.target.value)} /></label>
              <label className="feld">Bis einschließlich<input type="date" value={bisDatum} min={datum} onChange={(e) => setBisDatum(e.target.value)} /></label>
            </div>
          ) : (
            <div className="felder">
              <label className="feld">{istSerie && umfang === "serie" ? "Serie beginnt am" : "Wann?"}<input type="date" value={datum} onChange={(e) => datumAendern(e.target.value)} /></label>
              <label className="feld">Von<input type="time" value={zeit} onChange={(e) => beginnAendern(e.target.value)} /></label>
              <label className="feld">Bis<input type="time" value={bis} onChange={(e) => setBis(e.target.value)} /></label>
            </div>
          )}

          <div className="felder">
            <label className="feld">Wiederholen
              <select value={wiederholung} onChange={(e) => setWiederholung(e.target.value as Wiederholung)}>
                {WIEDERHOLUNGEN.map((w) => <option key={w.key} value={w.key}>{w.name}</option>)}
              </select>
            </label>
            {wiederholung !== "keine" && (
              <label className="feld">Endet am (leer = nie)<input type="date" value={serieBis} min={datum} onChange={(e) => setSerieBis(e.target.value)} /></label>
            )}
          </div>

          <div className="feld">Für wen?
            <div className="filter">
              {personen.map((p) => (
                <button type="button" key={p.key} className={"filter-chip" + (person === p.key ? " an" : "")} aria-pressed={person === p.key} onClick={() => setPerson(p.key)}>
                  <span className={"punkt p-" + p.key} />{p.name}
                </button>
              ))}
            </div>
          </div>
        </fieldset>

        {fehler && <p className="fehler">{fehler}</p>}
        <div className="dialog-fuss">
          {alt && (
            <button type="button" className={"knopf " + (loeschenFragen ? "warn" : "leise")} onClick={loeschen}>
              {loeschenFragen ? "Wirklich löschen?" : loeschenText}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="knopf leise" onClick={props.onSchliessen}>Abbrechen</button>
          {bearbeitbar && <button type="submit" className="knopf haupt">Speichern</button>}
        </div>
      </form>
    </Dialog>
  );
}
