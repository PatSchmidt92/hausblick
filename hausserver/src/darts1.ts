// Liest Spielplan und Teilnehmer der Darts-WM von darts1.de.
// Die Seiten sind einfaches HTML: je Session ein <p class="event"> mit Datum/Uhrzeit
// und Runde, danach eine <table class="spielplan"> mit einer Zeile je Spiel:
//   Spieler A | "3:1" (Ergebnis/Zwischenstand) oder "20:15 Uhr" (Anwurf) | Spieler B
// Noch offene Paarungen stehen als "Doets / Herberg" (Sieger aus …) da.
// Bewusst ohne Zusatzpaket (nur reguläre Ausdrücke), damit es auf dem Raspi einfach läuft.

export type Spieler = { name: string; land?: string; setzung?: number; offen?: boolean };
export type Spiel = {
  id: string; runde: number; beginn: string; uhrzeit?: string;
  a: Spieler; b: Spieler; saetzeA?: number; saetzeB?: number; live?: boolean;
};

const BEST_OF: Record<number, number> = { 1: 5, 2: 5, 3: 7, 4: 7, 5: 9, 6: 11, 7: 13 };

const LAENDER: Record<string, string> = {
  England: "ENG", Schottland: "SCO", Wales: "WLS", Nordirland: "NIR", Irland: "IE",
  Niederlande: "NL", Belgien: "BE", Deutschland: "DE", Oesterreich: "AT", "Österreich": "AT", Schweiz: "CH",
  Polen: "PL", Tschechien: "CZ", Litauen: "LT", Lettland: "LV", Estland: "EE", Spanien: "ES", Portugal: "PT",
  Schweden: "SE", "Dänemark": "DK", Daenemark: "DK", Norwegen: "NO", Finnland: "FI", Ungarn: "HU", Kroatien: "HR",
  Italien: "IT", Frankreich: "FR", USA: "US", Kanada: "CA", Australien: "AU", Neuseeland: "NZ",
  "Südafrika": "ZA", Suedafrika: "ZA", Japan: "JP", China: "CN", Hongkong: "HK", Philippinen: "PH", Indien: "IN",
  Kenia: "KE", "Türkei": "TR", Tuerkei: "TR", Bahrain: "BH", Singapur: "SG", Malaysia: "MY", Thailand: "TH",
  Brasilien: "BR", Argentinien: "AR", Guyana: "GY", Taiwan: "TW", "Südkorea": "KR", Gibraltar: "GI", Griechenland: "GR", Macau: "MO",
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ouml: "ö", auml: "ä", uuml: "ü", Ouml: "Ö", Auml: "Ä", Uuml: "Ü", szlig: "ß", eacute: "é", oacute: "ó", aacute: "á" };
export function text(html: string) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-zA-Z]+);/g, (m, n) => ENTITIES[n] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

// "4 x 1.Runde", "1 x 3.Runde, 2 x 4.Runde", "2 x Viertelfinals", "Finale" → Runde je Spiel
function rundenAus(name: string): number[] {
  const liste: number[] = [];
  const re = /(\d+)\s*x\s*(?:(\d)\.\s*Runde|(Viertelfinal|Halbfinal|Finale))/gi;
  let m: RegExpExecArray | null;
  const nr = (s: string) => (/viertel/i.test(s) ? 5 : /halb/i.test(s) ? 6 : 7);
  while ((m = re.exec(name))) for (let i = 0; i < Number(m[1]); i++) liste.push(m[2] ? Number(m[2]) : nr(m[3]));
  if (!liste.length) liste.push(/viertel/i.test(name) ? 5 : /halb/i.test(name) ? 6 : /finale/i.test(name) ? 7 : 1);
  return liste;
}

// Uhrzeit "2026-12-11T20:00" ist deutsche Zeit → als ISO (UTC) speichern
function berlinIso(lokal: string) {
  const d = new Date(lokal + ":00Z");
  // Winterzeit während der WM: MEZ = UTC+1
  return new Date(d.getTime() - 60 * 60_000).toISOString();
}

export function spielplanLesen(html: string, teilnehmer = new Map<string, Spieler>()): Spiel[] {
  const spiele: Spiel[] = [];
  const sessionRe = /<p class="event"[\s\S]*?datetime="([^"]+)"[\s\S]*?itemprop="name">([\s\S]*?)<\/span>[\s\S]*?<table[^>]*class="spielplan"[^>]*>([\s\S]*?)<\/table>/g;
  let s: RegExpExecArray | null;
  while ((s = sessionRe.exec(html))) {
    const [, start, rundenText, tabelle] = s;
    const runden = rundenAus(text(rundenText));
    const zeilen = [...tabelle.matchAll(/<tr id="Spiel(\d+)">\s*<td[^>]*>([\s\S]*?)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/g)];
    zeilen.forEach((z, i) => {
      const [, nr, aRoh, mitteRoh, bRoh] = z;
      const runde = runden[Math.min(i, runden.length - 1)];
      const mitte = text(mitteRoh);
      const spiel: Spiel = { id: "s" + nr, runde, beginn: berlinIso(start), a: spieler(text(aRoh), teilnehmer), b: spieler(text(bRoh), teilnehmer) };
      const zeit = mitte.match(/(\d{1,2}):(\d{2})\s*Uhr/i);
      const stand = mitte.match(/^(\d{1,2})\s*:\s*(\d{1,2})$/);
      if (zeit) spiel.uhrzeit = `${zeit[1].padStart(2, "0")}:${zeit[2]}`;
      else if (stand) {
        spiel.saetzeA = Number(stand[1]);
        spiel.saetzeB = Number(stand[2]);
        const ziel = Math.ceil(BEST_OF[runde] / 2);
        if (spiel.saetzeA < ziel && spiel.saetzeB < ziel) spiel.live = true;
      }
      spiele.push(spiel);
    });
  }
  return spiele;
}

function spieler(name: string, teilnehmer: Map<string, Spieler>): Spieler {
  if (!name || name.includes(" / ")) {
    const teile = name.split(" / ").map((n) => n.trim()).filter(Boolean);
    return { name: teile.length <= 2 ? teile.join(" / ") : "offen", offen: true };
  }
  const gefunden = suchen(name, teilnehmer);
  return gefunden ? { ...gefunden, name: gefunden.name } : { name };
}

// Für Vergleiche: klein, ohne Akzente ("Borbély" = "Borbely")
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// "R. van Barneveld", "M.Vandenbogaerde", "Kam Weng Cheng"/"Kam Weng Chen" → passender Teilnehmer
function suchen(name: string, teilnehmer: Map<string, Spieler>) {
  if (teilnehmer.has(name)) return teilnehmer.get(name);
  const alle = [...teilnehmer.values()];
  const n = norm(name);
  const gleich = alle.filter((t) => norm(t.name) === n);
  if (gleich.length === 1) return gleich[0];
  const rest = norm(name.replace(/^[A-Z][a-z]?\.\s*/, ""));
  const ende = alle.filter((t) => norm(t.name).endsWith(" " + rest) || norm(t.name) === rest);
  if (ende.length === 1) return ende[0];
  // Tippfehler im Nachnamen: gleicher Vorname, Nachname beginnt gleich
  const [vor, ...nach] = n.split(" ");
  const nachname = nach.join(" ");
  const aehnlich = alle.filter((t) => {
    const [v, ...r] = norm(t.name).split(" ");
    return v === vor && nachname.length >= 4 && r.join(" ").slice(0, 4) === nachname.slice(0, 4);
  });
  if (aehnlich.length === 1) return aehnlich[0];
  // Spitzname statt Vorname ("Mickey" = "Michael"): Nachname kommt nur einmal vor
  const letzter = n.split(" ").slice(-1)[0];
  const gleicherNachname = alle.filter((t) => norm(t.name).split(" ").slice(-1)[0] === letzter);
  return gleicherNachname.length === 1 ? gleicherNachname[0] : undefined;
}

export function teilnehmerLesen(html: string): Map<string, Spieler> {
  const liste = new Map<string, Spieler>();
  const re = /Flaggen\/([^"./]+)\.svg"[^>]*>(?:&nbsp;|\s)*<a class="infobox"[^>]*>([^<]+)<span>[\s\S]*?<\/a>\s*<\/td>\s*<td align="right">([^<]*)<\/td>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const name = text(m[2]);
    const land = LAENDER[decodeURIComponent(m[1]).replace(/-/g, " ")];
    const nr = m[3].match(/^\s*PDC Nr\.\s*(\d+)/);
    liste.set(name, { name, ...(land ? { land } : {}), ...(nr ? { setzung: Number(nr[1]) } : {}) });
  }
  return liste;
}
