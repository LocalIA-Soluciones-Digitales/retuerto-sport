import type { Metadata } from 'next';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Jugadores' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/jugadores');
  return <div className={ui.page}>
    <Cabecera titulo="Jugadores" sub="Fichas de jugadores. El estado médico lo actualiza fisioterapia; el cuerpo técnico solo ve si está apto." />
    <SeccionRecurso clave="jugadores" sesion={sesion} />
  </div>;
}