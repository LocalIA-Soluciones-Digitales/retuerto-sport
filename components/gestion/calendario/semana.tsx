'use client';

import { useEffect, useRef, useState } from 'react';
import { ajustar, aIso, enMadrid, etiquetaDia, hhmm } from '@/lib/gestion/calendario';
import { diaMadrid } from '@/lib/gestion/formato';
import { useAltoDisponible } from './alto-disponible';
import styles from './semana.module.css';

export interface BloqueCal {
  id: string;
  inicio: string;
  fin: string;
  titulo: string;
  detalle?: string;
  color?: string;
  /** Posición horizontal dentro del día (0–1) y ancho (0–1): carriles, mitades… */
  x?: number;
  ancho?: number;
  /** rayado = bloqueo / reserva ajena, no se arrastra. */
  rayado?: boolean;
  /** Etiqueta pequeña arriba a la derecha (p. ej. «Pendiente», «Web»). */
  marca?: string;
  destacado?: boolean;
  atenuado?: boolean;
  movible?: boolean;
  /** Fondo del color entero con texto blanco (p. ej. partidos frente a entrenamientos). */
  solido?: boolean;
}

export interface Fondo {
  dia: string;
  desde: number;
  hasta: number;
}

interface Props {
  dias: string[];
  /** Horas visibles. */
  desde?: number;
  hasta?: number;
  bloques: BloqueCal[];
  /** Franjas «disponibles» (el resto se sombrea). Sin fondos, nada se sombrea. */
  fondos?: Fondo[];
  paso?: number;
  /** Carriles con nombre (p. ej. fisios o mitades del campo), solo para la leyenda. */
  onMover?: (id: string, inicio: string, fin: string) => void;
  onCrear?: (dia: string, minuto: number) => void;
  onAbrir?: (id: string) => void;
  etiquetaVacio?: string;
  /** Minuto del día al que desplazar la vista al abrir (p. ej. el inicio del horario). */
  enfoque?: number;
  /** Ancho mínimo de cada día en px (más si hay varios carriles). */
  anchoDia?: number;
  /** Píxeles por minuto (densidad vertical). */
  px?: number;
  /** Encoge las horas sin franjas ni bloques en ningún día (p. ej. el mediodía). */
  comprimir?: boolean;
  /** Píxeles que hay que dejar libres debajo: la jornada se ajusta al alto de la pantalla (en escritorio). */
  reserva?: number;
  /** Texto más grande y en varias líneas (nombres largos). Se ajusta a la pantalla, pero nunca con scroll interno. */
  claro?: boolean;
  /** Fila bajo la cabecera para lo que no tiene hora, por día; `alto` es lo que ocupa en píxeles. */
  sinHora?: { etiqueta: string; alto: number; dias: Record<string, React.ReactNode> };
}

interface Arrastre {
  id: string;
  modo: 'mover' | 'estirar';
  x0: number;
  y0: number;
  dia0: number;
  ini0: number;
  fin0: number;
  dMin: number;
  dDia: number;
  movido: boolean;
}

/** Cabecera de los días (35 px) y bordes. */
const ALTO_CABECERA = 40;

/** ¿Comparten carril (ancho) dentro del día? */
const solapan = (a: BloqueCal, b: BloqueCal) => (a.x ?? 0) < (b.x ?? 0) + (b.ancho ?? 1) - 0.001 && (b.x ?? 0) < (a.x ?? 0) + (a.ancho ?? 1) - 0.001;

/** Tramo más alto entre `desde` y `hasta` que no tapa ninguna cita. */
function huecoLibre(desde: number, hasta: number, citas: number[][]): { desde: number; alto: number } {
  let cursor = desde;
  let mejor = { desde, alto: 0 };
  for (const [a, b] of [...citas.filter(c => c[1]! > desde && c[0]! < hasta).sort((p, q) => p[0]! - q[0]!), [hasta, hasta]]) {
    if (a! - cursor > mejor.alto) mejor = { desde: cursor, alto: a! - cursor };
    cursor = Math.max(cursor, b!);
  }
  return mejor;
}

/** Rejilla de calendario por días y horas, con arrastrar, estirar y crear. Siempre en hora de Madrid. */
export function Semana({ dias, desde = 8, hasta = 22, bloques, fondos, paso = 15, onMover, onCrear, onAbrir, etiquetaVacio, enfoque, anchoDia, px = 1.2, comprimir, reserva, claro, sinHora }: Props) {
  const cuerpo = useRef<HTMLDivElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const disponible = useAltoDisponible(marco, reserva ?? 0);
  const [arr, setArr] = useState<Arrastre | null>(null);
  const [ahora, setAhora] = useState(() => enMadrid(new Date().toISOString()));
  const hoy = diaMadrid();
  useEffect(() => {
    const t = setInterval(() => setAhora(enMadrid(new Date().toISOString())), 60000);
    return () => clearInterval(t);
  }, []);

  const min0 = desde * 60;
  const min1 = hasta * 60;
  const horas = Array.from({ length: hasta - desde }, (_, i) => desde + i);
  // Alto de cada hora: las horas vacías (sin franja ni bloque en ningún día visible) se encogen.
  const usada = (h: number) => (fondos ?? []).some(f => dias.includes(f.dia) && f.desde < (h + 1) * 60 && f.hasta > h * 60)
    || bloques.some(b => { const i = enMadrid(b.inicio); if (!dias.includes(i.dia)) return false; const f = enMadrid(b.fin); const fm = f.dia === i.dia ? f.min : 1440; return i.min < (h + 1) * 60 && fm > h * 60; });
  // En la versión clara, una semana sin nada se enseña entera: no hay nada a lo que dar sitio.
  const encoger = comprimir && (!claro || horas.some(usada));
  const factor = horas.map(h => encoger && !usada(h) ? 0.3 : 1);
  // Densidad para que quepa todo en pantalla; por debajo de 0,6 px/min no se leería y se deja el scroll interno.
  const altoMax = reserva != null && disponible != null ? Math.max(320, disponible) : null;
  // La versión clara lleva más texto: su mínimo es mayor y, si aun así no cabe, crece la página.
  const PX = altoMax == null ? px : Math.min(claro ? 1.5 : 1.8, Math.max(claro ? 0.68 : 0.6, (altoMax - ALTO_CABECERA - (sinHora ? sinHora.alto : 0) - (claro ? 2 : 0)) / (60 * factor.reduce((a, b) => a + b, 0))));
  const altoHora = factor.map(f => 60 * PX * f);
  const inicioHora = altoHora.reduce<number[]>((a, x) => [...a, a[a.length - 1]! + x], [0]);
  /** Minuto del día → píxel; y su inverso. */
  const y = (m: number) => {
    const c = Math.min(Math.max(m, min0), min1) - min0;
    const i = Math.min(Math.floor(c / 60), horas.length - 1);
    return inicioHora[i]! + ((c - i * 60) / 60) * altoHora[i]!;
  };
  const aMin = (py: number) => {
    let i = 0;
    while (i < horas.length - 1 && py >= inicioHora[i + 1]!) i++;
    return min0 + i * 60 + ((py - inicioHora[i]!) / altoHora[i]!) * 60;
  };
  const alto = inicioHora[horas.length]!;

  // Al cambiar de semana o de día, llevar la vista al inicio de la jornada.
  const claveDias = dias.join();
  const enfocado = useRef('');
  useEffect(() => {
    if (!scroll.current || enfoque == null || enfocado.current === claveDias) return;
    enfocado.current = claveDias;
    scroll.current.scrollTop = Math.max(0, y(enfoque));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveDias, enfoque, min0]);

  // Posición de cada bloque (los que caen en los días visibles).
  const colocados = bloques.flatMap(b => {
    const i = enMadrid(b.inicio);
    const f = enMadrid(b.fin);
    const col = dias.indexOf(i.dia);
    if (col < 0) return [];
    let ini = i.min;
    let fin = f.dia === i.dia ? f.min : 24 * 60;
    if (arr?.id === b.id) {
      if (arr.modo === 'mover') { ini += arr.dMin; fin += arr.dMin; }
      else fin = Math.max(ini + paso, fin + arr.dMin);
    }
    const c = arr?.id === b.id && arr.modo === 'mover' ? Math.min(Math.max(col + arr.dDia, 0), dias.length - 1) : col;
    return [{ b, col: c, ini, fin }];
  });

  const anchoCol = () => {
    const r = cuerpo.current?.getBoundingClientRect();
    return r ? r.width / dias.length : 1;
  };

  const empezar = (e: React.PointerEvent, b: BloqueCal, modo: Arrastre['modo']) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const pos = colocados.find(x => x.b.id === b.id);
    if (!pos) return;
    if (!onMover || !b.movible) {
      return;
    }
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setArr({ id: b.id, modo, x0: e.clientX, y0: e.clientY, dia0: pos.col, ini0: pos.ini, fin0: pos.fin, dMin: 0, dDia: 0, movido: false });
  };
  const mover = (e: React.PointerEvent) => {
    if (!arr) return;
    const dy = e.clientY - arr.y0;
    const dx = e.clientX - arr.x0;
    const movido = arr.movido || Math.abs(dy) > 4 || Math.abs(dx) > 4;
    const ref = arr.modo === 'mover' ? arr.ini0 : arr.fin0;
    let dMin = ajustar(aMin(y(ref) + dy) - ref, paso);
    const dDia = arr.modo === 'mover' ? Math.round(dx / anchoCol()) : 0;
    // Sin salirse del día visible.
    if (arr.modo === 'mover') dMin = Math.min(Math.max(dMin, min0 - arr.ini0), min1 - arr.fin0);
    else dMin = Math.min(dMin, min1 - arr.fin0);
    if (dMin !== arr.dMin || dDia !== arr.dDia || movido !== arr.movido) setArr({ ...arr, dMin, dDia, movido });
  };
  const soltar = () => {
    if (!arr) return;
    const a = arr;
    setArr(null);
    if (!a.movido) return onAbrir?.(a.id);
    if (a.dMin === 0 && a.dDia === 0) return;
    const dia = dias[Math.min(Math.max(a.dia0 + a.dDia, 0), dias.length - 1)]!;
    const ini = a.modo === 'mover' ? a.ini0 + a.dMin : a.ini0;
    const fin = a.modo === 'mover' ? a.fin0 + a.dMin : Math.max(a.ini0 + paso, a.fin0 + a.dMin);
    onMover?.(a.id, aIso(dia, ini), aIso(dia, fin));
  };

  const crear = (e: React.MouseEvent<HTMLDivElement>, dia: string) => {
    if (!onCrear || e.target !== e.currentTarget) return;
    const py = e.clientY - e.currentTarget.getBoundingClientRect().top;
    const m = Math.floor((aMin(py) - min0) / paso) * paso + min0;
    onCrear(dia, Math.min(Math.max(m, min0), min1 - paso));
  };

  return <div ref={marco} className={styles.cal} data-claro={claro || undefined} style={{ ['--dias' as string]: dias.length, ...(anchoDia ? { ['--col-min' as string]: `${anchoDia}px` } : {}) }}>
    <div ref={scroll} className={styles.scroll} style={claro ? { maxHeight: 'none' } : altoMax == null ? undefined : { maxHeight: altoMax }}><div className={styles.lienzo}>
      <div className={styles.cabecera}>
        <span className={styles.esquina} />
        {dias.map(d => <span key={d} className={styles.diaCab} data-hoy={d === hoy || undefined}>{etiquetaDia(d)}</span>)}
        {sinHora && <><span className={`${styles.esquina} ${styles.sinHoraEtiqueta}`}>{sinHora.etiqueta}</span>
          {dias.map(d => <div key={`s${d}`} className={styles.sinHora}>{sinHora.dias[d]}</div>)}</>}
      </div>
      <div className={styles.rejilla} style={{ height: alto }}>
        <div className={styles.horas} aria-hidden>
          {horas.map((h, i) => altoHora[i]! >= 24 || (i === 0 && !claro && altoHora[0]! >= 18) ? <span key={h} style={{ top: y(h * 60) }}>{hhmm(h * 60)}</span> : null)}
        </div>
        <div ref={cuerpo} className={styles.cuerpo} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={() => setArr(null)}>
          {dias.map((d, ci) => <div key={d} className={styles.columna} data-hoy={d === hoy || undefined}
            data-cerrado={fondos ? true : undefined} onClick={e => crear(e, d)}
            role={onCrear ? 'presentation' : undefined}>
            {fondos?.filter(f => f.dia === d).map((f, i) => <div key={i} className={styles.libre} aria-hidden
              style={{ top: y(f.desde), height: y(f.hasta) - y(f.desde) }} />)}
            {horas.map((h, i) => <div key={h} className={styles.linea} data-encogida={altoHora[i]! < 60 * PX || undefined} style={{ top: y(h * 60) }} aria-hidden />)}
            {PX >= 0.9 && horas.map((h, i) => altoHora[i]! === 60 * PX ? <div key={`m${h}`} className={styles.media} style={{ top: y(h * 60 + 30) }} aria-hidden /> : null)}
            {d === hoy && ahora.min >= min0 && ahora.min <= min1 && <div className={styles.ahora} style={{ top: y(ahora.min) }} aria-hidden />}
            {colocados.filter(x => x.col === ci).map(({ b, ini, fin }) => {
              const top = y(ini);
              const h = Math.max(y(fin) - y(ini), 14);
              const arrastrando = arr?.id === b.id;
              const corto = h < 42;
              // Con el texto grande, el detalle solo si cabe entero (en medio campo el nombre ocupa dos líneas).
              const conDetalle = h >= (!claro ? 54 : (b.ancho ?? 1) < 1 ? 74 : 60);
              // Un bloqueo con citas encima escribe su texto en el hueco libre más alto, para que no lo tapen.
              const hueco = b.rayado ? huecoLibre(top, top + h, colocados.filter(x => x.col === ci && !x.b.rayado && solapan(x.b, b)).map(x => [y(x.ini), y(x.fin)])) : null;
              return <div key={b.id} className={styles.bloque} data-rayado={b.rayado || undefined} data-destacado={b.destacado || undefined} data-solido={b.solido || undefined}
                data-atenuado={b.atenuado || undefined} data-corto={corto || undefined} data-justo={h < 84 || undefined} title={b.rayado || claro ? [b.titulo, `${hhmm(ini)}–${hhmm(fin)}`, claro && b.detalle].filter(Boolean).join(' · ') : undefined} data-arrastrando={arrastrando || undefined} data-movible={(b.movible && !!onMover) || undefined}
                style={{ top, height: h, left: `calc(${(b.x ?? 0) * 100}% + 2px)`, width: `calc(${(b.ancho ?? 1) * 100}% - 4px)`, ['--color' as string]: b.color ?? '#6b7280' }}
                role={b.rayado ? undefined : 'button'} tabIndex={b.rayado ? undefined : 0}
                aria-label={`${b.titulo}, ${hhmm(ini)} a ${hhmm(fin)}${b.detalle ? `, ${b.detalle}` : ''}${b.marca ? `, ${b.marca}` : ''}`}
                onPointerDown={e => b.rayado ? undefined : empezar(e, b, 'mover')}
                onClick={e => { e.stopPropagation(); if (!b.rayado && !(b.movible && onMover)) onAbrir?.(b.id); }}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onAbrir?.(b.id); } }}>
                {hueco ? <span className={styles.rotulo} style={{ top: hueco.desde - top, height: hueco.alto }}>
                  {hueco.alto >= 40 && <span className={styles.hora}>{hhmm(ini)}–{hhmm(fin)}</span>}<strong className={styles.titulo}>{b.titulo}</strong>
                  {b.detalle && hueco.alto >= 54 && <span className={styles.detalle}>{b.detalle}</span>}
                </span>
                  : corto
                  ? <span className={styles.fila}><span className={styles.hora}>{hhmm(ini)}</span><strong className={styles.titulo}>{b.titulo}</strong>{b.marca && <span className={styles.marca}>{b.marca}</span>}</span>
                  : <>
                    <span className={styles.fila}><span className={styles.hora}>{hhmm(ini)}<span>–{hhmm(fin)}</span></span>{b.marca && <span className={styles.marca}>{b.marca}</span>}</span>
                    <strong className={styles.titulo}>{b.titulo}</strong>
                    {b.detalle && conDetalle && <span className={styles.detalle}>{b.detalle}</span>}
                  </>}
                {b.movible && onMover && !b.rayado && <span className={styles.asa} aria-hidden onPointerDown={e => empezar(e, b, 'estirar')} />}
              </div>;
            })}
          </div>)}
        </div>
      </div>
    </div></div>
    {etiquetaVacio && bloques.length === 0 && <p className={styles.vacio}>{etiquetaVacio}</p>}
  </div>;
}
