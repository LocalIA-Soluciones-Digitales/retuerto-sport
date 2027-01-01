import { after, NextResponse, type NextRequest } from 'next/server';
import { responder } from '@/lib/asistente';
import { anonimizar } from '@/lib/asistente-registro';
import { responderFisio } from '@/lib/asistente-fisio';
import type { Contexto } from '@/lib/asistente-tipos';
import { getClubData } from '@/lib/club';
import { rpcServicio } from '@/lib/gestion/rpc';
import { withLiveStatus } from '@/lib/schedule';
import { compareTeams } from '@/lib/team-order';

const texto = (valor: unknown, max: number) => typeof valor === 'string' ? valor.slice(0, max) : '';

/**
 * Los datos solo cambian con cada despliegue: se leen del disco una vez por instancia y no en cada pregunta.
 * El estado de los partidos sí depende de la hora y se recalcula siempre.
 */
let guardados: ReturnType<typeof getClubData> | undefined;
async function datosClub() {
  guardados ??= getClubData();
  const datos = await guardados.catch(error => { guardados = undefined; throw error; });
  return { ...datos, matches: withLiveStatus(datos.matches) };
}

/** Preguntas del asistente. Reglas propias, sin servicios externos. Solo se guarda, sin datos de quién, lo que no se ha entendido. */
export async function POST(request: NextRequest) {
  // Las respuestas del fisio dependen de la sesión: solo se atiende a la propia web.
  const origen = request.headers.get('sec-fetch-site');
  if (origen && origen !== 'same-origin') return NextResponse.json({ error: 'Origen no permitido' }, { status: 403 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const pregunta = texto(body?.pregunta, 200).trim();
  if (!pregunta) return NextResponse.json({ error: 'Escribe una pregunta' }, { status: 400 });
  const previo = (body?.contexto && typeof body.contexto === 'object' ? body.contexto : {}) as Record<string, unknown>;
  const contexto = { tema: texto(previo.tema, 20) || undefined, equipo: texto(previo.equipo, 60) || undefined, jugador: texto(previo.jugador, 60) || undefined, partido: texto(previo.partido, 60) || undefined, fallos: typeof previo.fallos === 'number' && previo.fallos >= 1 ? Math.min(Math.trunc(previo.fallos), 2) : undefined } as Contexto;

  const data = await datosClub();
  const { fisio, ...respuesta } = responder(pregunta, data, { contexto, favorito: texto(body?.favorito, 60) || undefined, jugador: texto(body?.jugador, 60) || undefined });
  // No se ha entendido: se apunta para mejorar el asistente, después de responder y sin que un fallo se note.
  const apunte = (respuesta.contexto?.fallos ?? 0) > (contexto.fallos ?? 0) ? anonimizar(pregunta) : null;
  if (apunte) after(async () => {
    const { error } = await rpcServicio('retuerto_servicio_asistente_registrar', { p_clave: apunte.clave, p_pregunta: apunte.pregunta }).catch((e: Error) => ({ error: e }));
    if (error) console.error('[asistente] pregunta sin registrar:', error.message);
  });
  const final = fisio ? { contexto: respuesta.contexto, ...(await responderFisio(fisio)) } : respuesta;
  return NextResponse.json(final, { headers: { 'Cache-Control': 'private, no-store' } });
}

/** Nombres de los equipos, para proponer preguntas mientras se escribe. */
export async function GET() {
  const { teams, categories } = await datosClub();
  return NextResponse.json([...teams].sort(compareTeams(categories)).map(t => t.name), { headers: { 'Cache-Control': 'public, max-age=3600' } });
}
