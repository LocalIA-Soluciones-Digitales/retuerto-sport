import type { Metadata } from 'next';
import Link from 'next/link';
import { Megaphone, TriangleAlert } from 'lucide-react';
import { AnadirRapido } from '@/components/gestion/anadir';
import { GraficoMeses, type Mes } from '@/components/gestion/economia/graficos';
import pn from '@/components/gestion/economia/panel.module.css';
import { prever } from '@/components/gestion/economia/prevision';
import { Atencion, Sparkline, type Alerta } from '@/components/gestion/inicio/graficos';
import styles from '@/components/gestion/inicio/inicio.module.css';
import { puedeEscribir } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { enMadrid, hhmm } from '@/lib/gestion/calendario';
import { euros, fechaCorta } from '@/lib/gestion/formato';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { RECURSOS, type ClaveRecurso } from '@/lib/gestion/recursos';
import { puedeVer } from '@/lib/gestion/roles';
import { exigirSeccion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Inicio' };

interface Inicio {
  temporada: string;
  hoy: string;
  fisio?: { citas_hoy: number; pendientes: number; lesionados: number };
  economia?: { saldo_centimos: number; pendiente_centimos: number; vencido_centimos: number; ingresos_temporada: number; gastos_temporada: number };
  loteria?: { id: string; nombre: string; total: number; comprometidas: number }[];
  secretaria?: { documentos_caducados: number; documentos_por_caducar: number; documentos_pendientes: number; certificados_caducados: number; jugadores: number; familias: number };
  instalaciones_hoy?: { titulo: string; espacio: string; fraccion: string; inicio: string; fin: string }[];
  tienda?: { por_preparar: number; sin_pagar: number };
  eventos?: { id: string; titulo: string; inicio: string; plazas: number | null; inscritos: number }[];
  avisos: { id: string; titulo: string; cuerpo: string; created_at: string }[];
}

const FRACCION: Record<string, string> = { completo: 'Campo entero', mitad_1: 'Mitad A', mitad_2: 'Mitad B' };

type Props = { searchParams: Promise<{ aviso?: string }> };

export default async function Inicio({ searchParams }: Props) {
  const sesion = await exigirSeccion('/gestion');
  const { aviso } = await searchParams;
  const { data: d, error } = await rpc<Inicio>('retuerto_panel_inicio');
  const nombre = (sesion.staff?.nombre ?? sesion.email).split(/[ (]/)[0];
  const hoy = d?.hoy ?? '';
  const mesActual = hoy.slice(0, 7);

  const conta = d?.economia ? await rpc<{ meses: Mes[]; categorias: { tipo: string; presupuesto_centimos: number | null }[] }>('retuerto_contabilidad_resumen', { p_temporada: d.temporada }) : { data: null };
  const mesesTemp = conta.data?.meses ?? [];
  const reales = mesesTemp.filter(m => m.mes <= mesActual);
  const saldos: number[] = [];
  if (d?.economia && reales.length) {
    let s = d.economia.saldo_centimos;
    for (let i = reales.length - 1; i >= 0; i--) { saldos.unshift(s); s -= reales[i]!.ingresos - reales[i]!.gastos; }
    saldos.unshift(s);
  }
  const pres = (t: string) => (conta.data?.categorias ?? []).filter(c => c.tipo === t).reduce((a, c) => a + (c.presupuesto_centimos ?? 0), 0);
  const prev = mesesTemp.length ? prever(mesesTemp, mesActual, pres('ingreso'), pres('gasto')) : null;
  const resultado = d?.economia ? d.economia.ingresos_temporada - d.economia.gastos_temporada : 0;

  const alertas: Alerta[] = [];
  if (puedeVer(sesion.roles, '/gestion/accesos')) {
    const n = (await rpc<number>('retuerto_acceso_pendientes')).data ?? 0;
    alertas.push({ estado: 'serio', valor: n, cifra: String(n), texto: n === 1 ? 'persona pide acceso a la web' : 'personas piden acceso a la web', detalle: 'Acéptalas o recházalas', href: '/gestion/accesos' });
  }
  if (d?.economia) alertas.push({ estado: 'critico', valor: d.economia.vencido_centimos, cifra: euros(d.economia.vencido_centimos), texto: 'en cuotas vencidas', detalle: 'Cargos con la fecha de pago pasada', href: '/gestion/cobros?tab=familias' });
  if (d?.secretaria) {
    const s = d.secretaria;
    alertas.push({ estado: 'critico', valor: s.certificados_caducados, cifra: String(s.certificados_caducados), texto: s.certificados_caducados === 1 ? 'certificado de delitos sexuales sin vigencia' : 'certificados de delitos sexuales sin vigencia', detalle: 'Staff y voluntariado que trabaja con menores', href: '/gestion/usuarios' });
    alertas.push({ estado: 'critico', valor: s.documentos_caducados, cifra: String(s.documentos_caducados), texto: s.documentos_caducados === 1 ? 'documento caducado' : 'documentos caducados', detalle: 'Fichas, reconocimientos y autorizaciones', href: '/gestion/documentos' });
    alertas.push({ estado: 'aviso', valor: s.documentos_por_caducar, cifra: String(s.documentos_por_caducar), texto: s.documentos_por_caducar === 1 ? 'documento caduca en 30 días' : 'documentos caducan en 30 días', href: '/gestion/documentos' });
    alertas.push({ estado: 'aviso', valor: s.documentos_pendientes, cifra: String(s.documentos_pendientes), texto: 'documentos sin entregar o rechazados', href: '/gestion/documentos' });
  }
  if (d?.fisio) alertas.push({ estado: 'serio', valor: d.fisio.pendientes, cifra: String(d.fisio.pendientes), texto: d.fisio.pendientes === 1 ? 'cita de fisio por confirmar' : 'citas de fisio por confirmar', detalle: 'Pedidas por las familias desde Mi club', href: '/gestion/fisio' });
  if (d?.tienda) alertas.push({ estado: 'serio', valor: d.tienda.por_preparar, cifra: String(d.tienda.por_preparar), texto: d.tienda.por_preparar === 1 ? 'pedido pagado por preparar' : 'pedidos pagados por preparar', detalle: d.tienda.sin_pagar ? `${d.tienda.sin_pagar} más esperan el pago` : undefined, href: '/gestion/tienda' });

  const reservas = [...(d?.instalaciones_hoy ?? [])].sort((a, b) => a.inicio.localeCompare(b.inicio));
  const ahora = new Date().toISOString();
  const loteria = d?.loteria?.[0];

  return <div className={ui.page}>
    <header className={ui.head}>
      <div>
        <h1 className={styles.saludo}>Hola, {nombre}</h1>
        {d && <p className={ui.sub}>{fechaCorta(d.hoy)} · Temporada {d.temporada.replace('-', '/')}</p>}
      </div>
      <AnadirRapido puede={(Object.keys(RECURSOS) as ClaveRecurso[]).filter(c => puedeEscribir(sesion, c))} />
    </header>

    {aviso === 'sin-permiso' && <p className={ui.alert} role="alert"><TriangleAlert size={18} aria-hidden />No tienes acceso a esa sección. Si lo necesitas, pide a administración que te añada el rol.</p>}
    {error && <p className={ui.alert} role="alert">{mensajeError(error)}</p>}

    {d && <div className={pn.panel}>
      <div className={pn.kpis}>
        {d.economia && <Link href="/gestion/contabilidad" className={pn.kpi} data-tono="destacado">
          <span className={pn.kpiLabel}>Saldo en cuentas</span>
          <span className={pn.kpiValor}>{euros(d.economia.saldo_centimos)}</span>
          <span className={pn.kpiSub}><b className={resultado >= 0 ? pn.sube : pn.baja}>{resultado >= 0 ? '+' : ''}{euros(resultado)}</b> esta temporada</span>
          {saldos.length > 1 && <Sparkline valores={saldos} etiqueta={`Saldo de ${euros(saldos[0]!)} a ${euros(d.economia.saldo_centimos)}`} />}
        </Link>}
        {d.economia && <Link href="/gestion/cobros" className={pn.kpi} data-tono={d.economia.vencido_centimos ? 'critico' : undefined}>
          <span className={pn.kpiLabel}>Por cobrar</span>
          <span className={pn.kpiValor}>{euros(d.economia.pendiente_centimos)}</span>
          <span className={pn.kpiSub}>{d.economia.vencido_centimos ? <><b className={pn.baja}>{euros(d.economia.vencido_centimos)}</b> ya vencido</> : 'Nada vencido'}</span>
          {d.economia.pendiente_centimos > 0 && <span className={pn.pista}><i style={{ flexGrow: d.economia.vencido_centimos, background: 'var(--critico)' }} /><i style={{ flexGrow: d.economia.pendiente_centimos - d.economia.vencido_centimos, background: 'color-mix(in srgb, var(--text) 22%, transparent)' }} /></span>}
        </Link>}
        {d.secretaria && <Link href="/gestion/jugadores" className={pn.kpi}>
          <span className={pn.kpiLabel}>Jugadores</span>
          <span className={pn.kpiValor}>{d.secretaria.jugadores}</span>
          <span className={pn.kpiSub}>{d.secretaria.familias} familias{d.fisio ? <> · <b>{d.fisio.lesionados}</b> no aptos</> : null}</span>
        </Link>}
        {d.fisio && <Link href="/gestion/fisio" className={pn.kpi}>
          <span className={pn.kpiLabel}>Fisio hoy</span>
          <span className={pn.kpiValor}>{d.fisio.citas_hoy} <small className={styles.unidad}>{d.fisio.citas_hoy === 1 ? 'cita' : 'citas'}</small></span>
          <span className={pn.kpiSub}>{d.fisio.pendientes ? <><b className={pn.baja}>{d.fisio.pendientes}</b> por confirmar</> : 'Ninguna por confirmar'}</span>
        </Link>}
        {loteria && <Link href="/gestion/loteria" className={pn.kpi}>
          <span className={pn.kpiLabel}>{loteria.nombre}</span>
          <span className={pn.kpiValor}>{loteria.total ? Math.round((loteria.comprometidas / loteria.total) * 100) : 0} %</span>
          <span className={pn.kpiSub}>{loteria.comprometidas.toLocaleString('es-ES')} de {loteria.total.toLocaleString('es-ES')} vendidas</span>
          <span className={pn.pista}><i style={{ width: `${loteria.total ? (loteria.comprometidas / loteria.total) * 100 : 0}%`, background: 'var(--brand-action)' }} /></span>
        </Link>}
      </div>

      <section className={`${pn.card} ${pn.c7}`}>
        <div className={pn.cardCab}><h2>Necesita atención</h2><p>{alertas.filter(a => a.valor > 0).length || 'Nada'} pendiente{alertas.filter(a => a.valor > 0).length === 1 ? '' : 's'}</p></div>
        <Atencion alertas={alertas} />
      </section>

      <section className={`${pn.card} ${pn.c5}`}>
        <div className={pn.cardCab}><h2>Hoy en el club</h2>{d.instalaciones_hoy && <Link href="/gestion/instalaciones">Calendario</Link>}</div>
        <div className={pn.cuerpo}>
          {d.instalaciones_hoy && (reservas.length ? <ul className={styles.hoy}>{reservas.slice(0, 6).map((r, i) => {
            const enCurso = r.inicio <= ahora && r.fin > ahora;
            return <li key={i} data-curso={enCurso || undefined}>
              <span className={styles.hoyHora}>{hhmm(enMadrid(r.inicio).min)}<small>{hhmm(enMadrid(r.fin).min)}</small></span>
              <span className={styles.hoyTexto}><strong>{r.titulo}</strong><small>{r.espacio}{r.fraccion !== 'completo' ? ` · ${FRACCION[r.fraccion] ?? ''}` : ''}</small></span>
              {enCurso && <span className={`${ui.badge} ${ui.ok}`}>Ahora</span>}
            </li>;
          })}{reservas.length > 6 && <li className={styles.hoyMas}>y {reservas.length - 6} reservas más</li>}</ul>
            : <p className={styles.vacio}>Hoy no hay reservas de instalaciones.</p>)}
          {d.eventos && d.eventos.length > 0 && <>
            <h3 className={styles.sub}>Próximos eventos</h3>
            <ul className={styles.eventos}>{d.eventos.slice(0, 3).map(e => {
              const pct = e.plazas ? Math.min(100, Math.round((e.inscritos / e.plazas) * 100)) : null;
              const f = new Date(e.inicio);
              return <li key={e.id}>
                <span className={styles.fecha}><b>{new Intl.DateTimeFormat('es-ES', { day: 'numeric', timeZone: 'Europe/Madrid' }).format(f)}</b>{new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'Europe/Madrid' }).format(f).replace('.', '')}</span>
                <span className={styles.hoyTexto}><strong>{e.titulo}</strong><small>{pct != null ? `${e.inscritos} de ${e.plazas} plazas${pct >= 100 ? ' · completo' : ''}` : `${e.inscritos} inscritos`}</small>
                  {pct != null && <span className={pn.pista} style={{ marginTop: 4 }}><i style={{ width: `${pct}%`, background: pct >= 100 ? 'var(--bien)' : 'var(--brand-action)' }} /></span>}</span>
              </li>;
            })}</ul>
          </>}
          {d.avisos.length > 0 && <>
            <h3 className={styles.sub}>Avisos para el staff</h3>
            <ul className={styles.avisos}>{d.avisos.slice(0, 2).map(a => <li key={a.id}><Megaphone size={14} aria-hidden /><span><strong>{a.titulo}</strong>{a.cuerpo && <small>{a.cuerpo}</small>}</span></li>)}</ul>
          </>}
        </div>
      </section>

      {d.economia && prev && <section className={`${pn.card} ${pn.c12}`}>
        <div className={pn.cardCab}><h2>Economía de la temporada</h2><Link href="/gestion/contabilidad">Ver contabilidad</Link></div>
        <div className={styles.eco}>
          <GraficoMeses meses={prev.restantes && prev.reales ? prev.meses : mesesTemp} alto={210} />
          <dl className={pn.filas}>
            <div><dt><i className={pn.punto} style={{ background: 'var(--serie-1)' }} />Ingresos</dt><dd>{euros(d.economia.ingresos_temporada)}</dd></div>
            <div><dt><i className={pn.punto} style={{ background: 'var(--serie-2)' }} />Gastos</dt><dd>{euros(d.economia.gastos_temporada)}</dd></div>
            <div><dt>Resultado</dt><dd className={resultado >= 0 ? pn.sube : pn.baja}>{euros(resultado)}</dd></div>
            {prev.restantes > 0 && <div className={pn.total}><dt>Cierre previsto (junio)</dt><dd className={prev.resultadoCierre >= 0 ? pn.sube : pn.baja}>{prev.resultadoCierre >= 0 ? '+' : ''}{euros(prev.resultadoCierre)}</dd></div>}
          </dl>
        </div>
      </section>}
    </div>}
  </div>;
}
