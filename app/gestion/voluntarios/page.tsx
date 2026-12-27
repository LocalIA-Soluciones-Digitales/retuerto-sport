import type { Metadata } from 'next';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Voluntariado' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/voluntarios');
  return <div className={ui.page}>
    <Cabecera titulo="Voluntariado" sub="Personas voluntarias, sus turnos y la caducidad del certificado de delitos sexuales." />
    <SeccionRecurso clave="voluntarios" sesion={sesion} />
    <SeccionRecurso clave="turnos" sesion={sesion} titulo="Turnos" />
  </div>;
}