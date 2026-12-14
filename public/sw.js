// Service Worker para PWA y Notificaciones de Servicios Sociales - Cooperativa Eléctrica de Zárate
const CACHE_NAME = "cez-servicios-sociales-v2";
const STATIC_ASSETS = [
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
  "/logo.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Estrategia segura para PWA instalable: nunca cachea /api/ ni datos privados
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/webpack-hmr")) {
    return;
  }

  // Navegación HTML: network-first con respaldo offline amigable
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => {
        return new Response(
          `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Sin conexión — CEZ Servicios Sociales</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 20px; box-sizing: border-box; }
    .card { max-width: 400px; width: 100%; background: #fff; border: 1px solid #dce8df; border-radius: 18px; padding: 28px 24px; text-align: center; box-shadow: 0 10px 30px rgba(0,0,0,0.06); }
    h1 { margin: 0 0 8px; font-size: 20px; color: #184e2c; }
    p { margin: 0 0 20px; font-size: 14px; color: #475569; line-height: 1.5; }
    button { background: #166534; color: #fff; border: none; border-radius: 10px; padding: 11px 20px; font-size: 14px; font-weight: 700; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Sin conexión a internet</h1>
    <p>No se pudo conectar con Servicios Sociales. Verificá tu señal o Wi-Fi y volvé a intentar.</p>
    <button onclick="location.reload()">Reintentar</button>
  </div>
</body>
</html>`,
          {
            status: 200,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          }
        );
      })
    );
    return;
  }

  // Íconos y manifest estáticos: cache-first con actualización en segundo plano
  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const networkFetch = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});

// Evento al hacer clic en una notificación del sistema
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const urlToOpen = (event.notification.data && event.notification.data.url) || "/mis-turnos";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url && client.url.includes("/mis-turnos") && "focus" in client) {
            return client.focus();
          }
        }
        for (const client of clientList) {
          if ("focus" in client && "navigate" in client) {
            return client.navigate(urlToOpen).then((c) => c?.focus());
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(urlToOpen);
        }
      })
  );
});

// Soporte para Push Events si se integran notificaciones push remotas
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Cooperativa de Servicios Sociales", body: event.data ? event.data.text() : "" };
  }

  const title = data.title || "Notificación de Turno — CEZ";
  const options = {
    body: data.body || "Hay novedades sobre tu solicitud de traslado.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    vibrate: [200, 100, 200],
    data: {
      url: data.url || "/mis-turnos",
    },
    actions: [
      { action: "ver", title: "Ver en Mis Turnos" },
      { action: "cerrar", title: "Cerrar" },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});
