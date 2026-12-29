import { NextResponse } from 'next/server';
import { getClubData } from '@/lib/club';
import { parseSubscription } from '@/lib/push/subscription';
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
  let body: {token?:unknown; subscription?:unknown; favorite?:unknown; remove?:unknown};
  try {body = JSON.parse(raw);} catch {return json({error:'Petición no válida.'},400);}
  if (!body || typeof body.token !== 'string' || !/^[a-f0-9]{64}$/.test(body.token)) return json({error:'Instalación no válida.'},400);
  const id = hash(body.token);
  if (body.remove === true) {
    const {error} = await db.from('retuerto_push_installations').delete().eq('id',id);
    return error ? json({error:'No se pudo dar de baja.'},503) : json({ok:true});
  }
  const subscription = parseSubscription(body.subscription);
  if (!subscription) return json({error:'Suscripción no válida.'},400);
  const data = await getClubData();
  const favorite = typeof body.favorite === 'string' && data.teams.some(team => team.id === body.favorite) ? body.favorite : null;
  const {error} = await db.from('retuerto_push_installations').upsert({id, endpoint:subscription.endpoint, subscription, favorite, updated_at:new Date().toISOString()}, {onConflict:'id'});
  return error ? json({error:'No se pudo registrar el dispositivo.'},503) : json({ok:true});
}
