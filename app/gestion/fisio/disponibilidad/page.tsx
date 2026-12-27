import type { Metadata } from 'next';
import Link from 'next/link';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Horario y tipos de cita' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/fisio/disponibilidad');
  return <div className={ui.page}>
    <Cabecera titulo="Horario y tipos de cita" sub="Las familias solo pueden pedir cita dentro de tu horario semanal y fuera de los bloqueos. Un bloqueo con equipo queda reservado para ese equipo (por ejemplo, revisiones del primer equipo).">
      <Link className={`${ui.btnSec} ${ui.small}`} href="/gestion/fisio">Agenda</Link>
    </Cabecera>
    <SeccionRecurso clave="fisio_horario" sesion={sesion} titulo="Horario semanal" vacio="Añade las franjas en las que atiendes cada día." />
    <SeccionRecurso clave="fisio_bloqueos" sesion={sesion} titulo="Bloqueos y reservas" vacio="Sin bloqueos. Úsalos para vacaciones, partidos o revisiones de un equipo." />
    <SeccionRecurso clave="fisio_tipos" sesion={sesion} titulo="Tipos de cita" vacio="Crea al menos un tipo de cita (p. ej. Valoración, 30 min)." />
  </div>;
}
