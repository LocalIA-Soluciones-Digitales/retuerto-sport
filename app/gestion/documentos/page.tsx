import type { Metadata } from 'next';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Documentación' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/documentos');
  return <div className={ui.page}>
    <Cabecera titulo="Documentación" sub="Licencias, reconocimientos médicos y autorizaciones de cada jugador, con su caducidad." />
    <SeccionRecurso clave="documentos" sesion={sesion} />
  </div>;
}