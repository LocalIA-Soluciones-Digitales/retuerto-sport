import 'server-only';
import { diaLargo, normalizar } from './asistente';
import type { Respuesta } from './asistente-tipos';
import { portalInicio } from '@/components/gestion/portal/datos';
import { diaMadrid, fechaHora, hora, sumarDias } from './gestion/formato';
import { rpc } from './gestion/rpc';
import { obtenerSesion } from './gestion/sesion';

interface Tipo { id: string; nombre: string; minutos: number }
interface Hueco { inicio: string; fisio: string }
const MI_FISIO = { label: 'Pedir cita', href: '/mi-club/fisio' };
const ERROR: Respuesta = { texto: 'Ahora mismo no puedo consultar la agenda del fisio. Inténtalo desde Mi club.', enlaces: [MI_FISIO] };

/**
 * Huecos libres del fisio con la sesión de quien pregunta: mismas RPC y permisos que /mi-club/fisio.
 * Sin sesión de familia no se consulta nada (la agenda no es pública).
 */
export async function responderFisio({ dia, citas, palabras }: NonNullable<Respuesta['fisio']>, ahora = Date.now()): Promise<Respuesta> {
  const sesion = await obtenerSesion().catch(() => null);
  if (!sesion) return {
    texto: 'Las horas libres del fisio solo las ven las familias del club. Entra en Mi club con tu email y vuelve a preguntarme, o elige allí la hora directamente.',
    enlaces: [{ label: 'Entrar en Mi club', href: '/acceso?next=%2Fmi-club%2Ffisio' }, { label: 'Cómo funciona', href: '/servicios#fisio' }],
  };
  if (!sesion.familia) return {
    texto: 'Tu cuenta no está vinculada a una familia, así que no puedo mirar huecos de cita desde aquí.',
    enlaces: sesion.roles.length ? [{ label: 'Panel de gestión', href: '/gestion' }] : [{ label: 'Contactar con el club', href: '/club#familias' }],
  };
  const inicio = await portalInicio();
  if (!inicio) return ERROR;
  if (citas) {
    const proximas = inicio.proximas_citas;
    return {
      texto: proximas.length ? 'Tus próximas citas:' : 'No tienes ninguna cita próxima con el fisio.',
      lineas: proximas.map(c => ({ titulo: fechaHora(c.inicio), detalle: [c.jugador, c.tipo, c.estado].filter(Boolean).join(' · ') })),
      enlaces: [proximas.length ? { label: 'Ver mis citas', href: '/mi-club/fisio?vista=citas' } : MI_FISIO],
    };
  }
  const { data } = await rpc<{ tipos: Tipo[]; dias_max: number }>('retuerto_portal_fisio');
  if (!data) return ERROR;
  // El tipo y el jugador que se nombren; si no, los primeros (los huecos pueden variar según el equipo).
  const nombrado = (nombre: string) => normalizar(nombre).split(' ').some(p => p.length >= 4 && palabras.includes(p));
  const tipo = data.tipos.find(t => nombrado(t.nombre)) ?? data.tipos[0];
  const jugador = inicio.jugadores.find(j => nombrado(j.nombre)) ?? inicio.jugadores[0];
  if (!tipo || !jugador) return { texto: 'Ahora mismo no hay citas que se puedan reservar por internet. Pregunta en el club.', enlaces: [{ label: 'Contactar con el club', href: '/club#familias' }] };

  const hoy = diaMadrid(new Date(ahora));
  const limite = sumarDias(hoy, data.dias_max);
  if (dia && (dia < hoy || dia > limite)) return { texto: `Solo se puede pedir cita entre hoy y el ${diaLargo(limite)}.`, enlaces: [MI_FISIO] };
  const consultar = async (fecha: string) => {
    const r = await rpc<Hueco[]>('retuerto_portal_huecos', { p_fecha: fecha, p_tipo_id: tipo.id, p_jugador_id: jugador.id });
    return r.error ? null : r.data ?? [];
  };
  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(dia ?? hoy, dia ? i + 1 : i)).filter(d => d <= limite);
  const proximoLibre = async () => {
    const todos = await Promise.all(semana.map(async fecha => ({ fecha, huecos: await consultar(fecha) })));
    return todos.find(x => x.huecos?.length) as { fecha: string; huecos: Hueco[] } | undefined;
  };
  const horas = (huecos: Hueco[]) => { const unicas = [...new Set(huecos.map(h => hora(h.inicio)))]; return unicas.slice(0, 8).join(', ') + (unicas.length > 8 ? ' y más' : ''); };
  const para = `${tipo.nombre}, ${tipo.minutos} min, para ${jugador.nombre}`;
  if (dia) {
    const huecos = await consultar(dia);
    if (!huecos) return ERROR;
    if (huecos.length) return { texto: `Sí, el ${diaLargo(dia)} hay hueco (${para}): ${horas(huecos)}.`, enlaces: [MI_FISIO] };
  }
  const libre = await proximoLibre();
  const no = dia ? `No quedan huecos el ${diaLargo(dia)} (${para}). ` : '';
  return { texto: libre ? `${no}El primer día con hueco es el ${diaLargo(libre.fecha)}${dia ? '' : ` (${para})`}: ${horas(libre.huecos)}.` : `${no}No veo huecos en los siete días ${dia ? 'siguientes' : 'próximos'}.`, enlaces: [MI_FISIO] };
}
