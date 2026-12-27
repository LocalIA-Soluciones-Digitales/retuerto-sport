import type { Metadata } from 'next';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Equipos' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/equipos');
  return <div className={ui.page}>
    <Cabecera titulo="Equipos" sub="Equipos de la temporada y su cuerpo técnico. El entrenador solo ve los jugadores de los equipos en los que figura aquí." />
    <SeccionRecurso clave="equipos" sesion={sesion} />
    <SeccionRecurso clave="equipo_staff" sesion={sesion} titulo="Cuerpo técnico" vacio="Asigna entrenadores a cada equipo para que vean su plantilla y pasen lista." />
  </div>;
}