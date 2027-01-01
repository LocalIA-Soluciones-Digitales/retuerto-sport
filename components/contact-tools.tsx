'use client';

import { useState, useSyncExternalStore } from 'react';
import { Check, Copy } from 'lucide-react';
import styles from './contact-page.module.css';

/** Copia un teléfono o un correo: en el ordenador es más útil que el enlace «tel:». */
export function CopyButton({ value, label, text = 'Copiar' }: { value: string; label: string; text?: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'error'>('idle');
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setState('ok'); } catch { setState('error'); }
    window.setTimeout(() => setState('idle'), 2200);
  };
  return <button type="button" className={styles.copy} onClick={copy} aria-label={`Copiar ${label}`}>
    {state === 'ok' ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
    <span aria-live="polite">{state === 'ok' ? 'Copiado' : state === 'error' ? 'No se ha podido' : text}</span>
  </button>;
}

const DAYS = [['L', 'Lunes'], ['M', 'Martes'], ['X', 'Miércoles'], ['J', 'Jueves'], ['V', 'Viernes'], ['S', 'Sábado'], ['D', 'Domingo']] as const;
const noSubscribe = () => () => {};
const ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Día de la semana en Barakaldo (0 = lunes), no en el huso de quien mira. */
const today = () => ORDER.indexOf(new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Europe/Madrid' }).format(new Date()));

/** La semana de un vistazo: qué días atiende el club y cuál es hoy. */
export function WeekHours() {
  const now = useSyncExternalStore(noSubscribe, today, () => -1);
  return <div className={styles.week}>
    <p><span>Horario de atención</span><b>18:00 – 20:00</b></p>
    <ol aria-label="Días de atención">{DAYS.map(([short, name], index) =>
      <li key={name} data-open={index < 5 || undefined} aria-current={index === now ? 'date' : undefined}>
        <span aria-hidden>{short}</span>
        <span className="sr-only">{name}: {index < 5 ? 'de 18:00 a 20:00' : 'sin atención'}{index === now ? ' (hoy)' : ''}</span>
      </li>)}</ol>
  </div>;
}
