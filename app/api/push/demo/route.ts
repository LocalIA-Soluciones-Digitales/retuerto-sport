import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import webpush from 'web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const urlDemo = 'https://retuerto-sport-lab.vercel.app';
const configured = () => process.env.RETUERTO_PORTAL_DEMO === '1' && !!process.env.RETUERTO_PUSH_DEMO_CODE && !!process.env.RETUERTO_PUSH_PUBLIC_KEY && !!process.env.RETUERTO_PUSH_PRIVATE_KEY;
const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const sha = (s: string) => createHash('sha256').update(s).digest();
const base64 = /^[A-Za-z0-9_-]+={0,2}$/;
const validKey = (s: unknown, length: number): s is string => typeof s === 'string' && s.length <= 100 && base64.test(s) && Buffer.from(s, 'base64url').length === length;

function parseSubscription(value: unknown): webpush.PushSubscription | null {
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

export function GET() {
  if (!configured()) return json({ error: 'La prueba de notificaciones no está disponible.' }, 503);
  return json({ publicKey: process.env.RETUERTO_PUSH_PUBLIC_KEY });
}

/** Prueba de laboratorio: no guarda suscripciones, no consulta familias ni admite texto arbitrario. */
export async function POST(request: Request) {
  if (!configured()) return json({ error: 'La prueba de notificaciones no está disponible.' }, 503);
  if (request.headers.get('origin') !== new URL(request.url).origin) return json({ error: 'Origen no permitido.' }, 403);
  const raw = await request.text();
  if (raw.length > 6000) return json({ error: 'Petición demasiado grande.' }, 413);
  let body: { code?: unknown; subscription?: unknown };
  try { body = JSON.parse(raw); } catch { return json({ error: 'Petición no válida.' }, 400); }
  if (!body || typeof body !== 'object' || typeof body.code !== 'string' || body.code.length > 100 || !timingSafeEqual(sha(body.code), sha(process.env.RETUERTO_PUSH_DEMO_CODE!))) return json({ error: 'Código de prueba incorrecto.' }, 403);
  const subscription = parseSubscription(body.subscription);
  if (!subscription) return json({ error: 'La suscripción no es válida o este navegador no está soportado.' }, 400);
  try {
    await webpush.sendNotification(subscription, JSON.stringify({
      title: 'Retuerto Sport',
      body: '¡Las notificaciones funcionan! Este es un aviso de prueba.',
      url: '/mi-club-demo/notificaciones',
      tag: 'retuerto-prueba',
    }), {
      vapidDetails: { subject: urlDemo, publicKey: process.env.RETUERTO_PUSH_PUBLIC_KEY!, privateKey: process.env.RETUERTO_PUSH_PRIVATE_KEY! },
      TTL: 120,
      urgency: 'normal',
      timeout: 10000,
    });
    return json({ ok: true });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) return json({ error: 'La suscripción ha caducado. Desactiva las notificaciones y vuelve a activarlas.', expired: true }, 410);
    return json({ error: 'El servicio de notificaciones no ha aceptado el envío. Inténtalo más tarde.' }, 502);
  }
}
