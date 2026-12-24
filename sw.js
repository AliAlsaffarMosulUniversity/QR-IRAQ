const CACHE = "qr-iraq-v7";
const FILES = ["./", "index.html", "style.css", "app.js", "jsqr.js", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png",
  ...["noto-kufi-arabic-arabic-700", "noto-kufi-arabic-latin-700", "ibm-plex-sans-arabic-arabic-400", "ibm-plex-sans-arabic-latin-400", "ibm-plex-sans-arabic-arabic-600", "ibm-plex-sans-arabic-latin-600"].map(f => `fonts/${f}-normal.woff2`)];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache:"reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("qr-iraq-") && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// الشبكة أولاً لتصل التحديثات، ثم النسخة المحفوظة عند انقطاع الإنترنت
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, {cache:"no-cache"}).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, {ignoreSearch:true}).then(r => r || (e.request.mode === "navigate" ? caches.match("index.html") : Response.error()))));
});
