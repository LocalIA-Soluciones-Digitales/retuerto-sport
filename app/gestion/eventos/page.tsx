import type { Metadata } from 'next';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Eventos y campus' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/eventos');
  return <div className={ui.page}>
    <Cabecera titulo="Eventos y campus" sub="Campus, torneos, viajes y cenas. Con la inscripción abierta, las familias se apuntan y pagan desde «Mi club»." />
    <SeccionRecurso clave="eventos" sesion={sesion} />
    <SeccionRecurso clave="inscripciones" sesion={sesion} titulo="Inscripciones" />
  </div>;
}