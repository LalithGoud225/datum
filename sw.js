/* Datum offline cache. Generated at build time. */
const CACHE = "datum-0e64779fc65e";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./assets/index-Chv0lAij.js",
  "./assets/Body--CfG9fH-.js",
  "./assets/Calibrate-B9C_klEE.js",
  "./assets/Evidence-Dr0DpOsu.js",
  "./assets/Focus-Crul-USM.js",
  "./assets/Import-BqMwaJWF.js",
  "./assets/Log-Bb41ePIR.js",
  "./assets/Review-WHDPhwG6.js",
  "./assets/Settings-BRcowUDL.js",
  "./assets/Study-DBdAzxif.js",
  "./assets/System-BD41NDV4.js",
  "./assets/index-DBF4lv2C.css",
  "./assets/jetbrains-mono-latin-400-normal-CHSsXxVr.woff2",
  "./assets/jetbrains-mono-latin-700-normal-BMn-oLe7.woff2",
  "./assets/manrope-latin-400-normal-gIwixObB.woff2",
  "./assets/manrope-latin-600-normal-CbbrQ8B-.woff2",
  "./assets/manrope-latin-800-normal-BG5vZigc.woff2"
];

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
