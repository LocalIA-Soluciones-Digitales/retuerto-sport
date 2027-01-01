import type { Metadata } from 'next';
import { TableroEquipos, type Plantilla, type Tecnico } from '@/components/gestion/club/equipos';
import { Cabecera, puedeEscribir, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { cargarRecurso, opciones } from '@/lib/gestion/datos';
import { fichasFederacion } from '@/lib/gestion/federacion';
import { fechaHora } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import { rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Equipos' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/equipos');
  const [equipos, jugadores, staff, ops, { fichas, actualizado }] = await Promise.all([
    cargarRecurso(RECURSOS.equipos),
    rpc<{ equipo_id: string | null; estado_medico?: string; activo: boolean }[]>('retuerto_admin_listar', { p_tabla: 'jugadores', p_filtros: { activo: true }, p_limite: 5000 }),
    rpc<{ equipo_id: string; staff_id: string; funcion: string | null }[]>('retuerto_admin_listar', { p_tabla: 'equipo_staff', p_filtros: {} }),
    opciones(['staff', 'equipos']),
    fichasFederacion(),
  ]);
  const plantillas: Record<string, Plantilla> = {};
  for (const j of jugadores.data ?? []) {
    if (!j.equipo_id) continue;
    const p = plantillas[j.equipo_id] ??= { total: 0, noAptos: null };
    p.total++;
    // Sin permiso para el estado médico, la columna no llega: mejor no decir nada que decir «0 no aptos».
    if (j.estado_medico) p.noAptos = (p.noAptos ?? 0) + (j.estado_medico === 'apto' ? 0 : 1);
  }
  const nombre = Object.fromEntries((ops.staff ?? []).map(o => [o.id, o.label]));
  const orden = ['entrenador', 'segundo', 'preparador', 'delegado'];
  const tecnicos: Record<string, Tecnico[]> = {};
  for (const t of staff.data ?? []) (tecnicos[t.equipo_id] ??= []).push({ staff_id: t.staff_id, nombre: nombre[t.staff_id] ?? 'Sin nombre', funcion: t.funcion });
  for (const l of Object.values(tecnicos)) l.sort((a, b) => orden.indexOf(a.funcion ?? '') - orden.indexOf(b.funcion ?? ''));

  const limite = new Date();
  limite.setDate(limite.getDate() + 7);
  const enSemana = equipos.filas.flatMap(e => fichas[String(e.slug)]?.proximos ?? []).filter(p => p.fecha && new Date(p.fecha) < limite);

  return <div className={ui.page}>
    <Cabecera titulo="Equipos" sub={`Clasificación, partidos y plantilla de la federación${actualizado ? ` (actualizado el ${fechaHora(actualizado)})` : ''}, con el cuerpo técnico de cada equipo. Pulsa un equipo para ver su ficha.`} />
    {equipos.error ? <p className={ui.alert} role="alert">{equipos.error}</p>
      : <TableroEquipos equipos={equipos.filas} plantillas={plantillas} tecnicos={tecnicos} fichas={fichas}
        semana={{ casa: enSemana.filter(p => p.casa).length, fuera: enSemana.filter(p => !p.casa).length }} opciones={{ ...equipos.opciones, ...ops }} puedeEscribir={puedeEscribir(sesion, 'equipos')} puedeAsignar={puedeEscribir(sesion, 'equipo_staff')} />}
    <SeccionRecurso clave="equipo_staff" sesion={sesion} titulo="Cuerpo técnico" vacio="Asigna entrenadores a cada equipo para que vean su plantilla y pasen lista." />
  </div>;
}
