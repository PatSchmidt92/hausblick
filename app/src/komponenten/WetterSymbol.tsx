// Kleine Wettersymbole. Bright Sky liefert Namen wie "rain", "snow" oder "partly-cloudy-day".
// Jede Niederschlagsart sieht anders aus: Regen = Striche, Schnee = Sternchen,
// Schneeregen = beides, Hagel = Körner, Gewitter = Blitz.

// Eine Schneeflocke: drei gekreuzte Striche um (x, y)
function Flocke(props: { x: number; y: number }) {
  const { x, y } = props;
  const r = 3.6, q = r * 0.87, h = r / 2;
  return (
    <path
      d={`M${x} ${y - r}V${y + r}M${x - q} ${y - h}L${x + q} ${y + h}M${x - q} ${y + h}L${x + q} ${y - h}`}
      stroke="#5B8FD0" strokeWidth="1.8" strokeLinecap="round"
    />
  );
}

const Tropfen = (props: { x: number }) => (
  <path d={`M${props.x} 35l-2 6`} stroke="#4F86C6" strokeWidth="3" strokeLinecap="round" />
);

export function WetterSymbol(props: { symbol: string; groesse?: number }) {
  const g = props.groesse ?? 48;
  const s = props.symbol;
  const wolke = <path d="M16 38h20a7 7 0 0 0 0-14 9 9 0 0 0-17 3 6 6 0 0 0-3 11z" fill="#DCE6F2" stroke="#8FA6C2" strokeWidth="2" />;
  // Höhere, dunklere Wolke für alles mit Niederschlag
  const regenwolke = (hell = false) => (
    <path d="M12 30h22a7 7 0 0 0 0-14 9 9 0 0 0-17 3 6 6 0 0 0-5 11z" fill={hell ? "#E6EDF6" : "#C9D6E6"} stroke={hell ? "#8FA6C2" : "#7F97B6"} strokeWidth="2" />
  );

  let inhalt: React.ReactNode;
  if (s.includes("thunder")) {
    inhalt = (
      <>
        {regenwolke()}
        <path d="M25 29l-5 9h5l-3 8 8-11h-5l3-6z" fill="#F7C873" stroke="#D9A23D" strokeWidth="1.2" strokeLinejoin="round" />
        <Tropfen x={15} /><Tropfen x={35} />
      </>
    );
  } else if (s.includes("sleet")) {
    inhalt = (<>{regenwolke(true)}<Tropfen x={17} /><Flocke x={25} y={39} /><Tropfen x={34} /></>);
  } else if (s.includes("snow")) {
    inhalt = (<>{regenwolke(true)}<Flocke x={16} y={37} /><Flocke x={25} y={42} /><Flocke x={34} y={37} /></>);
  } else if (s.includes("hail")) {
    inhalt = (
      <>
        {regenwolke()}
        {[[16, 37], [25, 42], [34, 37], [21, 36], [30, 43]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="2.2" fill="#fff" stroke="#7F97B6" strokeWidth="1.5" />
        ))}
      </>
    );
  } else if (s.includes("rain")) {
    inhalt = (<>{regenwolke()}<Tropfen x={17} /><Tropfen x={25} /><Tropfen x={33} /></>);
  } else if (s === "clear-day") {
    inhalt = <circle cx="24" cy="24" r="11" fill="#F7C873" />;
  } else if (s.includes("night")) {
    inhalt = (
      <>
        <path d="M26 8a13 13 0 1 0 14 17A11 11 0 0 1 26 8z" fill="#F2D98A" />
        {s !== "clear-night" && wolke}
      </>
    );
  } else if (s.includes("partly")) {
    inhalt = (
      <>
        <circle cx="18" cy="18" r="9" fill="#F7C873" />
        {wolke}
      </>
    );
  } else if (s === "fog") {
    inhalt = (
      <>
        {wolke}
        <path d="M12 42h24M16 46h18" stroke="#8FA6C2" strokeWidth="2.5" strokeLinecap="round" />
      </>
    );
  } else {
    inhalt = wolke; // cloudy, wind, unbekannt
  }

  return (
    <svg width={g} height={g} viewBox="0 0 48 48" aria-hidden="true">
      {inhalt}
    </svg>
  );
}
