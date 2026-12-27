import type { Metadata } from 'next';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Jugadores' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ equipo?: string }> }) {
  const sesion = await exigirSeccion('/gestion/jugadores');
  const { equipo } = await searchParams;
  return <div className={ui.page}>
    <Cabecera titulo="Jugadores" sub="Fichas de jugadores. El estado médico lo actualiza fisioterapia; el cuerpo técnico solo ve si está apto." />
    <SeccionRecurso clave="jugadores" sesion={sesion} filtroInicial={equipo && /^[0-9a-f-]{36}$/.test(equipo) ? equipo : undefined} />
  </div>;
}