'use client';

import { useEffect, useRef, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { euros } from '@/lib/gestion/formato';
import ui from '../ui.module.css';
import g from './graficos.module.css';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const nombreMes = (ym: string, largo = false) => {
  const [y, m] = ym.split('-').map(Number);
  return largo ? `${MESES_LARGOS[m! - 1]} ${y}` : MESES[m! - 1]!;
};

/** Escala «bonita» para el eje: 0, paso, 2·paso… hasta cubrir el máximo. */
function escala(max: number, marcas = 4) {
  if (max <= 0) return { tope: 100, pasos: [0, 25, 50, 75, 100] };
  const bruto = max / marcas;
  const mag = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= bruto)!;
  const tope = Math.ceil(max / paso) * paso;
  return { tope, pasos: Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso) };
}
const eurosCorto = (c: number) => {
  const e = c / 100;
  return Math.abs(e) >= 1000 ? `${(e / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} mil €` : `${Math.round(e).toLocaleString('es-ES')} €`;
};

/** Barra con el extremo de datos redondeado (4px) y la base recta. */
function barra(x: number, y: number, w: number, h: number) {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export interface Mes { mes: string; ingresos: number; gastos: number; previsto?: boolean }

/** Ancho real del contenedor (el SVG se pinta a escala 1:1: el texto no se agranda con la pantalla). */
function useAncho<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [ancho, setAncho] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.round(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, ancho] as const;
}

/** Ingresos y gastos por mes (barras agrupadas) con el resultado acumulado (línea).
    Los meses «previstos» se pintan rayados: es la previsión hasta junio. */
export function GraficoMeses({ meses, alto = 250, acumulado = true }: { meses: Mes[]; alto?: number; acumulado?: boolean }) {
  const [activo, setActivo] = useState<number | null>(null);
  const [ref, medido] = useAncho<HTMLDivElement>();
  const W = Math.max(280, medido || 720), H = alto, izq = 58, der = 8, arr = 12, abj = 26;
  const ancho = (W - izq - der) / Math.max(meses.length, 1);
  const barW = Math.max(4, Math.min(22, (ancho - 12) / 2));
  const acum = meses.reduce<number[]>((a, m) => [...a, (a[a.length - 1] ?? 0) + m.ingresos - m.gastos], []);
  const valores = [...meses.flatMap(m => [m.ingresos, m.gastos]), ...(acumulado ? acum : []), 0];
  const maxV = Math.max(...valores), minV = Math.min(...valores);
  const { tope, pasos: pasosPos } = escala(maxV);
  const paso = pasosPos[1] ?? tope;
  const suelo = minV < 0 ? -Math.ceil(-minV / paso) * paso : 0;
  const pasos = [...Array.from({ length: Math.round(-suelo / paso) }, (_, i) => suelo + i * paso), ...pasosPos];
  const y = (v: number) => arr + (H - arr - abj) * (1 - (v - suelo) / (tope - suelo));
  const m = activo === null ? null : meses[activo]!;
  const hayPrevision = meses.some(x => x.previsto);
  const linea = acum.map((v, i) => `${i ? 'L' : 'M'}${(izq + i * ancho + ancho / 2).toFixed(1)},${y(v).toFixed(1)}`).join('');

  return <div className={g.viz}>
    <ul className={g.leyenda} aria-hidden>
      <li><span className={g.muestra} style={{ background: 'var(--serie-1)' }} />Ingresos</li>
      <li><span className={g.muestra} style={{ background: 'var(--serie-2)' }} />Gastos</li>
      {acumulado && <li><span className={g.muestraLinea} />Resultado acumulado</li>}
      {hayPrevision && <li><span className={`${g.muestra} ${g.muestraPrev}`} />Previsión</li>}
    </ul>
    <div ref={ref} className={g.lienzo} onMouseLeave={() => setActivo(null)}>
      {medido > 0 && <svg className={g.svg} width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Ingresos y gastos por mes de la temporada. Los datos están en la tabla de debajo.">
        <defs>
          <pattern id="rayas-ing" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="var(--serie-1)" opacity=".18" /><rect width="2" height="5" fill="var(--serie-1)" opacity=".55" /></pattern>
          <pattern id="rayas-gas" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="var(--serie-2)" opacity=".18" /><rect width="2" height="5" fill="var(--serie-2)" opacity=".55" /></pattern>
        </defs>
        {pasos.map(p => <g key={p}>
          <line className={p === 0 ? g.base : g.rejilla} x1={izq} x2={W - der} y1={y(p)} y2={y(p)} />
          <text x={izq - 8} y={y(p) + 4} textAnchor="end">{eurosCorto(p)}</text>
        </g>)}
        {meses.map((mm, i) => {
          const x0 = izq + i * ancho;
          const cx = x0 + ancho / 2;
          return <g key={mm.mes}>
            <rect className={g.zona} data-activa={activo === i || undefined} x={x0} y={arr} width={ancho} height={H - arr - abj}
              onMouseEnter={() => setActivo(i)} onClick={() => setActivo(activo === i ? null : i)} onFocus={() => setActivo(i)} onBlur={() => setActivo(null)} tabIndex={0}
              aria-label={`${nombreMes(mm.mes, true)}${mm.previsto ? ' (previsión)' : ''}: ingresos ${euros(mm.ingresos)}, gastos ${euros(mm.gastos)}`} />
            <path className={mm.previsto ? undefined : g.ingreso} fill={mm.previsto ? 'url(#rayas-ing)' : undefined} d={barra(cx - barW - 1, y(mm.ingresos), barW, y(0) - y(mm.ingresos))} pointerEvents="none" />
            <path className={mm.previsto ? undefined : g.gasto} fill={mm.previsto ? 'url(#rayas-gas)' : undefined} d={barra(cx + 1, y(mm.gastos), barW, y(0) - y(mm.gastos))} pointerEvents="none" />
            <text x={cx} y={H - 8} textAnchor="middle" className={mm.previsto ? g.textoPrev : undefined}>{ancho < 24 ? nombreMes(mm.mes)[0]!.toUpperCase() : nombreMes(mm.mes)}</text>
          </g>;
        })}
        {acumulado && meses.length > 1 && <>
          <path d={linea} className={g.linea} pointerEvents="none" />
          {acum.map((v, i) => <circle key={i} cx={izq + i * ancho + ancho / 2} cy={y(v)} r={activo === i ? 4.5 : 3} className={meses[i]!.previsto ? g.puntoPrev : g.punto} pointerEvents="none" />)}
        </>}
      </svg>}
      {m && activo !== null && <div className={g.tooltip} role="status" style={{ left: Math.min(W - 100, Math.max(100, izq + activo * ancho + ancho / 2)), top: 4 }}>
        <strong>{nombreMes(m.mes, true)}{m.previsto ? ' · previsión' : ''}</strong>
        <span className={g.tooltipFila}><span className={g.muestra} style={{ background: 'var(--serie-1)' }} /><span>Ingresos</span><span>{euros(m.ingresos)}</span></span>
        <span className={g.tooltipFila}><span className={g.muestra} style={{ background: 'var(--serie-2)' }} /><span>Gastos</span><span>{euros(m.gastos)}</span></span>
        <span className={g.tooltipFila}><span>Resultado del mes</span><span>{euros(m.ingresos - m.gastos)}</span></span>
        {acumulado && <span className={g.tooltipFila}><span>Acumulado</span><span>{euros(acum[activo]!)}</span></span>}
      </div>}
    </div>
    <details className={g.tabla}>
      <summary>Ver los datos en tabla</summary>
      <div className={ui.tableWrap}><table className={ui.table}>
        <thead><tr><th scope="col">Mes</th><th scope="col" className={ui.num}>Ingresos</th><th scope="col" className={ui.num}>Gastos</th><th scope="col" className={ui.num}>Resultado</th></tr></thead>
        <tbody>{meses.map(mm => <tr key={mm.mes}><th scope="row" style={{ textTransform: 'capitalize' }}>{nombreMes(mm.mes, true)}{mm.previsto ? ' (previsión)' : ''}</th>
          <td className={ui.num} data-label="Ingresos">{euros(mm.ingresos)}</td><td className={ui.num} data-label="Gastos">{euros(mm.gastos)}</td><td className={ui.num} data-label="Resultado">{euros(mm.ingresos - mm.gastos)}</td></tr>)}</tbody>
      </table></div>
    </details>
  </div>;
}

export interface Categoria { id: string; nombre: string; tipo: 'ingreso' | 'gasto'; real_centimos: number; presupuesto_centimos: number | null }

/** Real frente a presupuesto por categoría: barra + marca discontinua del previsto. */
export function PresupuestoCategorias({ categorias, tipo }: { categorias: Categoria[]; tipo: 'ingreso' | 'gasto' }) {
  const lista = categorias.filter(c => c.tipo === tipo && (c.real_centimos > 0 || (c.presupuesto_centimos ?? 0) > 0));
  if (!lista.length) return <p className={ui.empty}>Sin {tipo === 'ingreso' ? 'ingresos' : 'gastos'} ni presupuesto esta temporada.</p>;
  const max = Math.max(...lista.flatMap(c => [c.real_centimos, c.presupuesto_centimos ?? 0]));
  const pct = (v: number) => `${(v / max) * 100}%`;
  return <div className={g.viz}>
    <ul className={g.leyenda} aria-hidden>
      <li><span className={g.muestra} style={{ background: tipo === 'ingreso' ? 'var(--serie-1)' : 'var(--serie-2)' }} />{tipo === 'ingreso' ? 'Ingresado' : 'Gastado'}</li>
      <li><span className={g.muestraRef} />Presupuesto</li>
    </ul>
    <div className={g.cats}>{lista.map(c => {
      const p = c.presupuesto_centimos;
      const uso = p ? Math.round((c.real_centimos / p) * 100) : null;
      const superado = tipo === 'gasto' && p !== null && c.real_centimos > p;
      return <div key={c.id} className={g.cat}>
        <div className={g.catCab}>
          <span>{c.nombre}{superado && <> · <span className={g.superado}><TriangleAlert size={13} aria-hidden />Superado</span></>}</span>
          <span>{euros(c.real_centimos)}{p !== null ? ` de ${euros(p)} · ${uso}%` : ' · sin presupuesto'}</span>
        </div>
        <div className={g.pista} title={`${c.nombre}: ${euros(c.real_centimos)}${p !== null ? ` de ${euros(p)} presupuestados` : ''}`}>
          <span className={g.base0} />
          {c.real_centimos > 0 && <span className={`${g.relleno} ${tipo === 'ingreso' ? g.rellenoIngreso : g.rellenoGasto}`} style={{ width: pct(c.real_centimos) }} />}
          {p !== null && <span className={g.marca} style={{ left: pct(p) }} />}
        </div>
      </div>;
    })}</div>
  </div>;
}
