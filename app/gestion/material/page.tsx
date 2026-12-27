import type { Metadata } from 'next';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Material' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/material');
  return <div className={ui.page}>
    <Cabecera titulo="Material" sub="Inventario de material deportivo y quién tiene qué." />
    <SeccionRecurso clave="material" sesion={sesion} />
    <SeccionRecurso clave="material_prestamos" sesion={sesion} titulo="Préstamos" />
  </div>;
}