// Bereiche "Protokoll" und "Einstellungen" – 1:1 aus Heizlog.
import React from "react";
import { beendeHeizlog, nurLokal, type RaumEinst, type Status } from "./api";
import { kurz, zeitWert, zeitZurueck } from "./helfer";
import type { BefehlFn } from "./Heizung";
import { PlanDialog } from "./Raeume";

type Props = { st: Status; befehl: BefehlFn; toast: (t: string) => void; setPause: (p: boolean) => void };

export function Protokoll(props: { st: Status }) {
  const p = props.st.protokoll;
  return (
    <div className="karte">
      <div className="rahmen">
        <table className="hl-tabelle">
          <tbody>
            {p.length
              ? p.map((e, i) => (
                  <tr key={i}>
                    <td className="zeit">{kurz(e.zeit)}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{e.raum}</td>
                    <td>{e.text}</td>
                  </tr>
                ))
              : <tr><td className="leer">Noch keine Einträge.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type RaumFelder = { regelhilfe: boolean; max_korrektur: string; absenk: string; vorlauf_h: string; kamin: boolean };

export function Einstellungen(props: Props) {
  const { st } = props;
  const e = st.einst;

  // Die Werte werden einmal beim Öffnen übernommen und erst mit "Speichern" gesendet
  // (wie in Heizlog: das ständige Neuladen überschreibt keine Eingaben).
  const startwerte = () => ({
    ut: String(e.urlaub_temp), uv: String(e.urlaub_vorlauf_h), zt: String(e.zuhause_tag), wk: String(e.waermer_k),
    kv: zeitWert(e.kessel_von), kb: zeitWert(e.kessel_bis), iv: String(e.intervall),
    raeume: Object.fromEntries(st.raeume.map((r) => {
      const re: RaumEinst = e.raeume[r.id] || {};
      return [r.id, { regelhilfe: !!re.regelhilfe, max_korrektur: String(re.max_korrektur ?? 1.5), absenk: String(re.absenk ?? 17), vorlauf_h: String(re.vorlauf_h ?? 2), kamin: !!re.kamin }];
    })) as Record<string, RaumFelder>,
  });
  const [f, setF] = React.useState(startwerte);
  const [plan, setPlan] = React.useState<string | null>(null);
  const [beendenFragen, setBeendenFragen] = React.useState(false);
  React.useEffect(() => props.setPause(plan !== null), [plan]);

  const raumSetzen = (id: string, k: keyof RaumFelder, v: string | boolean) =>
    setF({ ...f, raeume: { ...f.raeume, [id]: { ...f.raeume[id], [k]: v } } });

  async function speichern() {
    const ok = await props.befehl({
      typ: "einstellungen",
      einst: { urlaub_temp: f.ut, urlaub_vorlauf_h: f.uv, zuhause_tag: f.zt, waermer_k: f.wk, kessel_von: f.kv, kessel_bis: zeitZurueck(f.kb), raeume: f.raeume },
    });
    if (ok && +f.iv !== e.intervall) await props.befehl({ typ: "intervall", minuten: +f.iv });
    if (ok) props.toast("Gespeichert");
  }

  const Zahl = (p: { wert: string; set: (v: string) => void; step: string; min: string; max: string }) => (
    <input type="number" step={p.step} min={p.min} max={p.max} value={p.wert} onChange={(x) => p.set(x.target.value)} />
  );
  const tage = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const planRaum = plan ? st.raeume.find((r) => r.id === plan) : undefined;

  return (
    <>
      <div className="karte hl-abschnitt">
        <h2>Räume</h2>
        <p><b>Plan</b>: Mit dem Komfortplan sagst du nur, wann es warm sein soll – Heizlog heizt rechtzeitig vor.
          <b> Regelhilfe</b> (nur ohne Komfortplan) hebt den Sollwert schrittweise an, wenn der Raum länger zu kalt bleibt.
          <b> Absenkung</b> gilt für „Abwesend“, <b>Vorlauf</b> ist die Vorheizzeit vor der Rückkehr. <b>Kamin</b> benennt die Pause-Taste um.</p>
        <div className="rahmen">
          <table className="hl-tabelle">
            <thead><tr><th>Raum</th><th>Regelhilfe</th><th>max. +K</th><th>Absenkung °C</th><th>Vorlauf h</th><th>Kamin</th><th>Plan</th></tr></thead>
            <tbody>
              {st.raeume.map((r) => {
                const w = f.raeume[r.id];
                if (!w) return null;
                return (
                  <tr key={r.id}>
                    <td><b>{r.name}</b></td>
                    <td><label className="schalter"><input type="checkbox" checked={w.regelhilfe} onChange={(x) => raumSetzen(r.id, "regelhilfe", x.target.checked)} /><i /></label></td>
                    <td>{Zahl({ wert: w.max_korrektur, set: (v) => raumSetzen(r.id, "max_korrektur", v), step: "0.5", min: "0.5", max: "3" })}</td>
                    <td>{Zahl({ wert: w.absenk, set: (v) => raumSetzen(r.id, "absenk", v), step: "0.5", min: "5", max: "21" })}</td>
                    <td>{Zahl({ wert: w.vorlauf_h, set: (v) => raumSetzen(r.id, "vorlauf_h", v), step: "0.5", min: "0", max: "8" })}</td>
                    <td><label className="schalter"><input type="checkbox" checked={w.kamin} onChange={(x) => raumSetzen(r.id, "kamin", x.target.checked)} /><i /></label></td>
                    <td><button className="knopf klein" onClick={() => setPlan(r.id)}>{e.raeume[r.id]?.komfort?.an ? "Komfortplan ✓" : "Homematic-Profil"}</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="karte hl-abschnitt">
        <h2>Allgemein</h2>
        <p>Gilt für Kalender, Schnellaktionen und das Vorheizen.</p>
        <div className="felder">
          <label className="feld">Urlaubstemperatur °C{Zahl({ wert: f.ut, set: (v) => setF({ ...f, ut: v }), step: "0.5", min: "5", max: "20" })}</label>
          <label className="feld">Vorheizen nach Urlaub (Std.){Zahl({ wert: f.uv, set: (v) => setF({ ...f, uv: v }), step: "0.5", min: "0", max: "12" })}</label>
          <label className="feld">„Urlaub zu Hause“ nutzt den Plan von
            <select value={f.zt} onChange={(x) => setF({ ...f, zt: x.target.value })}>{tage.map((t, i) => <option key={t} value={i}>{t}</option>)}</select>
          </label>
          <label className="feld">„Wärmer“ hebt an um K{Zahl({ wert: f.wk, set: (v) => setF({ ...f, wk: v }), step: "0.5", min: "0.5", max: "3" })}</label>
          <label className="feld">Kessel Tagbetrieb ab<input type="time" value={f.kv} onChange={(x) => setF({ ...f, kv: x.target.value })} /></label>
          <label className="feld">Kessel Tagbetrieb bis<input type="time" value={f.kb} onChange={(x) => setF({ ...f, kb: x.target.value })} /></label>
          <label className="feld">Messintervall
            <select value={f.iv} onChange={(x) => setF({ ...f, iv: x.target.value })}>{[1, 2, 5, 10, 15].map((m) => <option key={m} value={m}>alle {m} Min.</option>)}</select>
          </label>
        </div>
        <div className="dialog-fuss"><button className="knopf haupt" onClick={speichern}>Speichern</button></div>
      </div>

      <div className="karte hl-abschnitt">
        <h2>Über</h2>
        <p>Heizlog {st.version}{st.adresse ? <> · Auf dem Tablet im WLAN öffnen: <b>{st.adresse}</b></> : null}</p>
        <div className="hl-aktionen">
          {nurLokal() && <a className="knopf" href="./heizlog/api/download?datei=heizlog.csv" download>⬇ Messdaten (CSV)</a>}
          {nurLokal() && <a className="knopf" href="./heizlog/api/download?datei=heizlog_protokoll.csv" download>⬇ Protokoll (CSV)</a>}
          <button className="knopf" onClick={() => { setF(startwerte()); props.toast("Neu geladen"); }}>Werte neu laden</button>
          <span className="spacer" />
          {nurLokal() && (beendenFragen
            ? <button className="knopf warn" onClick={async () => { await beendeHeizlog(); props.toast("Heizlog beendet – Homematic heizt normal nach Plan weiter"); }}>Wirklich beenden?</button>
            : <button className="knopf" onClick={() => setBeendenFragen(true)}>App beenden</button>)}
        </div>
      </div>
      {planRaum && <PlanDialog {...props} r={planRaum} zu={() => setPlan(null)} />}
    </>
  );
}
