import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import { istFlurDisplay } from "./logik/nacht";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// Neue Version übernommen: Der Service Worker liefert beim ersten Laden nach einem Update
// noch die alte App aus und übernimmt erst danach. Das Flur-Display lädt sich dann sofort
// neu; auf dem Handy passiert das, sobald die App im Hintergrund ist (stört nicht beim Tippen).
if ("serviceWorker" in navigator) {
  const hatteAlten = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hatteAlten) return; // allererste Installation: es läuft schon die neue Version
    if (istFlurDisplay()) location.reload();
    else document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && location.reload(), { once: true });
  });
}
