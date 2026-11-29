import React from "react";
import { supabase } from "../daten/supabase";

// Anmeldung – Lernpfad Stufe 2.3. Die Konten legst du im Supabase-Dashboard an.
export function Login() {
  const [email, setEmail] = React.useState("");
  const [passwort, setPasswort] = React.useState("");
  const [fehler, setFehler] = React.useState("");
  const [laeuft, setLaeuft] = React.useState(false);

  async function anmelden(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setLaeuft(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password: passwort });
    setLaeuft(false);
    if (error) setFehler("Anmeldung fehlgeschlagen – E-Mail oder Passwort stimmt nicht.");
  }

  return (
    <main className="login">
      <form className="karte login-karte" onSubmit={anmelden}>
        <h1 className="titel">Hausblick <span className="herz" aria-hidden="true">♥</span></h1>
        <label className="feld">E-Mail<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="feld">Passwort<input type="password" autoComplete="current-password" value={passwort} onChange={(e) => setPasswort(e.target.value)} /></label>
        {fehler && <p className="fehler">{fehler}</p>}
        <button className="knopf haupt gross" type="submit" disabled={laeuft}>{laeuft ? "Melde an …" : "Anmelden"}</button>
      </form>
    </main>
  );
}
