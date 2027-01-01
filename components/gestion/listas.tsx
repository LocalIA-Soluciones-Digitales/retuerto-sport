'use client';

import { Search } from 'lucide-react';
import ls from './listas.module.css';
import ui from './ui.module.css';

/** Texto sin tildes ni mayúsculas, para buscar. */
export const normal = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export const conColor = (color: string) => ({ '--c': color }) as React.CSSProperties;

export function Buscador({ valor, cambiar, placeholder, etiqueta }: { valor: string; cambiar: (v: string) => void; placeholder: string; etiqueta: string }) {
  return <label className={ui.search}>
    <Search size={16} aria-hidden />
    <input className={ui.input} type="search" placeholder={placeholder} aria-label={etiqueta} value={valor} onChange={e => cambiar(e.target.value)} />
  </label>;
}

/** Selector de una opción entre pocas, con su recuento. */
export function Segmento<T extends string>({ etiqueta, valor, cambiar, opciones }: {
  etiqueta: string; valor: T; cambiar: (v: T) => void; opciones: readonly { valor: T; texto: string; n?: number; tono?: 'critico' | 'bien' }[];
}) {
  return <div className={ls.segmento} role="group" aria-label={etiqueta}>
    {opciones.map(o => <button key={o.valor} type="button" aria-pressed={valor === o.valor} data-tono={o.tono} onClick={() => cambiar(o.valor)}>
      {o.texto}{o.n !== undefined && <small>{o.n}</small>}
    </button>)}
  </div>;
}

export function Desplegable({ etiqueta, valor, cambiar, todos, opciones }: {
  etiqueta: string; valor: string; cambiar: (v: string) => void; todos?: string; opciones: readonly (readonly [string, string])[];
}) {
  return <select className={`${ui.select} ${ls.select}`} aria-label={etiqueta} value={valor} data-on={(todos !== undefined && valor !== '') || undefined} onChange={e => cambiar(e.target.value)}>
    {todos !== undefined && <option value="">{todos}</option>}
    {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
  </select>;
}
