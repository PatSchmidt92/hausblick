// Die Woche – das kennst du aus dem Lernpfad, Stufe 1.2 und 1.3.
import React from "react";
import type { Muelltermin, Person, Termin } from "../typen";
import { muellAm } from "../logik/muell";
import { Tonne } from "./Muell";
import { usePersonen } from "../daten/personen";
import { TAGE, isoDatum, sichtbareTermine, termineAm, wocheVon } from "../logik/termine";

function TerminChip(props: { termin: Termin; onTippen: (t: Termin) => void }) {
  const t = props.termin;
  return (
    <button type="button" className={"termin p-" + t.person} data-person={t.person} onClick={() => props.onTippen(t)}>
      <span className="termin-zeit">{t.zeit === null ? "ganztägig" : t.bis ? `${t.zeit}–${t.bis}` : t.zeit}</span>
      <span className="termin-titel">
        {t.privat && (
          <svg className="schloss" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
        )}
        {t.privat ? "Privat" : t.titel}
      </span>
    </button>
  );
}

function TagKarte(props: { name: string; datum: Date; heute: boolean; termine: Termin[]; muell: Muelltermin[]; onTippen: (t: Termin) => void }) {
  return (
    <div className={"tag" + (props.heute ? " heute" : "")}>
      <div className="tag-kopf">
        <span className="tag-name">{props.name}</span>
        <span className="tag-nr">{props.datum.getDate()}</span>
      </div>
      {props.muell.length > 0 && (
        <span className="tag-muell" title={props.muell.map((m) => m.name).join(", ")}>
          {props.muell.map((m) => <Tonne key={m.id} art={m.art} groesse={20} />)}
        </span>
      )}
      {props.heute && <span className="heute-badge">Heute</span>}
      {props.termine.length === 0
        ? <span className="frei">Frei</span>
        : props.termine.map((t) => <TerminChip key={t.uid} termin={t} onTippen={props.onTippen} />)}
    </div>
  );
}

export function Wochenansicht(props: { termine: Termin[]; muell?: Muelltermin[]; jetzt: Date; onNeu: () => void; onBearbeiten: (t: Termin) => void }) {
  const personen = usePersonen();
  const [filter, setFilter] = React.useState<Person | null>(null);
  const [verschiebung, setVerschiebung] = React.useState(0); // 0 = diese Woche, 1 = nächste …

  const bezug = new Date(props.jetzt);
  bezug.setDate(bezug.getDate() + verschiebung * 7);
  const tage = wocheVon(bezug);
  const heute = isoDatum(props.jetzt);
  const sichtbar = sichtbareTermine(props.termine, filter);

  return (
    <section className="woche-bereich" aria-label="Wochenansicht">
      <div className="woche-navi">
        <button className="knopf klein" onClick={() => setVerschiebung(verschiebung - 1)} aria-label="Woche zurück">‹</button>
        <span className="woche-titel">
          {verschiebung === 0 ? "Diese Woche" : verschiebung === 1 ? "Nächste Woche" : `${tage[0].toLocaleDateString("de-DE", { day: "numeric", month: "short" })} – ${tage[6].toLocaleDateString("de-DE", { day: "numeric", month: "short" })}`}
        </span>
        <button className="knopf klein" onClick={() => setVerschiebung(verschiebung + 1)} aria-label="Woche vor">›</button>
        {verschiebung !== 0 && <button className="knopf klein leise" onClick={() => setVerschiebung(0)}>Heute</button>}
      </div>

      <div className="woche">
        {tage.map((d, i) => (
          <TagKarte key={isoDatum(d)} name={TAGE[i]} datum={d} heute={isoDatum(d) === heute} termine={termineAm(sichtbar, isoDatum(d))} muell={muellAm(props.muell ?? [], isoDatum(d))} onTippen={props.onBearbeiten} />
        ))}
      </div>

      <div className="woche-fuss">
        <div className="filter">
          <button className={"filter-chip" + (filter === null ? " an" : "")} aria-pressed={filter === null} onClick={() => setFilter(null)}>
            <span className="punkt alle" />Alle
          </button>
          {personen.map((p) => (
            <button key={p.key} className={"filter-chip" + (filter === p.key ? " an" : "")} aria-pressed={filter === p.key} onClick={() => setFilter(p.key)}>
              <span className={"punkt p-" + p.key} />{p.name}
            </button>
          ))}
        </div>
        <button className="knopf haupt gross" onClick={props.onNeu}>+ Termin eintragen</button>
      </div>
    </section>
  );
}
