// Bereich "Verlauf" – das Diagramm aus Heizlog: Soll, Ist und Ventilöffnung.
// Gezeichnet wird wie im Original auf ein <canvas>.
import React from "react";
import { holeVerlauf, type Status, type Verlauf as VerlaufDaten } from "./api";
import { fmt } from "./helfer";

const FARBEN = { soll: "#3E6FB0", ist: "#D9734A", ventile: ["#3F7D5C", "#B4632A", "#8B5CF6"], muted: "#6B4E55", linie: "#F0E4DA" };

export function Verlauf(props: { st: Status }) {
  const namen = props.st.verlauf_raeume;
  const [raum, setRaum] = React.useState<string | null>(null);
  const [stunden, setStunden] = React.useState(24);
  const [daten, setDaten] = React.useState<VerlaufDaten>({ punkte: [], thermostate: [] });
  const [hover, setHover] = React.useState<number | null>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const geo = React.useRef<{ X: (t: number) => number; P: { ts: number }[]; w: number } | null>(null);

  const aktiv = raum && namen.includes(raum) ? raum : namen.find((x) => /wohn/i.test(x)) || namen[0] || null;

  // Neu laden, wenn Raum, Zeitraum oder die Zahl der Messungen sich ändert (wie in Heizlog)
  React.useEffect(() => {
    if (!aktiv) return;
    holeVerlauf(aktiv, stunden).then(setDaten).catch(() => {});
  }, [aktiv, stunden, props.st.messungen]);

  const zeichne = React.useCallback(() => {
    const cv = canvas.current;
    if (!cv || !cv.clientWidth) return;
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    cv.width = w * dpr;
    cv.height = h * dpr;
    const c = cv.getContext("2d")!;
    c.scale(dpr, dpr);
    c.clearRect(0, 0, w, h);
    c.font = '13px "Nunito", system-ui, sans-serif';
    const P = daten.punkte.map((p) => ({ ...p, ts: new Date(p.t).getTime() }));
    if (!P.length) {
      c.fillStyle = FARBEN.muted;
      c.textAlign = "center";
      c.fillText("Für diesen Raum und Zeitraum gibt es noch keine Aufzeichnung.", w / 2, h / 2);
      geo.current = null;
      return;
    }
    const L = 46, R = 46, T = 12, B = 28, ende = Date.now(), start = ende - stunden * 3600e3;
    const temps = P.flatMap((p) => [p.soll, p.ist]).filter((v): v is number => v != null && v > 6);
    let tmin = Math.floor(Math.min(...temps) - 0.5), tmax = Math.ceil(Math.max(...temps) + 0.5);
    if (tmax - tmin < 3) {
      const m = (tmax + tmin) / 2;
      tmin = Math.floor(m - 1.5);
      tmax = tmin + 3;
    }
    const X = (t: number) => L + ((t - start) / (ende - start)) * (w - L - R);
    const YT = (v: number) => T + ((tmax - Math.max(v, tmin)) / (tmax - tmin)) * (h - T - B);
    const YV = (v: number) => T + ((100 - v) / 100) * (h - T - B);

    // Raster und Beschriftung
    c.strokeStyle = FARBEN.linie;
    c.lineWidth = 1;
    c.fillStyle = FARBEN.muted;
    c.textAlign = "right";
    c.textBaseline = "middle";
    const tstep = tmax - tmin > 8 ? 2 : 1;
    for (let v = tmin; v <= tmax; v += tstep) {
      const y = Math.round(YT(v)) + 0.5;
      c.beginPath(); c.moveTo(L, y); c.lineTo(w - R, y); c.stroke();
      c.fillText(v + " °", L - 8, y);
    }
    c.textAlign = "left";
    for (const v of [0, 50, 100]) c.fillText(v + " %", w - R + 8, YV(v));
    let hstep = stunden <= 6 ? 1 : stunden <= 24 ? 3 : stunden <= 72 ? 12 : 24;
    while ((w - L - R) / (stunden / hstep) < 55 && hstep < 24) hstep = hstep < 3 ? 3 : hstep < 6 ? 6 : hstep < 12 ? 12 : 24;
    const t0 = new Date(start);
    t0.setMinutes(0, 0, 0);
    c.textAlign = "center";
    c.textBaseline = "top";
    for (let t = t0.getTime() + 3600e3; t <= ende; t += 3600e3) {
      const d = new Date(t);
      if (d.getHours() % hstep) continue;
      const x = Math.round(X(t)) + 0.5;
      c.beginPath(); c.moveTo(x, T); c.lineTo(x, h - B); c.stroke();
      c.fillText(d.getHours() === 0 && stunden > 24 ? d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }) : String(d.getHours()).padStart(2, "0") + ":00", x, h - B + 8);
    }

    // Treppenlinien mit Lücken, wenn Messungen fehlen
    const luecke = Math.max(3 * props.st.intervall * 60e3, 20 * 60e3);
    const stufen = (wv: (p: (typeof P)[number]) => number | null | undefined, Y: (v: number) => number, fuellen: boolean) => {
      let seg: [number, number][] = [];
      const segs: [number, number][][] = [];
      P.forEach((p, i) => {
        const v = wv(p);
        if (v == null || (i && p.ts - P[i - 1].ts > luecke)) {
          if (seg.length) segs.push(seg);
          seg = [];
        }
        if (v != null) seg.push([p.ts, v]);
      });
      if (seg.length) segs.push(seg);
      for (const s of segs) {
        c.beginPath();
        s.forEach(([t, v], i) => {
          const x = X(t), y = Y(v);
          if (!i) {
            if (fuellen) { c.moveTo(x, YV(0)); c.lineTo(x, y); } else c.moveTo(x, y);
          } else {
            c.lineTo(x, Y(s[i - 1][1]));
            c.lineTo(x, y);
          }
        });
        const [tl, vl] = s[s.length - 1];
        const xe = Math.min(X(tl + Math.min(luecke / 3, 10 * 60e3)), X(ende));
        c.lineTo(xe, Y(vl));
        if (fuellen) { c.lineTo(xe, YV(0)); c.closePath(); c.fill(); }
        c.stroke();
      }
    };
    daten.thermostate.forEach((n, i) => {
      const f = FARBEN.ventile[i % 3];
      c.fillStyle = f + "18";
      c.strokeStyle = f;
      c.lineWidth = 1.2;
      stufen((p) => p.v[n], YV, true);
    });
    c.lineWidth = 2;
    c.strokeStyle = FARBEN.soll;
    stufen((p) => p.soll, YT, false);
    c.strokeStyle = FARBEN.ist;
    c.lineWidth = 2.5;
    c.beginPath();
    let an = false;
    P.forEach((p, i) => {
      if (p.ist == null || (i && p.ts - P[i - 1].ts > luecke)) an = false;
      if (p.ist == null) return;
      if (an) c.lineTo(X(p.ts), YT(p.ist)); else c.moveTo(X(p.ts), YT(p.ist));
      an = true;
    });
    c.stroke();
    geo.current = { X, P, w };
    if (hover != null && P[hover]) {
      const x = Math.round(X(P[hover].ts)) + 0.5;
      c.strokeStyle = FARBEN.muted;
      c.lineWidth = 1;
      c.setLineDash([3, 3]);
      c.beginPath(); c.moveTo(x, T); c.lineTo(x, h - B); c.stroke();
      c.setLineDash([]);
    }
  }, [daten, stunden, hover, props.st.intervall]);

  React.useEffect(() => {
    zeichne();
    window.addEventListener("resize", zeichne);
    return () => window.removeEventListener("resize", zeichne);
  }, [zeichne]);

  // Finger oder Maus über dem Diagramm: nächsten Messpunkt anzeigen
  function zeigen(clientX: number) {
    const g = geo.current, cv = canvas.current;
    if (!g || !cv) return;
    const mx = clientX - cv.getBoundingClientRect().left;
    let best: number | null = null, bd = 1e9;
    g.P.forEach((p, i) => {
      const d = Math.abs(g.X(p.ts) - mx);
      if (d < bd) { bd = d; best = i; }
    });
    setHover(best == null || bd > 40 ? null : best);
  }
  const p = hover != null ? daten.punkte[hover] : null;
  const tippX = p && geo.current ? Math.min(Math.max(geo.current.X(new Date(p.t).getTime()) + 12, 0), geo.current.w - 200) : 0;

  return (
    <div className="karte">
      <div className="hl-kal-kopf">
        <div className="hl-tabs">
          {namen.map((x) => <button key={x} className={"knopf klein" + (x === aktiv ? " aktiv" : "")} onClick={() => setRaum(x)}>{x}</button>)}
        </div>
        <span className="spacer" />
        <div className="hl-tabs">
          {[[6, "6 h"], [24, "24 h"], [72, "3 Tage"], [168, "7 Tage"]].map(([h, t]) => (
            <button key={h} className={"knopf klein" + (h === stunden ? " aktiv" : "")} onClick={() => setStunden(h as number)}>{t}</button>
          ))}
        </div>
      </div>
      <div className="hl-diagramm" onMouseLeave={() => setHover(null)}>
        <canvas ref={canvas} onMouseMove={(e) => zeigen(e.clientX)} onTouchMove={(e) => zeigen(e.touches[0].clientX)} />
        {p && (
          <div className="hl-tipp" style={{ left: tippX }}>
            <b>{new Date(p.t).toLocaleString("de-DE", { weekday: "short", hour: "2-digit", minute: "2-digit" })}</b><br />
            Soll {fmt(p.soll)} °C · Ist {fmt(p.ist)} °C
            {daten.thermostate.map((n) => <React.Fragment key={n}><br />{n}: {p.v[n] == null ? "–" : fmt(p.v[n], 0) + " %"}</React.Fragment>)}
          </div>
        )}
      </div>
      <div className="hl-legende">
        <span><i style={{ background: FARBEN.soll }} />Soll</span>
        <span><i style={{ background: FARBEN.ist }} />Ist</span>
        {daten.thermostate.map((t, i) => <span key={t}><i style={{ background: FARBEN.ventile[i % 3], height: 8, opacity: 0.6 }} />Ventil {t}</span>)}
      </div>
    </div>
  );
}
