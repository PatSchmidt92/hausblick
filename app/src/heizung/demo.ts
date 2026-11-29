// Beispieldaten im Format von Heizlog – nur für den Demo-Modus am PC.
import type { Status, Verlauf } from "./api";

const jetzt = new Date();
const vor = (min: number) => new Date(jetzt.getTime() - min * 60000).toISOString();

export const demoStatus: Status = {
  version: "2 (Demo)", verbunden: true, fehler: null, steuerung: true, intervall: 5,
  letzte: vor(2), naechste_in: 180, messungen: 4812,
  raeume: [
    {
      id: "wz", name: "Wohnzimmer", ist: 20.4, soll: 20.5, ziel: 20.5, quelle: "Komfortplan", gesperrt: null, art: "plan",
      korrektur: 0, regelhilfe: false, kamin: true, ueber: null, fenster: "CLOSED", boost: false,
      naechster_wechsel: { zeit: "um 22:00", wert: 18 }, plan_heute: [["12:00", "22:00", 20.5]], plan_basis: 18,
      komfort: true, vorschau: null, raten: { auf: 0.9, ab: 0.35, n_auf: 6, n_ab: 5 },
      thermostate: [
        { name: "Fenster links", ventil: 34, am_ventil: 21.2, unerreichbar: false, batterie: false },
        { name: "Fenster rechts", ventil: 28, am_ventil: 21.0, unerreichbar: false, batterie: false },
      ],
      hinweise: [],
    },
    {
      id: "sz", name: "Schlafzimmer", ist: 19.0, soll: 20.0, ziel: 20.0, quelle: "Homematic-Profil", gesperrt: null, art: "plan",
      korrektur: 0.5, regelhilfe: true, kamin: false, ueber: null, fenster: "CLOSED", boost: false,
      naechster_wechsel: { zeit: "um 23:00", wert: 19 }, plan_heute: [["06:00", "08:00", 20], ["18:00", "23:00", 20]], plan_basis: 19,
      komfort: false, vorschau: null, raten: { auf: 0.7, ab: 0.3, n_auf: 4, n_ab: 4 },
      thermostate: [{ name: "Heizkörper", ventil: 72, am_ventil: 19.8, unerreichbar: false, batterie: true }],
      hinweise: ["Heizkörper: Batterie schwach"],
    },
  ],
  verlauf_raeume: ["Wohnzimmer", "Schlafzimmer"],
  urlaub: null, ohne_raum: [], kalender: [],
  protokoll: [
    { zeit: vor(40), raum: "Wohnzimmer", text: "Komfortzeit beginnt: 20,5 °C" },
    { zeit: vor(300), raum: "Schlafzimmer", text: "Regelhilfe +0,5 K" },
  ],
  einst: {
    urlaub_temp: 15, urlaub_vorlauf_h: 4, zuhause_tag: 5, waermer_k: 1, kessel_von: "05:30", kessel_bis: "24:00", intervall: 5,
    raeume: {
      wz: { regelhilfe: false, max_korrektur: 1.5, absenk: 17, vorlauf_h: 2, kamin: true, komfort: { an: true, werktags: [["12:00", "22:00", 20.5]], wochenende: [["08:00", "22:00", 20.5]], nacht: 18 } },
      sz: { regelhilfe: true, max_korrektur: 1.5, absenk: 17, vorlauf_h: 2, kamin: false },
    },
  },
  adresse: null, windows: false, anfragen_stunde: 14, pause_bis: null,
};

export function demoVerlauf(raum: string, stunden: number): Verlauf {
  const punkte: Verlauf["punkte"] = [];
  const schritte = Math.min(stunden * 12, 2016);
  for (let i = schritte; i >= 0; i--) {
    const t = new Date(jetzt.getTime() - i * 5 * 60000);
    const h = t.getHours() + t.getMinutes() / 60;
    const soll = raum === "Wohnzimmer" ? (h >= 12 && h < 22 ? 20.5 : 18) : h >= 18 && h < 23 ? 20 : 19;
    const ist = soll - 0.6 + Math.sin(i / 9) * 0.3;
    const ventil = Math.max(0, Math.min(100, (soll - ist) * 60 + 20));
    punkte.push({ t: t.toISOString(), soll, ist: Math.round(ist * 10) / 10, v: { Heizkörper: Math.round(ventil) } });
  }
  return { punkte, thermostate: ["Heizkörper"] };
}
