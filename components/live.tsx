'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Check, PartyPopper, X } from 'lucide-react';
import type { FormResult } from '../lib/models';

const subscribeClock = (callback: () => void) => { const id = setInterval(callback, 1000); return () => clearInterval(id); };
const clockSnapshot = () => Math.floor(Date.now() / 1000) * 1000;

/** Cuenta atrás hasta el partido (días, horas, minutos y segundos). */
export function Countdown({ date }: { date: string }) {
  const target = new Date(date).getTime();
  const now = useSyncExternalStore(subscribeClock, clockSnapshot, () => null);
  const left = now === null ? null : Math.max(0, target - now);
  if (left === 0) return <p className="countdown-live">¡Hoy se juega!</p>;
  const parts = left === null ? null : [
    [Math.floor(left / 86_400_000), 'días'],
    [Math.floor(left / 3_600_000) % 24, 'horas'],
    [Math.floor(left / 60_000) % 60, 'min'],
    [Math.floor(left / 1000) % 60, 'seg'],
  ] as const;
  return <div className="countdown" role="timer" aria-label="Tiempo que falta para el partido">
    {(parts ?? [[null, 'días'], [null, 'horas'], [null, 'min'], [null, 'seg']]).map(([value, label]) => <span key={label}>
      {/* La clave cambia con el número para poder animar cada cambio. */}
      <b key={value ?? '-'}>{value === null ? '--' : String(value).padStart(2, '0')}</b><small>{label}</small>
    </span>)}
  </div>;
}

/** Número que cuenta desde cero cuando aparece en pantalla. */
export function CountUp({ value, suffix = '' }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [animated, setAnimated] = useState<{ value: number; shown: number } | null>(null);
  const shown = animated?.value === value ? animated.shown : value;
  useEffect(() => {
    const element = ref.current;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!element || !value || preference.matches || !('IntersectionObserver' in window)) return;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const step = (time: number) => {
        const progress = Math.min(1, (time - start) / 980);
        setAnimated({ value, shown: Math.round(value * (1 - (1 - progress) ** 1.7)) });
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      setAnimated({ value, shown: 0 });
      frame = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    const onPreference = () => {
      if (!preference.matches) return;
      observer.disconnect();
      cancelAnimationFrame(frame);
      setAnimated({ value, shown: value });
    };
    preference.addEventListener('change', onPreference);
    observer.observe(element);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); preference.removeEventListener('change', onPreference); };
  }, [value]);
  return <span ref={ref}><span aria-hidden>{shown.toLocaleString('es-ES')}{suffix}</span><span className="sr-only">{value.toLocaleString('es-ES')}{suffix}</span></span>;
}

export interface PorraMatch {
  id: string;
  teamName: string;
  rival: string;
  home: boolean;
  date: string | null;
}

const storageKey = 'retuerto-porra';
const changeEvent = 'retuerto-porra-change';
const subscribe = (callback: () => void) => {
  window.addEventListener(changeEvent, callback);
  window.addEventListener('storage', callback);
  return () => { window.removeEventListener(changeEvent, callback); window.removeEventListener('storage', callback); };
};
const readRaw = () => { try { return localStorage.getItem(storageKey) ?? '{}'; } catch { return '{}'; } };
function parse(raw: string): Record<string, FormResult> {
  try { const value = JSON.parse(raw); return value && typeof value === 'object' ? value : {}; } catch { return {}; }
}
function save(next: Record<string, FormResult>) {
  try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { return; }
  window.dispatchEvent(new Event(changeEvent));
}

const options: [FormResult, string][] = [['W', 'Ganamos'], ['D', 'Empate'], ['L', 'Perdemos']];

/**
 * Porra «¿Quién gana?»: cada uno apuesta por el resultado de los próximos
 * partidos y suma 3 puntos por acierto cuando la federación publica el marcador.
 * Se guarda solo en este dispositivo.
 */
export function Porra({ upcoming, results }: { upcoming: PorraMatch[]; results: Record<string, { result: FormResult; label: string }> }) {
  const picks = parse(useSyncExternalStore(subscribe, readRaw, () => '{}'));
  const settled = Object.entries(picks).filter(([id]) => results[id]);
  const hits = settled.filter(([id, pick]) => results[id].result === pick).length;
  const lastSettled = settled.slice(-4).reverse();
  if (!upcoming.length && !settled.length) return null;
  return <div className="porra panel">
    <div className="porra-head">
      <div><h3>¿Quién gana?</h3><p>Acierta el resultado y suma 3 puntos por partido.</p></div>
      <div className="porra-score" aria-label={`Tienes ${hits * 3} puntos`}><b>{hits * 3}</b><small>puntos</small></div>
    </div>
    {upcoming.length > 0 && <ul className="porra-list">{upcoming.map(match => <li key={match.id}>
      <span className="porra-match"><strong>{match.teamName}</strong><small>{match.home ? 'contra' : 'en casa de'} {match.rival}</small></span>
      <span className="porra-options" role="group" aria-label={`Tu pronóstico para ${match.teamName}`}>
        {options.map(([value, label]) => <button key={value} type="button" aria-pressed={picks[match.id] === value} className={`pick-${value}`}
          onClick={() => save({ ...picks, [match.id]: value })}>{label}</button>)}
      </span>
    </li>)}</ul>}
    {lastSettled.length > 0 && <div className="porra-results">
      <p>Tus últimos pronósticos · {hits} de {settled.length} acertados {hits > 0 && <PartyPopper size={15} aria-hidden className="inline-icon" />}</p>
      <ul>{lastSettled.map(([id, pick]) => <li key={id} className={results[id].result === pick ? 'hit' : 'miss'}>
        {results[id].result === pick ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
        <span>{results[id].label}: dijiste «{options.find(([value]) => value === pick)?.[1]}»</span>
      </li>)}</ul>
    </div>}
    <p className="note">Tus pronósticos se guardan solo en este dispositivo.</p>
  </div>;
}
