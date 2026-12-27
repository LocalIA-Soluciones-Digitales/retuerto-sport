import type { Metadata } from 'next';
import { TableroEquipos, type Plantilla, type Tecnico } from '@/components/gestion/club/equipos';
import { Cabecera, puedeEscribir, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { cargarRecurso, opciones } from '@/lib/gestion/datos';
import { RECURSOS } from '@/lib/gestion/recursos';
import { rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Equipos' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/equipos');
  const [equipos, jugadores, staff, ops] = await Promise.all([
    cargarRecurso(RECURSOS.equipos),
    rpc<{ equipo_id: string | null; estado_medico?: string; activo: boolean }[]>('retuerto_admin_listar', { p_tabla: 'jugadores', p_filtros: { activo: true } }),
    rpc<{ equipo_id: string; staff_id: string; funcion: string | null }[]>('retuerto_admin_listar', { p_tabla: 'equipo_staff', p_filtros: {} }),
    opciones(['staff']),
  ]);
  const plantillas: Record<string, Plantilla> = {};
  for (const j of jugadores.data ?? []) {
    if (!j.equipo_id) continue;
    const p = plantillas[j.equipo_id] ??= { total: 0, noAptos: 0 };
    p.total++;
    if (j.estado_medico && j.estado_medico !== 'apto') p.noAptos++;
  }
  const nombre = Object.fromEntries((ops.staff ?? []).map(o => [o.id, o.label]));
  const orden = ['entrenador', 'segundo', 'preparador', 'delegado'];
  const tecnicos: Record<string, Tecnico[]> = {};
  for (const t of staff.data ?? []) (tecnicos[t.equipo_id] ??= []).push({ staff_id: t.staff_id, nombre: nombre[t.staff_id] ?? 'Sin nombre', funcion: t.funcion });
  for (const l of Object.values(tecnicos)) l.sort((a, b) => orden.indexOf(a.funcion ?? '') - orden.indexOf(b.funcion ?? ''));

  return <div className={ui.page}>
    <Cabecera titulo="Equipos" sub="Equipos de la temporada y su cuerpo técnico. El entrenador solo ve los jugadores de los equipos en los que figura aquí." />
    {equipos.error ? <p className={ui.alert} role="alert">{equipos.error}</p>
      : <TableroEquipos equipos={equipos.filas} plantillas={plantillas} tecnicos={tecnicos} opciones={equipos.opciones} puedeEscribir={puedeEscribir(sesion, 'equipos')} />}
    <SeccionRecurso clave="equipo_staff" sesion={sesion} titulo="Cuerpo técnico" vacio="Asigna entrenadores a cada equipo para que vean su plantilla y pasen lista." />
  </div>;
}
