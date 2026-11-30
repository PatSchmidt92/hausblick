// Eigene Bildschirmtastatur fürs Flur-Display (dort gibt es keine echte Tastatur).
// Sie geht auf, sobald man in ein Textfeld tippt, und schreibt direkt in dieses Feld.
// Auf Handys und am PC bleibt sie aus – dort gibt es ja eine richtige Tastatur.
import React from "react";
import { istFlurDisplay } from "../logik/nacht";
import { demoModus } from "../daten/supabase";

type Ebene = "buchstaben" | "zahlen" | "zeichen" | "emoji";

// Großbuchstabe – aber „ß“ bleibt „ß“ (toUpperCase macht sonst „SS“ daraus)
const gross_ = (c: string) => (c === "ß" ? c : c.toUpperCase());

const BUCHSTABEN = ["qwertzuiopü", "asdfghjklöä", "yxcvbnmß"];
// Zusammen decken „123“ und „#+=“ alle Zeichen einer normalen Tastatur ab (wichtig für Passwörter)
const ZAHLEN = ["1234567890", "-/:;()€&@\"", ".,?!'"];
const ZEICHEN = ["[]{}#%^*+=", "_\\|~<>$£§°", ".,?!'`´"];
const EMOJIS = "📦 🛒 💪 🍕 🎂 🚗 ❤️ 😴 🥦 🍼 🧸 🎉 ☕ 🍰 🏥 🐶 ⚽ 🎁 🧹 🧺 🔑 ☀️ 🌧️ ❄️ 👍 🙏 😂 😊 😘 🤒 📞 ✅".split(" ");

// Felder, für die die Tastatur aufgeht (Datum/Uhrzeit haben eigene Auswahl-Rädchen)
const TEXTARTEN = new Set(["text", "email", "password", "search", "number", "tel", "url", ""]);
const istTextfeld = (el: Element | null): el is HTMLInputElement | HTMLTextAreaElement =>
  !!el && ((el instanceof HTMLInputElement && TEXTARTEN.has(el.type)) || el instanceof HTMLTextAreaElement) && !(el as HTMLInputElement).readOnly && !(el as HTMLInputElement).disabled;

// React merkt sich den Wert eines Feldes selbst. Damit es die Änderung mitbekommt,
// setzen wir den Wert über den „echten“ Setter und schicken ein input-Ereignis hinterher.
function setzeWert(el: HTMLInputElement | HTMLTextAreaElement, wert: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, wert);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

// Bei E-Mail- und Zahlenfeldern kennt der Browser keine Cursorposition → ans Ende schreiben
function auswahl(el: HTMLInputElement | HTMLTextAreaElement): [number, number] {
  try {
    if (el.selectionStart != null && el.selectionEnd != null) return [el.selectionStart, el.selectionEnd];
  } catch { /* nicht unterstützt */ }
  return [el.value.length, el.value.length];
}
function cursor(el: HTMLInputElement | HTMLTextAreaElement, pos: number) {
  try { el.setSelectionRange(pos, pos); } catch { /* nicht unterstützt */ }
}

export function Bildschirmtastatur() {
  const aktiv = istFlurDisplay() || demoModus;
  const [feld, setFeld] = React.useState<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const [ebene, setEbene] = React.useState<Ebene>("buchstaben");
  const [gross, setGross] = React.useState<"aus" | "einmal" | "fest">("aus");
  const wiederholung = React.useRef<number | undefined>(undefined);

  // Welches Feld hat gerade den Fokus?
  React.useEffect(() => {
    if (!aktiv) return;
    const rein = (e: FocusEvent) => {
      const el = e.target as Element;
      if (!istTextfeld(el)) return;
      setFeld(el);
      setEbene(el instanceof HTMLInputElement && el.type === "number" ? "zahlen" : "buchstaben");
      setGross(el.value === "" && !(el instanceof HTMLInputElement && ["email", "password", "url"].includes(el.type)) ? "einmal" : "aus");
      // Feld (samt seinem Formular, z. B. den Knöpfen darunter) über die Tastatur schieben
      const ziel = el.closest(".dialog") ? el : (el.closest("form") ?? el);
      window.setTimeout(() => ziel.scrollIntoView({ block: ziel === el ? "center" : "start", behavior: "smooth" }), 50);
    };
    const raus = (e: FocusEvent) => {
      const ziel = e.relatedTarget as Element | null;
      if (istTextfeld(ziel)) return; // springt in ein anderes Feld → bleibt offen
      setFeld(null);
    };
    document.addEventListener("focusin", rein);
    document.addEventListener("focusout", raus);
    return () => { document.removeEventListener("focusin", rein); document.removeEventListener("focusout", raus); };
  }, [aktiv]);

  // Platz unten frei halten, solange die Tastatur offen ist
  React.useEffect(() => {
    document.body.classList.toggle("tastatur-offen", !!feld);
    return () => document.body.classList.remove("tastatur-offen");
  }, [feld]);

  if (!aktiv || !feld) return null;
  const el = feld;

  function schreiben(text: string) {
    const [a, b] = auswahl(el);
    let t = text;
    if (ebene === "buchstaben" && gross !== "aus") t = gross_(t);
    const max = el.maxLength > 0 ? el.maxLength : Infinity;
    const neu = (el.value.slice(0, a) + t + el.value.slice(b)).slice(0, max);
    setzeWert(el, neu);
    cursor(el, Math.min(a + t.length, neu.length));
    if (gross === "einmal") setGross("aus");
  }

  function loeschen() {
    const [a, b] = auswahl(el);
    if (a === 0 && b === 0) return;
    const von = a === b ? Math.max(0, a - [...el.value.slice(0, a)].slice(-1)[0].length) : a; // Emojis sind mehrere Zeichen lang
    setzeWert(el, el.value.slice(0, von) + el.value.slice(b));
    cursor(el, von);
  }

  function fertig() {
    const form = el.form;
    // Login, Zettel, Einkauf … : wie Enter auf einer echten Tastatur
    if (form) form.requestSubmit();
    else el.blur();
  }

  // Taste: Fokus bleibt im Feld (preventDefault), damit der Cursor nicht verloren geht
  const taste = (inhalt: React.ReactNode, aktion: () => void, klasse = "", halten = false) => (
    <button
      type="button"
      className={"t-taste " + klasse}
      onPointerDown={(e) => {
        e.preventDefault();
        aktion();
        if (halten) {
          window.clearInterval(wiederholung.current);
          const start = Date.now();
          wiederholung.current = window.setInterval(() => { if (Date.now() - start > 450) aktion(); }, 70);
        }
      }}
      onPointerUp={() => window.clearInterval(wiederholung.current)}
      onPointerLeave={() => window.clearInterval(wiederholung.current)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {inhalt}
    </button>
  );

  const zeilen = ebene === "buchstaben" ? BUCHSTABEN : ebene === "zahlen" ? ZAHLEN : ebene === "zeichen" ? ZEICHEN : null;

  return (
    <div className="tastatur" onPointerDown={(e) => e.preventDefault()} role="group" aria-label="Bildschirmtastatur">
      {zeilen ? (
        zeilen.map((z, i) => (
          <div key={i} className="t-zeile">
            {i === 2 && ebene === "buchstaben" && taste(gross === "fest" ? "⇪" : "⇧", () => setGross(gross === "aus" ? "einmal" : gross === "einmal" ? "fest" : "aus"), "t-breit" + (gross !== "aus" ? " t-an" : ""))}
            {i === 2 && ebene === "zahlen" && taste("#+=", () => setEbene("zeichen"), "t-breit")}
            {i === 2 && ebene === "zeichen" && taste("123", () => setEbene("zahlen"), "t-breit")}
            {[...z].map((c) => taste(ebene === "buchstaben" && gross !== "aus" ? gross_(c) : c, () => schreiben(c), "", false))}
            {i === 2 && taste("⌫", loeschen, "t-breit", true)}
          </div>
        ))
      ) : (
        <div className="t-emojis">
          {EMOJIS.map((e) => taste(e, () => schreiben(e), "t-emoji"))}
          {taste("⌫", loeschen, "t-breit", true)}
        </div>
      )}
      <div className="t-zeile">
        {taste(ebene === "buchstaben" ? "123" : "ABC", () => setEbene(ebene === "buchstaben" ? "zahlen" : "buchstaben"), "t-breit")}
        {taste("Emoji", () => setEbene(ebene === "emoji" ? "buchstaben" : "emoji"), "t-breit" + (ebene === "emoji" ? " t-an" : ""))}
        {taste("@", () => schreiben("@"))}
        {taste("Leertaste", () => schreiben(" "), "t-leer")}
        {taste(".", () => schreiben("."))}
        {taste("⌄", () => el.blur(), "t-breit", false)}
        {taste("↵", fertig, "t-breit t-enter")}
      </div>
    </div>
  );
}
