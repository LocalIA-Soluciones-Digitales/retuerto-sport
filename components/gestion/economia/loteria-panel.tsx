import Link from 'next/link';
import { diaMadrid, euros, fecha, sumarDias } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import s from './loteria.module.css';
import pn from './panel.module.css';

export interface ResumenSorteo {
  id: string; nombre: string; numero: string; fecha_sorteo: string; formato: 'participacion' | 'decimo';
  precio_centimos: number; juega_centimos: number; unidades_total: number; venta_online: boolean; activo: boolean;
  premio_centimos: number | null; asignadas: number; cobrado_talonarios_centimos: number; talonarios_sin_liquidar: number;
  vendidas_pedidos: number; pagadas_pedidos: number; pendiente_pedidos_centimos: number; disponibles: number;
  recaudacion_prevista_centimos: number; beneficio_previsto_centimos: number;
}
export interface Talonario { id: string; sorteo_id: string; responsable: string; unidades: number; devueltas: number; cobrado_centimos: number; entregado: string; liquidado: boolean }
export interface Pedido { id: string; sorteo_id: string; nombre: string; unidades: number; importe_centimos: number; estado: string; canal: string; created_at: string }

const num = (n: number) => n.toLocaleString('es-ES');
const dias = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const ESTADOS = [
  { k: 'reservado', txt: 'Reservado, sin pagar', color: 'var(--aviso)' },
  { k: 'pagado', txt: 'Pagado, por entregar', color: 'var(--serie-1)' },
  { k: 'entregado', txt: 'Entregado', color: 'var(--bien)' },
] as const;

export function PanelLoteria({ x, talonarios, pedidos }: { x: ResumenSorteo; talonarios: Talonario[]; pedidos: Pedido[] }) {
  const hoy = diaMadrid();
  const unidad = x.formato === 'decimo' ? 'décimos' : 'participaciones';
  const quedan = Math.max(0, dias(hoy, x.fecha_sorteo));
  const comprometidas = x.asignadas + x.vendidas_pedidos;
  const pct = x.unidades_total ? comprometidas / x.unidades_total : 0;
  const activos = pedidos.filter(p => p.estado !== 'cancelado');

  // Lo que debe cada talonario: lo vendido (entregado menos devuelto) menos lo ya cobrado.
  const deuda = (t: Talonario) => Math.max(0, (t.unidades - t.devueltas) * x.precio_centimos - t.cobrado_centimos);
  const porLiquidar = talonarios.filter(t => !t.liquidado).map(t => ({ ...t, debe: deuda(t) })).sort((a, b) => b.debe - a.debe);
  const deudaTalonarios = porLiquidar.reduce((n, t) => n + t.debe, 0);
  const cobradoPedidos = activos.filter(p => p.estado !== 'reservado').reduce((n, p) => n + p.importe_centimos, 0);
  const cobrado = x.cobrado_talonarios_centimos + cobradoPedidos;
  const porCobrar = deudaTalonarios + x.pendiente_pedidos_centimos;
  const coste = comprometidas * x.juega_centimos;
  const ritmo = quedan > 0 ? Math.ceil(x.disponibles / quedan) : 0;

  // Ritmo de venta: unidades por semana (talonarios por fecha de entrega, pedidos por fecha de compra).
  const semanas = Array.from({ length: 8 }, (_, i) => sumarDias(hoy > x.fecha_sorteo ? x.fecha_sorteo : hoy, -7 * (7 - i)));
  const enSemana = (d: string, ini: string) => d > sumarDias(ini, -7) && d <= ini;
  const porSemana = semanas.map(ini =>
    talonarios.filter(t => enSemana(t.entregado, ini)).reduce((n, t) => n + t.unidades - t.devueltas, 0)
    + activos.filter(p => enSemana(p.created_at.slice(0, 10), ini)).reduce((n, p) => n + p.unidades, 0));
  const maxSemana = Math.max(1, ...porSemana);

  const porEstado = ESTADOS.map(e => ({ ...e, n: activos.filter(p => p.estado === e.k).reduce((a, p) => a + p.unidades, 0) }));
  const online = activos.filter(p => p.canal === 'online').reduce((a, p) => a + p.unidades, 0);
  const sinPagar = activos.filter(p => p.estado === 'reservado').sort((a, b) => b.importe_centimos - a.importe_centimos).slice(0, 5);
  const R = 34, C = 2 * Math.PI * R;

  return <div className={pn.panel} style={{ ['--serie-1' as string]: '#2f6fdb', ['--serie-2' as string]: '#8a4baf' }}>
    <div className={pn.kpis}>
      <div className={pn.kpi} data-tono="destacado">
        <span className={pn.kpiLabel}>Vendido o repartido</span>
        <div className={pn.anillo}>
          <svg width="84" height="84" viewBox="0 0 84 84" role="img" aria-label={`${Math.round(pct * 100)} % de las ${unidad}`}>
            <circle cx="42" cy="42" r={R} stroke="#ffffff22" />
            <circle cx="42" cy="42" r={R} stroke="#8fe3a8" strokeDasharray={`${C * Math.min(pct, 1)} ${C}`} strokeLinecap="round" transform="rotate(-90 42 42)" />
            <text x="42" y="49" textAnchor="middle" className={pn.anilloTexto} style={{ fill: '#fff' }}>{Math.round(pct * 100)}%</text>
          </svg>
          <span className={pn.kpiSub}><b>{num(comprometidas)}</b> de {num(x.unidades_total)}<br />repartidas</span>
        </div>
      </div>
      <div className={pn.kpi}>
        <span className={pn.kpiLabel}>Recaudado</span>
        <span className={pn.kpiValor}>{euros(cobrado)}</span>
        <span className={pn.pista}><i style={{ width: `${x.recaudacion_prevista_centimos ? Math.min(100, (cobrado / x.recaudacion_prevista_centimos) * 100) : 0}%`, background: 'var(--bien)' }} /></span>
        <span className={pn.kpiSub}>de {euros(x.recaudacion_prevista_centimos)} si se cobra todo lo repartido</span>
      </div>
      <div className={pn.kpi}>
        <span className={pn.kpiLabel}>Beneficio para el club</span>
        <span className={pn.kpiValor} style={{ color: 'var(--bien)' }}>{euros(x.beneficio_previsto_centimos)}</span>
        <span className={pn.kpiSub}>{euros(x.precio_centimos - x.juega_centimos)} por {x.formato === 'decimo' ? 'décimo' : 'participación'} · juega {euros(coste)}</span>
      </div>
      <Link href="/gestion/loteria?tab=talonarios" className={pn.kpi} data-tono={porCobrar ? 'critico' : undefined}>
        <span className={pn.kpiLabel}>Por cobrar</span>
        <span className={pn.kpiValor}>{euros(porCobrar)}</span>
        <span className={pn.kpiSub}>{porLiquidar.length} talonarios sin liquidar · {euros(x.pendiente_pedidos_centimos)} en pedidos</span>
      </Link>
      <div className={pn.kpi}>
        <span className={pn.kpiLabel}>{quedan ? 'Faltan para el sorteo' : 'Sorteo'}</span>
        <span className={pn.kpiValor}>{quedan ? `${quedan} ${quedan === 1 ? 'día' : 'días'}` : fecha(x.fecha_sorteo)}</span>
        <span className={pn.kpiSub}>{x.disponibles ? <>Quedan <b>{num(x.disponibles)}</b>{ritmo ? <> · hay que colocar <b>{num(ritmo)}</b> al día</> : null}</> : 'Todo repartido o vendido'}</span>
      </div>
    </div>

    <section className={`${pn.card} ${pn.c5} ${s.boleto}`} aria-label={`${x.nombre}, número ${x.numero}`}>
      <div className={s.boletoCab}>
        <span>SD Retuerto Sport</span>
        {x.venta_online ? <span className={`${ui.badge} ${ui.ok}`}>A la venta en «Mi club»</span> : <span className={`${ui.badge} ${ui.neutro}`}>Sin venta online</span>}
      </div>
      <h2 className={s.boletoTitulo}>{x.nombre}</h2>
      <p className={s.digitos} aria-hidden>{x.numero.split('').map((d, i) => <span key={i}>{d}</span>)}</p>
      <dl className={s.boletoDatos}>
        <div><dt>Sorteo</dt><dd>{fecha(x.fecha_sorteo)}</dd></div>
        <div><dt>Precio</dt><dd>{euros(x.precio_centimos)}</dd></div>
        <div><dt>Juega</dt><dd>{euros(x.juega_centimos)}</dd></div>
        <div><dt>Emitidas</dt><dd>{num(x.unidades_total)}</dd></div>
      </dl>
      <div>
        <div className={s.reparto} role="img" aria-label={`${num(x.asignadas)} en talonarios, ${num(x.vendidas_pedidos)} en pedidos y ${num(x.disponibles)} disponibles`}>
          {x.asignadas > 0 && <span className={s.tramoTalonarios} style={{ flexGrow: x.asignadas }} />}
          {x.vendidas_pedidos > 0 && <span className={s.tramoPedidos} style={{ flexGrow: x.vendidas_pedidos }} />}
          {x.disponibles > 0 && <span className={s.tramoLibre} style={{ flexGrow: x.disponibles }} />}
        </div>
        <ul className={s.leyenda}>
          <li><span className={s.muestra} style={{ background: 'var(--serie-1)' }} />Talonarios <b>{num(x.asignadas)}</b></li>
          <li><span className={s.muestra} style={{ background: 'var(--serie-2)' }} />Pedidos <b>{num(x.vendidas_pedidos)}</b></li>
          <li><span className={s.muestraLibre} />Disponibles <b>{num(x.disponibles)}</b></li>
        </ul>
      </div>
      {x.premio_centimos ? <p className={`${ui.alert} ${ui.success}`} style={{ margin: 0 }}>Premiado: {euros(x.premio_centimos)} por {x.formato === 'decimo' ? 'décimo' : 'participación'}.</p> : null}
    </section>

    <section className={`${pn.card} ${pn.c7}`}>
      <div className={pn.cardCab}><h2>Ritmo de venta</h2><p>{unidad} por semana</p></div>
      <div className={pn.cuerpo}>
        <div className={pn.columnas} style={{ height: 170, gridTemplateColumns: 'repeat(8, minmax(0, 1fr))' }} role="img" aria-label={semanas.map((d, i) => `semana del ${fecha(sumarDias(d, -6))}: ${porSemana[i]}`).join(', ')}>
          {semanas.map((d, i) => <div key={d} title={`Semana del ${fecha(sumarDias(d, -6))}: ${num(porSemana[i]!)}`}>
            <span>{porSemana[i] ? num(porSemana[i]!) : ''}</span>
            <i style={{ height: `${(porSemana[i]! / maxSemana) * 100}%` }} data-actual={i === 7 || undefined} />
            <small>{Number(sumarDias(d, -6).slice(8))}/{Number(sumarDias(d, -6).slice(5, 7))}</small>
          </div>)}
        </div>
        <dl className={pn.filas}>
          <div><dt><i className={pn.punto} style={{ background: 'var(--serie-1)' }} />Cobrado de talonarios</dt><dd>{euros(x.cobrado_talonarios_centimos)}</dd></div>
          <div><dt><i className={pn.punto} style={{ background: 'var(--serie-2)' }} />Cobrado de pedidos</dt><dd>{euros(cobradoPedidos)}</dd></div>
          <div><dt><i className={pn.punto} style={{ background: 'var(--critico)' }} />Falta por cobrar</dt><dd>{euros(porCobrar)}</dd></div>
        </dl>
      </div>
    </section>

    <section className={`${pn.card} ${pn.c6}`}>
      <div className={pn.cardCab}><h2>Talonarios por liquidar</h2><Link href="/gestion/loteria?tab=talonarios">Todos</Link></div>
      {porLiquidar.length ? <ul className={pn.ranking}>{porLiquidar.slice(0, 6).map(t => <li key={t.id}>
        <span>{t.responsable}<small> · {t.unidades - t.devueltas} {unidad} · hace {dias(t.entregado, hoy)} días</small></span>
        <b>{euros(t.debe)}{t.cobrado_centimos > 0 && <small>{euros(t.cobrado_centimos)} ya cobrado</small>}</b>
        <span className={pn.pista}>
          <i style={{ width: `${((t.cobrado_centimos) / Math.max(1, (t.unidades - t.devueltas) * x.precio_centimos)) * 100}%`, background: 'var(--bien)' }} />
          <i style={{ width: `${(t.debe / Math.max(1, (t.unidades - t.devueltas) * x.precio_centimos)) * 100}%`, background: dias(t.entregado, hoy) > 21 ? 'var(--critico)' : 'var(--aviso)' }} />
        </span>
      </li>)}</ul> : <p className={ui.empty}>Todos los talonarios están liquidados.</p>}
      {porLiquidar.length > 6 && <p className={pn.nota}>Y {porLiquidar.length - 6} más, que deben {euros(porLiquidar.slice(6).reduce((n, t) => n + t.debe, 0))}.</p>}
    </section>

    <section className={`${pn.card} ${pn.c6}`}>
      <div className={pn.cardCab}><h2>Pedidos</h2><Link href="/gestion/loteria?tab=ventas">Ver todos</Link></div>
      <div className={pn.cuerpo}>
        <span className={pn.apilada} role="img" aria-label={porEstado.map(e => `${e.txt}: ${e.n}`).join(', ')}>
          {porEstado.filter(e => e.n > 0).map(e => <i key={e.k} style={{ flexGrow: e.n, background: e.color }} />)}
        </span>
        <ul className={pn.leyenda}>{porEstado.map(e => <li key={e.k}><i className={pn.punto} style={{ background: e.color }} />{e.txt}<b>{num(e.n)}</b></li>)}</ul>
        <p className={pn.nota}>{activos.length} pedidos · {num(online)} {unidad} desde «Mi club» y {num(x.vendidas_pedidos - online)} en el club.</p>
        {sinPagar.length > 0 && <>
          <p className={pn.etiqueta}>Reservados sin pagar</p>
          <ul className={pn.ranking}>{sinPagar.map(p => <li key={p.id}><span>{p.nombre}<small> · {p.unidades} · {fecha(p.created_at)}</small></span><b>{euros(p.importe_centimos)}</b></li>)}</ul>
        </>}
      </div>
    </section>
  </div>;
}
