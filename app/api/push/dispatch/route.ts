import { NextResponse } from 'next/server';
import webpush from 'web-push';
import { getClubData } from '@/lib/club';
import { publicEvents } from '@/lib/push/events';
import { pushStore, validSecret } from '@/lib/push/store';
import { parseSubscription } from '@/lib/push/subscription';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export async function POST(request: Request) {
  const secret = process.env.RETUERTO_PUSH_DISPATCH_SECRET;
  const auth = request.headers.get('authorization') ?? '';
  if (!secret || !validSecret(auth,'Bearer '+secret)) return NextResponse.json({error:'No autorizado'},{status:403});
  const db = pushStore();
  if (!db) return NextResponse.json({error:'No configurado'},{status:503});
  const data = await getClubData();
  const {error: syncError} = await db.rpc('retuerto_push_ingest',{events:publicEvents(data)});
  if (syncError) return NextResponse.json({error:'No se pudo actualizar la cola'},{status:503});
  const {data: jobs, error} = await db.rpc('retuerto_push_claim');
  if (error) return NextResponse.json({error:'No se pudo consultar la cola'},{status:503});
  let sent = 0;
  await Promise.all((jobs ?? []).map(async (job: {delivery_id:string; installation_id:string; subscription:unknown; title:string; body:string; url:string; event_key:string; attempts:number}) => {
    const subscription = parseSubscription(job.subscription);
    if (!subscription) {await db.from('retuerto_push_installations').delete().eq('id',job.installation_id);return;}
    try {
      await webpush.sendNotification(subscription, JSON.stringify({title:job.title,body:job.body,url:job.url,tag:job.event_key.slice(0,100)}), {vapidDetails:{subject:new URL(request.url).origin,publicKey:process.env.RETUERTO_PUSH_PUBLIC_KEY!,privateKey:process.env.RETUERTO_PUSH_PRIVATE_KEY!},TTL:3600,timeout:8000});
      await db.from('retuerto_push_deliveries').update({state:'sent'}).eq('id',job.delivery_id); sent++;
    } catch (e) {
      const status = (e as {statusCode?:number}).statusCode;
      if (status === 404 || status === 410) await db.from('retuerto_push_installations').delete().eq('id',job.installation_id);
      else await db.from('retuerto_push_deliveries').update({state:job.attempts >= 3 ? 'failed' : 'queued',next_try:new Date(Date.now()+300000).toISOString()}).eq('id',job.delivery_id);
    }
  }));
  return NextResponse.json({accepted:sent,claimed:jobs?.length ?? 0});
}
