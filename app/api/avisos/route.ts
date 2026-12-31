import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { enviarAvisos } from '@/lib/avisos/enviar';
import type { PartidoAviso } from '@/lib/avisos/partidos';
import { rpcServicio } from '@/lib/gestion/rpc';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const huella = (v: string) => createHash('sha256').update(v).digest();
function autorizado(request: Request) {
  const secreto = process.env.CRON_SECRET;
  return Boolean(secreto) && timingSafeEqual(huella(request.headers.get('authorization') ?? ''), huella(`Bearer ${secreto}`));
}

/** Recordatorios de mañana y envío de lo pendiente. */
async function despachar(cambios = 0) {
  const { error } = await rpcServicio('retuerto_servicio_push_diario');
  if (error) console.error('[avisos] diario', error.message);
  const resumen = await enviarAvisos();
  return NextResponse.json({ cambios, ...resumen }, { status: error ? 500 : 200 });
}

/** Tarea diaria de Vercel (vercel.json → crons). */
export async function GET(request: Request) {
  if (!autorizado(request)) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  return despachar();
}

/** Después de cada sincronización con la federación (scripts/avisos-partidos.ts). */
export async function POST(request: Request) {
  if (!autorizado(request)) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const { partidos } = (await request.json().catch(() => ({}))) as { partidos?: PartidoAviso[] };
  if (!Array.isArray(partidos) || partidos.length > 3000) return NextResponse.json({ error: 'Datos no válidos' }, { status: 400 });
  const { data, error } = await rpcServicio<number>('retuerto_servicio_push_partidos', { p_partidos: partidos });
  if (error) {
    console.error('[avisos] partidos', error.message);
    return NextResponse.json({ error: 'No se han podido comparar los partidos' }, { status: 500 });
  }
  return despachar(data ?? 0);
}
