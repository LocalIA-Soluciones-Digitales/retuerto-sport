'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { diaMadrid, lunesDe, sumarDias } from '@/lib/gestion/formato';
import styles from './mini-calendario.module.css';

const MOVIL = '(max-width: 760px)';
const suscribir = (cb: () => void) => { const m = window.matchMedia(MOVIL); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };
/** true en pantallas de móvil (≤ 760 px). En el servidor, false. */
export const useMovil = () => useSyncExternalStore(suscribir, () => window.matchMedia(MOVIL).matches, () => false);

export const inicioMes = (d: string) => `${d.slice(0, 7)}-01`;
export function sumarMeses(d: string, n: number) {
  const [y, m] = d.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1 + n, 1)).toISOString().slice(0, 10);
}
/** Las 6 semanas (42 días, de lunes a domingo) que cubren el mes de `d`. */
export const rejillaMes = (d: string) => Array.from({ length: 42 }, (_, i) => sumarDias(lunesDe(inicioMes(d)), i));
const fMes = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const fLargo = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const etiquetaMes = (d: string) => fMes.format(new Date(`${inicioMes(d)}T12:00:00Z`));
export const INICIALES = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const NOMBRES_DIA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

interface MiniProps {
  valor: string;
  onElegir: (dia: string) => void;
  /** Número de citas por día: se pinta un punto bajo el número. */
  marcas?: Record<string, number>;
  /** Días que se sombrean (la semana o el mes que se está viendo). */
  rango?: { desde: string; hasta: string };
  autoFoco?: boolean;
}

/** Calendario mensual pequeño, accesible con teclado (flechas, Inicio/Fin, RePág/AvPág). */
export function MiniCalendario({ valor, onElegir, marcas, rango, autoFoco }: MiniProps) {
  const [foco, setFoco] = useState(valor);
  const [previo, setPrevio] = useState(valor);
  if (previo !== valor) { setPrevio(valor); setFoco(valor); }
  const mes = inicioMes(foco);
  const dias = rejillaMes(mes);
  const hoy = diaMadrid();
  const rejilla = useRef<HTMLDivElement>(null);
  const teclado = useRef(!!autoFoco);

  useEffect(() => {
    if (!teclado.current) return;
    rejilla.current?.querySelector<HTMLButtonElement>(`[data-dia="${foco}"]`)?.focus();
  }, [foco]);

  const tecla = (e: React.KeyboardEvent) => {
    const mov: Record<string, () => string> = {
      ArrowLeft: () => sumarDias(foco, -1), ArrowRight: () => sumarDias(foco, 1),
      ArrowUp: () => sumarDias(foco, -7), ArrowDown: () => sumarDias(foco, 7),
      Home: () => lunesDe(foco), End: () => sumarDias(lunesDe(foco), 6),
      PageUp: () => sumarMeses(foco, -1), PageDown: () => sumarMeses(foco, 1),
    };
    const f = mov[e.key];
    if (!f) return;
    e.preventDefault();
    teclado.current = true;
    setFoco(f());
  };

  return <div className={styles.mini}>
    <div className={styles.cab}>
      <button type="button" className={styles.flecha} onClick={() => setFoco(sumarMeses(foco, -1))} aria-label="Mes anterior"><ChevronLeft size={17} /></button>
      <strong aria-live="polite">{etiquetaMes(mes)}</strong>
      <button type="button" className={styles.flecha} onClick={() => setFoco(sumarMeses(foco, 1))} aria-label="Mes siguiente"><ChevronRight size={17} /></button>
    </div>
    <div className={styles.semana} aria-hidden>{INICIALES.map(i => <span key={i}>{i}</span>)}</div>
    <div ref={rejilla} className={styles.dias} role="grid" aria-label={etiquetaMes(mes)} onKeyDown={tecla}>
      {dias.map(d => {
        const n = marcas?.[d] ?? 0;
        return <button type="button" key={d} data-dia={d} tabIndex={d === foco ? 0 : -1}
          className={styles.dia} data-fuera={d.slice(0, 7) !== mes.slice(0, 7) || undefined}
          data-hoy={d === hoy || undefined} data-sel={d === valor || undefined}
          data-rango={rango && d >= rango.desde && d <= rango.hasta || undefined}
          aria-pressed={d === valor} aria-label={`${fLargo.format(new Date(`${d}T12:00:00Z`))}${n ? `, ${n} ${n === 1 ? 'cita' : 'citas'}` : ''}${d === hoy ? ', hoy' : ''}`}
          onClick={() => onElegir(d)}>
          {Number(d.slice(8))}
          {n > 0 && <i className={styles.punto} aria-hidden />}
        </button>;
      })}
    </div>
  </div>;
}

/** Botón con la fecha visible que despliega un calendario para saltar a cualquier día. */
export function SelectorFecha({ valor, etiqueta, onElegir, marcas, rango }: {
  valor: string; etiqueta: string; onElegir: (dia: string) => void; marcas?: Record<string, number>; rango?: { desde: string; hasta: string };
}) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAbierto(false); boton.current?.focus(); } };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', esc); };
  }, [abierto]);

  const elegir = (d: string) => { onElegir(d); setAbierto(false); boton.current?.focus(); };

  return <div className={styles.selector} ref={caja}>
    <button ref={boton} type="button" className={styles.disparador} aria-haspopup="dialog" aria-expanded={abierto} onClick={() => setAbierto(a => !a)}>
      <CalendarDays size={18} aria-hidden />
      <span>{etiqueta}</span>
      <ChevronDown size={16} aria-hidden className={styles.chevron} />
    </button>
    {abierto && <div className={styles.popover} role="dialog" aria-label="Elegir día">
      <MiniCalendario valor={valor} onElegir={elegir} marcas={marcas} rango={rango} autoFoco />
      <div className={styles.pie}>
        <button type="button" onClick={() => elegir(diaMadrid())}>Ir a hoy</button>
        <span>Flechas para moverte · Intro para elegir</span>
      </div>
    </div>}
  </div>;
}
