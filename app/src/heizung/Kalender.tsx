// Bereich "Kalender" und Dialog "Wir gehen weg" – 1:1 aus Heizlog.
import React from "react";
import { Dialog } from "../komponenten/Dialog";
import type { KalenderEintrag, Status } from "./api";
import { ARTEN, fmt, kurz, lokal, type KalenderArt } from "./helfer";
import type { BefehlFn } from "./Heizung";

type Props = { st: Status; befehl: BefehlFn; toast: (t: string) => void; setPause: (p: boolean) => void };

export const hausAbwesend = (st: Status | null) =>
  (st?.kalender || []).find((e) => e.art === "tagsueber" && e.aktiv && !(e.raeume || []).length);

export function WegDialog(props: Props & { zu: () => void }) {
  const d = new Date();
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
  d.setHours(d.getHours() + 4);
  const heuteAbend = new Date();
  heuteAbend.setHours(18, 0, 0, 0);
  const [bis, setBis] = React.useState(lokal(d));

  async function los() {
    if (!bis || new Date(bis) <= new Date()) return props.toast("Bitte eine Rückkehrzeit in der Zukunft wählen");
    props.zu();
    await props.befehl({ typ: "kalender_neu", eintrag: { art: "tagsueber", von: lokal(new Date()), bis, raeume: [] } }, "Gute Zeit! Die Heizung senkt ab.");
  }

  return (
    <Dialog titel="🚪 Wir gehen weg" unterzeile="Alle Räume senken ab und heizen vor eurer Rückkehr rechtzeitig wieder vor (Vorlauf je Raum, siehe Einstellungen)." onSchliessen={props.zu}>
      <label className="feld">Zurück um<input type="datetime-local" value={bis} onChange={(e) => setBis(e.target.value)} /></label>
      <div className="hl-dauer">
        {[2, 4, 8].map((h) => (
          <button key={h} className="knopf klein" onClick={() => setBis(lokal(new Date(Date.now() + h * 3600e3)))}>in {h} Std.</button>
        ))}
        {heuteAbend > new Date() && <button className="knopf klein" onClick={() => setBis(lokal(heuteAbend))}>heute 18:00</button>}
      </div>
      <div className="dialog-fuss">
        <button className="knopf leise" onClick={props.zu}>Abbrechen</button>
        <button className="knopf haupt" onClick={los}>Los geht's</button>
      </div>
    </Dialog>
  );
}

function EintragDialog(props: Props & { tag: string | null; zu: () => void }) {
  const { st, tag } = props;
  const von0 = tag ? new Date(tag + "T08:00") : new Date();
  if (!tag) von0.setMinutes(0, 0, 0);
  const bis0 = new Date(von0);
  if (tag) bis0.setHours(18);
  else bis0.setHours(bis0.getHours() + 4);

  const [art, setArtRoh] = React.useState<KalenderArt>(tag ? "zuhause" : "weg");
  const [von, setVon] = React.useState(lokal(von0));
  const [bis, setBis] = React.useState(lokal(bis0));
  const [temp, setTemp] = React.useState(tag ? "" : String(st.einst.urlaub_temp));
  const [notiz, setNotiz] = React.useState("");
  const [raeume, setRaeume] = React.useState<string[]>(st.raeume.map((r) => r.id));

  function setArt(a: KalenderArt) {
    setArtRoh(a);
    if (a === "weg" && !temp) setTemp(String(st.einst.urlaub_temp));
    if (a !== "weg" && temp === String(st.einst.urlaub_temp)) setTemp("");
  }

  async function speichern() {
    if (!von || !bis || new Date(bis) <= new Date(von)) return props.toast("„Bis“ muss nach „Von“ liegen");
    if (art !== "weg" && !raeume.length) return props.toast("Bitte mindestens einen Raum wählen");
    const eintrag = { art, von, bis, temp: temp || null, notiz, raeume: art === "weg" || raeume.length === st.raeume.length ? [] : raeume };
    if (await props.befehl({ typ: "kalender_neu", eintrag }, "Eintrag gespeichert")) props.zu();
  }

  return (
    <Dialog titel="Neuer Kalendereintrag" unterzeile="Die App stellt die Heizung im Zeitraum automatisch um." onSchliessen={props.zu}>
      <div className="hl-wahl">
        {(Object.keys(ARTEN) as KalenderArt[]).map((k) => (
          <button key={k} className={k === art ? "an" : ""} onClick={() => setArt(k)}>
            <b>{ARTEN[k].name}</b><small>{ARTEN[k].text}</small>
          </button>
        ))}
      </div>
      <div className="felder">
        <label className="feld">Von<input type="datetime-local" value={von} onChange={(e) => setVon(e.target.value)} /></label>
        <label className="feld">Bis (Rückkehr)<input type="datetime-local" value={bis} onChange={(e) => setBis(e.target.value)} /></label>
        {art !== "zuhause" && (
          <label className="feld">Temperatur °C
            <input type="number" step="0.5" min="5" max="22" value={temp} placeholder={art === "weg" ? fmt(st.einst.urlaub_temp) : "Absenktemp. je Raum"} onChange={(e) => setTemp(e.target.value)} />
          </label>
        )}
        <label className="feld">Notiz (optional)<input type="text" maxLength={80} placeholder="z. B. Ostsee" value={notiz} onChange={(e) => setNotiz(e.target.value)} /></label>
      </div>
      {art !== "weg" && (
        <>
          <div className="hl-info">Räume</div>
          <div className="hl-raeume-wahl">
            {st.raeume.map((r) => (
              <label key={r.id}>
                <input type="checkbox" checked={raeume.includes(r.id)}
                  onChange={(e) => setRaeume(e.target.checked ? [...raeume, r.id] : raeume.filter((x) => x !== r.id))} /> {r.name}
              </label>
            ))}
          </div>
        </>
      )}
      <div className="dialog-fuss">
        <button className="knopf leise" onClick={props.zu}>Abbrechen</button>
        <button className="knopf haupt" onClick={speichern}>Speichern</button>
      </div>
    </Dialog>
  );
}

function EintragZeile(props: Props & { e: KalenderEintrag }) {
  const { e, st } = props;
  const [loeschenFragen, setLoeschenFragen] = React.useState(false);
  const raumName = (id: string) => st.raeume.find((r) => r.id === id)?.name || "?";
  return (
    <div className="hl-eintrag">
      <div className={"hl-farbe " + e.art} />
      <div className="txt">
        <b>{e.notiz || ARTEN[e.art].name}</b>{e.aktiv && <span className="hl-badge ok">läuft</span>}
        <small>{kurz(e.von)} – {kurz(e.bis)}{e.temp ? " · " + fmt(e.temp) + " °C" : ""} · {e.raeume?.length ? e.raeume.map(raumName).join(", ") : "alle Räume"}</small>
      </div>
      {e.aktiv && <button className="knopf klein" onClick={() => props.befehl({ typ: "kalender_beenden", id: e.id }, "Beendet")}>Jetzt beenden</button>}
      {loeschenFragen
        ? <button className="knopf klein warn" onClick={() => props.befehl({ typ: "kalender_loeschen", id: e.id }, "Gelöscht")}>Wirklich löschen?</button>
        : <button className="knopf klein leise" onClick={() => setLoeschenFragen(true)}>Löschen</button>}
    </div>
  );
}

export function Kalender(props: Props) {
  const { st } = props;
  const [monat, setMonat] = React.useState(() => {
    const m = new Date();
    m.setDate(1);
    m.setHours(0, 0, 0, 0);
    return m;
  });
  const [neu, setNeu] = React.useState<{ tag: string | null } | null>(null);
  React.useEffect(() => props.setPause(neu !== null), [neu]);

  const heute = new Date();
  const start = new Date(monat.getFullYear(), monat.getMonth(), 1);
  start.setDate(1 - ((start.getDay() + 6) % 7));
  const eintraege = st.kalender.map((e) => ({ ...e, v: new Date(e.von), b: new Date(e.bis) }));

  const tage: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    tage.push(d);
    if (i === 34 && d.getMonth() !== monat.getMonth()) break;
  }
  const kommend = eintraege.filter((e) => !e.vorbei).sort((a, b) => a.v.getTime() - b.v.getTime());
  const blaettern = (n: number) => setMonat(new Date(monat.getFullYear(), monat.getMonth() + n, 1));

  return (
    <div className="karte">
      <div className="hl-kal-kopf">
        <button className="knopf klein" onClick={() => blaettern(-1)} aria-label="Monat zurück">‹</button>
        <h2>{monat.toLocaleDateString("de-DE", { month: "long", year: "numeric" })}</h2>
        <button className="knopf klein" onClick={() => blaettern(1)} aria-label="Monat vor">›</button>
        <button className="knopf klein leise" onClick={() => setMonat(new Date(heute.getFullYear(), heute.getMonth(), 1))}>Heute</button>
        <span className="spacer" />
        <button className="knopf haupt" onClick={() => setNeu({ tag: null })}>+ Eintrag</button>
      </div>
      <div className="hl-monat">
        {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((t) => <div key={t} className="wt">{t}</div>)}
        {tage.map((d) => {
          const ende = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
          const hier = eintraege.filter((e) => e.v < ende && e.b > d);
          const klassen = ["hl-tag", d.getMonth() !== monat.getMonth() ? "fremd" : "", d.toDateString() === heute.toDateString() ? "heute" : ""].join(" ");
          return (
            <button key={d.toISOString()} className={klassen} onClick={() => setNeu({ tag: lokal(d).slice(0, 10) })}>
              <div className="nr">{d.getDate()}</div>
              {hier.map((e) => <div key={e.id} className={"hl-bar " + e.art}>{e.notiz || ARTEN[e.art].name}</div>)}
            </button>
          );
        })}
      </div>
      <div className="hl-liste">
        {kommend.length
          ? kommend.map((e) => <EintragZeile key={e.id} {...props} e={e} />)
          : <p className="leer">Keine kommenden Einträge. Tippe auf einen Tag oder „+ Eintrag“.</p>}
      </div>
      {neu && <EintragDialog {...props} tag={neu.tag} zu={() => setNeu(null)} />}
    </div>
  );
}
