// Service worker: la app funciona sin conexión con lo último que se vio.
const VERSION = 'v7';
const PAGES = `retuerto-pages-${VERSION}`;
const ASSETS = `retuerto-assets-${VERSION}`;
const OFFLINE = '/offline.html';
const PRECACHE = [OFFLINE, '/', '/partidos', '/equipos'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(PAGES).then(cache => Promise.allSettled(PRECACHE.map(url => cache.add(url)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('retuerto-') && key !== PAGES && key !== ASSETS).map(key => caches.delete(key)))),
    self.clients.claim(),
  ]));
});

async function networkFirst(request) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request, { ignoreSearch: true })) || (await cache.match(OFFLINE)) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Zonas privadas (panel, portal de familias, acceso) y datos personales (jugadores): nunca en caché,
  // para que una retirada de datos no se quede guardada en los dispositivos.
  if (/^\/(gestion|mi-club-demo|mi-club|acceso|auth|api|jugadores|comparar)(\/|$)/.test(url.pathname)) return;
  if (request.mode === 'navigate') return event.respondWith(networkFirst(request));
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/club-icons/') || /\.(png|jpe?g|webp|svg|woff2?)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});


function safePushPath(path) {
  return typeof path === 'string' && /^\/(?:anuncios|equipos|partidos)(?:\/[a-z0-9-]+)?$/.test(path) ? path
    : ['/mi-club-demo/notificaciones','/mi-club/notificaciones','/mi-club/fisio','/ajustes'].includes(path) ? path : '/';
}

// Web Push: el navegador ejecuta este código incluso cuando la aplicación no está abierta.
self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { /* mensaje de respaldo */ }
  const title = typeof payload.title === 'string' ? payload.title.slice(0, 100) : 'Retuerto Sport';
  const body = typeof payload.body === 'string' ? payload.body.slice(0, 180) : 'Tienes una nueva notificación del club.';
  const path = safePushPath(payload.url);
  event.waitUntil(self.registration.showNotification(title, {
    body, icon: '/icon-192.png', badge: '/icon-192.png',
    tag: typeof payload.tag === 'string' ? payload.tag.slice(0, 100) : 'retuerto-aviso',
    data: { path },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const path = safePushPath(event.notification.data?.path);
  const target = new URL(path, self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const exact = windows.find(client => client.url === target);
    if (exact) return exact.focus();
    const existing = windows.find(client => new URL(client.url).origin === self.location.origin);
    if (existing) {
      // No usamos una ventana de otro dominio ni una URL que envíe el usuario.
      try { await existing.navigate(target); return await existing.focus(); } catch { /* abrir una ventana */ }
    }
    return self.clients.openWindow(target);
  })());
});
