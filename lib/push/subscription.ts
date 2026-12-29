import type webpush from 'web-push';

const base64 = /^[A-Za-z0-9_-]+={0,2}$/;
const validKey = (s: unknown, length: number): s is string => typeof s === 'string' && s.length <= 100 && base64.test(s) && Buffer.from(s, 'base64url').length === length;

export function parseSubscription(value: unknown): webpush.PushSubscription | null {
  if (!value || typeof value !== 'object') return null;
  const sub = value as { endpoint?: unknown; keys?: { auth?: unknown; p256dh?: unknown } };
  if (typeof sub.endpoint !== 'string' || sub.endpoint.length > 2048 || !validKey(sub.keys?.auth, 16) || !validKey(sub.keys?.p256dh, 65)) return null;
  try {
    const endpoint = new URL(sub.endpoint);
    // Solo servicios de push conocidos, sin credenciales, puertos especiales ni redirecciones.
    const host = endpoint.hostname;
    const allowed = host === 'fcm.googleapis.com' || host === 'updates.push.services.mozilla.com' || host === 'web.push.apple.com' || host.endsWith('.push.apple.com');
    if (!allowed || endpoint.protocol !== 'https:' || endpoint.port || endpoint.username || endpoint.password || endpoint.hash || endpoint.pathname === '/') return null;
    return { endpoint: endpoint.href, keys: { auth: sub.keys.auth, p256dh: sub.keys.p256dh } };
  } catch { return null; }
}
