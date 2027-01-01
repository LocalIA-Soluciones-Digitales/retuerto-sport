'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, CircleCheck, Pencil, Plus, Settings2, TriangleAlert } from 'lucide-react';
import type { Opciones } from '@/lib/gestion/datos';
import { euros } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import { conColor } from '../listas';
import ls from '../listas.module.css';
import { Formulario } from '../formulario';
import { EditorRecurso } from '../recurso';
import ui from '../ui.module.css';
import { colorCategoria, IconoCategoria } from './iconos';
import type { CategoriaFila } from './movimientos';
import pn from './panel.module.css';
import s from './contabilidad.module.css';

export interface Partida { id: string; categoria_id: string; importe_centimos: number; temporada: string; notas: string | null; [k: string]: unknown }

const pct = (v: number) => `${Math.round(v * 100)} %`;

/** Presupuesto frente a lo real, por ingresos y gastos, con el ritmo de la temporada. */
export function Presupuesto({ partidas, categorias, reales, opciones, puedeEscribir, puedeCategorias, temporada, transcurrido }: {
  partidas: Partida[]; categorias: CategoriaFila[]; reales: Record<string, number>; opciones: Opciones;
  puedeEscribir: boolean; puedeCategorias: boolean; temporada: string; transcurrido: number;
}) {
  const router = useRouter();
  const [edicion, setEdicion] = useState<{ fila: Partida | null; categoria?: string } | null>(null);
  const [gestionar, setGestionar] = useState(false);
  const por = new Map(partidas.map(p => [p.categoria_id, p]));
  const enCurso = transcurrido < 1;

  const lados = (['ingreso', 'gasto'] as const).map(tipo => {
    const suyas = categorias.filter(c => c.tipo === tipo);
    const con = suyas.filter(c => por.has(c.id)).map(c => ({ c, p: por.get(c.id)!, previsto: Number(por.get(c.id)!.importe_centimos), real: reales[c.id] ?? 0 })).sort((a, b) => b.previsto - a.previsto);
    const sin = suyas.filter(c => !por.has(c.id) && (c.activa || (reales[c.id] ?? 0) > 0)).map(c => ({ c, real: reales[c.id] ?? 0 })).sort((a, b) => b.real - a.real);
    const real = suyas.reduce((t, c) => t + (reales[c.id] ?? 0), 0);
    return { tipo, con, sin, previsto: con.reduce((t, x) => t + x.previsto, 0), real };
  });
  const [ing, gas] = lados as [typeof lados[number], typeof lados[number]];
  const superadas = gas.con.filter(x => x.real > x.previsto);

  /** Estado de una partida: en gastos preocupa pasarse o ir por delante; en ingresos, ir por detrás. */
  const estado = (tipo: 'ingreso' | 'gasto', real: number, previsto: number) => {
    const uso = previsto ? real / previsto : 0;
    if (tipo === 'gasto') {
      if (real > previsto) return { tono: 'critico', texto: `Pasado en ${euros(real - previsto)}` };
      if (enCurso && uso < 1 && uso > transcurrido + 0.2) return { tono: 'aviso', texto: 'Va por delante' };
      if (real === previsto && previsto) return { tono: 'bien', texto: 'Gastado entero' };
      return { tono: 'bien', texto: `Quedan ${euros(previsto - real)}` };
    }
    if (real >= previsto) return { tono: 'bien', texto: real > previsto ? `${euros(real - previsto)} de más` : 'Conseguido' };
    if (!enCurso || uso < transcurrido - 0.25) return { tono: 'aviso', texto: `Faltan ${euros(previsto - real)}` };
    return { tono: 'neutro', texto: `Faltan ${euros(previsto - real)}` };
  };

  return <>
    <div className={pn.panel}><div className={pn.kpis}>
      <div className={pn.kpi} data-tono="destacado"><span className={pn.kpiLabel}>Resultado previsto</span><span className={pn.kpiValor}>{ing.previsto - gas.previsto > 0 ? '+' : ''}{euros(ing.previsto - gas.previsto)}</span><span className={pn.kpiSub}>si se cumple el presupuesto</span></div>
      {lados.map(l => <div key={l.tipo} className={pn.kpi}><span className={pn.kpiLabel}>{l.tipo === 'ingreso' ? 'Ingresado' : 'Gastado'}</span><span className={pn.kpiValor}>{euros(l.real)}</span>
        <span className={pn.kpiSub}>{l.previsto ? <><b>{pct(l.real / l.previsto)}</b> de {euros(l.previsto)}</> : 'Sin presupuesto'}</span>
        <span className={pn.pista}><i style={{ width: `${l.previsto ? Math.min(100, (l.real / l.previsto) * 100) : 0}%`, background: l.tipo === 'ingreso' ? 'var(--serie-1)' : 'var(--serie-2)' }} />{enCurso && <span className={pn.marca} style={{ left: pct(transcurrido).replace(' ', '') }} />}</span></div>)}
      <div className={pn.kpi} data-tono={superadas.length ? 'critico' : undefined}><span className={pn.kpiLabel}>Partidas pasadas</span><span className={pn.kpiValor}>{superadas.length}</span><span className={pn.kpiSub}>{superadas.length ? superadas.map(x => x.c.nombre).join(', ') : 'Ningún gasto supera lo previsto'}</span></div>
    </div></div>
    {enCurso && <p className={s.leyenda}><i data-marca />La raya marca lo que llevamos de temporada ({pct(transcurrido)}). Un gasto que la pasa va más rápido de lo previsto.</p>}

    <div className={s.dos}>{lados.map(l => <section key={l.tipo} className={s.lado} data-tipo={l.tipo} aria-label={l.tipo === 'ingreso' ? 'Ingresos' : 'Gastos'}>
      <header><h2>{l.tipo === 'ingreso' ? 'Ingresos' : 'Gastos'}</h2><p><b>{euros(l.real)}</b> de {euros(l.previsto)}</p></header>
      {l.con.length ? <ul className={s.partidas}>{l.con.map(({ c, p, previsto, real }) => {
        const e = estado(l.tipo, real, previsto), uso = previsto ? real / previsto : 0;
        const contenido = <>
          <span className={ls.icono}><IconoCategoria clave={c.clave} /></span>
          <span className={s.partidaCab}><strong>{c.nombre}</strong><span><b>{euros(real)}</b> de {euros(previsto)}</span></span>
          <span className={ls.pista}><i style={{ width: `${Math.min(100, uso * 100)}%`, background: e.tono === 'critico' ? '#c62828' : 'var(--c)' }} />{enCurso && <span className={ls.marca} style={{ left: `${transcurrido * 100}%` }} />}</span>
          <span className={s.partidaPie}><span data-tono={e.tono}>{e.tono === 'critico' || e.tono === 'aviso' ? <TriangleAlert size={13} aria-hidden /> : e.tono === 'bien' && l.tipo === 'ingreso' ? <CircleCheck size={13} aria-hidden /> : null}{e.texto}</span><small>{pct(uso)}</small></span>
          {p.notas && <small className={s.nota}>{p.notas}</small>}
        </>;
        return <li key={c.id} style={conColor(colorCategoria(c.clave))}>{puedeEscribir
          ? <button type="button" className={s.partida} onClick={() => setEdicion({ fila: p })} title="Cambiar el importe previsto">{contenido}<Pencil size={14} className={s.lapiz} aria-hidden /></button>
          : <div className={s.partida}>{contenido}</div>}</li>;
      })}</ul> : <p className={ui.empty}>Todavía no hay {l.tipo === 'ingreso' ? 'ingresos' : 'gastos'} presupuestados.</p>}
      {l.sin.length > 0 && <div className={s.sin}><p>Sin presupuesto</p><ul>{l.sin.map(({ c, real }) => <li key={c.id} style={conColor(colorCategoria(c.clave))}>
        <IconoCategoria clave={c.clave} size={15} /><span>{c.nombre}</span>{real > 0 && <b>{euros(real)}</b>}
        {puedeEscribir && <button type="button" onClick={() => setEdicion({ fila: null, categoria: c.id })} aria-label={`Añadir presupuesto a ${c.nombre}`}><Plus size={14} aria-hidden /> Añadir</button>}
      </li>)}</ul></div>}
    </section>)}</div>

    {puedeCategorias && <section className={ls.grupo}>
      <button type="button" className={ls.grupoCab} aria-expanded={gestionar} onClick={() => setGestionar(v => !v)}><ChevronRight size={18} className={ls.giro} aria-hidden /><Settings2 size={17} aria-hidden /><strong>Gestionar categorías</strong><small>{categorias.length} categorías de ingresos y gastos</small></button>
      {gestionar && <div className={s.gestion}><EditorRecurso recurso={RECURSOS.categorias_contables} filas={categorias} opciones={{}} puedeEscribir titulo="Categorías" /></div>}
    </section>}

    {edicion && <Formulario recurso={RECURSOS.presupuestos} fila={edicion.fila} fijos={edicion.fila ? {} : { temporada, categoria_id: edicion.categoria }} opciones={opciones} puedeEscribir={puedeEscribir}
      cerrar={() => setEdicion(null)} guardado={() => { setEdicion(null); router.refresh(); }} />}
  </>;
}
