import Link from 'next/link';
import { ArrowRight, CircleCheck, HandCoins, PackageCheck, Ticket, Trophy, Undo2 } from 'lucide-react';
import { categoriaDe, ordenarEquipos, type EquipoPanel } from '@/lib/gestion/categorias';
import { diaMadrid, euros, fecha } from '@/lib/gestion/formato';
import { conColor } from '../color';
import ls from '../listas.module.css';
import { diasEntre } from './apuntes';
import { cuentaTalonario, dineroSorteo, porSemanas, unidad, type Pedido, type ResumenSorteo, type Talonario } from './loteria';
import s from './loteria.module.css';
import pn from './panel.module.css';

const num = (n: number) => n.toLocaleString('es-ES', { useGrouping: 'always' });
const plural = (x: number, uno: string, varios: string) => `${num(x)} ${x === 1 ? uno : varios}`;
const TALONARIOS = '#1763c6', PEDIDOS = '#7c3aed', BIEN = '#12803b', DEBE = '#c62828', JUEGA = '#64748b';

/** Cabecera del sorteo: el número como en un décimo y a dónde han ido las papeletas. Se ve en todas las pestañas. */
export function Boleto({ x }: { x: ResumenSorteo }) {
  const hoy = diaMadrid(), quedan = diasEntre(hoy, x.fecha_sorteo);
  const colocadas = x.asignadas + x.vendidas_pedidos, pct = x.unidades_total ? Math.round((colocadas / x.unidades_total) * 100) : 0;
  return <section className={s.boleto} aria-label={`${x.nombre}, número ${x.numero}`}>
    <div className={s.numero}>
      <p className={s.digitos} aria-hidden>{x.numero.split('').map((d, i) => <span key={i}>{d}</span>)}</p>
    </div>
    <div className={s.ficha}>
      <h2>{x.nombre}</h2>
      <p>{fecha(x.fecha_sorteo)} · {unidad(x.formato, 1)} a <b>{euros(x.precio_centimos)}</b>, juega <b>{euros(x.juega_centimos)}</b></p>
      <p className={s.marcas}>
        <span className={ls.pill} style={conColor(x.venta_online ? BIEN : JUEGA)}>{x.venta_online ? 'A la venta en «Mi club»' : 'Sin venta en «Mi club»'}</span>
        {!x.activo && <span className={ls.pill}>Inactivo</span>}
        {x.premio_centimos ? <span className={ls.pill} style={conColor('#a16207')}><Trophy size={13} aria-hidden />Premio de {euros(x.premio_centimos)} por {unidad(x.formato, 1)}</span> : null}
      </p>
    </div>
    <div className={s.colocadas}>
      <p><b>{pct} %</b><span>colocado<br />{num(colocadas)} de {num(x.unidades_total)}</span></p>
      <span className={ls.pista} role="img" aria-label={`${num(x.asignadas)} en talonarios, ${num(x.vendidas_pedidos)} en ventas y ${num(x.disponibles)} sin colocar`}>
        <i style={{ flexGrow: x.asignadas, background: TALONARIOS }} /><i style={{ flexGrow: x.vendidas_pedidos, background: PEDIDOS }} /><i style={{ flexGrow: Math.max(0, x.disponibles) }} />
      </span>
      <ul className={s.leyenda}>
        <li><i style={{ background: TALONARIOS }} />Talonarios <b>{num(x.asignadas)}</b></li>
        <li><i style={{ background: PEDIDOS }} />Ventas <b>{num(x.vendidas_pedidos)}</b></li>
        <li><i className={s.libre} />Quedan <b>{num(x.disponibles)}</b></li>
      </ul>
    </div>
    <p className={s.cuenta} data-hecho={quedan < 0 || undefined}>{quedan > 0 ? <><b>{quedan}</b><span>{quedan === 1 ? 'día' : 'días'} para<br />el sorteo</span></> : <><b>{quedan === 0 ? 'Hoy' : 'Jugado'}</b><span>{quedan === 0 ? 'es el sorteo' : `hace ${plural(-quedan, 'día', 'días')}`}</span></>}</p>
  </section>;
}

/** Lo que hay que hacer, el dinero, el ritmo y cómo va cada equipo. */
export function ResumenLoteria({ x, talonarios, pedidos, equipoDe, equipos, enlace }: {
  x: ResumenSorteo; talonarios: Talonario[]; pedidos: Pedido[]; equipoDe: Record<string, string>; equipos: EquipoPanel[]; enlace: (tab: string) => string;
}) {
  const hoy = diaMadrid(), quedan = diasEntre(hoy, x.fecha_sorteo);
  const d = dineroSorteo(x, talonarios, pedidos);
  const abiertos = talonarios.filter(t => !t.liquidado);
  const reservas = pedidos.filter(p => p.estado === 'reservado'), porEntregar = pedidos.filter(p => p.estado === 'pagado');
  const uds = (l: Pedido[]) => l.reduce((n, p) => n + p.unidades, 0);

  const tareas = [
    abiertos.length > 0 && { I: HandCoins, color: DEBE, tab: 'talonarios', titulo: plural(abiertos.length, 'talonario sin liquidar', 'talonarios sin liquidar'), nota: d.debenTalonarios ? 'Falta que entreguen el dinero' : 'El dinero ya está: solo falta cerrarlos', valor: d.debenTalonarios ? euros(d.debenTalonarios) : '' },
    reservas.length > 0 && { I: Ticket, color: '#b87708', tab: 'ventas', titulo: plural(reservas.length, 'reserva sin pagar', 'reservas sin pagar'), nota: `${num(uds(reservas))} ${unidad(x.formato, uds(reservas))} apartadas`, valor: euros(d.debenPedidos) },
    porEntregar.length > 0 && { I: PackageCheck, color: TALONARIOS, tab: 'ventas', titulo: plural(porEntregar.length, 'venta pagada por entregar', 'ventas pagadas por entregar'), nota: 'Hay que darles las papeletas', valor: `${num(uds(porEntregar))} uds.` },
    quedan >= 0 && x.disponibles > 0 && { I: Undo2, color: JUEGA, tab: 'talonarios', titulo: `Quedan ${num(x.disponibles)} sin colocar`, nota: quedan > 0 ? `Para venderlas todas, ${num(Math.ceil(x.disponibles / quedan))} al día` : 'Hoy es el último día', valor: euros(x.disponibles * x.precio_centimos) },
    quedan < 0 && x.premio_centimos == null && { I: Trophy, color: '#a16207', tab: 'sorteos', titulo: 'Apunta si ha tocado', nota: 'Pon el premio por unidad, o 0 € si no ha tocado', valor: '' },
  ].filter(t => !!t);

  const semanas = porSemanas(x, talonarios, pedidos, hoy), maxSemana = Math.max(1, ...semanas.map(w => w.talonarios + w.pedidos));
  const dia = (v: string) => `${Number(v.slice(8))}/${Number(v.slice(5, 7))}`;

  // Por equipo: solo talonarios, que son los que van a nombre de un jugador.
  const grupos = new Map<string, Talonario[]>();
  for (const t of talonarios) { const e = equipoDe[t.jugador_id ?? ''] || ''; grupos.set(e, [...(grupos.get(e) ?? []), t]); }
  const orden = ordenarEquipos(equipos).map(e => e.nombre);
  const pos = (n: string) => { const i = orden.indexOf(n); return n === '' ? 1e4 : i < 0 ? 1e3 : i; };
  const porEquipo = [...grupos].sort((a, b) => pos(a[0]) - pos(b[0]) || a[0].localeCompare(b[0], 'es')).map(([nombre, l]) => ({
    nombre, n: l.length, cerrados: l.filter(t => t.liquidado).length, cobrado: l.reduce((a, t) => a + t.cobrado_centimos, 0), debe: l.filter(t => !t.liquidado).reduce((a, t) => a + cuentaTalonario(t, x.precio_centimos).debe, 0),
    color: categoriaDe(equipos.find(e => e.nombre === nombre)?.categoria).color,
  }));
  const maxEquipo = Math.max(1, ...porEquipo.map(e => e.cobrado + e.debe));
  const ganado = d.cobrado - d.juega, tope = Math.max(1, d.cobrado + d.porCobrar);

  return <div className={pn.panel}>
    <section className={`${pn.card} ${pn.c5}`}>
      <div className={pn.cardCab}><h2>Qué toca ahora</h2></div>
      {tareas.length ? <ul className={s.tareas}>{tareas.map(t => <li key={t.titulo}><Link href={enlace(t.tab)} style={conColor(t.color)}>
        <span className={ls.icono}><t.I size={18} aria-hidden /></span><span className={ls.texto}><strong>{t.titulo}</strong><small>{t.nota}</small></span><b>{t.valor}</b><ArrowRight size={16} aria-hidden />
      </Link></li>)}</ul> : <p className={s.hecho}><CircleCheck size={18} aria-hidden />Todo cobrado, entregado y cerrado.</p>}
    </section>

    <section className={`${pn.card} ${pn.c7}`}>
      <div className={pn.cardCab}><h2>El dinero</h2><p>{euros(x.precio_centimos - x.juega_centimos)} para el club por {unidad(x.formato, 1)}</p></div>
      <div className={pn.cuerpo}>
        <dl className={s.cifras}>
          <div><dt>Cobrado</dt><dd className={ls.mas}>{euros(d.cobrado)}</dd></div>
          <div><dt>Falta por cobrar</dt><dd className={d.porCobrar ? ls.menos : undefined}>{euros(d.porCobrar)}</dd></div>
          <div><dt>Beneficio al cobrarlo todo</dt><dd>{euros(d.cobrado + d.porCobrar - d.juega)}</dd></div>
        </dl>
        <div className={s.dinero}>
          <span className={ls.pista} role="img" aria-label={`Cobrado ${euros(d.cobrado)}, por cobrar ${euros(d.porCobrar)}; lo que se juega cuesta ${euros(d.juega)}`}>
            <i style={{ width: `${(d.cobrado / tope) * 100}%`, background: BIEN }} /><i style={{ width: `${(d.porCobrar / tope) * 100}%`, background: '#e7a8a8' }} />
            {d.juega > 0 && d.juega <= tope && <i className={ls.marca} style={{ left: `${(d.juega / tope) * 100}%` }} />}
          </span>
          <p className={pn.nota}>{d.colocadas === 0 ? 'Todavía no se ha colocado nada.' : <>La raya marca los <b>{euros(d.juega)}</b> que cuesta lo que se juega. {ganado >= 0 ? <>Ya está cubierto y quedan <b>{euros(ganado)}</b> para el club.</> : <>Faltan <b>{euros(-ganado)}</b> para cubrirlo.</>}</>}</p>
        </div>
        <dl className={pn.filas}>
          <div><dt><i className={pn.punto} style={{ background: TALONARIOS }} />Talonarios</dt><dd>{euros(d.deTalonarios)}{d.debenTalonarios > 0 && <small className={s.falta}>faltan {euros(d.debenTalonarios)}</small>}</dd></div>
          <div><dt><i className={pn.punto} style={{ background: PEDIDOS }} />Ventas</dt><dd>{euros(d.dePedidos)}{d.debenPedidos > 0 && <small className={s.falta}>faltan {euros(d.debenPedidos)}</small>}</dd></div>
        </dl>
      </div>
    </section>

    {porEquipo.length > 0 && <section className={`${pn.card} ${pn.c7}`}>
      <div className={pn.cardCab}><h2>Talonarios por equipo</h2><p className={s.leyendaEquipos}><i style={{ background: BIEN }} />Cobrado <i style={{ background: '#e7a8a8' }} />Falta</p></div>
      <ul className={s.equipos}>{porEquipo.map(e => <li key={e.nombre} style={conColor(e.nombre ? e.color : JUEGA)}>
        <strong>{e.nombre || 'Sin equipo'}</strong>
        <span className={ls.pista}><i style={{ width: `${(e.cobrado / maxEquipo) * 100}%`, background: BIEN }} /><i style={{ width: `${(e.debe / maxEquipo) * 100}%`, background: '#e7a8a8' }} /></span>
        <small>{e.cerrados}/{e.n} cerrados</small>
        <b className={e.debe ? ls.menos : ls.mas}>{e.debe ? `faltan ${euros(e.debe)}` : 'todo cobrado'}</b>
      </li>)}</ul>
    </section>}

    <section className={`${pn.card} ${porEquipo.length ? pn.c5 : pn.c12}`}>
      <div className={pn.cardCab}><h2>Ritmo de venta</h2><p>{unidad(x.formato)} por semana</p></div>
      <div className={s.semanas} role="img" aria-label={semanas.map(w => `semana del ${fecha(w.desde)}: ${w.talonarios + w.pedidos}`).join(', ')}>
        {semanas.map(w => <div key={w.desde} title={`Del ${fecha(w.desde)} al ${fecha(w.hasta)}: ${num(w.talonarios)} en talonarios y ${num(w.pedidos)} en ventas`}>
          <span>{w.talonarios + w.pedidos ? num(w.talonarios + w.pedidos) : ''}</span>
          <p><i style={{ height: `${(w.pedidos / maxSemana) * 100}%`, background: PEDIDOS }} /><i style={{ height: `${(w.talonarios / maxSemana) * 100}%`, background: TALONARIOS }} /></p>
          <small>{dia(w.desde)}</small>
        </div>)}
      </div>
    </section>
  </div>;
}
