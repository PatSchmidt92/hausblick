import React from "react";
import type { Session } from "@supabase/supabase-js";
import { demoModus, supabase } from "./daten/supabase";
import { useAbgleich, useEinkauf, useEinstellungen, useJetzt, useTermine, useVorraete, useWetter } from "./hooks/daten";
import { PersonenAnbieter } from "./daten/personen";
import { Einstellungen } from "./komponenten/Einstellungen";
import type { Termin } from "./typen";
import { knappeVorraete } from "./logik/vorraete";
import { Kopfzeile } from "./komponenten/Kopfzeile";
import { Wochenansicht } from "./komponenten/Wochenansicht";
import { Einkauf } from "./komponenten/Einkauf";
import { Vorraete } from "./komponenten/Vorraete";
import { Dialog } from "./komponenten/Dialog";
import { WetterDialog } from "./komponenten/WetterDialog";
import { TerminDialog } from "./komponenten/TerminDialog";
import { Login } from "./komponenten/Login";
import { Heizung, ZuhauseKachel } from "./heizung/Heizung";

// Ist der Bildschirm schmal (Handy)? Dann gibt es unten Reiter statt alles nebeneinander.
function useIstHandy() {
  const abfrage = "(max-width: 760px)";
  const [handy, setHandy] = React.useState(() => matchMedia(abfrage).matches);
  React.useEffect(() => {
    const m = matchMedia(abfrage);
    const aendern = () => setHandy(m.matches);
    m.addEventListener("change", aendern);
    return () => m.removeEventListener("change", aendern);
  }, []);
  return handy;
}

type Reiter = "woche" | "einkauf" | "vorraete" | "heizung";
type Fenster = "wetter" | "termin" | "vorraete" | "heizung" | "einstellungen" | null;

function Hauptseite() {
  const jetzt = useJetzt();
  const handy = useIstHandy();
  const { termine, eintragen, aendern, fehler: terminFehler } = useTermine();
  const einstellungen = useEinstellungen();
  const [bearbeiteTermin, setBearbeiteTermin] = React.useState<Termin | undefined>(undefined);
  const einkauf = useEinkauf();
  const vorraete = useVorraete();
  const wetter = useWetter();
  const abgleich = useAbgleich();
  const knapp = knappeVorraete(vorraete.liste);

  const [reiter, setReiter] = React.useState<Reiter>("woche");
  const [fenster, setFenster] = React.useState<Fenster>(null);
  const zu = React.useCallback(() => setFenster(null), []);
  const neuerTermin = () => { setBearbeiteTermin(undefined); setFenster("termin"); };
  const terminBearbeiten = (t: Termin) => { setBearbeiteTermin(t); setFenster("termin"); };

  const woche = <Wochenansicht termine={termine} jetzt={jetzt} onNeu={neuerTermin} onBearbeiten={terminBearbeiten} />;
  const liste = (
    <Einkauf liste={einkauf.liste} knapp={knapp} hinzufuegen={einkauf.hinzufuegen} umschalten={einkauf.umschalten}
      erledigteEntfernen={einkauf.erledigteEntfernen} umbenennen={einkauf.umbenennen} loeschen={einkauf.loeschen} onVorraete={handy ? undefined : () => setFenster("vorraete")} />
  );
  const fehler = abgleich.fehler ?? terminFehler ?? einkauf.fehler ?? vorraete.fehler;

  return (
    <PersonenAnbieter namen={einstellungen.namen}>
    <div className={"seite" + (handy ? " handy" : "")}>
      <Kopfzeile titel={einstellungen.titel} jetzt={jetzt} wetter={wetter} onWetter={() => setFenster("wetter")} onEinstellungen={() => setFenster("einstellungen")} onAbgleich={abgleich.starten} abgleichLaeuft={abgleich.laeuft} demo={demoModus} />
      {fehler && <div className="hinweis-band">{fehler === abgleich.fehler ? fehler : "Verbindungsproblem: " + fehler}</div>}

      {handy ? (
        <main className="handy-inhalt">
          {reiter === "woche" && woche}
          {reiter === "einkauf" && liste}
          {reiter === "vorraete" && <section className="karte"><h2 className="kachel-titel">Vorräte</h2><Vorraete liste={vorraete.liste} aendern={vorraete.aendern} speichern={vorraete.speichern} loeschen={vorraete.loeschen} /></section>}
          {reiter === "heizung" && <Heizung />}
        </main>
      ) : (
        <main className="haupt">
          {woche}
          <aside className="seitenleiste">
            <ZuhauseKachel onOeffnen={() => setFenster("heizung")} />
            {liste}
          </aside>
        </main>
      )}

      {handy && (
        <nav className="reiter" aria-label="Bereiche">
          {([["woche", "Woche"], ["einkauf", "Einkauf"], ["vorraete", "Vorräte"], ["heizung", "Heizung"]] as [Reiter, string][]).map(([k, name]) => (
            <button key={k} className={reiter === k ? "an" : ""} onClick={() => setReiter(k)}>{name}</button>
          ))}
        </nav>
      )}

      {fenster === "wetter" && wetter && <WetterDialog wetter={wetter} ort={einstellungen.ort} onSchliessen={zu} />}
      {fenster === "termin" && <TerminDialog key={bearbeiteTermin?.uid ?? "neu"} termin={bearbeiteTermin} onSpeichern={eintragen} onAendern={aendern} onSchliessen={zu} />}
      {fenster === "einstellungen" && <Einstellungen titel={einstellungen.titel} ort={einstellungen.ort} onSpeichern={einstellungen.speichern} onSchliessen={zu} />}
      {fenster === "vorraete" && (
        <Dialog titel="Unsere Vorräte" onSchliessen={zu}><Vorraete liste={vorraete.liste} aendern={vorraete.aendern} speichern={vorraete.speichern} loeschen={vorraete.loeschen} /></Dialog>
      )}
      {fenster === "heizung" && <Dialog titel="Unser Zuhause" unterzeile="Heizlog" onSchliessen={zu}><Heizung /></Dialog>}
    </div>
    </PersonenAnbieter>
  );
}

export default function App() {
  // Im Demo-Modus gibt es keine Anmeldung.
  const [session, setSession] = React.useState<Session | null | undefined>(demoModus ? null : undefined);

  React.useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_ereignis, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (demoModus) return <Hauptseite />;
  if (session === undefined) return <div className="leer">Lade …</div>;
  if (session === null) return <Login />;
  return <Hauptseite />;
}
