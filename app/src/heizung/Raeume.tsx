// Bereich "Räume" – 1:1 aus Heizlog: Raumkarten, Ziel stellen, Wärmer/Pause, Komfortplan.
import React from "react";
import { Dialog } from "../komponenten/Dialog";
import type { Komfort, RaumStatus, Status } from "./api";
import { fmt, raumTemperatur, zeitWert, zeitZurueck } from "./helfer";
import type { BefehlFn } from "./Heizung";

type Props = { st: Status; befehl: BefehlFn; toast: (t: string) => void; setPause: (p: boolean) => void };

function PlanBalken(props: { r: RaumStatus }) {
  const r = props.r;
  if (!r.plan_heute || r.plan_basis == null) return null;
  const jetzt = new Date();
  const m = jetzt.getHours() * 60 + jetzt.getMinutes();
  const min = (s: string) => {
    const [h, mm] = s.split(":").map(Number);
    return h * 60 + mm;
  };
  return (
    <>
      <div className="hl-plan">
        {r.plan_heute
          .filter((p) => p[2] > (r.plan_basis ?? 0))
          .map((p) => (
            <div key={p[0]} className="hl-seg" title={`${p[0]}–${p[1]}: ${fmt(p[2])} °C`}
              style={{ left: min(p[0]) / 14.4 + "%", width: (min(p[1]) - min(p[0])) / 14.4 + "%" }} />
          ))}
        <div className="hl-jetzt" style={{ left: m / 14.4 + "%" }} />
      </div>
      <div className="hl-planskala"><span>0</span><span>6</span><span>12</span><span>18</span><span>24 Uhr</span></div>
    </>
  );
}

function Ventil(props: { name: string; ventil: number | null }) {
  return (
    <div className="hl-ventil">
      <span className="n">{props.name}</span>
      <div className="spur"><div className="fuell" style={{ width: (props.ventil ?? 0) + "%" }} /></div>
      <span className="p">{props.ventil == null ? "–" : fmt(props.ventil, 0) + " %"}</span>
    </div>
  );
}

function RaumKarte(props: Props & { r: RaumStatus; offen: number | undefined; stellen: (id: string, d: number) => void;
  dauer: (id: string, art: "waermer" | "pause") => void; plan: (id: string) => void }) {
  const { st, r, befehl } = props;
  const anzeige = props.offen ?? (st.steuerung && !r.gesperrt ? r.ziel : r.soll);
  const temp = raumTemperatur(r);
  const aus = !st.steuerung;

  let quelle = r.quelle;
  if (r.naechster_wechsel && r.art === "plan") quelle += ` · ${r.naechster_wechsel.zeit} → ${fmt(r.naechster_wechsel.wert)} °`;
  const homematic = st.steuerung && r.soll != null && r.ziel != null && Math.abs(r.soll - r.ziel) > 0.05 && !r.gesperrt;

  return (
    <div className="karte hl-raum">
      <div className="hl-kopfzeile">
        <h3>{r.name}</h3>
        {(r.fenster === "OPEN" || r.fenster === "TILTED") && <span className="hl-badge blau">Fenster offen</span>}
        {r.boost && <span className="hl-badge warm">Boost</span>}
        {r.korrektur > 0 && <span className="hl-badge warm" title="Regelhilfe hebt den Sollwert an, weil die Thermostate zu zaghaft öffnen">Regelhilfe +{fmt(r.korrektur)} K</span>}
        {r.ueber && <span className={"hl-badge " + (r.ueber.art === "pause" ? "blau" : "warm")}>{r.ueber.label}</span>}
        {r.komfort && <span className="hl-badge ok" title="Heizlog-Komfortplan mit Vorheizen">Komfortplan</span>}
      </div>

      <div className="hl-werte">
        <div className="hl-ist">
          {temp.wert == null ? "–" : fmt(temp.wert)}<small> °C</small>
          {temp.amVentil && <span className="hl-amventil">am Heizkörper</span>}
        </div>
        <div className="hl-zielbox">
          <button className="knopf rund" disabled={aus || anzeige == null} onClick={() => props.stellen(r.id, -0.5)} aria-label="kälter">−</button>
          <div className="hl-z"><b>{anzeige == null ? "–" : fmt(anzeige)}°</b><span>Ziel</span></div>
          <button className="knopf rund" disabled={aus || anzeige == null} onClick={() => props.stellen(r.id, 0.5)} aria-label="wärmer">+</button>
        </div>
      </div>

      <div className="hl-quelle"><b>{quelle}</b>{homematic && ` · Homematic: ${fmt(r.soll)} °`}</div>
      {r.vorschau && !r.gesperrt && <div className="hl-quelle">⏰ {r.vorschau}</div>}
      <PlanBalken r={r} />
      {r.thermostate.map((t) => <Ventil key={t.name} name={t.name} ventil={t.ventil} />)}
      {r.hinweise.map((h) => <div key={h} className="hl-hinweis">⚠ {h}</div>)}

      <div className="hl-aktionen">
        <button className="knopf klein" disabled={aus} onClick={() => props.dauer(r.id, "waermer")}>☀ Wärmer</button>
        <button className="knopf klein" disabled={aus} onClick={() => props.dauer(r.id, "pause")}>{r.kamin ? "🔥 Kamin an" : "🌙 Pause"}</button>
        {r.ueber && <button className="knopf klein" disabled={aus} onClick={() => befehl({ typ: "ende", raum: r.id }, "Zurück zum Plan")}>Zurück zum Plan</button>}
        <button className="knopf klein leise" onClick={() => props.plan(r.id)} title="Komfortzeiten und Vorheizen">🕗 Plan</button>
        <span className="spacer" />
        {!r.komfort && (
          <label className="schalter" title="Regelhilfe: hebt den Sollwert an, wenn der Raum lange zu kalt bleibt">
            <input type="checkbox" checked={r.regelhilfe}
              onChange={(e) => befehl({ typ: "regelhilfe", raum: r.id, an: e.target.checked }, e.target.checked ? "Regelhilfe an" : "Regelhilfe aus")} />
            <i /><span>Regelhilfe</span>
          </label>
        )}
      </div>
    </div>
  );
}

function DauerDialog(props: Props & { r: RaumStatus; art: "waermer" | "pause"; zu: () => void }) {
  const { r, art, st } = props;
  const titel = art === "waermer" ? `☀ ${r.name} wärmer` : r.kamin ? "🔥 Kamin an" : `🌙 ${r.name} pausieren`;
  const text = art === "waermer"
    ? `Ziel um ${fmt(st.einst.waermer_k)} K anheben, danach automatisch zurück zum Plan.`
    : `Heizkörper in ${r.name} schließen, danach automatisch zurück zum Plan.`;
  const dauern = art === "waermer" ? [1, 2, 3, 4] : [1, 2, 3, 4, 6];
  return (
    <Dialog titel={titel} unterzeile={text} onSchliessen={props.zu}>
      <b>Wie lange?</b>
      <div className="hl-dauer">
        {dauern.map((h) => (
          <button key={h} className="knopf" onClick={() => {
            props.zu();
            props.befehl({ typ: art, raum: r.id, stunden: h }, `${art === "waermer" ? "Wärmer" : "Pause"} für ${h} h`);
          }}>{h} Std.</button>
        ))}
      </div>
    </Dialog>
  );
}

type Zeile = [string, string, string];
const zeilenAus = (liste?: Komfort["werktags"]): Zeile[] => {
  const z: Zeile[] = (liste || []).map((p) => [zeitWert(p[0]), zeitWert(p[1]), p[2] === "" ? "" : String(p[2])]);
  while (z.length < 2) z.push(["", "", ""]);
  return z.slice(0, 2);
};

// Kleine Bausteine für Formulare – außerhalb definiert, damit React sie nicht bei jedem Tippen neu anlegt
export function Schalter(p: { an: boolean; set: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="schalter"><input type="checkbox" checked={p.an} onChange={(e) => p.set(e.target.checked)} /><i /><span>{p.children}</span></label>
  );
}

export function Feld(p: { titel: string; wert: string; set: (v: string) => void; step: string; min: string; max: string }) {
  return (
    <label className="feld">{p.titel}<input type="number" step={p.step} min={p.min} max={p.max} value={p.wert} onChange={(e) => p.set(e.target.value)} /></label>
  );
}

export function PlanDialog(props: Props & { r: RaumStatus; zu: () => void }) {
  const { r, st } = props;
  const k: Komfort = st.einst.raeume[r.id]?.komfort || {};
  const ra = r.raten;
  const [f, setF] = React.useState({
    an: !!k.an, werktags: zeilenAus(k.werktags), wochenende: zeilenAus(k.wochenende),
    nacht: String(k.nacht ?? 18), maxV: String(k.max_vorheizen_h ?? 4), maxF: String(k.max_frueher_h ?? 1),
    ausgl: String(k.ausgleich ?? 0.5), vor: k.vorheizen ?? true, frueh: k.frueher_aus ?? true,
    zu: (k.zuschlag ?? 1) > 0, pu: !!k.puenktlich,
  });
  const rate = (v: number, n: number) => (n ? `${fmt(v, 2)} K/h (${n}× gemessen)` : `noch nicht gemessen, Annahme ${fmt(v, 2)} K/h`);

  const zeileSetzen = (g: "werktags" | "wochenende", i: number, j: number, v: string) =>
    setF({ ...f, [g]: f[g].map((z, zi) => (zi === i ? (z.map((x, xj) => (xj === j ? v : x)) as Zeile) : z)) });

  async function speichern() {
    const gruppe = (g: "werktags" | "wochenende") =>
      f[g].map((z) => [z[0], zeitZurueck(z[1]), z[2]]).filter((p) => p[0] || p[1] || p[2]);
    const neu = {
      an: f.an, werktags: gruppe("werktags"), wochenende: gruppe("wochenende"), nacht: f.nacht,
      max_vorheizen_h: f.maxV, max_frueher_h: f.maxF, ausgleich: f.ausgl, vorheizen: f.vor,
      frueher_aus: f.frueh, zuschlag: f.zu ? 1 : 0, puenktlich: f.pu,
    };
    for (const g of [neu.werktags, neu.wochenende])
      for (const p of g) if (!p[0] || !p[1] || p[2] === "") return props.toast("Bitte jede Komfortzeit mit von, bis und °C ausfüllen");
    if (neu.an && !neu.werktags.length && !neu.wochenende.length) return props.toast("Bitte mindestens eine Komfortzeit eintragen");
    if (await props.befehl({ typ: "einstellungen", einst: { raeume: { [r.id]: { komfort: neu } } } }, "Plan gespeichert")) props.zu();
  }

  // Als Funktion aufgerufen (nicht als <Komponente/>), damit die Eingabefelder beim Tippen nicht neu entstehen
  const zeilen = (g: "werktags" | "wochenende") => (
    <>
      {f[g].map((z, i) => (
        <div className="hl-planzeile" key={i}>
          <input type="time" value={z[0]} aria-label="von" onChange={(e) => zeileSetzen(g, i, 0, e.target.value)} /> <span>bis</span>
          <input type="time" value={z[1]} aria-label="bis" onChange={(e) => zeileSetzen(g, i, 1, e.target.value)} />
          <input type="number" step="0.5" min="5" max="25" value={z[2]} placeholder={i ? "optional" : "°C"} aria-label="Temperatur"
            onChange={(e) => zeileSetzen(g, i, 2, e.target.value)} /> <span>°C</span>
        </div>
      ))}
    </>
  );

  return (
    <Dialog titel={`🕗 ${r.name}: Komfortzeiten`} onSchliessen={props.zu}>
      <p className="leise">Du sagst, <b>wann es warm sein soll</b> – Heizlog fängt so früh an, wie der Raum braucht, und schaltet abends früher ab, wenn die Wärme reicht. Das Homematic-Profil bleibt als Notfallplan, falls Heizlog nicht läuft.</p>
      <Schalter an={f.an} set={(v) => setF({ ...f, an: v })}><b>Komfortplan verwenden</b> (statt Homematic-Profil)</Schalter>
      <div className="hl-info">Mo–Fr</div>{zeilen("werktags")}
      <div className="hl-info">Sa–So</div>{zeilen("wochenende")}
      <div className="felder">
        <Feld titel="Außerhalb der Komfortzeit °C" wert={f.nacht} set={(v) => setF({ ...f, nacht: v })} step="0.5" min="5" max="22" />
        <Feld titel="Höchstens so früh vorheizen (Std.)" wert={f.maxV} set={(v) => setF({ ...f, maxV: v })} step="0.5" min="0" max="8" />
        <Feld titel="Abends höchstens früher aus (Std.)" wert={f.maxF} set={(v) => setF({ ...f, maxF: v })} step="0.5" min="0" max="3" />
        <Feld titel="Sollwert-Ausgleich K" wert={f.ausgl} set={(v) => setF({ ...f, ausgl: v })} step="0.5" min="0" max="1.5" />
      </div>
      <div className="hl-schalterliste">
        <Schalter an={f.vor} set={(v) => setF({ ...f, vor: v })}>Vorheizen – rechtzeitig vor der Komfortzeit anfangen</Schalter>
        <Schalter an={f.frueh} set={(v) => setF({ ...f, frueh: v })}>Früher aus – abends abschalten, wenn die Wärme bis zum Ende reicht</Schalter>
        <Schalter an={f.zu} set={(v) => setF({ ...f, zu: v })}>Aufheiz-Zuschlag – beim Aufheizen 1 K höher vorgeben, damit die Thermostate nicht zu früh drosseln</Schalter>
        <Schalter an={f.pu} set={(v) => setF({ ...f, pu: v })}>Pünktlich warm – Absenkung nachts begrenzen, wenn es sonst zu spät warm wird (kostet etwas mehr)</Schalter>
      </div>
      <p className="hl-info">Gelernt: Aufheizen {rate(ra.auf, ra.n_auf)} · Abkühlen {rate(ra.ab, ra.n_ab)}.<br />
        Kessel-Tagbetrieb {st.einst.kessel_von}–{st.einst.kessel_bis} (Einstellungen → Allgemein). Der Sollwert-Ausgleich gleicht aus, dass Homematic meist knapp unter dem Soll bleibt.</p>
      <div className="dialog-fuss">
        <button className="knopf leise" onClick={props.zu}>Abbrechen</button>
        <button className="knopf haupt" onClick={speichern}>Speichern</button>
      </div>
    </Dialog>
  );
}

export function Raeume(props: Props) {
  const { st } = props;
  const [offen, setOffen] = React.useState<Record<string, number>>({});
  const timer = React.useRef<Record<string, number>>({});
  const [dlg, setDlg] = React.useState<{ art: "waermer" | "pause" | "plan"; id: string } | null>(null);

  React.useEffect(() => props.setPause(dlg !== null), [dlg]);

  // Ziel in 0,5-Schritten verstellen; erst nach 1,2 s Ruhe wird gesendet (wie in Heizlog)
  function stellen(id: string, d: number) {
    const r = st.raeume.find((x) => x.id === id)!;
    const basis = offen[id] ?? (st.steuerung && !r.gesperrt ? r.ziel : r.soll) ?? 20;
    const w = Math.max(5, Math.min(25, Math.round((basis + d) * 2) / 2));
    setOffen((o) => ({ ...o, [id]: w }));
    clearTimeout(timer.current[id]);
    timer.current[id] = window.setTimeout(async () => {
      await props.befehl({ typ: "soll", raum: id, wert: w }, `${r.name}: ${fmt(w)} °C bis zum nächsten Planwechsel`);
      setOffen((o) => {
        const neu = { ...o };
        delete neu[id];
        return neu;
      });
    }, 1200);
  }

  if (!st.raeume.length)
    return <div className="leer">{st.verbunden ? "Keine Räume mit Heizkörperthermostaten gefunden." : "Verbinde mit Homematic …"}</div>;

  const r = dlg ? st.raeume.find((x) => x.id === dlg.id) : undefined;
  return (
    <div className="hl-raster">
      {st.raeume.map((x) => (
        <RaumKarte key={x.id} {...props} r={x} offen={offen[x.id]} stellen={stellen}
          dauer={(id, art) => setDlg({ id, art })} plan={(id) => setDlg({ id, art: "plan" })} />
      ))}
      {st.ohne_raum.length > 0 && (
        <div className="karte hl-raum">
          <div className="hl-kopfzeile"><h3>Ohne Raum</h3></div>
          {st.ohne_raum.map((t) => <Ventil key={t.name} name={t.name} ventil={t.ventil} />)}
          <p className="hl-info">Diese Thermostate sind in Homematic keinem Raum zugeordnet und werden nicht gesteuert.</p>
        </div>
      )}
      {r && dlg && dlg.art !== "plan" && <DauerDialog {...props} r={r} art={dlg.art} zu={() => setDlg(null)} />}
      {r && dlg?.art === "plan" && <PlanDialog {...props} r={r} zu={() => setDlg(null)} />}
    </div>
  );
}
