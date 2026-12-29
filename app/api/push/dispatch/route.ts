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
  const {error: syncError} = await db('ingest',{events:publicEvents(data)});
  if (syncError) return NextResponse.json({error:'No se pudo actualizar la cola'},{status:503});
  type Job = {delivery_id:string; installation_id:string; subscription:unknown; title:string; body:string; url:string; event_key:string; attempts:number};
  const {data: jobs, error} = await db<Job[]>('claim');
  if (error) return NextResponse.json({error:'No se pudo consultar la cola'},{status:503});
  let sent = 0;
  await Promise.all((jobs ?? []).map(async (job: {delivery_id:string; installation_id:string; subscription:unknown; title:string; body:string; url:string; event_key:string; attempts:number}) => {
    const subscription = parseSubscription(job.subscription);
    if (!subscription) {await db('remove',{id:job.installation_id});return;}
    try {
      await webpush.sendNotification(subscription, JSON.stringify({title:job.title,body:job.body,url:job.url,tag:job.event_key.slice(0,100)}), {vapidDetails:{subject:new URL(request.url).origin,publicKey:process.env.RETUERTO_PUSH_PUBLIC_KEY!,privateKey:process.env.RETUERTO_PUSH_PRIVATE_KEY!},TTL:3600,timeout:8000});
      await db('delivery',{state:'sent',delivery:job.delivery_id}); sent++;
    } catch (e) {
      const status = (e as {statusCode?:number}).statusCode;
      if (status === 404 || status === 410) await db('remove',{id:job.installation_id});
      else await db('delivery',{state:job.attempts >= 3 ? 'failed' : 'queued',next_try:new Date(Date.now()+300000).toISOString(),delivery:job.delivery_id});
    }
  }));
  return NextResponse.json({accepted:sent,claimed:jobs?.length ?? 0});
}
