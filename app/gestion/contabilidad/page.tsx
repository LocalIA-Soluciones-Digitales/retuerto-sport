import type { Metadata } from 'next';
import Link from 'next/link';
import { Download } from 'lucide-react';
import { GraficoMeses, PresupuestoCategorias, type Categoria, type Mes } from '@/components/gestion/economia/graficos';
import { Pestanas, pestana } from '@/components/gestion/economia/pestanas';
import { rangoTemporada, temporadaValida, temporadasRecientes } from '@/components/gestion/economia/temporadas';
import { Cabecera, SeccionRecurso } from '@/components/gestion/pagina';
import ui from '@/components/gestion/ui.module.css';
import { euros } from '@/lib/gestion/formato';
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

  const ingresos = data.meses.reduce((s, m) => s + m.ingresos, 0);
  const gastos = data.meses.reduce((s, m) => s + m.gastos, 0);
  const saldo = data.cuentas.reduce((s, c) => s + c.saldo_centimos, 0);
  const presGastos = data.categorias.filter(c => c.tipo === 'gasto').reduce((s, c) => s + (c.presupuesto_centimos ?? 0), 0);
  const superadas = data.categorias.filter(c => c.tipo === 'gasto' && c.presupuesto_centimos !== null && c.real_centimos > c.presupuesto_centimos);
  const sinCat = data.sin_categoria.ingreso + data.sin_categoria.gasto;
  const resultado = ingresos - gastos;

  return <>
    <div className={ui.kpis}>
      <div className={ui.kpi}><span className={ui.kpiLabel}>Saldo en cuentas</span><span className={ui.kpiValue}>{euros(saldo)}</span><span className={ui.kpiNote}>Hoy, todas las cuentas</span></div>
      <div className={ui.kpi}><span className={ui.kpiLabel}>Ingresos {temporada}</span><span className={ui.kpiValue}>{euros(ingresos)}</span></div>
      <div className={ui.kpi}><span className={ui.kpiLabel}>Gastos {temporada}</span><span className={ui.kpiValue}>{euros(gastos)}</span>
        {presGastos > 0 && <span className={ui.kpiNote}>{Math.round((gastos / presGastos) * 100)}% de {euros(presGastos)} presupuestados</span>}</div>
      <div className={ui.kpi}><span className={ui.kpiLabel}>Resultado</span><span className={ui.kpiValue}>{euros(resultado)}</span><span className={ui.kpiNote}>{resultado >= 0 ? 'Superávit' : 'Déficit'}</span></div>
      <Link href="/gestion/cobros" className={`${ui.kpi} ${data.pendiente_cobro.vencido_centimos > 0 ? ui.kpiAlert : ''}`}>
        <span className={ui.kpiLabel}>Pendiente de cobro</span><span className={ui.kpiValue}>{euros(data.pendiente_cobro.centimos)}</span>
        <span className={ui.kpiNote}>{data.pendiente_cobro.cargos} cargos{data.pendiente_cobro.vencido_centimos > 0 ? ` · ${euros(data.pendiente_cobro.vencido_centimos)} vencido` : ''}</span>
      </Link>
    </div>

    {superadas.length > 0 && <p className={`${ui.alert} ${ui.aviso}`} role="status">
      {superadas.length === 1 ? 'Una categoría ha superado' : `${superadas.length} categorías han superado`} su presupuesto: {superadas.map(c => c.nombre).join(', ')}.
    </p>}
    {sinCat > 0 && <p className={`${ui.alert} ${ui.info}`}>
      Hay {euros(sinCat)} en apuntes sin categoría. <Link href={`/gestion/contabilidad?tab=movimientos&t=${temporada}`}>Revísalos en Movimientos</Link> para que cuadre el presupuesto.
    </p>}

    <section className={ui.section}>
      <h2 className={ui.sectionTitle}>Ingresos y gastos por mes</h2>
      <div className={ui.card}><GraficoMeses meses={data.meses} /></div>
    </section>

    <div className={ui.grid2}>
      <section className={ui.section}>
        <h2 className={ui.sectionTitle}>Gastos frente a presupuesto</h2>
        <div className={ui.card}><PresupuestoCategorias categorias={data.categorias} tipo="gasto" /></div>
      </section>
      <section className={ui.section}>
        <h2 className={ui.sectionTitle}>Ingresos frente a previsión</h2>
        <div className={ui.card}><PresupuestoCategorias categorias={data.categorias} tipo="ingreso" /></div>
      </section>
    </div>

    <section className={ui.section}>
      <h2 className={ui.sectionTitle}>Saldo por cuenta</h2>
      {data.cuentas.length ? <div className={ui.tableWrap}><table className={ui.table}>
        <thead><tr><th scope="col">Cuenta</th><th scope="col">Tipo</th><th scope="col" className={ui.num}>Saldo</th></tr></thead>
        <tbody>{data.cuentas.map(c => <tr key={c.id}><td className={ui.strong}>{c.nombre}</td><td data-label="Tipo">{TIPO_CUENTA[c.tipo] ?? c.tipo}</td>
          <td className={ui.num} data-label="Saldo">{euros(c.saldo_centimos)}</td></tr>)}</tbody>
        <tfoot><tr><th scope="row" colSpan={2}>Total</th><td className={`${ui.num} ${ui.strong}`}>{euros(saldo)}</td></tr></tfoot>
      </table></div> : <p className={ui.empty}>No hay cuentas. Créalas en la pestaña <Link href="/gestion/contabilidad?tab=cuentas">Cuentas</Link>.</p>}
    </section>
  </>;
}
