import type { Metadata } from 'next';
import { Pestanas, pestana } from '@/components/gestion/economia/pestanas';
import s from '@/components/gestion/economia/loteria.module.css';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { euros, fecha } from '@/lib/gestion/formato';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Lotería' };

const PESTANAS = [['sorteos', 'Sorteos'], ['talonarios', 'Talonarios entregados'], ['ventas', 'Ventas y pedidos']] as const;

interface ResumenSorteo {
  id: string; nombre: string; numero: string; fecha_sorteo: string; formato: 'participacion' | 'decimo';
  precio_centimos: number; juega_centimos: number; unidades_total: number; venta_online: boolean; activo: boolean;
  premio_centimos: number | null; asignadas: number; cobrado_talonarios_centimos: number; talonarios_sin_liquidar: number;
  vendidas_pedidos: number; pagadas_pedidos: number; pendiente_pedidos_centimos: number; disponibles: number;
  recaudacion_prevista_centimos: number; beneficio_previsto_centimos: number;
}

const num = (n: number) => n.toLocaleString('es-ES');

export default async function Pagina({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sesion = await exigirSeccion('/gestion/loteria');
  const tab = pestana((await searchParams).tab, PESTANAS);
  const { data, error } = await rpc<ResumenSorteo[]>('retuerto_loteria_resumen');
  const sorteos = (data ?? []).filter(x => x.activo);

  return <div className={ui.page}>
    <Cabecera titulo="Lotería" sub="Números del club, talonarios en manos de familias y responsables, y ventas en «Mi club»." />
    {error ? <p className={`${ui.alert} ${ui.error}`} role="alert">{mensajeError(error)}</p>
      : sorteos.length > 0 && <div className={s.sorteos}>{sorteos.map(x => <Sorteo key={x.id} x={x} />)}</div>}
    <Pestanas base="/gestion/loteria" actual={tab} items={PESTANAS} />
    {tab === 'sorteos' && <SeccionRecurso clave="loteria_sorteos" sesion={sesion} titulo="Sorteos" vacio="Todavía no hay sorteos. Crea el de Navidad con su número y el precio." />}
    {tab === 'talonarios' && <SeccionRecurso clave="loteria_asignaciones" sesion={sesion} titulo="Talonarios entregados" vacio="No se ha entregado ningún talonario." />}
    {tab === 'ventas' && <SeccionRecurso clave="loteria_pedidos" sesion={sesion} titulo="Ventas y pedidos" vacio="Sin ventas todavía." />}
  </div>;
}

function Sorteo({ x }: { x: ResumenSorteo }) {
  const unidad = x.formato === 'decimo' ? 'décimos' : 'participaciones';
  const pct = (n: number) => `${x.unidades_total ? (n / x.unidades_total) * 100 : 0}%`;
  const comprometidas = x.asignadas + x.vendidas_pedidos;
  return <article className={`${ui.card} ${s.sorteo}`}>
    <div className={s.cab}>
      <div>
        <h2>{x.nombre}</h2>
        <p>Sorteo el {fecha(x.fecha_sorteo)} · {euros(x.precio_centimos)} juega {euros(x.juega_centimos)}</p>
        <p>{x.venta_online ? <span className={`${ui.badge} ${ui.ok}`}>A la venta en «Mi club»</span> : <span className={`${ui.badge} ${ui.neutro}`}>Sin venta online</span>}</p>
      </div>
      <span className={s.numero} aria-label={`Número ${x.numero.split('').join(' ')}`}>{x.numero}</span>
    </div>

    <div>
      <div className={s.reparto} role="img" aria-label={`${num(x.asignadas)} en talonarios, ${num(x.vendidas_pedidos)} vendidas en pedidos y ${num(x.disponibles)} disponibles de ${num(x.unidades_total)} ${unidad}`}>
        {x.asignadas > 0 && <span className={s.tramoTalonarios} style={{ width: pct(x.asignadas) }} />}
        {x.vendidas_pedidos > 0 && <span className={s.tramoPedidos} style={{ width: pct(x.vendidas_pedidos) }} />}
      </div>
      <ul className={s.leyenda} style={{ marginTop: 8 }}>
        <li><span className={s.muestra} style={{ background: 'var(--serie-1)' }} />Talonarios <b>{num(x.asignadas)}</b></li>
        <li><span className={s.muestra} style={{ background: 'var(--serie-2)' }} />Pedidos <b>{num(x.vendidas_pedidos)}</b></li>
        <li><span className={s.muestraLibre} />Disponibles <b>{num(x.disponibles)}</b></li>
      </ul>
      <p className={ui.small} style={{ margin: '6px 0 0' }}>{num(comprometidas)} de {num(x.unidades_total)} {unidad} repartidas o vendidas ({Math.round((comprometidas / Math.max(x.unidades_total, 1)) * 100)}%).</p>
    </div>

    <dl className={s.cifras}>
      <div><dt>Recaudación prevista</dt><dd>{euros(x.recaudacion_prevista_centimos)}</dd></div>
      <div><dt>Beneficio previsto</dt><dd>{euros(x.beneficio_previsto_centimos)}</dd></div>
      <div><dt>Cobrado de talonarios</dt><dd>{euros(x.cobrado_talonarios_centimos)}</dd></div>
      <div><dt>Pedidos por cobrar</dt><dd>{x.pendiente_pedidos_centimos > 0 ? <span className={`${ui.badge} ${ui.aviso}`}>{euros(x.pendiente_pedidos_centimos)}</span> : euros(0)}</dd></div>
      <div><dt>Talonarios sin liquidar</dt><dd>{x.talonarios_sin_liquidar > 0 ? <span className={`${ui.badge} ${ui.aviso}`}>{x.talonarios_sin_liquidar}</span> : 'Ninguno'}</dd></div>
      <div><dt>Pedidos pagados</dt><dd>{num(x.pagadas_pedidos)} de {num(x.vendidas_pedidos)}</dd></div>
    </dl>
    {x.premio_centimos ? <p className={`${ui.alert} ${ui.success}`} style={{ margin: 0 }}>Premiado: {euros(x.premio_centimos)} por {x.formato === 'decimo' ? 'décimo' : 'participación'}.</p> : null}
  </article>;
}
