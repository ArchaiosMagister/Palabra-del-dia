// Cache only the public app shell. Never cache Supabase responses, QR credentials or authenticated API data.
const CACHE = "palabra-shell-bach-v30";
const OPTICS = ["./glass-401c12b08de99bd1/LICENSE.txt","./glass-401c12b08de99bd1/adapter.js","./glass-401c12b08de99bd1/dom-snapshot.js","./glass-401c12b08de99bd1/engine.js","./glass-401c12b08de99bd1/palabra.css","./glass-401c12b08de99bd1/runtime.js","./glass-401c12b08de99bd1/styles.css","./glass-401c12b08de99bd1/surface.js","./glass-401c12b08de99bd1/upstream.json","./glass-401c12b08de99bd1/manifest.json"];
const SHELL = ["./", "./manifest.webmanifest", "./pwa-icon.svg", ...OPTICS];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("palabra-shell-bach-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  const scope = new URL(self.registration.scope);
  const index = new URL("index.html", scope);
  if (req.method !== "GET" || url.origin !== scope.origin) return;
  // Only immutable public optical resources, matched by exact scoped URL.
  // Never store a network response, credentials, API data or another course.
  if (req.mode !== "navigate" && OPTICS.some(path => new URL(path, scope).href === url.href)) {
    event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(url.href)) || fetch(req)));
    return;
  }
  if (req.mode === "navigate" && (url.pathname === scope.pathname || url.pathname === index.pathname)) {
    event.respondWith(fetch(req).catch(async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(scope.href)) || Response.error();
    }));
  }
});
