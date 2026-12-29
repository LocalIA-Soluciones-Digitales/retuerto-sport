import webpush from 'web-push';
import { NextResponse } from 'next/server';
import { getClubData } from '@/lib/club';
import { parseSubscription } from '@/lib/push/subscription';
import { createHmac } from 'node:crypto';
import { hash, pushStore } from '@/lib/push/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const json = (body: object, status = 200) => NextResponse.json(body, {status, headers:{'Cache-Control':'no-store'}});
export function GET() {
  return json({ enabled: !!pushStore(), demo: process.env.RETUERTO_PORTAL_DEMO === '1' && !!process.env.RETUERTO_PUSH_DEMO_CODE, publicKey: process.env.RETUERTO_PUSH_PUBLIC_KEY || null });
}
export async function POST(request: Request) {
  const db = pushStore();
  if (!db) return json({error:'El registro permanente aún no está disponible.'},503);
  if (request.headers.get('origin') !== new URL(request.url).origin) return json({error:'Origen no permitido.'},403);
  const raw = await request.text();
  if (raw.length > 6000) return json({error:'Petición demasiado grande.'},413);
  let body: {token?:unknown; subscription?:unknown; favorite?:unknown; remove?:unknown; welcome?:unknown};
  try {body = JSON.parse(raw);} catch {return json({error:'Petición no válida.'},400);}
  if (!body || typeof body.token !== 'string' || !/^[a-f0-9]{64}$/.test(body.token)) return json({error:'Instalación no válida.'},400);
  const id = hash(body.token);
  // Solo el servidor ve la IP y nunca se conserva en claro.
  const limitSecret = process.env.RETUERTO_PUSH_DISPATCH_SECRET;
  if (!limitSecret) return json({error:'Servicio aún no disponible.'},503);
  const ip = request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const bucket = createHmac('sha256',limitSecret).update(ip).digest('hex');
  const {data:allowed,error:limitError} = await db<boolean>('rate',{bucket,max:30});
  if (limitError) return json({error:'Servicio aún no disponible.'},503);
  if (!allowed) return json({error:'Demasiadas peticiones. Espera un minuto.'},429);
  if (body.remove !== true && body.subscription === undefined) {
    const {data,error} = await db('status',{id});
    return error ? json({error:'No se pudo consultar el dispositivo.'},503) : json({active:!!data});
  }
  if (body.remove === true) {
    const {error} = await db('remove',{id});
    return error ? json({error:'No se pudo dar de baja.'},503) : json({ok:true});
  }
  const subscription = parseSubscription(body.subscription);
  if (!subscription) return json({error:'Suscripción no válida.'},400);
  const data = await getClubData();
  const favorite = typeof body.favorite === 'string' && data.teams.some(team => team.id === body.favorite) ? body.favorite : null;
  const previous = body.welcome === true ? await db('status',{id}) : null;
  const {error} = await db('register',{record:{id, endpoint:subscription.endpoint, subscription, favorite, updated_at:new Date().toISOString()}});
  if (error) return json({error:'No se pudo registrar el dispositivo.'},503);
  // Solo al activar desde el botón; no por cada visita ni cambio de favorito.
  if (body.welcome === true && previous && !previous.error && !previous.data) {
    try {
      await webpush.sendNotification(subscription,JSON.stringify({title:'Notificaciones activadas',body:'Ya recibirás las noticias y los avisos de tu equipo favorito.',url:'/ajustes',tag:'retuerto-bienvenida'}),{vapidDetails:{subject:new URL(request.url).origin,publicKey:process.env.RETUERTO_PUSH_PUBLIC_KEY!,privateKey:process.env.RETUERTO_PUSH_PRIVATE_KEY!},TTL:120,timeout:8000});
    } catch { /* La suscripción sigue registrada aunque falle el aviso de bienvenida. */ }
  }
  return json({ok:true});
}
