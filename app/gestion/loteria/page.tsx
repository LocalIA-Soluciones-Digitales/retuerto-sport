import type { Metadata } from 'next';
import { Pestanas, pestana } from '@/components/gestion/economia/pestanas';
import { PanelLoteria, type Pedido, type ResumenSorteo, type Talonario } from '@/components/gestion/economia/loteria-panel';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Lotería' };

const PESTANAS = [['sorteos', 'Sorteos'], ['talonarios', 'Talonarios entregados'], ['ventas', 'Ventas y pedidos']] as const;


export default async function Pagina({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sesion = await exigirSeccion('/gestion/loteria');
  const tab = pestana((await searchParams).tab, PESTANAS);
  const [{ data, error }, tal, ped] = await Promise.all([
    rpc<ResumenSorteo[]>('retuerto_loteria_resumen'),
    rpc<Talonario[]>('retuerto_admin_listar', { p_tabla: 'loteria_asignaciones', p_filtros: {} }),
    rpc<Pedido[]>('retuerto_admin_listar', { p_tabla: 'loteria_pedidos', p_filtros: {} }),
  ]);
  // El sorteo más cercano primero.
  const sorteos = (data ?? []).filter(x => x.activo).sort((a, b) => a.fecha_sorteo.localeCompare(b.fecha_sorteo));

  return <div className={ui.page}>
    <Cabecera titulo="Lotería" sub="Números del club, talonarios en manos de familias y responsables, y ventas en «Mi club»." />
    {error ? <p className={`${ui.alert} ${ui.error}`} role="alert">{mensajeError(error)}</p>
      : sorteos.map(x => <PanelLoteria key={x.id} x={x} talonarios={(tal.data ?? []).filter(t => t.sorteo_id === x.id)} pedidos={(ped.data ?? []).filter(p => p.sorteo_id === x.id)} />)}
    <Pestanas base="/gestion/loteria" actual={tab} items={PESTANAS} />
    {tab === 'sorteos' && <SeccionRecurso clave="loteria_sorteos" sesion={sesion} titulo="Sorteos" vacio="Todavía no hay sorteos. Crea el de Navidad con su número y el precio." />}
    {tab === 'talonarios' && <SeccionRecurso clave="loteria_asignaciones" sesion={sesion} titulo="Talonarios entregados" vacio="No se ha entregado ningún talonario." />}
    {tab === 'ventas' && <SeccionRecurso clave="loteria_pedidos" sesion={sesion} titulo="Ventas y pedidos" vacio="Sin ventas todavía." />}
  </div>;
}
