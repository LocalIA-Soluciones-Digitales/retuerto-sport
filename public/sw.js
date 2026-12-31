// Service worker: la app funciona sin conexión con lo último que se vio.
const VERSION = 'v6';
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

// Avisos al móvil. Siempre hay que enseñar algo: si no, el navegador retira el permiso.
self.addEventListener('push', event => {
  let aviso = {};
  try { aviso = event.data?.json() ?? {}; } catch { /* aviso sin contenido */ }
  event.waitUntil(self.registration.showNotification(aviso.titulo || 'Retuerto Sport', {
    body: aviso.cuerpo || '', tag: aviso.etiqueta, renotify: Boolean(aviso.etiqueta), lang: 'es',
    icon: '/club-icons/icon-192.png', data: { url: aviso.url || '/' },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async ventanas => {
    const abierta = ventanas.find(v => v.url === url.href) || ventanas[0];
    if (!abierta) return self.clients.openWindow(url.href);
    await abierta.focus();
    if (abierta.url !== url.href) await abierta.navigate(url.href).catch(() => self.clients.openWindow(url.href));
  }));
});

// Imágenes con nombre fijo (escudos, fotos): se enseña la guardada y se actualiza por detrás.
async function staleWhileRevalidate(event) {
  const cache = await caches.open(ASSETS);
  const cached = await cache.match(event.request);
  const update = fetch(event.request).then(async response => {
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  });
  if (!cached) return update;
  event.waitUntil(update.catch(() => {}));
  return cached;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Zonas privadas (panel, portal de familias, acceso) y datos personales (jugadores): nunca en caché,
  // para que una retirada de datos no se quede guardada en los dispositivos.
  if (/^\/(gestion|mi-club|acceso|auth|api|jugadores|comparar)(\/|$)/.test(url.pathname)) return;
  if (request.mode === 'navigate') return event.respondWith(networkFirst(request));
  if (url.pathname.startsWith('/_next/static/')) return event.respondWith(cacheFirst(request));
  if (url.pathname.startsWith('/club-icons/') || /\.(png|jpe?g|webp|svg|woff2?)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
