import type { Metadata } from 'next';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { tieneRol } from '@/lib/gestion/roles';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Familias y socios' };

export default async function Familias() {
  const sesion = await exigirSeccion('/gestion/familias');
  return <div className={ui.page}>
    <Cabecera titulo="Familias y socios" sub="Cada familia agrupa a sus jugadores y a sus tutores. Los tutores entran en «Mi club» con su email." />
    {tieneRol(sesion.roles, ['presidencia', 'tesoreria', 'secretaria']) && <SeccionRecurso clave="socio_solicitudes" sesion={sesion} titulo="Solicitudes para hacerse socio" vacio="No hay solicitudes. Llegan desde «Mi club»." />}
    <SeccionRecurso clave="familias" sesion={sesion} />
    {tieneRol(sesion.roles, ['presidencia', 'tesoreria', 'secretaria']) && <SeccionRecurso clave="familia_tutores" sesion={sesion} titulo="Tutores con acceso a «Mi club»" />}
    {tieneRol(sesion.roles, ['tesoreria']) && <SeccionRecurso clave="mandatos_sepa" sesion={sesion} titulo="Domiciliaciones (SEPA)" vacio="Sin domiciliaciones. Solo tesorería ve los IBAN." />}
  </div>;
}
