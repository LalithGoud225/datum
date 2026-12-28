import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** Files from /public that the offline cache must hold. */
const PUBLIC_FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon.png",
];

/** Writes sw.js with the exact list of built files, so the app works offline after one visit. */
function serviceWorker(): Plugin {
  return {
    name: "datum-service-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      const built = Object.keys(bundle)
        // The optional Claude client is fetched on first use and cached then, not on install.
        .filter((f) => !f.endsWith(".map") && f !== "index.html" && f !== "sw.js" && !/^assets\/(claude|node\.browser)-/.test(f))
        .map((f) => `./${f}`);
      const files = [...new Set([...PUBLIC_FILES, ...built])];
      // The version changes when any file name or the worker's own code changes.
      const version = createHash("sha256").update(files.join("\n") + swSource("", files)).digest("hex").slice(0, 12);
      this.emitFile({ type: "asset", fileName: "sw.js", source: swSource(version, files) });
    },
  };
}

function swSource(version: string, files: string[]): string {
  return `/* Datum offline cache. Generated at build time. */
const CACHE = "datum-${version}";
const ASSETS = ${JSON.stringify(files, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("datum-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Only this app's own files. Calls to other origins (for example the optional Claude API) pass straight through.
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put("./index.html", copy));
          return response;
        })
        .catch(() => caches.match("./index.html", { ignoreVary: true })),
    );
    return;
  }
  event.respondWith(
    // ignoreVary: module scripts send an Origin header that the precache requests did not.
    caches.match(request, { ignoreVary: true }).then((hit) => hit || fetch(request).then((response) => {
      if (response.ok && url.pathname.includes("/assets/")) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
      }
      return response;
    })),
  );
});
`;
}

/** Social cards need an absolute image URL: DATUM_SITE_URL, or else package.json's homepage. */
function siteUrl(): Plugin {
  const homepage: string = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).homepage ?? "";
  const base = (process.env.DATUM_SITE_URL || homepage).replace(/\/?$/, "/");
  return {
    name: "datum-site-url",
    transformIndexHtml(html) {
      return html.replaceAll("__SITE_URL__", base === "/" ? "./" : base);
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), siteUrl(), serviceWorker()],
  build: {
    target: "es2022",
    sourcemap: false,
    chunkSizeWarningLimit: 700,
  },
});
