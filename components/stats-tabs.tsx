'use client';

import { useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import styles from './stats-tabs.module.css';

/** Vistas de Estadísticas. La primera es la de por defecto (sin ?vista en la dirección). */
const VISTAS = [
  { id: 'equipos', label: 'Equipos', text: 'Cómo va la temporada de cada equipo y qué pronóstico tiene.' },
  { id: 'jugadores', label: 'Jugadores', text: 'Rankings del club y la ficha de cada jugador.' },
  { id: 'comparar', label: 'Comparar', text: 'Pon a varios jugadores frente a frente.' },
] as const;
type Vista = typeof VISTAS[number]['id'];

const noop = () => () => {};
const isVista = (value: string | null): value is Vista => VISTAS.some(vista => vista.id === value);

/**
 * Cabecera y pestañas de /estadisticas: equipos, listado de jugadores y comparador en una sola página.
 * La pestaña va en la dirección (?vista=jugadores) para que /jugadores y /comparar redirijan aquí.
 * Como en url-state.tsx, se lee con useSyncExternalStore para no envolver la página en <Suspense>.
 */
export function StatsTabs({ title, facts, panels }: { title: string; facts: { label: string; value: string }[]; panels: Record<Vista, ReactNode> }) {
  const fromUrl = useSyncExternalStore(noop, () => new URLSearchParams(window.location.search).get('vista'), () => null);
  const [chosen, setChosen] = useState<Vista | null>(null);
  const active: Vista = chosen ?? (isVista(fromUrl) ? fromUrl : 'equipos');

  function choose(vista: Vista) {
    setChosen(vista);
    const url = new URL(window.location.href);
    if (vista === 'equipos') url.searchParams.delete('vista'); else url.searchParams.set('vista', vista);
    if (vista !== 'comparar') url.searchParams.delete('j');
    window.history.replaceState(null, '', url);
  }

  /** Flechas, Inicio y Fin cambian de pestaña, como en cualquier grupo de pestañas. */
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = VISTAS.findIndex(vista => vista.id === active);
    const target = { ArrowRight: (index + 1) % VISTAS.length, ArrowLeft: (index + VISTAS.length - 1) % VISTAS.length, Home: 0, End: VISTAS.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    choose(VISTAS[target].id);
    event.currentTarget.querySelectorAll('button')[target]?.focus();
  }

  return <>
    <div className={`page-intro ${styles.hero}`}>
      <div className={styles.copy}><h1>{title}</h1><p>{VISTAS.find(vista => vista.id === active)!.text}</p></div>
      <dl className={styles.facts}>{facts.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className={styles.tabs} role="tablist" aria-label="Qué estadísticas ver" onKeyDown={onKeyDown}>
        {VISTAS.map(({ id, label }) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls={`vista-${id}`}
          aria-selected={active === id} tabIndex={active === id ? 0 : -1} onClick={() => choose(id)}>{label}</button>)}
      </div>
    </div>
    {VISTAS.map(({ id }) => <div key={id} className={styles.panel} role="tabpanel" id={`vista-${id}`} aria-labelledby={`tab-${id}`} hidden={active !== id}>
      {panels[id]}
    </div>)}
  </>;
}
