import type { Metadata } from 'next';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Tienda' };

export default async function Pagina() {
  const sesion = await exigirSeccion('/gestion/tienda');
  return <div className={ui.page}>
    <Cabecera titulo="Tienda" sub="Productos a la venta en «Mi club» y pedidos de las familias. Los pedidos pagados pasan a «Pagado: preparar»." />
    <SeccionRecurso clave="tienda_pedidos" sesion={sesion} titulo="Pedidos" />
    <SeccionRecurso clave="tienda_productos" sesion={sesion} titulo="Productos" />
  </div>;
}