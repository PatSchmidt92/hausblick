// Liefert die gebaute App für das Flur-Display aus (läuft auch ohne Internet)
// und reicht /heizlog/... an Heizlog weiter.
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import fs from "node:fs";
import path from "node:path";
import { E, log } from "./einstellungen";

const TYPEN: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon",
};

function weiterleiten(req: IncomingMessage, res: ServerResponse) {
  const ziel = new URL(E.heizlogUrl);
  const kopf = { ...req.headers };
  delete kopf.origin; // Heizlog lehnt Befehle mit fremdem Origin ab
  delete kopf.host;
  const anfrage = http.request(
    { hostname: ziel.hostname, port: ziel.port, path: (req.url || "/").replace(/^\/heizlog/, "") || "/", method: req.method, headers: kopf },
    (antwort) => {
      res.writeHead(antwort.statusCode || 502, antwort.headers);
      antwort.pipe(res);
    },
  );
  anfrage.on("error", () => {
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ fehler: "Heizlog nicht erreichbar" }));
  });
  req.pipe(anfrage);
}

function dateiSenden(req: IncomingMessage, res: ServerResponse) {
  const ordner = path.resolve(E.appOrdner);
  const pfad = decodeURIComponent((req.url || "/").split("?")[0]);
  let datei = path.join(ordner, pfad);
  if (!datei.startsWith(ordner)) return res.writeHead(403).end();
  if (!fs.existsSync(datei) || fs.statSync(datei).isDirectory()) datei = path.join(ordner, "index.html");
  if (!fs.existsSync(datei)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("App noch nicht gebaut: im Ordner app einmal „npm run build“ ausführen.");
  }
  // index.html und Service Worker nie zwischenspeichern, sonst kommt ein Update erst spät an
  const immerFrisch = /(index\.html|sw\.js|registerSW\.js|manifest\.webmanifest)$/.test(datei);
  res.writeHead(200, { "Content-Type": TYPEN[path.extname(datei)] || "application/octet-stream", ...(immerFrisch ? { "Cache-Control": "no-cache" } : {}) });
  fs.createReadStream(datei).pipe(res);
}

export function webserverStarten() {
  http
    .createServer((req, res) => ((req.url || "").startsWith("/heizlog/") ? weiterleiten(req, res) : dateiSenden(req, res)))
    .listen(E.port, () => log(`Webserver läuft: http://localhost:${E.port}`));
}
