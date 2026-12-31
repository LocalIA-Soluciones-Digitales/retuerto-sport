import { NextResponse, type NextRequest } from 'next/server';
import { responder } from '@/lib/asistente';
import { responderFisio } from '@/lib/asistente-fisio';
import type { Contexto } from '@/lib/asistente-tipos';
import { getClubData } from '@/lib/club';

const texto = (valor: unknown, max: number) => typeof valor === 'string' ? valor.slice(0, max) : '';

/** Preguntas del asistente. Reglas propias, sin servicios externos; no se guarda nada. */
export async function POST(request: NextRequest) {
  // Las respuestas del fisio dependen de la sesión: solo se atiende a la propia web.
  const origen = request.headers.get('sec-fetch-site');
  if (origen && origen !== 'same-origin') return NextResponse.json({ error: 'Origen no permitido' }, { status: 403 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const pregunta = texto(body?.pregunta, 200).trim();
  if (!pregunta) return NextResponse.json({ error: 'Escribe una pregunta' }, { status: 400 });
  const previo = (body?.contexto && typeof body.contexto === 'object' ? body.contexto : {}) as Record<string, unknown>;
  const contexto = { tema: texto(previo.tema, 20) || undefined, equipo: texto(previo.equipo, 60) || undefined, jugador: texto(previo.jugador, 60) || undefined } as Contexto;

  const data = await getClubData();
  const { fisio, ...respuesta } = responder(pregunta, data, { contexto, favorito: texto(body?.favorito, 60) || undefined, jugador: texto(body?.jugador, 60) || undefined });
  const final = fisio ? { contexto: respuesta.contexto, ...(await responderFisio(fisio)) } : respuesta;
  return NextResponse.json(final, { headers: { 'Cache-Control': 'private, no-store' } });
}
