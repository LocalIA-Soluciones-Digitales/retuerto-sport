'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronRight, CircleDashed, Download, Plus, X } from 'lucide-react';
import { guardarRecurso } from '@/lib/gestion/acciones';
import type { Borrador } from '@/lib/albaranes/apunte';
import type { Opciones } from '@/lib/gestion/datos';
import { diaMadrid, euros } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import { Buscador, conColor, Desplegable, normal, Segmento } from '../listas';
import ls from '../listas.module.css';
import { Formulario } from '../formulario';
import ui from '../ui.module.css';
import { conSigno, lineasDelDia, mesCorto, mesLargo, mesesTemporada, sumar, type Apunte } from './apuntes';
import { EscanearAlbaran } from './escanear';
import { colorCategoria, IconoCategoria } from './iconos';
import pn from './panel.module.css';
import s from './contabilidad.module.css';

export interface CategoriaFila { id: string; nombre: string; tipo: 'ingreso' | 'gasto'; clave: string | null; activa: boolean; [k: string]: unknown }
export interface CuentaFila { id: string; nombre: string; tipo: string; saldo_inicial_centimos: number; activa: boolean; [k: string]: unknown }

const POR_PAGINA = 80;
const signo = (c: number) => `${c > 0 ? '+' : ''}${euros(c)}`;
const diaSemana = (d: string) => new Intl.DateTimeFormat('es-ES', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));

/** Libro de movimientos: meses arriba para filtrar y apuntes por mes y día, con los cobros automáticos agrupados. */
export function Movimientos({ apuntes, categorias, cuentas, opciones, puedeEscribir, temporada, cuentaInicial, tipoInicial }: {
  apuntes: Apunte[]; categorias: CategoriaFila[]; cuentas: CuentaFila[]; opciones: Opciones; puedeEscribir: boolean; temporada: string; cuentaInicial: string; tipoInicial: 'todos' | 'ingreso' | 'gasto';
}) {
  const router = useRouter();
  const [buscar, setBuscar] = useState('');
  const [tipo, setTipo] = useState<'todos' | 'ingreso' | 'gasto' | 'pendientes'>(tipoInicial);
  const [categoria, setCategoria] = useState('');
  const [cuenta, setCuenta] = useState(cuentaInicial);
  const [mes, setMes] = useState('');
  const [limite, setLimite] = useState(POR_PAGINA);
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set());
  const [editando, setEditando] = useState<Apunte | 'nuevo' | null>(null);
  const [escaneado, setEscaneado] = useState<Borrador | null>(null);
  const [marcados, setMarcados] = useState<Record<string, boolean>>({});
  const [error, setError] = useState('');
  const [ocupado, iniciar] = useTransition();
  const filtrar = (f: () => void) => { f(); setLimite(POR_PAGINA); };

  const cat = useMemo(() => new Map(categorias.map(c => [c.id, c])), [categorias]);
  const cta = useMemo(() => new Map(cuentas.map(c => [c.id, c])), [cuentas]);
  const conciliado = (a: Apunte) => marcados[a.id] ?? a.conciliado;

  // Lo que filtran texto, categoría y cuenta alimenta la tira de meses; el mes y el tipo, solo la lista.
  const base = useMemo(() => {
    const q = normal(buscar.trim());
    return apuntes.filter(a => (!categoria || (categoria === 'sin' ? !a.categoria_id : a.categoria_id === categoria)) && (!cuenta || a.cuenta_id === cuenta)
      && (!q || normal(`${a.concepto} ${a.tercero ?? ''} ${a.documento ?? ''} ${cat.get(a.categoria_id ?? '')?.nombre ?? ''}`).includes(q)));
  }, [apuntes, buscar, categoria, cuenta, cat]);
  const delMes = base.filter(a => !mes || a.fecha.startsWith(mes));
  const lista = delMes.filter(a => tipo === 'todos' || (tipo === 'pendientes' ? !conciliado(a) : a.tipo === tipo))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.importe_centimos - a.importe_centimos);

  const ingresos = sumar(delMes.filter(a => a.tipo === 'ingreso')), gastos = sumar(delMes.filter(a => a.tipo === 'gasto'));
  const sinConciliar = delMes.filter(a => !conciliado(a));
  const meses = mesesTemporada(temporada).map(m => {
    const l = base.filter(a => a.fecha.startsWith(m));
    return { m, n: l.length, i: sumar(l.filter(a => a.tipo === 'ingreso')), g: sumar(l.filter(a => a.tipo === 'gasto')) };
  });
  const maxMes = Math.max(1, ...meses.flatMap(x => [x.i, x.g]));
  const hayFiltro = !!(buscar || categoria || cuenta || mes || tipo !== 'todos');
  const ambito = mes ? mesLargo(mes) : `temporada ${temporada}`;

  const conciliar = (l: Apunte[], valor: boolean) => iniciar(async () => {
    setError('');
    const res = await Promise.all(l.map(async a => ({ a, r: await guardarRecurso('movimientos', { id: a.id, conciliado: valor }) })));
    setMarcados(v => ({ ...v, ...Object.fromEntries(res.filter(x => x.r.ok).map(x => [x.a.id, valor])) }));
    const mal = res.find(x => !x.r.ok);
    if (mal) setError(mal.r.error ?? 'No se pudo conciliar.');
  });
  const alternar = (id: string) => setAbiertos(v => { const n = new Set(v); if (!n.delete(id)) n.add(id); return n; });

  // Mes → día → líneas, hasta el límite de apuntes visibles.
  const porMes = new Map<string, Map<string, Apunte[]>>();
  for (const a of lista.slice(0, limite)) {
    const m = a.fecha.slice(0, 7);
    if (!porMes.has(m)) porMes.set(m, new Map());
    const dias = porMes.get(m)!;
    dias.set(a.fecha, [...(dias.get(a.fecha) ?? []), a]);
  }

  const boton = (l: Apunte[]) => {
    const si = l.every(conciliado);
    const texto = si ? 'Conciliado' : 'Sin conciliar';
    if (!puedeEscribir) return <span className={s.concilia} data-si={si || undefined}>{si ? <Check size={14} aria-hidden /> : <CircleDashed size={14} aria-hidden />}{texto}</span>;
    return <button type="button" className={s.concilia} data-si={si || undefined} disabled={ocupado} aria-pressed={si}
      title={si ? 'Quitar la conciliación' : 'Marcar como conciliado con el banco'} onClick={e => { e.stopPropagation(); conciliar(si ? l : l.filter(a => !conciliado(a)), !si); }}>
      {si ? <Check size={14} aria-hidden /> : <CircleDashed size={14} aria-hidden />}{si ? 'Conciliado' : 'Conciliar'}</button>;
  };
  const fila = (a: Apunte, dentro = false) => {
    const c = cat.get(a.categoria_id ?? '');
    return <div key={a.id} className={s.linea} data-dentro={dentro || undefined} style={conColor(c ? colorCategoria(c.clave) : '#c27c0e')} onClick={() => setEditando(a)}>
      {!dentro && <span className={ls.icono}><IconoCategoria clave={c?.clave} /></span>}
      <span className={ls.texto}><button type="button" onClick={e => { e.stopPropagation(); setEditando(a); }}>{a.concepto}</button>
        <small>{[a.tercero, a.documento && `Factura ${a.documento}`, a.cargo_id && !dentro ? 'cobro automático' : null].filter(Boolean).join(' · ') || (dentro ? '' : a.tipo === 'ingreso' ? 'Ingreso' : 'Gasto')}</small></span>
      {!dentro && <span className={s.meta}><span className={ls.pill}>{c?.nombre ?? 'Sin categoría'}</span><small>{cta.get(a.cuenta_id ?? '')?.nombre ?? 'Sin cuenta'}</small></span>}
      <span className={`${ls.importe} ${a.tipo === 'ingreso' ? ls.mas : ls.menos}`}>{signo(conSigno(a))}</span>
      {boton([a])}
    </div>;
  };

  return <>
    <div className={pn.panel}><div className={pn.kpis}>
      <div className={pn.kpi} data-tono="destacado"><span className={pn.kpiLabel}>Resultado</span><span className={pn.kpiValor}>{signo(ingresos - gastos)}</span><span className={pn.kpiSub}>{ambito}</span></div>
      <div className={pn.kpi}><span className={pn.kpiLabel}>Ha entrado</span><span className={`${pn.kpiValor} ${pn.sube}`}>{euros(ingresos)}</span><span className={pn.kpiSub}><b>{delMes.filter(a => a.tipo === 'ingreso').length}</b> ingresos</span></div>
      <div className={pn.kpi}><span className={pn.kpiLabel}>Ha salido</span><span className={`${pn.kpiValor} ${pn.baja}`}>{euros(gastos)}</span><span className={pn.kpiSub}><b>{delMes.filter(a => a.tipo === 'gasto').length}</b> gastos</span></div>
      <div className={pn.kpi}><span className={pn.kpiLabel}>Conciliado con el banco</span><span className={pn.kpiValor}>{delMes.length ? Math.round(((delMes.length - sinConciliar.length) / delMes.length) * 100) : 100} %</span>
        <span className={pn.kpiSub}>{sinConciliar.length ? <><b>{sinConciliar.length}</b> apuntes por revisar</> : 'Todo revisado'}</span>
        <span className={pn.pista}><i style={{ width: `${delMes.length ? ((delMes.length - sinConciliar.length) / delMes.length) * 100 : 100}%`, background: 'var(--bien)' }} /></span></div>
    </div></div>

    <div className={`${pn.panel} ${s.meses}`} role="group" aria-label="Filtrar por mes">
      {meses.map(x => <button key={x.m} type="button" aria-pressed={mes === x.m} disabled={!x.n && mes !== x.m} onClick={() => filtrar(() => setMes(mes === x.m ? '' : x.m))}
        aria-label={`${mesLargo(x.m)}: entra ${euros(x.i)}, sale ${euros(x.g)}`}>
        <span className={s.barras}><i style={{ height: `${(x.i / maxMes) * 100}%`, background: 'var(--serie-1)' }} /><i style={{ height: `${(x.g / maxMes) * 100}%`, background: 'var(--serie-2)' }} /></span>
        <b>{mesCorto(x.m)}</b>
        <small className={x.n ? (x.i - x.g >= 0 ? ls.mas : ls.menos) : undefined}>{x.n ? `${x.i - x.g > 0 ? '+' : ''}${Math.round((x.i - x.g) / 100).toLocaleString('es-ES', { useGrouping: 'always' })} €` : '—'}</small>
      </button>)}
    </div>

    <div className={ls.barra}>
      <Buscador valor={buscar} cambiar={v => filtrar(() => setBuscar(v))} placeholder="Concepto, proveedor o factura…" etiqueta="Buscar movimientos" />
      <Segmento etiqueta="Tipo de apunte" valor={tipo} cambiar={v => filtrar(() => setTipo(v))} opciones={[
        { valor: 'todos', texto: 'Todo' }, { valor: 'ingreso', texto: 'Ingresos' }, { valor: 'gasto', texto: 'Gastos' }, { valor: 'pendientes', texto: 'Sin conciliar', n: sinConciliar.length },
      ]} />
      <Desplegable etiqueta="Categoría" valor={categoria} cambiar={v => filtrar(() => setCategoria(v))} todos="Todas las categorías"
        opciones={[...categorias.filter(c => apuntes.some(a => a.categoria_id === c.id)).map(c => [c.id, c.nombre] as const), ...(apuntes.some(a => !a.categoria_id) ? [['sin', 'Sin categoría'] as const] : [])]} />
      <Desplegable etiqueta="Cuenta" valor={cuenta} cambiar={v => filtrar(() => setCuenta(v))} todos="Todas las cuentas" opciones={cuentas.map(c => [c.id, c.nombre] as const)} />
      {hayFiltro && <button type="button" className={ui.btnGhost} onClick={() => filtrar(() => { setBuscar(''); setTipo('todos'); setCategoria(''); setCuenta(''); setMes(''); })}><X size={15} aria-hidden /> Quitar filtros</button>}
      <div className={ls.fin}>
        <a className={ui.btnSec} href={`/gestion/contabilidad/exportar?t=${temporada}`} download title={`Todos los apuntes de ${temporada}`}><Download size={16} aria-hidden /> CSV</a>
        {puedeEscribir && <EscanearAlbaran apuntes={apuntes} categorias={categorias} leido={setEscaneado} fallo={setError} />}
        {puedeEscribir && <button type="button" className={ui.btn} onClick={() => setEditando('nuevo')}><Plus size={16} aria-hidden /> Añadir apunte</button>}
      </div>
    </div>
    {error && <p className={`${ui.alert} ${ui.error}`} role="alert">{error}</p>}

    {!lista.length ? <p className={ui.empty}>{apuntes.length ? 'Ningún apunte coincide con los filtros.' : 'No hay apuntes en esta temporada.'}</p> : <div className={ls.grupos}>
      {[...porMes].map(([m, dias]) => {
        const todo = lista.filter(a => a.fecha.startsWith(m));
        const i = sumar(todo.filter(a => a.tipo === 'ingreso')), g = sumar(todo.filter(a => a.tipo === 'gasto'));
        return <section key={m} className={ls.grupo} style={conColor(i - g >= 0 ? '#12803b' : '#c62828')}>
          <header className={ls.grupoCab}><h3 className={s.mes}>{mesLargo(m)}</h3><small>{todo.length} {todo.length === 1 ? 'apunte' : 'apuntes'}</small>
            <span className={s.saldoMes}>{i > 0 && <span>Entra <b className={ls.mas}>{euros(i)}</b></span>}{g > 0 && <span>Sale <b className={ls.menos}>{euros(g)}</b></span>}{i > 0 && g > 0 && <span>Queda <b>{signo(i - g)}</b></span>}</span></header>
          {[...dias].map(([d, l]) => <div key={d} className={s.dia}>
            <p className={s.fecha} data-hoy={d === diaMadrid() || undefined}><b>{Number(d.slice(8))}</b><small>{diaSemana(d)}</small></p>
            <div className={s.lineas}>{lineasDelDia(l).map(x => {
              if (x.tipo === 'uno') return fila(x.apunte);
              const c = cat.get(x.apuntes[0]!.categoria_id ?? ''), abierto = abiertos.has(x.id);
              return <div key={x.id}>
                <div className={s.linea} style={conColor(colorCategoria(c?.clave))} onClick={() => alternar(x.id)}>
                  <span className={ls.icono}><IconoCategoria clave={c?.clave} /></span>
                  <span className={ls.texto}><button type="button" aria-expanded={abierto} onClick={e => { e.stopPropagation(); alternar(x.id); }}>{x.concepto} <ChevronRight size={15} className={`${ls.giro} ${s.flecha}`} aria-hidden /></button><small>{x.apuntes.length} cobros automáticos</small></span>
                  <span className={s.meta}><span className={ls.pill}>{c?.nombre ?? 'Sin categoría'}</span><small>{cta.get(x.apuntes[0]!.cuenta_id ?? '')?.nombre ?? 'Sin cuenta'}</small></span>
                  <span className={`${ls.importe} ${x.total >= 0 ? ls.mas : ls.menos}`}>{signo(x.total)}</span>
                  {boton(x.apuntes)}
                </div>
                {abierto && <div className={s.dentro}>{x.apuntes.map(a => fila(a, true))}</div>}
              </div>;
            })}</div>
          </div>)}
        </section>;
      })}
      {lista.length > limite && <button type="button" className={ui.btnSec} onClick={() => setLimite(n => n + POR_PAGINA)}>Mostrar más <span className={ui.count}>(quedan {lista.length - limite})</span></button>}
    </div>}

    {editando && <Formulario recurso={RECURSOS.movimientos} fila={editando === 'nuevo' ? null : editando} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEditando(null)} guardado={() => { setEditando(null); setMarcados({}); router.refresh(); }} />}
    {escaneado && <Formulario recurso={{ ...RECURSOS.movimientos, descripcion: ['Leído del documento: compruébalo antes de guardar.', ...escaneado.avisos].join(' ') }} fila={null} fijos={escaneado.fijos}
      titulo="Revisar albarán" opciones={opciones} puedeEscribir={puedeEscribir} cerrar={() => setEscaneado(null)} guardado={() => { setEscaneado(null); router.refresh(); }} />}
  </>;
}
