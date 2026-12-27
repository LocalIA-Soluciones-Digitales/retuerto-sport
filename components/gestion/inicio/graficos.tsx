// Gráficos pequeños del inicio del panel (se pintan en el servidor, sin JS).
import Link from 'next/link';
import { ChevronRight, CircleAlert, CircleCheck, OctagonAlert, TriangleAlert } from 'lucide-react';
import styles from './inicio.module.css';

/* ---------- Estados (colores reservados, siempre con icono y texto) ---------- */

export type Estado = 'bien' | 'aviso' | 'serio' | 'critico';
const ICONO_ESTADO = { bien: CircleCheck, aviso: TriangleAlert, serio: CircleAlert, critico: OctagonAlert };
export const ETIQUETA_ESTADO: Record<Estado, string> = { bien: 'Al día', aviso: 'Atención', serio: 'Revisar', critico: 'Urgente' };

export interface Alerta { estado: Exclude<Estado, 'bien'>; cifra: string; texto: string; detalle?: string; href?: string; valor: number }

/** Lista priorizada de lo que hay que atender hoy. */
export function Atencion({ alertas }: { alertas: Alerta[] }) {
  const orden = { critico: 0, serio: 1, aviso: 2 };
  const lista = [...alertas].filter(a => a.valor > 0).sort((a, b) => orden[a.estado] - orden[b.estado]);
  if (!lista.length) return <p className={styles.todoBien} role="status"><CircleCheck size={20} aria-hidden />Todo al día: no hay nada urgente pendiente.</p>;
  return <ul className={styles.atencion}>
    {lista.map(a => {
      const Icono = ICONO_ESTADO[a.estado];
      const cuerpo = <>
        <span className={styles.estadoIcono} data-estado={a.estado}><Icono size={17} aria-hidden /></span>
        <span className={styles.atencionTexto}>
          <strong><span className={styles.cifra}>{a.cifra}</span> {a.texto}</strong>
          {a.detalle && <span>{a.detalle}</span>}
        </span>
        <span className={styles.estadoChip} data-estado={a.estado}>{ETIQUETA_ESTADO[a.estado]}</span>
        {a.href && <ChevronRight size={16} aria-hidden className={styles.flecha} />}
      </>;
      return <li key={a.texto}>{a.href ? <Link href={a.href} className={styles.atencionItem}>{cuerpo}</Link> : <div className={styles.atencionItem}>{cuerpo}</div>}</li>;
    })}
  </ul>;
}

/* ---------- Minigráfico de línea ---------- */

export function Sparkline({ valores, etiqueta }: { valores: number[]; etiqueta: string }) {
  if (valores.length < 2) return null;
  const W = 120, H = 32, p = 3;
  const min = Math.min(...valores), max = Math.max(...valores);
  const rango = max - min || 1;
  const pts = valores.map((v, i) => [p + (i * (W - 2 * p)) / (valores.length - 1), H - p - ((v - min) / rango) * (H - 2 * p)] as const);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const [ux, uy] = pts[pts.length - 1]!;
  return <svg className={styles.spark} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={etiqueta} preserveAspectRatio="none">
    <path d={`${d}L${ux},${H}L${p},${H}Z`} className={styles.sparkArea} />
    <path d={d} className={styles.sparkLinea} vectorEffect="non-scaling-stroke" />
    <circle cx={ux} cy={uy} r={3} className={styles.sparkPunto} />
  </svg>;
}

/* ---------- Barras por día (una serie) ---------- */

export function BarrasDias({ dias, hoy }: { dias: { dia: string; etiqueta: string; valor: number; nota?: string }[]; hoy: string }) {
  const max = Math.max(1, ...dias.map(d => d.valor));
  return <div className={styles.barras} role="img" aria-label={dias.map(d => `${d.etiqueta}: ${d.valor}`).join(', ')}>
    {dias.map(d => <div key={d.dia} className={styles.barraCol} data-hoy={d.dia === hoy || undefined} title={`${d.etiqueta}: ${d.valor}${d.nota ? ` · ${d.nota}` : ''}`}>
      <span className={styles.barraValor}>{d.valor || ''}</span>
      <span className={styles.barraPista}><i style={{ height: `${(d.valor / max) * 100}%` }} /></span>
      <span className={styles.barraEtiqueta}>{d.etiqueta}</span>
    </div>)}
  </div>;
}

/* ---------- Barra segmentada por estado ---------- */

export function BarraEstados({ partes, total, vacio }: { partes: { estado: Estado; etiqueta: string; valor: number; href?: string }[]; total?: number; vacio: string }) {
  const suma = total ?? partes.reduce((a, p) => a + p.valor, 0);
  const visibles = partes.filter(p => p.valor > 0);
  return <div className={styles.estados}>
    {suma > 0 ? <span className={styles.segmentos} role="img" aria-label={visibles.map(p => `${p.etiqueta}: ${p.valor}`).join(', ')}>
      {visibles.map(p => <i key={p.etiqueta} data-estado={p.estado} style={{ flexGrow: p.valor }} />)}
      {total != null && total > visibles.reduce((a, p) => a + p.valor, 0) && <i data-estado="resto" style={{ flexGrow: total - visibles.reduce((a, p) => a + p.valor, 0) }} />}
    </span> : <span className={styles.segmentos}><i data-estado="bien" style={{ flexGrow: 1 }} /></span>}
    <ul className={styles.estadosLeyenda}>
      {partes.map(p => {
        const Icono = ICONO_ESTADO[p.estado];
        const fila = <><span className={styles.estadoIcono} data-estado={p.valor ? p.estado : 'bien'} data-mini=""><Icono size={13} aria-hidden /></span>{p.etiqueta}<b>{p.valor}</b></>;
        return <li key={p.etiqueta}>{p.href ? <Link href={p.href}>{fila}</Link> : <span>{fila}</span>}</li>;
      })}
    </ul>
    {suma === 0 && <p className={styles.nota}>{vacio}</p>}
  </div>;
}

/* ---------- Línea de tiempo del día (instalaciones) ---------- */

export function LineaTiempo({ filas, desde = 8, hasta = 23, ahora }: {
  filas: { espacio: string; bloques: { titulo: string; ini: number; fin: number; detalle?: string; mitad?: 0 | 1 | null }[] }[];
  desde?: number; hasta?: number; ahora?: number;
}) {
  const total = (hasta - desde) * 60;
  const pos = (m: number) => `${Math.min(100, Math.max(0, ((m - desde * 60) / total) * 100))}%`;
  const horas = Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i).filter(h => h % 2 === 0);
  return <div className={styles.linea}>
    <div className={styles.lineaEje} aria-hidden>
      <span />
      <div>{horas.map(h => <span key={h} style={{ left: pos(h * 60) }}>{h}:00</span>)}</div>
    </div>
    {filas.map(f => <div key={f.espacio} className={styles.lineaFila}>
      <span className={styles.lineaNombre}>{f.espacio}</span>
      <div className={styles.lineaPista}>
        {horas.map(h => <i key={h} className={styles.lineaGuia} style={{ left: pos(h * 60) }} aria-hidden />)}
        {ahora != null && ahora >= desde * 60 && ahora <= hasta * 60 && <i className={styles.lineaAhora} style={{ left: pos(ahora) }} aria-hidden />}
        {f.bloques.map((b, i) => <span key={i} className={styles.lineaBloque} data-mitad={b.mitad ?? undefined}
          style={{ left: pos(b.ini), width: `calc(${pos(b.fin)} - ${pos(b.ini)})` }}
          title={`${b.titulo} · ${hhmm(b.ini)}–${hhmm(b.fin)}${b.detalle ? ` · ${b.detalle}` : ''}`}>
          <span>{b.titulo}</span>
        </span>)}
      </div>
    </div>)}
  </div>;
}

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
