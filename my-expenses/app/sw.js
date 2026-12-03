// Stores the whole app on the phone so it works offline.
// Your data does NOT pass through here: it lives in the phone's storage (IndexedDB).
const CACHE = "myexpenses-mx87lhjb";
const FILES = ["./","./app.js","./fonts/nunito-400.woff2","./fonts/nunito-700.woff2","./fonts/nunito-800.woff2","./icons/icon-192.png","./icons/icon-512.png","./icons/icon-maskable-512.png","./index.html","./manifest.webmanifest","./pdf/pdf.min.mjs","./pdf/pdf.worker.min.mjs","./styles.css","./tess/core/tesseract-core-lstm.wasm.js","./tess/core/tesseract-core-relaxedsimd-lstm.wasm.js","./tess/core/tesseract-core-simd-lstm.wasm.js","./tess/lang/eng.traineddata.gz","./tess/worker.min.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())) });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // Cached copy first (fast, offline); a new version downloads when the new service worker installs.
  // The page itself: network first (so updates show right away), cached copy when offline.
  if (e.request.mode === "navigate") { e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { const c = r.clone(); caches.open(CACHE).then(k => k.put("./index.html", c)); return r }).catch(() => caches.match("./index.html"))); return }
  // Versioned files (app.js?v=…): exact match only, otherwise get the fresh copy from the internet.
  if (u.searchParams.has("v")) { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request, { cache: "reload" }).then(n => { const c = n.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); return n }).catch(() => caches.match(e.request, { ignoreSearch: true })))); return }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => caches.match("./index.html"))));
});
