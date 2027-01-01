import Link from 'next/link';
import ui from '../ui.module.css';
import { CarrilPestanas } from './pestanas-nav';

/** Pestañas por ?tab= (enlaces normales: funcionan sin JavaScript y se pueden compartir). */
export function Pestanas({ base, actual, items, extra = '' }: { base: string; actual: string; items: readonly (readonly [string, string])[]; extra?: string }) {
  return <CarrilPestanas actual={actual}>
    {items.map(([clave, label]) => <Link key={clave} className={ui.tab} href={`${base}?tab=${clave}${extra}`}
      aria-current={actual === clave ? 'page' : undefined}>{label}</Link>)}
  </CarrilPestanas>;
}

/** Devuelve la pestaña pedida si existe; si no, la primera. */
export const pestana = <T extends string>(pedida: string | undefined, validas: readonly (readonly [T, string])[]): T =>
  (validas.find(([c]) => c === pedida)?.[0] ?? validas[0]![0]);
