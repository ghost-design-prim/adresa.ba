import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

// The public address, for the absolute links that link previews (Open Graph, Twitter cards) need.
// Set SITE_URL at build time for another address, e.g. SITE_URL=https://xxx.up.railway.app
const siteUrl = (process.env.SITE_URL || "https://adresa.ba").replace(/\/+$/, "");
const siteUrlInHtml = { name: "site-url", transformIndexHtml: (html) => html.replaceAll("__SITE_URL__", siteUrl) };

export default defineConfig({
  plugins: [react(), siteUrlInHtml],
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: { proxy: { "/api": "http://localhost:8000" } },
});
