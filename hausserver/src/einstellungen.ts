// Liest die .env-Datei und prüft, dass alles Nötige da ist.
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import WebSocket from "ws";

function pflicht(name: string): string {
  const wert = process.env[name];
  if (!wert) throw new Error(`In der .env fehlt ${name} (siehe .env.example)`);
  return wert;
}

export const E = {
  supabaseUrl: pflicht("SUPABASE_URL"),
  supabaseKey: pflicht("SUPABASE_SECRET_KEY"),
  caldavUrl: process.env.INFOMANIAK_CALDAV_URL || "https://sync.infomaniak.com",
  caldavBenutzer: process.env.INFOMANIAK_BENUTZER || "",
  caldavPasswort: process.env.INFOMANIAK_PASSWORT || "",
  kalender: {
    papa: process.env.KALENDER_PAPA || "Papa",
    mama: process.env.KALENDER_MAMA || "Mama",
    maus: process.env.KALENDER_MAUS || "Maus",
    familie: process.env.KALENDER_FAMILIE || "Familie",
  },
  kalenderZurueck: Number(process.env.KALENDER_TAGE_ZURUECK || 31),
  kalenderVoraus: Number(process.env.KALENDER_TAGE_VORAUS || 365),
  lat: Number(process.env.WETTER_LAT || 50.6),
  lon: Number(process.env.WETTER_LON || 8.8),
  heizlogUrl: process.env.HEIZLOG_URL || "http://127.0.0.1:8765",
  port: Number(process.env.PORT || 8080),
  appOrdner: process.env.APP_ORDNER || "../app/dist",
};

// Der Hausserver nutzt den Secret Key und darf deshalb alle Tabellen schreiben.
// Node.js bis Version 21 hat kein eingebautes WebSocket (der Raspi hat Node 20),
// deshalb geben wir Supabase das Paket "ws" mit.
export const db = createClient(E.supabaseUrl, E.supabaseKey, {
  auth: { persistSession: false },
  realtime: { transport: WebSocket as never },
});

export const log = (...teile: unknown[]) => console.log(new Date().toLocaleTimeString("de-DE"), ...teile);
