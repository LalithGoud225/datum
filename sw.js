/* Datum offline cache. Generated at build time. */
const CACHE = "datum-cf18c45fbbab";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./assets/index-CyqbYUwJ.js",
  "./assets/Anatomy-CkDKUebj.js",
  "./assets/Body-Bm-3EBDQ.js",
  "./assets/Brain-qouKjknS.js",
  "./assets/Calibrate-CidxkEl8.js",
  "./assets/Digestion-Dag-xnjL.js",
  "./assets/Evidence-jqqS-gVx.js",
  "./assets/Eye-DBsm6YYs.js",
  "./assets/Focus-68J_bGrr.js",
  "./assets/Heart-Dq9CHBFZ.js",
  "./assets/Import-DDNJcew7.js",
  "./assets/Kidney-CJ6QzNw6.js",
  "./assets/Liver-_uSgHFuA.js",
  "./assets/Log-C3LvRacn.js",
  "./assets/Lungs-CGy2tD6c.js",
  "./assets/Review-DpKFM9qk.js",
  "./assets/Settings-BNL86Zm4.js",
  "./assets/Study-LQIOhGm7.js",
  "./assets/System-CowMgQX2.js",
  "./assets/plates-CVFl5LqX.js",
  "./assets/Anatomy-DkSB1D38.css",
  "./assets/index-Bo05MnGq.css",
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
