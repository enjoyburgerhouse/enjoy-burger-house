/* Gestione Enjoy — service worker.
   Serve solo a far aprire il pannello come app (senza barra del browser)
   e a mostrare la schermata anche con connessione momentaneamente assente.
   I dati (tavoli/ordini) NON vengono mai salvati in cache: le chiamate
   al backend passano sempre dalla rete, cosi' il pannello e' sempre aggiornato. */
const CACHE = "enjoy-pannello-v1";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Solo file del pannello stesso: backend/API e altri siti sempre da rete.
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith("/pannello/")) return;

  // Apertura pagina: prima la rete (versione sempre nuova),
  // cache solo se la connessione manca.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put("./index.html", copy));
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Icone e manifest: cache subito, aggiornamento in sottofondo.
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
