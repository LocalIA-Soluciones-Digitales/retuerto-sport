import type { Metadata } from 'next';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Patrocinio' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/patrocinio');
  return <div className={ui.page}>
    <Cabecera titulo="Patrocinio" sub="Patrocinadores, importes, vencimientos y contraprestaciones." />
    <SeccionRecurso clave="patrocinadores" sesion={sesion} />
  </div>;
}