import type { Metadata } from 'next';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Avisos' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/avisos');
  return <div className={ui.page}>
    <Cabecera titulo="Avisos" sub="Comunicados para las familias (en «Mi club»), para un equipo o solo para el staff." />
    <SeccionRecurso clave="avisos" sesion={sesion} />
  </div>;
}