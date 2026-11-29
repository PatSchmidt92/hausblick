// Nachtmodus fürs Flur-Display: abends gedimmt, nachts fast schwarz.
// Antippen weckt das Display für zwei Minuten.
import React from "react";
import type { Muelltermin, Nachtzeiten, Sonne } from "../typen";
import { helligkeit, istFlurDisplay, type Helligkeit } from "../logik/nacht";
import { muellHinweis } from "../logik/muell";
import { Tonne } from "./Muell";

const WACH_MS = 2 * 60_000;

export function useNachtmodus(jetzt: Date, zeiten: Nachtzeiten, sonne?: Sonne[]) {
  const [wachBis, setWachBis] = React.useState(0);
  const [test, setTest] = React.useState(false); // „Jetzt ausprobieren“ aus den Einstellungen
  const aktiv = istFlurDisplay() || test;
  let stufe: Helligkeit = aktiv ? helligkeit(jetzt, zeiten, sonne) : "tag";
  if (test) stufe = "nacht";
  if (Date.now() < wachBis) stufe = stufe === "nacht" ? "abend" : stufe;
  return {
    stufe,
    wecken: () => { setWachBis(Date.now() + WACH_MS); setTest(false); },
    testen: () => setTest(true),
  };
}

// Der fast schwarze Bildschirm: nur Uhrzeit und, falls nötig, der Müll-Hinweis
export function Nachtbild(props: { jetzt: Date; muell: Muelltermin[]; onWecken: () => void }) {
  const zeit = props.jetzt.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  const m = muellHinweis(props.muell, props.jetzt);
  return (
    <button className="nachtbild" onClick={props.onWecken} aria-label="Display aufwecken">
      <span className="nacht-uhr">{zeit}</span>
      {m && (
        <span className="nacht-muell">
          {m.termine.map((t) => <Tonne key={t.id} art={t.art} groesse={26} />)}
          {m.wann}: {m.termine.map((t) => t.name).join(" + ")}
        </span>
      )}
      <span className="nacht-tipp">Antippen zum Aufwecken</span>
    </button>
  );
}
