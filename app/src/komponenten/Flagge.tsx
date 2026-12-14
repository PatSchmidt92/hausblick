// Kleine Länderflaggen als SVG. Flaggen-Emojis kann Windows nicht anzeigen
// (dort stehen dann nur Buchstaben wie „DE“), deshalb zeichnen wir sie selbst.
// Vereinfacht, damit sie auch in 20 Pixel Breite gut erkennbar sind.
import type { ReactNode } from "react";

const B = 30, H = 20; // Seitenverhältnis 3:2

const quer = (...farben: string[]) => farben.map((f, i) => <rect key={i} y={(H / farben.length) * i} width={B} height={H / farben.length + 0.1} fill={f} />);
const hoch = (...farben: string[]) => farben.map((f, i) => <rect key={i} x={(B / farben.length) * i} width={B / farben.length + 0.1} height={H} fill={f} />);
const stern = (cx: number, cy: number, r: number, fill: string) => {
  const p = Array.from({ length: 10 }, (_, i) => {
    const w = (i * 36 - 90) * Math.PI / 180, rr = i % 2 ? r * 0.4 : r;
    return `${(cx + rr * Math.cos(w)).toFixed(2)},${(cy + rr * Math.sin(w)).toFixed(2)}`;
  });
  return <polygon points={p.join(" ")} fill={fill} />;
};
const nordisch = (grund: string, kreuz: string, innen?: string) => (
  <>
    <rect width={B} height={H} fill={grund} />
    <rect x="8" width={innen ? 6 : 4} height={H} fill={kreuz} /><rect y={innen ? 7 : 8} width={B} height={innen ? 6 : 4} fill={kreuz} />
    {innen && <><rect x="9.5" width="3" height={H} fill={innen} /><rect y="8.5" width={B} height="3" fill={innen} /></>}
  </>
);
// Union Jack (vereinfacht), z. B. für die Ecke von Australien/Neuseeland
const unionJack = (
  <g>
    <rect width={B} height={H} fill="#012169" />
    <path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />
    <path d="M0 0L30 20M30 0L0 20" stroke="#C8102E" strokeWidth="1.5" />
    <path d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="6" />
    <path d="M15 0V20M0 10H30" stroke="#C8102E" strokeWidth="3.5" />
  </g>
);

const FLAGGEN: Record<string, ReactNode> = {
  DE: quer("#000", "#DD0000", "#FFCE00"),
  NL: quer("#AE1C28", "#fff", "#21468B"),
  AT: quer("#C8102E", "#fff", "#C8102E"),
  HU: quer("#CE2939", "#fff", "#477050"),
  LT: quer("#FDB913", "#006A44", "#C1272D"),
  LV: <><rect width={B} height={H} fill="#9E3039" /><rect y="8" width={B} height="4" fill="#fff" /></>,
  BE: hoch("#000", "#FDDA24", "#EF3340"),
  IE: hoch("#169B62", "#fff", "#FF883E"),
  FR: hoch("#0055A4", "#fff", "#EF4135"),
  IT: hoch("#009246", "#fff", "#CE2B37"),
  PL: quer("#fff", "#DC143C"),
  CZ: <>{quer("#fff", "#D7141A")}<path d="M0 0L15 10L0 20Z" fill="#11457E" /></>,
  SE: nordisch("#006AA7", "#FECC00"),
  NO: nordisch("#BA0C2F", "#fff", "#00205B"),
  DK: nordisch("#C8102E", "#fff"),
  FI: nordisch("#fff", "#002F6C"),
  ES: <><rect width={B} height={H} fill="#AA151B" /><rect y="5" width={B} height="10" fill="#F1BF00" /></>,
  PT: <><rect width={B} height={H} fill="#FF0000" /><rect width="12" height={H} fill="#006600" /><circle cx="12" cy="10" r="4" fill="#FFCC00" /><circle cx="12" cy="10" r="2.4" fill="#fff" stroke="#FF0000" strokeWidth="0.8" /></>,
  ENG: <><rect width={B} height={H} fill="#fff" /><rect x="13" width="4" height={H} fill="#CE1124" /><rect y="8" width={B} height="4" fill="#CE1124" /></>,
  SCO: <><rect width={B} height={H} fill="#0065BD" /><path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="3.5" /></>,
  WLS: <>{quer("#fff", "#00B140")}<path d="M7 14c2-5 5-7 9-7l2-3 1 3 4 1-3 2 1 4-3-2c-2 3-6 4-11 2z" fill="#D30731" /></>,
  NIR: <><rect width={B} height={H} fill="#fff" /><rect x="13" width="4" height={H} fill="#CE1124" /><rect y="8" width={B} height="4" fill="#CE1124" />{stern(15, 10, 3.6, "#fff")}<circle cx="15" cy="10.3" r="1.4" fill="#CE1124" /></>,
  TR: <><rect width={B} height={H} fill="#E30A17" /><circle cx="11" cy="10" r="5" fill="#fff" /><circle cx="12.3" cy="10" r="4" fill="#E30A17" />{stern(17.5, 10, 2.4, "#fff")}</>,
  JP: <><rect width={B} height={H} fill="#fff" /><circle cx="15" cy="10" r="6" fill="#BC002D" /></>,
  CN: <><rect width={B} height={H} fill="#EE1C25" />{stern(5, 5, 3, "#FFFF00")}{stern(10, 2, 1, "#FFFF00")}{stern(12, 4, 1, "#FFFF00")}{stern(12, 7, 1, "#FFFF00")}{stern(10, 9, 1, "#FFFF00")}</>,
  HK: <><rect width={B} height={H} fill="#DE2910" />{[0, 72, 144, 216, 288].map((w) => <ellipse key={w} cx="15" cy="7" rx="1.6" ry="3" fill="#fff" transform={`rotate(${w} 15 10)`} />)}</>,
  MO: <><rect width={B} height={H} fill="#00785E" /><path d="M10 13q5-6 10 0q-5 2-10 0z" fill="#fff" /><rect x="9" y="14" width="12" height="1" fill="#fff" />{stern(15, 5, 1.6, "#FBD116")}</>,
  PH: <><rect width={B} height="10" fill="#0038A8" /><rect y="10" width={B} height="10" fill="#CE1126" /><path d="M0 0L17 10L0 20Z" fill="#fff" /><circle cx="5.5" cy="10" r="2.2" fill="#FCD116" /></>,
  IN: <>{quer("#FF9933", "#fff", "#138808")}<circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" strokeWidth="0.8" /></>,
  KE: <>{quer("#000", "#BB0000", "#006600")}<rect y="6" width={B} height="1" fill="#fff" /><rect y="13" width={B} height="1" fill="#fff" /><ellipse cx="15" cy="10" rx="3.2" ry="6.5" fill="#BB0000" stroke="#000" strokeWidth="0.6" /></>,
  ZA: <><rect width={B} height={H} fill="#fff" /><rect width={B} height="7" fill="#E03C31" /><rect y="13" width={B} height="7" fill="#001489" /><path d="M0 0L13 10L0 20Z" fill="#FFB81C" /><path d="M0 2.5L10 10L0 17.5Z" fill="#000" /><path d="M0 1L13 8.5H30V11.5H13L0 19V16L9.5 10L0 4Z" fill="#007749" /></>,
  US: <>{Array.from({ length: 13 }, (_, i) => <rect key={i} y={(H / 13) * i} width={B} height={H / 13 + 0.05} fill={i % 2 ? "#fff" : "#B22234"} />)}<rect width="13" height={(H / 13) * 7} fill="#3C3B6E" /></>,
  CA: <><rect width={B} height={H} fill="#fff" /><rect width="7.5" height={H} fill="#D80621" /><rect x="22.5" width="7.5" height={H} fill="#D80621" /><path d="M15 4l1.2 2.4 1.6-.6-.6 3.2 2-1.6.4 1.2 1.6-.4-1 2.4.8.6-3.6 2.4.4 1.4H15.4v2h-.8v-2h-2.4l.4-1.4-3.6-2.4.8-.6-1-2.4 1.6.4.4-1.2 2 1.6-.6-3.2 1.6.6z" fill="#D80621" /></>,
  AR: <>{quer("#74ACDF", "#fff", "#74ACDF")}<circle cx="15" cy="10" r="2" fill="#F6B40E" /></>,
  AU: <><rect width={B} height={H} fill="#00008B" /><svg width="15" height="10" viewBox="0 0 30 20">{unionJack}</svg>{stern(7.5, 15.5, 2.4, "#fff")}{stern(22, 5, 1.2, "#fff")}{stern(25, 9, 1.2, "#fff")}{stern(22, 15, 1.2, "#fff")}{stern(19, 9.5, 1.2, "#fff")}</>,
  NZ: <><rect width={B} height={H} fill="#012169" /><svg width="15" height="10" viewBox="0 0 30 20">{unionJack}</svg>{stern(22, 5, 1.3, "#C8102E")}{stern(25, 9, 1.3, "#C8102E")}{stern(22, 16, 1.3, "#C8102E")}{stern(19.5, 9.5, 1.1, "#C8102E")}</>,
  GB: unionJack,
};

export function Flagge(props: { land?: string; titel?: string }) {
  const inhalt = props.land ? FLAGGEN[props.land] : undefined;
  if (!inhalt) return props.land ? <span className="flagge-text">{props.land}</span> : null;
  return (
    <svg className="flagge" viewBox={`0 0 ${B} ${H}`} width="21" height="14" role="img" aria-label={props.titel ?? props.land}>
      {inhalt}
      <rect width={B} height={H} fill="none" stroke="rgba(0,0,0,0.18)" strokeWidth="1" />
    </svg>
  );
}
