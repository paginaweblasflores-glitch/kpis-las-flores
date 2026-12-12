// Aplicativo instalable. Los datos siempre vienen del servidor: aquí solo se guarda
// la pantalla «Sin conexión», nunca páginas ni información de la empresa.
const CACHE = "sin-conexion-v1";
const PAGINA = "/sin-conexion.html";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(new Request(PAGINA, { cache: "reload" }))));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
      // La página se pide mientras arranca este archivo: abrir no se hace más lento
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(
    (async () => {
      try {
        return (await e.preloadResponse) || (await fetch(e.request));
      } catch {
        return (await caches.match(PAGINA)) || Response.error();
      }
    })(),
  );
});
