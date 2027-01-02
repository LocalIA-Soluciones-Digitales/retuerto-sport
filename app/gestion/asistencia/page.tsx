import type { Metadata } from 'next';
import { Asistencia } from '@/components/gestion/calendario/asistencia';
import { Cabecera } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { ordenarEquipos, type EquipoPanel } from '@/lib/gestion/categorias';
import { opciones } from '@/lib/gestion/datos';
import { tieneRol } from '@/lib/gestion/roles';
import { rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Asistencia' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/asistencia');
  const [ops, todos] = await Promise.all([
    opciones(['espacios']),
    rpc<EquipoPanel[]>('retuerto_admin_listar', { p_tabla: 'equipos', p_filtros: { activo: true } }),
  ]);
  let equipos = ordenarEquipos(todos.data ?? []);
  // El entrenador solo pasa lista en los equipos en los que figura en el cuerpo técnico.
  if (!tieneRol(sesion.roles, ['coordinacion'])) {
    const asignados = sesion.staff
      ? (await rpc<{ equipo_id: string }[]>('retuerto_admin_listar', { p_tabla: 'equipo_staff', p_filtros: { staff_id: sesion.staff.id } })).data ?? []
      : [];
    const ids = new Set(asignados.map(a => a.equipo_id));
    equipos = equipos.filter(e => ids.has(e.id));
  }

  return <div className={ui.page}>
    <Cabecera titulo="Asistencia" sub="Pasa lista en cada entrenamiento y consulta el porcentaje de asistencia de la temporada." />
    {todos.error ? <p className={ui.alert} role="alert">No se han podido cargar los equipos. Vuelve a intentarlo.</p>
      : <Asistencia equipos={equipos} espacios={ops.espacios ?? []} />}
  </div>;
}
