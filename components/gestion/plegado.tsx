'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { ChevronDown, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import ls from './listas.module.css';
import ui from './ui.module.css';

const AVISO = 'retuerto-plegado';
// Si el navegador no deja guardar, se recuerda solo mientras la página está abierta.
const memoria = new Map<string, string>();

const leer = (clave: string) => {
  if (memoria.has(clave)) return memoria.get(clave)!;
  try { return localStorage.getItem(clave) ?? '[]'; } catch { return '[]'; }
};
const suscribir = (f: () => void) => {
  window.addEventListener(AVISO, f);
  window.addEventListener('storage', f);
  return () => { window.removeEventListener(AVISO, f); window.removeEventListener('storage', f); };
};

/** Grupos minimizados de una pantalla. Se recuerdan en este navegador. */
export function usePlegado(pantalla: string) {
  const clave = `retuerto-plegado-${pantalla}`;
  const texto = useSyncExternalStore(suscribir, () => leer(clave), () => '[]');
  const plegados = useMemo(() => {
    try { const v: unknown = JSON.parse(texto); return new Set(Array.isArray(v) ? v.map(String) : []); } catch { return new Set<string>(); }
  }, [texto]);
  const guardar = useCallback((ids: Iterable<string>) => {
    const v = JSON.stringify([...ids]);
    try { localStorage.setItem(clave, v); memoria.delete(clave); } catch { memoria.set(clave, v); }
    window.dispatchEvent(new Event(AVISO));
  }, [clave]);
  const alternar = (id: string) => { const s = new Set(plegados); if (!s.delete(id)) s.add(id); guardar(s); };
  return { plegados, alternar, guardar };
}

/** Flecha para minimizar o desplegar un grupo. */
export function Plegar({ abierto, nombre, controla, alternar }: { abierto: boolean; nombre: string; controla: string; alternar: () => void }) {
  return <button type="button" className={ls.plegar} aria-expanded={abierto} aria-controls={controla} aria-label={`${abierto ? 'Minimizar' : 'Desplegar'} ${nombre}`}
    title={abierto ? 'Minimizar' : 'Desplegar'} onClick={e => { e.stopPropagation(); alternar(); }}><ChevronDown size={20} aria-hidden /></button>;
}

/** Minimiza todas las categorías, o lo despliega todo si ya lo están. */
export function PlegarTodo({ categorias, plegados, guardar }: { categorias: string[]; plegados: Set<string>; guardar: (ids: Iterable<string>) => void }) {
  const todo = categorias.length > 0 && categorias.every(c => plegados.has(c));
  return <button type="button" className={ui.btnSec} onClick={() => guardar(todo ? [] : new Set([...plegados, ...categorias]))}>
    {todo ? <ChevronsUpDown size={16} aria-hidden /> : <ChevronsDownUp size={16} aria-hidden />}{todo ? 'Desplegar todo' : 'Minimizar todo'}</button>;
}
