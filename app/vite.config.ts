import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// base "./" sorgt dafür, dass die App sowohl auf GitHub Pages
// (in einem Unterordner) als auch lokal auf dem Raspi läuft.
// Optional: am PC mit dem echten Heizlog arbeiten:
//   HEIZLOG_URL=http://hausblick.local:8765 npm run dev
// Der Proxy entfernt den Origin-Header, weil Heizlog Befehle von fremden
// Seiten ablehnt – genau wie es der Hausserver auf dem Raspi auch macht.
const heizlog = process.env.HEIZLOG_URL;

export default defineConfig({
  base: "./",
  server: heizlog
    ? {
        proxy: {
          "/heizlog": {
            target: heizlog,
            rewrite: (pfad) => pfad.replace(/^\/heizlog/, ""),
            configure: (proxy) => proxy.on("proxyReq", (req) => req.removeHeader("origin")),
          },
        },
      }
    : undefined,
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Hausblick",
        short_name: "Hausblick",
        lang: "de",
        display: "standalone",
        background_color: "#FDF1E7",
        theme_color: "#B5485F",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
    }),
  ],
});
