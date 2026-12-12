// Cache only the public app shell. Never cache Supabase responses, QR credentials or authenticated API data.
const CACHE = "palabra-shell-4eso-v39";
const OPTICS = ["./glass-9dd1783e4a5efffe/LICENSE.txt","./glass-9dd1783e4a5efffe/adapter.js","./glass-9dd1783e4a5efffe/dom-snapshot.js","./glass-9dd1783e4a5efffe/engine.js","./glass-9dd1783e4a5efffe/palabra.css","./glass-9dd1783e4a5efffe/runtime.js","./glass-9dd1783e4a5efffe/styles.css","./glass-9dd1783e4a5efffe/surface.js","./glass-9dd1783e4a5efffe/upstream.json","./glass-9dd1783e4a5efffe/manifest.json"];
const SHELL = ["./", "./manifest.webmanifest", "./pwa-icon.svg", ...OPTICS];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("palabra-shell-4eso-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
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
