import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import webpush from 'web-push';
import { parseSubscription } from '@/lib/push/subscription';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const urlDemo = 'https://retuerto-sport-lab.vercel.app';
const configured = () => process.env.RETUERTO_PORTAL_DEMO === '1' && !!process.env.RETUERTO_PUSH_DEMO_CODE && !!process.env.RETUERTO_PUSH_PUBLIC_KEY && !!process.env.RETUERTO_PUSH_PRIVATE_KEY;
const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const sha = (s: string) => createHash('sha256').update(s).digest();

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
  let body: { code?: unknown; subscription?: unknown; kind?: unknown; teamId?: unknown };
  try { body = JSON.parse(raw); } catch { return json({ error: 'Petición no válida.' }, 400); }
  if (!body || typeof body !== 'object' || typeof body.code !== 'string' || body.code.length > 100 || !timingSafeEqual(sha(body.code), sha(process.env.RETUERTO_PUSH_DEMO_CODE!))) return json({ error: 'Código de prueba incorrecto.' }, 403);
  const subscription = parseSubscription(body.subscription);
  if (!subscription) return json({ error: 'La suscripción no es válida o este navegador no está soportado.' }, 400);
  const teamId = typeof body.teamId === 'string' && /^[a-z0-9-]{1,60}$/.test(body.teamId) ? body.teamId : '';
  const previews: Record<string, {title:string; body:string; url:string; tag:string}> = {
    news: { title: 'Noticia del club · Prueba', body: 'Este es un ejemplo de comunicado para todos los aficionados.', url: '/anuncios', tag: 'retuerto-prueba-noticia' },
    result: { title: 'Resultado · Prueba', body: 'Ejemplo de resultado de tu equipo favorito, no es un marcador real.', url: teamId ? '/equipos/' + teamId : '/equipos', tag: 'retuerto-prueba-resultado' },
    schedule: { title: 'Horario · Prueba', body: 'Ejemplo de actualización de horario, consulta la agenda de tu equipo.', url: teamId ? '/equipos/' + teamId : '/partidos', tag: 'retuerto-prueba-horario' },
  };
  const preview = typeof body.kind === 'string' && Object.hasOwn(previews, body.kind) ? previews[body.kind] : null;
  try {
    await webpush.sendNotification(subscription, JSON.stringify(preview ?? {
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
