import type { Metadata } from 'next';
import Link from 'next/link';
import { Disponibilidad } from '@/components/gestion/fisio/disponibilidad';
import { Cabecera, puedeEscribir } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { cargarRecurso } from '@/lib/gestion/datos';
import { diaMadrid } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Horario y tipos de cita' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/fisio/disponibilidad');
  const [horario, bloqueos, tipos] = await Promise.all([
    cargarRecurso(RECURSOS.fisio_horario), cargarRecurso(RECURSOS.fisio_bloqueos), cargarRecurso(RECURSOS.fisio_tipos),
  ]);
  const error = horario.error ?? bloqueos.error ?? tipos.error;
  return <div className={ui.page}>
    <Cabecera titulo="Horario y tipos de cita" sub="Tu horario de atención, los huecos bloqueados o reservados para un equipo y los tipos de cita que ofreces.">
      <Link className={`${ui.btnSec} ${ui.small}`} href="/gestion/fisio">Agenda</Link>
    </Cabecera>
    {error ? <p className={ui.alert} role="alert">{error}</p>
      : <Disponibilidad horario={horario.filas} bloqueos={bloqueos.filas} tipos={tipos.filas}
        opciones={{ ...horario.opciones, ...bloqueos.opciones, ...tipos.opciones }} hoy={diaMadrid()}
        puedeEscribir={puedeEscribir(sesion, 'fisio_horario')} />}
  </div>;
}
