// offline: app inteiro em cache; atualiza em segundo plano quando há internet
const C = "repertorio-v6";
const FILES = ["./", "index.html", "styles.css", "app.js", "tuner.js", "manifest.json", "icon.svg", "icon-180.png", "icon-192.png", "icon-512.png", "assets/fonts/schibsted-grotesk-latin.woff2", "assets/fonts/schibsted-grotesk-latin-ext.woff2", "assets/fonts/shrikhand-400-latin.woff2", "assets/fonts/shrikhand-400-latin-ext.woff2", "albums.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== "GET") return;
  // com internet: versão nova (até 2,5 s); sem internet: a salva no aparelho
  e.respondWith(caches.open(C).then(c => new Promise(resolve => {
    let done = false;
    const fallback = () => c.match(e.request, { ignoreSearch: true }).then(h => { if (!done) { done = true; resolve(h || Response.error()); } });
    const t = setTimeout(fallback, 2500);
    fetch(e.request, { cache: "no-cache" }).then(r => {
      if (r.ok) c.put(e.request, r.clone());
      if (!done) { done = true; clearTimeout(t); resolve(r); }
    }).catch(() => { clearTimeout(t); fallback(); });
  })));
});
