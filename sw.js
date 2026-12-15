const CACHE = "abalo-veteranos-v11";
const ASSETS = ["./", "index.html", "styles.css", "app.js", "data.js", "manifest.webmanifest", "icons/escudo.png", "icons/icon-192.png", "icons/icon-512.png", "icons/equipos/o-revel.png", "icons/equipos/vilanova-fc.png", "icons/equipos/abalo-veteranos.png", "icons/equipos/chispa-segurpinche.png", "icons/equipos/newport-cats-fc.png", "icons/equipos/meano-fc-bar-lage.png", "icons/equipos/union-dena.png", "icons/equipos/mosteiro.png", "icons/equipos/san-antonino.png", "icons/equipos/puentearnelas.png", "icons/equipos/mar-del-norte.png", "icons/equipos/armenteira.png", "icons/equipos/portas.png", "icons/equipos/zacande.png", "icons/equipos/morana.png", "icons/equipos/dorron.png"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // Open-Meteo: siempre red
  // Red primero para ver datos nuevos; caché como respaldo sin conexión.
  e.respondWith(fetch(e.request).then((res) => {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request)));
});
