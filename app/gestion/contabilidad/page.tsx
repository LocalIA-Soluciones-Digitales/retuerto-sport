import type { Metadata } from 'next';
import Link from 'next/link';
import { CircleCheck, Clock, Download, Landmark, TrendingDown, TrendingUp, TriangleAlert } from 'lucide-react';
import { GraficoMeses, type Categoria, type Mes } from '@/components/gestion/economia/graficos';
import pn from '@/components/gestion/economia/panel.module.css';
import { prever } from '@/components/gestion/economia/prevision';
import { Sparkline } from '@/components/gestion/inicio/graficos';
import { Pestanas, pestana } from '@/components/gestion/economia/pestanas';
import { rangoTemporada, temporadaValida, temporadasRecientes } from '@/components/gestion/economia/temporadas';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { diaMadrid, euros } from '@/lib/gestion/formato';
import { mensajeError, rpc } from '@/lib/gestion/rpc';
import { exigirSeccion, type Sesion } from '@/lib/gestion/sesion';

export const metadata: Metadata = { title: 'Contabilidad' };

const PESTANAS = [['resumen', 'Resumen'], ['movimientos', 'Movimientos'], ['presupuesto', 'Presupuesto'], ['cuentas', 'Cuentas']] as const;
const TIPO_CUENTA: Record<string, string> = { banco: 'Banco', caja: 'Caja (efectivo)', pasarela: 'Pagos online', otro: 'Otra' };

interface Resumen {
  temporada: string;
  desde: string;
  hasta: string;
  cuentas: { id: string; nombre: string; tipo: string; saldo_centimos: number }[];
  categorias: Categoria[];
  sin_categoria: { ingreso: number; gasto: number };
  meses: Mes[];
  pendiente_cobro: { centimos: number; cargos: number; vencido_centimos: number };
}

export default async function Pagina({ searchParams }: { searchParams: Promise<{ tab?: string; t?: string }> }) {
  const sesion = await exigirSeccion('/gestion/contabilidad');
  const q = await searchParams;
  const tab = pestana(q.tab, PESTANAS);
  const temporada = temporadaValida(q.t);
  const conTemporada = (tab === 'resumen' || tab === 'movimientos' || tab === 'presupuesto');

  return <div className={ui.page}>
    <Cabecera titulo="Contabilidad" sub="Cuentas, ingresos y gastos del club por temporada (de julio a junio).">
      {conTemporada && <nav className={ui.chips} aria-label="Temporada">
        {temporadasRecientes().map(t => <Link key={t} className={ui.chip} href={`/gestion/contabilidad?tab=${tab}&t=${t}`}
          aria-current={t === temporada ? 'true' : undefined} data-on={t === temporada || undefined}>{t}</Link>)}
      </nav>}
    </Cabecera>
    <Pestanas base="/gestion/contabilidad" actual={tab} items={PESTANAS} extra={`&t=${temporada}`} />
    {tab === 'resumen' && <ResumenTemporada temporada={temporada} />}
    {tab === 'movimientos' && <Movimientos sesion={sesion} temporada={temporada} />}
    {tab === 'presupuesto' && <>
      <SeccionRecurso clave="presupuestos" sesion={sesion} filtros={{ temporada }} fijos={{ temporada }} titulo={`Presupuesto ${temporada}`}
        vacio="Todavía no hay partidas para esta temporada. Añade una por categoría con el importe previsto." />
      <SeccionRecurso clave="categorias_contables" sesion={sesion} titulo="Categorías" />
    </>}
    {tab === 'cuentas' && <SeccionRecurso clave="cuentas" sesion={sesion} titulo="Cuentas y cajas" />}
  </div>;
}

async function Movimientos({ sesion, temporada }: { sesion: Sesion; temporada: string }) {
  const { desde, hasta } = rangoTemporada(temporada);
  return <>
    <div className={ui.toolbar} style={{ justifyContent: 'space-between' }}>
      <p className={ui.small} style={{ margin: 0 }}>Apuntes del {desde.split('-').reverse().join('/')} al {hasta.split('-').reverse().join('/')}.</p>
      <a className={ui.btnSec} href={`/gestion/contabilidad/exportar?t=${temporada}`} download><Download size={16} aria-hidden /> Exportar CSV</a>
    </div>
    <SeccionRecurso clave="movimientos" sesion={sesion} filtros={{ fecha__gte: desde, fecha__lte: hasta }} titulo={`Movimientos ${temporada}`}
      vacio="No hay apuntes en esta temporada." />
  </>;
}

async function ResumenTemporada({ temporada }: { temporada: string }) {
  const { data, error } = await rpc<Resumen>('retuerto_contabilidad_resumen', { p_temporada: temporada });
  if (error || !data) return <p className={`${ui.alert} ${ui.error}`} role="alert">{error ? mensajeError(error) : 'No se pudo cargar el resumen.'}</p>;

  const mesActual = diaMadrid().slice(0, 7);
  const ingresos = data.meses.reduce((s, m) => s + m.ingresos, 0);
  const gastos = data.meses.reduce((s, m) => s + m.gastos, 0);
  const saldo = data.cuentas.reduce((s, c) => s + c.saldo_centimos, 0);
  const presGastos = data.categorias.filter(c => c.tipo === 'gasto').reduce((s, c) => s + (c.presupuesto_centimos ?? 0), 0);
  const presIngresos = data.categorias.filter(c => c.tipo === 'ingreso').reduce((s, c) => s + (c.presupuesto_centimos ?? 0), 0);
  const sinCat = data.sin_categoria.ingreso + data.sin_categoria.gasto;
  const resultado = ingresos - gastos;
  const p = prever(data.meses, mesActual, presIngresos, presGastos);
  const enCurso = p.restantes > 0 && p.reales > 0;

  // Saldo al cierre de cada mes (hacia atrás desde el saldo de hoy) para la tendencia.
  const reales = data.meses.filter(m => m.mes <= mesActual);
  const saldos: number[] = [];
  if (enCurso) { let s0 = saldo; for (let i = reales.length - 1; i >= 0; i--) { saldos.unshift(s0); s0 -= reales[i]!.ingresos - reales[i]!.gastos; } saldos.unshift(s0); }
  const saldoCierre = saldo + (p.resultadoCierre - resultado);
  const pctG = presGastos ? gastos / presGastos : null;
  const pctI = presIngresos ? ingresos / presIngresos : null;
  const transcurrido = enCurso ? p.reales / (p.reales + p.restantes) : 1;

  // Categorías de gasto: ranking y desviaciones (real o previsto por encima del presupuesto).
  const catGasto = data.categorias.filter(c => c.tipo === 'gasto' && c.real_centimos > 0).sort((a, b) => b.real_centimos - a.real_centimos);
  const catIngreso = data.categorias.filter(c => c.tipo === 'ingreso' && c.real_centimos > 0).sort((a, b) => b.real_centimos - a.real_centimos);
  const maxCat = Math.max(1, ...catGasto.map(c => Math.max(c.real_centimos, c.presupuesto_centimos ?? 0)));
  const maxCatI = Math.max(1, ...catIngreso.map(c => Math.max(c.real_centimos, c.presupuesto_centimos ?? 0)));
  const alertas: { tono: 'critico' | 'aviso' | 'bien'; titulo: string; texto: string }[] = [];
  for (const c of data.categorias.filter(c => c.tipo === 'gasto' && c.presupuesto_centimos)) {
    const pres = c.presupuesto_centimos!;
    const uso = c.real_centimos / pres;
    if (c.real_centimos > pres) alertas.push({ tono: 'critico', titulo: `${c.nombre}: presupuesto superado`, texto: `${euros(c.real_centimos)} de ${euros(pres)} (+${euros(c.real_centimos - pres)})` });
    else if (enCurso && uso < 1 && uso > transcurrido + 0.2) alertas.push({ tono: 'aviso', titulo: `${c.nombre}: gasto adelantado`, texto: `Lleva el ${Math.round(uso * 100)} % del presupuesto con el ${Math.round(transcurrido * 100)} % de la temporada` });
  }
  if (data.pendiente_cobro.vencido_centimos > 0) alertas.push({ tono: 'critico', titulo: `${euros(data.pendiente_cobro.vencido_centimos)} en cuotas vencidas`, texto: 'Reclámalas desde Cobros y cuotas' });
  if (sinCat > 0) alertas.push({ tono: 'aviso', titulo: `${sinCat} ${sinCat === 1 ? 'apunte' : 'apuntes'} sin categoría`, texto: 'No cuentan en el presupuesto por categoría' });
  if (!alertas.length) alertas.push({ tono: 'bien', titulo: 'Todo dentro de lo previsto', texto: 'Ninguna categoría supera ni va camino de superar su presupuesto' });

  const maxCuenta = Math.max(1, ...data.cuentas.map(c => Math.abs(c.saldo_centimos)));
  const pct = (v: number | null) => v == null ? '—' : `${Math.round(v * 100)} %`;

  return <div className={pn.panel}>
    <div className={pn.kpis}>
      <div className={pn.kpi} data-tono="destacado">
        <span className={pn.kpiLabel}><Landmark size={13} aria-hidden />Saldo en cuentas</span>
        <span className={pn.kpiValor}>{euros(saldo)}</span>
        <span className={pn.kpiSub}>{enCurso ? <>Cierre previsto <b>{euros(saldoCierre)}</b></> : 'Todas las cuentas, hoy'}</span>
        {saldos.length > 1 && <Sparkline valores={saldos} etiqueta={`Saldo de ${euros(saldos[0]!)} a ${euros(saldo)} esta temporada`} />}
      </div>
      <div className={pn.kpi}>
        <span className={pn.kpiLabel}><TrendingUp size={13} aria-hidden />Ingresos</span>
        <span className={pn.kpiValor}>{euros(ingresos)}</span>
        <span className={pn.kpiSub}>{presIngresos ? <><b>{pct(pctI)}</b> de {euros(presIngresos)} previstos</> : <>Ritmo <b>{euros(p.ritmoIngresos)}</b>/mes</>}</span>
        <span className={pn.pista}><i style={{ width: `${Math.min(100, (pctI ?? 0) * 100)}%`, background: 'var(--serie-1)' }} />{enCurso && presIngresos > 0 && <span className={pn.marca} style={{ left: `${transcurrido * 100}%` }} title="Parte de la temporada transcurrida" />}</span>
      </div>
      <div className={pn.kpi}>
        <span className={pn.kpiLabel}><TrendingDown size={13} aria-hidden />Gastos</span>
        <span className={pn.kpiValor}>{euros(gastos)}</span>
        <span className={pn.kpiSub}>{presGastos ? <><b className={pctG! > transcurrido + .05 ? pn.baja : undefined}>{pct(pctG)}</b> de {euros(presGastos)} presupuestados</> : <>Ritmo <b>{euros(p.ritmoGastos)}</b>/mes</>}</span>
        <span className={pn.pista}><i style={{ width: `${Math.min(100, (pctG ?? 0) * 100)}%`, background: 'var(--serie-2)' }} />{enCurso && presGastos > 0 && <span className={pn.marca} style={{ left: `${transcurrido * 100}%` }} title="Parte de la temporada transcurrida" />}</span>
      </div>
      <div className={pn.kpi}>
        <span className={pn.kpiLabel}>Resultado</span>
        <span className={`${pn.kpiValor} ${resultado >= 0 ? pn.sube : pn.baja}`}>{resultado >= 0 ? '+' : ''}{euros(resultado)}</span>
        <span className={pn.kpiSub}>{resultado >= 0 ? 'Superávit' : 'Déficit'}{ingresos > 0 && <> · margen <b>{Math.round((resultado / ingresos) * 100)} %</b></>}</span>
      </div>
      <Link href="/gestion/cobros" className={pn.kpi} data-tono={data.pendiente_cobro.vencido_centimos > 0 ? 'critico' : undefined}>
        <span className={pn.kpiLabel}><Clock size={13} aria-hidden />Pendiente de cobro</span>
        <span className={pn.kpiValor}>{euros(data.pendiente_cobro.centimos)}</span>
        <span className={pn.kpiSub}>{data.pendiente_cobro.cargos} cargos{data.pendiente_cobro.vencido_centimos > 0 && <> · <b className={pn.baja}>{euros(data.pendiente_cobro.vencido_centimos)} vencido</b></>}</span>
        {data.pendiente_cobro.centimos > 0 && <span className={pn.pista}><i style={{ flexGrow: data.pendiente_cobro.vencido_centimos, background: 'var(--critico)' }} /><i style={{ flexGrow: data.pendiente_cobro.centimos - data.pendiente_cobro.vencido_centimos, background: 'color-mix(in srgb, var(--text) 25%, transparent)' }} /></span>}
      </Link>
    </div>

    <section className={`${pn.card} ${pn.c8}`}>
      <div className={pn.cardCab}><h2>Ingresos, gastos y resultado acumulado</h2><p>{enCurso ? `${p.reales} meses reales · ${p.restantes} previstos` : `Temporada ${temporada}`}</p></div>
      <GraficoMeses meses={enCurso ? p.meses : data.meses} alto={270} />
    </section>

    <section className={`${pn.card} ${pn.c4} ${pn.prevision}`}>
      <div className={pn.cardCab}><h2>{enCurso ? 'Previsión de cierre · 30 de junio' : 'Cierre de la temporada'}</h2><p>{enCurso ? `Quedan ${p.restantes} meses` : temporada}</p></div>
      <div className={pn.cuerpo}>
        <div><span className={pn.etiqueta}>Resultado {enCurso ? 'previsto' : 'final'}</span><div className={pn.grande}>{p.resultadoCierre >= 0 ? '+' : ''}{euros(p.resultadoCierre)}</div></div>
        <dl className={pn.filas}>
          <div><dt><i className={pn.punto} style={{ background: 'var(--serie-1)' }} />Ingresos</dt><dd>{euros(p.ingresosCierre)}</dd></div>
          <div><dt><i className={pn.punto} style={{ background: 'var(--serie-2)' }} />Gastos</dt><dd>{euros(p.gastosCierre)}</dd></div>
          {enCurso && <div><dt>Saldo en cuentas a junio</dt><dd>{euros(saldoCierre)}</dd></div>}
          {enCurso && <div><dt>Con lo pendiente cobrado</dt><dd>{euros(saldoCierre + data.pendiente_cobro.centimos)}</dd></div>}
        </dl>
        {enCurso && <p className={pn.nota}>
          Ingresos: {p.metodoIngresos === 'presupuesto' ? 'lo que falta del presupuesto' : `ritmo de ${euros(p.ritmoIngresos)}/mes`}.
          Gastos: {p.metodoGastos === 'presupuesto' ? 'lo que falta del presupuesto' : `ritmo de ${euros(p.ritmoGastos)}/mes`}.
          {p.ritmoGastos > 0 && saldo > 0 && <> Con el saldo de hoy, el club cubre <b>{(saldo / p.ritmoGastos).toLocaleString('es-ES', { maximumFractionDigits: 1 })} meses</b> de gasto sin ingresar nada.</>}
        </p>}
      </div>
    </section>

    <section className={`${pn.card} ${pn.c5}`}>
      <div className={pn.cardCab}><h2>¿En qué se gasta?</h2><Link href={`/gestion/contabilidad?tab=presupuesto&t=${temporada}`}>Presupuesto</Link></div>
      {catGasto.length ? <ul className={pn.ranking}>{catGasto.slice(0, 7).map(c => {
        const pres = c.presupuesto_centimos;
        const sup = pres != null && c.real_centimos > pres;
        return <li key={c.id}>
          <span>{c.nombre}<small>{gastos ? `${Math.round((c.real_centimos / gastos) * 100)} %` : ''}</small></span>
          <b className={sup ? pn.baja : undefined}>{euros(c.real_centimos)}{pres != null && <small>/ {euros(pres)}</small>}</b>
          <span className={pn.pista} title={pres != null ? `Presupuesto ${euros(pres)}` : 'Sin presupuesto'}>
            <i style={{ width: `${(c.real_centimos / maxCat) * 100}%`, background: sup ? 'var(--critico)' : 'var(--serie-2)' }} />
            {pres != null && <span className={pn.marca} style={{ left: `${(pres / maxCat) * 100}%` }} />}
          </span>
        </li>;
      })}</ul> : <p className={ui.empty}>Sin gastos esta temporada.</p>}
    </section>

    <section className={`${pn.card} ${pn.c4}`}>
      <div className={pn.cardCab}><h2>¿De dónde viene el dinero?</h2><p>{euros(ingresos)}</p></div>
      {catIngreso.length ? <ul className={pn.ranking}>{catIngreso.slice(0, 7).map(c => <li key={c.id}>
        <span>{c.nombre}<small>{ingresos ? `${Math.round((c.real_centimos / ingresos) * 100)} %` : ''}</small></span>
        <b>{euros(c.real_centimos)}{c.presupuesto_centimos != null && <small>/ {euros(c.presupuesto_centimos)}</small>}</b>
        <span className={pn.pista}><i style={{ width: `${(c.real_centimos / maxCatI) * 100}%`, background: 'var(--serie-1)' }} />
          {c.presupuesto_centimos != null && <span className={pn.marca} style={{ left: `${(c.presupuesto_centimos / maxCatI) * 100}%` }} />}</span>
      </li>)}</ul> : <p className={ui.empty}>Sin ingresos esta temporada.</p>}
    </section>

    <section className={`${pn.card} ${pn.c3}`}>
      <div className={pn.cardCab}><h2>A vigilar</h2></div>
      <ul className={pn.alertas}>{alertas.slice(0, 5).map(a => <li key={a.titulo} data-tono={a.tono}>
        {a.tono === 'bien' ? <CircleCheck size={16} aria-hidden /> : <TriangleAlert size={16} aria-hidden />}
        <div><strong>{a.titulo}</strong><span>{a.texto}</span></div>
      </li>)}</ul>
    </section>

    <section className={`${pn.card} ${pn.c12}`}>
      <div className={pn.cardCab}><h2>Saldo por cuenta</h2><Link href="/gestion/contabilidad?tab=cuentas">Gestionar cuentas</Link></div>
      {data.cuentas.length ? <ul className={pn.cuentas}>{data.cuentas.map(c => <li key={c.id}>
        <span className={pn.etiqueta}>{TIPO_CUENTA[c.tipo] ?? c.tipo}</span>
        <strong>{c.nombre}</strong>
        <b className={c.saldo_centimos < 0 ? pn.baja : undefined}>{euros(c.saldo_centimos)}</b>
        <span className={pn.pista}><i style={{ width: `${(Math.abs(c.saldo_centimos) / maxCuenta) * 100}%`, background: c.saldo_centimos < 0 ? 'var(--critico)' : 'var(--brand-action)' }} /></span>
        <small>{saldo ? `${Math.round((c.saldo_centimos / saldo) * 100)} % del total` : ''}</small>
      </li>)}</ul> : <p className={ui.empty}>No hay cuentas. Créalas en la pestaña <Link href="/gestion/contabilidad?tab=cuentas">Cuentas</Link>.</p>}
    </section>
  </div>;
}
