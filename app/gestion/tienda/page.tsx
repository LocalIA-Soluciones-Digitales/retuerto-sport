import type { Metadata } from 'next';
import { Hourglass, PackageCheck, PackageOpen, ShoppingBag } from 'lucide-react';
import { BotonAnadir } from '@/components/gestion/editor';
import { Pestanas, pestana } from '@/components/gestion/economia/pestanas';
import { Pedidos, Preparar, Productos } from '@/components/gestion/economia/tienda';
import { Kpis } from '@/components/gestion/kpis';
import { Cabecera, puedeEscribir } from '@/components/gestion/pagina';
import { plural, type EstadoTienda, type LineaTienda, type PedidoTienda } from '@/components/gestion/resumenes';
import ui from '@/components/gestion/ui.module.css';
import { opciones } from '@/lib/gestion/datos';
import { euros } from '@/lib/gestion/formato';
import { puedeVer } from '@/lib/gestion/roles';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Tienda' };

const PESTANAS = [['pedidos', 'Pedidos'], ['preparar', 'Qué preparar'], ['productos', 'Productos']] as const;
const listar = <T,>(p_tabla: string) => rpc<T[]>('retuerto_admin_listar', { p_tabla, p_filtros: {}, p_limite: 5000 });

export default async function Pagina({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sesion = await exigirSeccion('/gestion/tienda');
  const tab = pestana((await searchParams).tab, PESTANAS);
  const [ped, lin, prod, fam, ops] = await Promise.all([
    listar<PedidoTienda>('tienda_pedidos'), listar<LineaTienda>('tienda_lineas'), listar<Record<string, unknown>>('tienda_productos'),
    listar<{ id: string; telefono: string | null }>('familias'), opciones(['familias', 'jugadores']),
  ]);
  const error = ped.error ?? lin.error ?? prod.error;
  const pedidos = ped.data ?? [], lineas = lin.data ?? [], escribir = puedeEscribir(sesion, 'tienda_productos');
  const en = (...e: EstadoTienda[]) => pedidos.filter(p => e.includes(p.estado)), suma = (l: PedidoTienda[]) => l.reduce((a, p) => a + p.total_centimos, 0);
  const preparar = en('pagado'), listos = en('preparado'), sinPagar = en('pendiente_pago'), vendidos = en('pagado', 'preparado', 'entregado');

  return <div className={ui.page}>
    <Cabecera titulo="Tienda" sub="Pedidos de las familias desde «Mi club», lo que hay que preparar y el catálogo.">
      {escribir && <BotonAnadir clave="tienda_productos" texto="Añadir producto" opciones={{}} ir="/gestion/tienda?tab=productos" />}
    </Cabecera>
    {error ? <p className={ui.alert} role="alert">{mensajeError(error)}</p> : <>
      <Kpis items={[
        { texto: 'Por preparar', valor: preparar.length, nota: preparar.length ? `${euros(suma(preparar))} ya pagados` : 'Nada pendiente', color: '#1763c6', Icono: PackageOpen, alerta: preparar.length > 0 },
        { texto: 'Listos para recoger', valor: listos.length, nota: listos.length ? 'Falta entregarlos' : 'Ninguno esperando', color: '#7c3aed', Icono: PackageCheck },
        { texto: 'Esperan el pago', valor: sinPagar.length, nota: euros(suma(sinPagar)), color: '#b87708', Icono: Hourglass, alerta: sinPagar.length > 0 },
        { texto: 'Vendido', valor: euros(suma(vendidos)), nota: plural(vendidos.length, 'pedido pagado', 'pedidos pagados'), color: '#157a43', Icono: ShoppingBag },
      ]} />
      <Pestanas base="/gestion/tienda" actual={tab} items={PESTANAS} />
      {tab === 'pedidos' && <Pedidos pedidos={pedidos} lineas={lineas} opciones={ops} puedeEscribir={puedeEscribir(sesion, 'tienda_pedidos')} verCobros={puedeVer(sesion.roles, '/gestion/cobros')}
        telefonos={Object.fromEntries((fam.data ?? []).map(f => [f.id, f.telefono]))} />}
      {tab === 'preparar' && <Preparar pedidos={pedidos} lineas={lineas} />}
      {tab === 'productos' && <Productos productos={prod.data ?? []} pedidos={pedidos} lineas={lineas} puedeEscribir={escribir} />}
    </>}
  </div>;
}
