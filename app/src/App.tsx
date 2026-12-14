import React from "react";
import type { Session } from "@supabase/supabase-js";
import { demoModus, supabase } from "./daten/supabase";
import { useAbgleich, useEinkauf, useEinstellungen, useJetzt, useMuell, useOeltank, usePinnwand, useTemperaturen, useTermine, useTurnier, useVorraete, useWetter } from "./hooks/daten";
import { auswerten } from "./logik/oel";
import { MuellBand } from "./komponenten/Muell";
import { DartsBand, DartsFenster } from "./komponenten/Darts";
import { turnierAktiv } from "./logik/darts";
import { Pinnwand } from "./komponenten/Pinnwand";
import { Oeltank } from "./komponenten/Oeltank";
import { Nachtbild, useNachtmodus } from "./komponenten/Nachtmodus";
import { Bildschirmtastatur } from "./komponenten/Bildschirmtastatur";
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

type Reiter = "woche" | "pinnwand" | "einkauf" | "vorraete" | "heizung";
type Fenster = "wetter" | "termin" | "vorraete" | "heizung" | "einstellungen" | "oel" | "darts" | null;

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
  const muell = useMuell();
  const pinnwand = usePinnwand();
  const oel = useOeltank();
  const temperaturen = useTemperaturen();
  const oelStand = auswerten(oel.liste, einstellungen.tank, temperaturen);
  const darts = useTurnier("darts-wm-2027");
  const dartsAn = turnierAktiv(darts, jetzt);
  const nacht = useNachtmodus(jetzt, einstellungen.nacht, wetter?.sonne);

  const [reiter, setReiter] = React.useState<Reiter>("woche");
  const [fenster, setFenster] = React.useState<Fenster>(null);
  const zu = React.useCallback(() => setFenster(null), []);
  const neuerTermin = () => { setBearbeiteTermin(undefined); setFenster("termin"); };
  const terminBearbeiten = (t: Termin) => { setBearbeiteTermin(t); setFenster("termin"); };

  const woche = <Wochenansicht termine={termine} muell={muell.liste} jetzt={jetzt} onNeu={neuerTermin} onBearbeiten={terminBearbeiten} />;
  const liste = (
    <Einkauf liste={einkauf.liste} knapp={knapp} hinzufuegen={einkauf.hinzufuegen} umschalten={einkauf.umschalten}
      erledigteEntfernen={einkauf.erledigteEntfernen} umbenennen={einkauf.umbenennen} loeschen={einkauf.loeschen} onVorraete={handy ? undefined : () => setFenster("vorraete")} />
  );
  const pinn = <Pinnwand liste={pinnwand.liste} anheften={pinnwand.anheften} abhaengen={pinnwand.abhaengen} kompakt={!handy} />;
  const oeltank = <Oeltank liste={oel.liste} tank={einstellungen.tank} wetter={temperaturen} eintragen={oel.eintragen} loeschen={oel.loeschen} tankSpeichern={(tank) => einstellungen.teilSpeichern({ tank })} />;
  const oelKurz = oelStand.aktuell ? { liter: oelStand.aktuell.liter, reichtBis: oelStand.reichtBis, knapp: oelStand.tageBisReserve != null && oelStand.tageBisReserve < 45 } : null;
  const fehlerText = abgleich.fehler ?? terminFehler ?? einkauf.fehler ?? vorraete.fehler ?? muell.fehler ?? pinnwand.fehler ?? oel.fehler;
  const baender = (
    <>
      <MuellBand liste={muell.liste} jetzt={jetzt} onRaus={muell.rausgestellt} />
      {darts && dartsAn && <DartsBand turnier={darts} jetzt={jetzt} onOeffnen={() => setFenster("darts")} />}
      {fehlerText && <div className="hinweis-band">{fehlerText === abgleich.fehler || fehlerText.startsWith("Keine Verbindung") ? fehlerText : "Verbindungsproblem: " + fehlerText}</div>}
    </>
  );

  return (
    <PersonenAnbieter namen={einstellungen.namen}>
    <div className={"seite" + (handy ? " handy" : "")}>
      {handy ? (
        <>
          <Kopfzeile titel={einstellungen.titel} jetzt={jetzt} wetter={wetter} onWetter={() => setFenster("wetter")} onEinstellungen={() => setFenster("einstellungen")} onAbgleich={abgleich.starten} abgleichLaeuft={abgleich.laeuft} demo={demoModus} />
          {baender}
          <main className="handy-inhalt">
            {reiter === "woche" && woche}
            {reiter === "pinnwand" && pinn}
            {reiter === "einkauf" && liste}
            {reiter === "vorraete" && <section className="karte"><h2 className="kachel-titel">Vorräte</h2><Vorraete liste={vorraete.liste} aendern={vorraete.aendern} speichern={vorraete.speichern} loeschen={vorraete.loeschen} /></section>}
            {reiter === "heizung" && (
              <>
                <section className="karte"><h2 className="kachel-titel">Öltank</h2>{oeltank}</section>
                <Heizung />
              </>
            )}
          </main>
        </>
      ) : (
        // Display/PC: links Kopfzeile + Woche, rechts die Seitenleiste über die volle Höhe
        <main className="haupt">
          <div className="links">
            <Kopfzeile titel={einstellungen.titel} jetzt={jetzt} wetter={wetter} onWetter={() => setFenster("wetter")} onEinstellungen={() => setFenster("einstellungen")} onAbgleich={abgleich.starten} abgleichLaeuft={abgleich.laeuft} demo={demoModus} />
            {baender}
            {woche}
          </div>
          <aside className="seitenleiste">
            <ZuhauseKachel onOeffnen={() => setFenster("heizung")} oel={oelKurz} onOel={() => setFenster("oel")} />
            {pinn}
            {liste}
          </aside>
        </main>
      )}

      {handy && (
        <nav className="reiter" aria-label="Bereiche">
          {([["woche", "Woche"], ["pinnwand", "Pinnwand"], ["einkauf", "Einkauf"], ["vorraete", "Vorräte"], ["heizung", "Heizung"]] as [Reiter, string][]).map(([k, name]) => (
            <button key={k} className={reiter === k ? "an" : ""} onClick={() => setReiter(k)}>{name}</button>
          ))}
        </nav>
      )}

      {fenster === "wetter" && wetter && <WetterDialog wetter={wetter} ort={einstellungen.ort} onSchliessen={zu} />}
      {fenster === "termin" && <TerminDialog key={bearbeiteTermin?.uid ?? "neu"} termin={bearbeiteTermin} onSpeichern={eintragen} onAendern={aendern} onSchliessen={zu} />}
      {fenster === "einstellungen" && <Einstellungen titel={einstellungen.titel} ort={einstellungen.ort} onSpeichern={einstellungen.speichern} onSchliessen={zu}
        muell={muell.liste} onMuellImport={muell.importieren}
        nacht={einstellungen.nacht} sonne={wetter?.sonne} onNachtSpeichern={(z) => einstellungen.teilSpeichern({ nacht: z })} onNachtTesten={nacht.testen} />}
      {fenster === "darts" && darts && <Dialog titel={darts.titel} unterzeile="Alexandra Palace, London" onSchliessen={zu}><DartsFenster turnier={darts} jetzt={jetzt} demo={demoModus} /></Dialog>}
      {fenster === "oel" && <Dialog titel="Öltank" onSchliessen={zu}>{oeltank}</Dialog>}
      {fenster === "vorraete" && (
        <Dialog titel="Unsere Vorräte" onSchliessen={zu}><Vorraete liste={vorraete.liste} aendern={vorraete.aendern} speichern={vorraete.speichern} loeschen={vorraete.loeschen} /></Dialog>
      )}
      {fenster === "heizung" && <Dialog titel="Unser Zuhause" unterzeile="Heizlog" onSchliessen={zu}><Heizung /></Dialog>}
      {nacht.stufe === "abend" && <div className="dimmer" aria-hidden="true" />}
      {nacht.stufe === "nacht" && <Nachtbild jetzt={jetzt} muell={muell.liste} onWecken={nacht.wecken} />}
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

  const inhalt = demoModus ? <Hauptseite /> : session === undefined ? <div className="leer">Lade …</div> : session === null ? <Login /> : <Hauptseite />;
  return (
    <>
      {inhalt}
      <Bildschirmtastatur />
    </>
  );
}
