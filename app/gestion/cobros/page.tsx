import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail, Phone } from 'lucide-react';
import pn from '@/components/gestion/economia/panel.module.css';
import { EmitirCuotas, Pendientes, type CargoPendiente, type ConceptoCuota } from '@/components/gestion/economia/cobros';
import { Pestanas, pestana } from '@/components/gestion/economia/pestanas';
import { Cabecera, SeccionRecurso, puedeEscribir } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { opciones } from '@/lib/gestion/datos';
import { diaMadrid, euros, fechaCorta } from '@/lib/gestion/formato';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion, type Sesion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Cobros y cuotas' };

const PESTANAS = [['pendientes', 'Pendientes'], ['familias', 'Por familia'], ['cuotas', 'Cuotas'], ['cargos', 'Todos los cargos']] as const;

interface DeudaFamilia {
  familia_id: string; familia: string; telefono: string | null; email: string | null;
  pendiente_centimos: number; cargos: number; vencido_centimos: number; mas_antiguo: string | null;
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sesion = await exigirSeccion('/gestion/cobros');
  const tab = pestana((await searchParams).tab, PESTANAS);
  return <div className={ui.page}>
    <Cabecera titulo="Cobros y cuotas" sub="Lo que deben las familias, cobros en mano y emisión de cuotas. Cada cobro se apunta solo en contabilidad." />
    <Pestanas base="/gestion/cobros" actual={tab} items={PESTANAS} />
    {(tab === 'pendientes' || tab === 'familias') && <PanelCobros detalle={tab === 'pendientes'} />}
    {tab === 'pendientes' && <TabPendientes sesion={sesion} />}
    {tab === 'familias' && <PorFamilia />}
    {tab === 'cuotas' && <TabCuotas sesion={sesion} />}
    {tab === 'cargos' && <SeccionRecurso clave="cargos" sesion={sesion} titulo="Todos los cargos" />}
  </div>;
}

interface CargoTodo { id: string; familia_id: string; importe_centimos: number; vence: string | null; estado: string; metodo: string | null; pagado_at: string | null; origen: string | null }
const METODO: Record<string, string> = { online: 'Online', efectivo: 'Efectivo', transferencia: 'Transferencia', remesa: 'Remesa', bizum: 'Bizum', tarjeta: 'Tarjeta' };
const COLOR_METODO: Record<string, string> = { online: '#257de0', transferencia: '#0f7b52', remesa: '#8a4baf', efectivo: '#f47230', bizum: '#13a3a8', tarjeta: '#c27c0e' };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Cuadro de mando de cobros: tasa de cobro, antigüedad de la deuda, entradas previstas y quién debe más. */
async function PanelCobros({ detalle }: { detalle: boolean }) {
  const [{ data }, ops] = await Promise.all([
    rpc<CargoTodo[]>('retuerto_admin_listar', { p_tabla: 'cargos', p_filtros: {} }),
    opciones(['familias']),
  ]);
  const cargos = (data ?? []).filter(c => c.estado !== 'anulado');
  if (!cargos.length) return null;
  const hoy = diaMadrid();
  const dias = (d: string) => Math.round((Date.parse(`${hoy}T12:00:00Z`) - Date.parse(`${d}T12:00:00Z`)) / 864e5);
  const suma = (l: CargoTodo[]) => l.reduce((s, c) => s + c.importe_centimos, 0);
  const pend = cargos.filter(c => c.estado === 'pendiente');
  const pagados = cargos.filter(c => c.estado === 'pagado');
  const emitido = suma(cargos), cobrado = suma(pagados), pendiente = suma(pend);
  const vencidos = pend.filter(c => c.vence && c.vence < hoy);
  const vencido = suma(vencidos);
  const tasa = emitido ? cobrado / emitido : 0;
  const familiasDeudoras = new Set(pend.map(c => c.familia_id)).size;
  const morosas = new Set(vencidos.map(c => c.familia_id)).size;
  const en30 = pend.filter(c => !c.vence || (c.vence >= hoy && dias(c.vence) >= -30));
  const tramos = [
    { txt: 'Al día', color: 'var(--bien)', v: suma(pend.filter(c => !c.vence || c.vence >= hoy)) },
    { txt: 'Vencido < 30 días', color: 'var(--aviso)', v: suma(vencidos.filter(c => dias(c.vence!) <= 30)) },
    { txt: '30 a 60 días', color: '#e2603a', v: suma(vencidos.filter(c => dias(c.vence!) > 30 && dias(c.vence!) <= 60)) },
    { txt: 'Más de 60 días', color: 'var(--critico)', v: suma(vencidos.filter(c => dias(c.vence!) > 60)) },
  ];
  // Cobrado en los últimos 6 meses, por forma de pago.
  const meses = Array.from({ length: 6 }, (_, i) => { const d = new Date(`${hoy.slice(0, 7)}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 5 + i); return d.toISOString().slice(0, 7); });
  const porMes = meses.map(m => suma(pagados.filter(c => c.pagado_at?.slice(0, 7) === m)));
  const maxMes = Math.max(1, ...porMes);
  const metodos = Object.entries(pagados.reduce<Record<string, number>>((a, c) => { const k = c.metodo ?? 'otro'; a[k] = (a[k] ?? 0) + c.importe_centimos; return a; }, {})).sort((a, b) => b[1] - a[1]);
  const deudas = Object.entries(pend.reduce<Record<string, { t: number; v: number }>>((a, c) => {
    const x = a[c.familia_id] ?? { t: 0, v: 0 }; x.t += c.importe_centimos; if (c.vence && c.vence < hoy) x.v += c.importe_centimos; a[c.familia_id] = x; return a;
  }, {})).sort((a, b) => b[1].v - a[1].v || b[1].t - a[1].t).slice(0, 5);
  const nombre = Object.fromEntries((ops.familias ?? []).map(o => [o.id, o.label]));
  const maxDeuda = Math.max(1, ...deudas.map(([, d]) => d.t));
  const R = 34, C = 2 * Math.PI * R;

  return <div className={pn.panel}>
    <div className={pn.kpis}>
      <div className={pn.kpi} data-tono="destacado">
        <span className={pn.kpiLabel}>Tasa de cobro</span>
        <div className={pn.anillo}>
          <svg width="84" height="84" viewBox="0 0 84 84" role="img" aria-label={`Cobrado el ${Math.round(tasa * 100)} % de lo emitido`}>
            <circle cx="42" cy="42" r={R} stroke="#ffffff22" />
            <circle cx="42" cy="42" r={R} stroke="#8fe3a8" strokeDasharray={`${C * tasa} ${C}`} strokeLinecap="round" transform="rotate(-90 42 42)" />
            <text x="42" y="49" textAnchor="middle" className={pn.anilloTexto} style={{ fill: '#fff' }}>{Math.round(tasa * 100)}%</text>
          </svg>
          <span className={pn.kpiSub}><b>{euros(cobrado)}</b><br />de {euros(emitido)} emitidos</span>
        </div>
      </div>
      <div className={pn.kpi}>
        <span className={pn.kpiLabel}>Pendiente</span>
        <span className={pn.kpiValor}>{euros(pendiente)}</span>
        <span className={pn.kpiSub}>{pend.length} cargos · {familiasDeudoras} familias</span>
      </div>
      <Link href="/gestion/cobros?tab=familias" className={pn.kpi} data-tono={vencido ? 'critico' : undefined}>
        <span className={pn.kpiLabel}>Vencido</span>
        <span className={pn.kpiValor}>{euros(vencido)}</span>
        <span className={pn.kpiSub}>{vencidos.length} cargos · <b>{morosas}</b> familias por reclamar</span>
      </Link>
      <div className={pn.kpi}>
        <span className={pn.kpiLabel}>Entradas previstas · 30 días</span>
        <span className={pn.kpiValor}>{euros(suma(en30))}</span>
        <span className={pn.kpiSub}>Cargos al día que vencen pronto</span>
      </div>
    </div>

    {detalle && <>
      <section className={`${pn.card} ${pn.c4}`}>
        <div className={pn.cardCab}><h2>Antigüedad de la deuda</h2><p>{euros(pendiente)}</p></div>
        <div className={pn.cuerpo}>
          <span className={pn.apilada} role="img" aria-label={tramos.map(t => `${t.txt}: ${euros(t.v)}`).join(', ')}>
            {tramos.filter(t => t.v > 0).map(t => <i key={t.txt} style={{ flexGrow: t.v, background: t.color }} />)}
          </span>
          <ul className={pn.leyenda}>{tramos.map(t => <li key={t.txt}><i className={pn.punto} style={{ background: t.color }} />{t.txt}
            <b>{euros(t.v)}</b><small>{pendiente ? `${Math.round((t.v / pendiente) * 100)} %` : ''}</small></li>)}</ul>
        </div>
      </section>
      <section className={`${pn.card} ${pn.c4}`}>
        <div className={pn.cardCab}><h2>Cobrado por mes</h2><p>últimos 6 meses</p></div>
        <div className={pn.cuerpo}>
          <div className={pn.columnas} role="img" aria-label={meses.map((m, i) => `${MES[Number(m.slice(5)) - 1]}: ${euros(porMes[i]!)}`).join(', ')}>
            {meses.map((m, i) => <div key={m} title={`${MES[Number(m.slice(5)) - 1]}: ${euros(porMes[i]!)}`}>
              <span>{porMes[i] ? `${Math.round(porMes[i]! / 100).toLocaleString('es-ES')} €` : ''}</span>
              <i style={{ height: `${(porMes[i]! / maxMes) * 100}%` }} data-actual={i === 5 || undefined} />
              <small>{MES[Number(m.slice(5)) - 1]}</small>
            </div>)}
          </div>
          {metodos.length > 0 && <><span className={pn.apilada} style={{ height: 8 }}>{metodos.map(([k, v]) => <i key={k} style={{ flexGrow: v, background: COLOR_METODO[k] ?? '#9aa0a6' }} />)}</span>
            <p className={pn.nota}>{metodos.map(([k, v]) => `${METODO[k] ?? 'Otro'} ${Math.round((v / cobrado) * 100)} %`).join(' · ')}</p></>}
        </div>
      </section>
      <section className={`${pn.card} ${pn.c4}`}>
        <div className={pn.cardCab}><h2>A quién reclamar primero</h2><Link href="/gestion/cobros?tab=familias">Todas</Link></div>
        {deudas.length ? <ul className={pn.ranking}>{deudas.map(([id, d]) => <li key={id}>
          <span>{nombre[id] ?? 'Familia'}</span>
          <b>{euros(d.t)}{d.v > 0 && <small className={pn.baja}>{euros(d.v)} vencido</small>}</b>
          <span className={pn.pista}><i style={{ width: `${(d.v / maxDeuda) * 100}%`, background: 'var(--critico)' }} /><i style={{ width: `${((d.t - d.v) / maxDeuda) * 100}%`, background: 'color-mix(in srgb, var(--text) 25%, transparent)' }} /></span>
        </li>)}</ul> : <p className={ui.empty}>Nadie debe nada.</p>}
      </section>
    </>}
  </div>;
}

async function TabPendientes({ sesion }: { sesion: Sesion }) {
  const [{ data, error }, ops] = await Promise.all([
    rpc<CargoPendiente[]>('retuerto_admin_listar', { p_tabla: 'cargos', p_filtros: { estado: 'pendiente' } }),
    opciones(['familias', 'jugadores']),
  ]);
  if (error) return <p className={`${ui.alert} ${ui.error}`} role="alert">{mensajeError(error)}</p>;
  const mapa = (l?: { id: string; label: string }[]) => Object.fromEntries((l ?? []).map(o => [o.id, o.label]));
  const cargos = [...(data ?? [])].sort((a, b) => (a.vence ?? '9999').localeCompare(b.vence ?? '9999'));
  return <Pendientes cargos={cargos} familias={mapa(ops.familias)} jugadores={mapa(ops.jugadores)} puedeEscribir={puedeEscribir(sesion, 'cargos')} />;
}

async function PorFamilia() {
  const { data, error } = await rpc<DeudaFamilia[]>('retuerto_cobros_por_familia');
  if (error) return <p className={`${ui.alert} ${ui.error}`} role="alert">{mensajeError(error)}</p>;
  const filas = data ?? [];
  if (!filas.length) return <p className={ui.empty}>Ninguna familia tiene cargos pendientes.</p>;
  const total = filas.reduce((s, f) => s + f.pendiente_centimos, 0);
  const vencido = filas.reduce((s, f) => s + f.vencido_centimos, 0);
  return <section className={ui.section}>
    <p className={ui.small}>{filas.length} familias deben {euros(total)}{vencido > 0 ? `, de ello ${euros(vencido)} vencido` : ''}.</p>
    <div className={ui.tableWrap}><table className={ui.table}>
      <thead><tr><th scope="col">Familia</th><th scope="col">Contacto</th><th scope="col" className={ui.num}>Cargos</th><th scope="col">Desde</th>
        <th scope="col" className={ui.num}>Vencido</th><th scope="col" className={ui.num}>Pendiente</th></tr></thead>
      <tbody>{filas.map(f => <tr key={f.familia_id}>
        <td className={ui.strong}>{f.familia}</td>
        <td className={ui.nowrap} data-label="Contacto">
          {f.telefono && <a href={`tel:${f.telefono.replace(/\s/g, '')}`} aria-label={`Llamar a ${f.familia}`}><Phone size={14} aria-hidden /> {f.telefono}</a>}
          {f.telefono && f.email && <br />}
          {f.email && <a href={`mailto:${f.email}`} aria-label={`Escribir a ${f.familia}`}><Mail size={14} aria-hidden /> {f.email}</a>}
          {!f.telefono && !f.email && <span className={ui.muted}>Sin contacto</span>}
        </td>
        <td className={ui.num} data-label="Cargos">{f.cargos}</td>
        <td className={ui.nowrap} data-label="Desde">{fechaCorta(f.mas_antiguo)}</td>
        <td className={ui.num} data-label="Vencido">{f.vencido_centimos > 0 ? <span className={`${ui.badge} ${ui.error}`}>{euros(f.vencido_centimos)}</span> : <span className={ui.muted}>—</span>}</td>
        <td className={`${ui.num} ${ui.strong}`} data-label="Pendiente">{euros(f.pendiente_centimos)}</td>
      </tr>)}</tbody>
    </table></div>
  </section>;
}

async function TabCuotas({ sesion }: { sesion: Sesion }) {
  const { data } = await rpc<(ConceptoCuota & { activo: boolean })[]>('retuerto_admin_listar', { p_tabla: 'cuotas_conceptos', p_filtros: { activo: true } });
  return <>
    {puedeEscribir(sesion, 'cargos') && <section className={ui.section}>
      <h2 className={ui.sectionTitle}>Emitir cuotas</h2>
      <p className={ui.small}>Crea un cargo a cada jugador (o familia socia) que aún no tenga la cuota. Se puede repetir sin duplicar: sirve para las altas nuevas.</p>
      <EmitirCuotas conceptos={(data ?? []).map(({ id, nombre, temporada, importe_centimos, aplica, vence }) => ({ id, nombre, temporada, importe_centimos, aplica, vence }))} />
    </section>}
    <SeccionRecurso clave="cuotas_conceptos" sesion={sesion} titulo="Cuotas de la temporada" />
  </>;
}
