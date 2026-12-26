'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import styles from './match-calendar.module.css';

const zone = 'Europe/Madrid';
const keyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Día (AAAA-MM-DD) de una fecha ISO en hora de Madrid. */
export const dayKey = (iso: string) => keyFormat.format(new Date(iso));

/** Fecha de calendario sin hora, en UTC a mediodía para que no salte de día. */
const fromKey = (key: string) => new Date(`${key}T12:00:00Z`);
const toKey = (date: Date) => date.toISOString().slice(0, 10);
const addDays = (key: string, days: number) => { const date = fromKey(key); date.setUTCDate(date.getUTCDate() + days); return toKey(date); };

/** Lunes de la semana de un día. */
export const weekStart = (key: string) => addDays(key, -((fromKey(key).getUTCDay() + 6) % 7));
export { addDays };

const monthLabel = (year: number, month: number) =>
  new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month, 1, 12)));
const weekdays = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/**
 * Calendario mensual con los días de partido marcados. Al pulsar un día se elige ese día
 * (o su semana, según `range`); el número pequeño indica cuántos partidos hay.
 */
export function MatchCalendar({ counts, selected, range, today, onSelect }: {
  counts: Map<string, number>;
  selected: string | null;
  range: 'day' | 'week';
  today: string;
  onSelect: (key: string) => void;
}) {
  const start = selected ?? today;
  const [view, setView] = useState(() => ({ year: +start.slice(0, 4), month: +start.slice(5, 7) - 1 }));
  const selectedWeek = selected ? weekStart(selected) : null;

  const cells = useMemo(() => {
    const first = toKey(new Date(Date.UTC(view.year, view.month, 1, 12)));
    const gridStart = weekStart(first);
    return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
  }, [view]);
  // Sin la sexta fila si el mes entero cabe en cinco.
  const rows = cells.slice(35).every(key => +key.slice(5, 7) - 1 !== view.month) ? cells.slice(0, 35) : cells;

  const move = (delta: number) => setView(({ year, month }) => {
    const date = new Date(Date.UTC(year, month + delta, 1));
    return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
  });

  return <div className={styles.calendar}>
    <div className={styles.head}>
      <button type="button" onClick={() => move(-1)} aria-label="Mes anterior"><ChevronLeft size={18} aria-hidden /></button>
      <p aria-live="polite">{monthLabel(view.year, view.month)}</p>
      <button type="button" onClick={() => move(1)} aria-label="Mes siguiente"><ChevronRight size={18} aria-hidden /></button>
    </div>
    <div className={styles.grid} role="grid" aria-label="Elige un día">
      {weekdays.map(day => <span key={day} className={styles.weekday} aria-hidden>{day}</span>)}
      {rows.map(key => {
        const count = counts.get(key) ?? 0;
        const outside = +key.slice(5, 7) - 1 !== view.month;
        const isSelected = range === 'day' ? key === selected : selectedWeek !== null && weekStart(key) === selectedWeek;
        const label = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(fromKey(key));
        return <button key={key} type="button" onClick={() => onSelect(key)}
          className={[styles.day, outside ? styles.outside : '', count ? styles.has : '', key === today ? styles.today : '', isSelected ? styles.selected : ''].join(' ')}
          aria-pressed={isSelected} aria-label={`${label}${count ? `, ${count} ${count === 1 ? 'partido' : 'partidos'}` : ', sin partidos'}`}>
          <span>{+key.slice(8)}</span>
        </button>;
      })}
    </div>
  </div>;
}
