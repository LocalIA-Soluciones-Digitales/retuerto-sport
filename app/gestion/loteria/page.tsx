import type { Metadata } from 'next';
import { AnadirSorteo, ElegirSorteo, Sorteos, Talonarios, Ventas, type FilaSorteo } from '@/components/gestion/economia/loteria-listas';
import { Boleto, ResumenLoteria } from '@/components/gestion/economia/loteria-panel';
import { sorteoInicial, type Pedido, type ResumenSorteo, type Talonario } from '@/components/gestion/economia/loteria';
import { Pestanas, pestana } from '@/components/gestion/economia/pestanas';
import { Cabecera, puedeEscribir } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import type { EquipoPanel } from '@/lib/gestion/categorias';
import { opciones } from '@/lib/gestion/datos';
import { diaMadrid } from '@/lib/gestion/formato';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Lotería' };

const PESTANAS = [['resumen', 'Resumen'], ['talonarios', 'Talonarios'], ['ventas', 'Ventas y reservas'], ['sorteos', 'Sorteos']] as const;
const listar = <T,>(p_tabla: string, p_filtros: Record<string, unknown> = {}) => rpc<T[]>('retuerto_admin_listar', { p_tabla, p_filtros, p_limite: 5000 });

export default async function Pagina({ searchParams }: { searchParams: Promise<{ tab?: string; sorteo?: string }> }) {
  const sesion = await exigirSeccion('/gestion/loteria');
  const q = await searchParams;
  const { data, error } = await rpc<ResumenSorteo[]>('retuerto_loteria_resumen');
  const sorteos = data ?? [];
  const x = sorteos.find(s => s.id === q.sorteo) ?? sorteoInicial(sorteos, diaMadrid());
  const tab = x ? pestana(q.tab, PESTANAS) : 'sorteos';
  const extra = x && q.sorteo === x.id ? `&sorteo=${x.id}` : '';

  return <div className={ui.page}>
    <Cabecera titulo="Lotería" sub="Talonarios repartidos, ventas y dinero de cada sorteo.">
      {x && sorteos.length > 1 && <ElegirSorteo sorteos={sorteos.map(s => ({ id: s.id, nombre: s.nombre, numero: s.numero }))} actual={x.id} tab={tab} />}
      {puedeEscribir(sesion, 'loteria_sorteos') && <AnadirSorteo />}
    </Cabecera>
    {error ? <p className={`${ui.alert} ${ui.error}`} role="alert">{mensajeError(error)}</p> : <>
      {x && <><Boleto x={x} /><Pestanas base="/gestion/loteria" actual={tab} items={PESTANAS} extra={extra} /></>}
      {tab === 'sorteos' ? <TabSorteos sorteos={sorteos} actual={x?.id ?? null} escribir={puedeEscribir(sesion, 'loteria_sorteos')} />
        : x && <Detalle x={x} tab={tab} extra={extra} escribir={puedeEscribir(sesion, 'loteria_pedidos')} cobrar={puedeEscribir(sesion, 'cargos')} />}
    </>}
  </div>;
}

async function TabSorteos({ sorteos, actual, escribir }: { sorteos: ResumenSorteo[]; actual: string | null; escribir: boolean }) {
  const filas = await listar<FilaSorteo>('loteria_sorteos');
  return <Sorteos sorteos={sorteos} filas={filas.data ?? []} actual={actual} opciones={{}} puedeEscribir={escribir} />;
}

async function Detalle({ x, tab, extra, escribir, cobrar }: { x: ResumenSorteo; tab: 'resumen' | 'talonarios' | 'ventas'; extra: string; escribir: boolean; cobrar: boolean }) {
  const [tal, ped, ops, equipos, familias, cargos] = await Promise.all([
    tab === 'ventas' ? null : listar<Talonario>('loteria_asignaciones', { sorteo_id: x.id }),
    tab === 'talonarios' ? null : listar<Pedido>('loteria_pedidos', { sorteo_id: x.id }),
    opciones(['jugadores', 'familias', 'loteria_sorteos']),
    tab === 'resumen' ? listar<EquipoPanel>('equipos') : null,
    tab === 'resumen' ? null : listar<{ id: string; telefono: string | null }>('familias'),
    // El perfil de lotería no ve los cobros: en ese caso llega un error y se trata como «no se sabe».
    tab === 'ventas' ? listar<{ id: string; origen_id: string }>('cargos', { origen: 'loteria', estado: 'pendiente' }) : null,
  ]);
  const error = tal?.error ?? ped?.error;
  if (error) return <p className={`${ui.alert} ${ui.error}`} role="alert">{mensajeError(error)}</p>;
  const equipoDe = Object.fromEntries((ops.jugadores ?? []).map(j => [j.id, j.grupo ?? '']));
  const contactos = { equipos: equipoDe, telefonos: Object.fromEntries((familias?.data ?? []).map(f => [f.id, f.telefono])) };

  if (tab === 'talonarios') return <Talonarios x={x} talonarios={tal?.data ?? []} contactos={contactos} opciones={ops} puedeEscribir={escribir} />;
  if (tab === 'ventas') return <Ventas x={x} pedidos={ped?.data ?? []} contactos={contactos} opciones={ops} puedeEscribir={escribir} puedeCobrar={cobrar}
    cargos={cargos && !cargos.error ? Object.fromEntries((cargos.data ?? []).map(c => [c.origen_id, c.id])) : null} />;
  return <ResumenLoteria x={x} talonarios={tal?.data ?? []} pedidos={ped?.data ?? []} equipoDe={equipoDe} equipos={equipos?.data ?? []} enlace={t => `/gestion/loteria?tab=${t}${extra}`} />;
}
