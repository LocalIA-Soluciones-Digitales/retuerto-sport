'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';

/** Vistas de Estadísticas. La primera es la de por defecto (sin ?vista en la dirección). */
const VISTAS = [
  { id: 'equipos', label: 'Equipos' },
  { id: 'jugadores', label: 'Jugadores' },
  { id: 'comparar', label: 'Comparar' },
] as const;
type Vista = typeof VISTAS[number]['id'];

const noop = () => () => {};
const isVista = (value: string | null): value is Vista => VISTAS.some(vista => vista.id === value);

/**
 * Pestañas de /estadisticas: equipos, listado de jugadores y comparador en una sola página.
 * La pestaña va en la dirección (?vista=jugadores) para que /jugadores y /comparar redirijan aquí.
 * Como en url-state.tsx, se lee con useSyncExternalStore para no envolver la página en <Suspense>.
 */
export function StatsTabs({ panels }: { panels: Record<Vista, ReactNode> }) {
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

  return <>
    <div className="tabs" role="tablist" aria-label="Qué estadísticas ver">
      {VISTAS.map(({ id, label }) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls={`vista-${id}`}
        aria-selected={active === id} onClick={() => choose(id)}>{label}</button>)}
    </div>
    {VISTAS.map(({ id }) => <div key={id} role="tabpanel" id={`vista-${id}`} aria-labelledby={`tab-${id}`} hidden={active !== id}>
      {panels[id]}
    </div>)}
  </>;
}
