'use client';

import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { hasStarted } from '../lib/schedule';
import type { Match } from '../lib/models';

const MINUTE = 60_000;
const subscribe = (callback: () => void) => {
  const id = setInterval(callback, 15_000);
  // Al volver a la app instalada, el reloj se pone al día sin esperar.
  document.addEventListener('visibilitychange', callback);
  return () => { clearInterval(id); document.removeEventListener('visibilitychange', callback); };
};
const snapshot = () => Math.floor(Date.now() / MINUTE) * MINUTE;

/**
 * La hora actual, al minuto. Las páginas se guardan en caché: al hidratar se usa `initial` (la hora con la que
 * se pintó en el servidor, para que coincida) y enseguida la del dispositivo.
 */
export const useNow = (initial: number) => useSyncExternalStore(subscribe, snapshot, () => initial);

/** Enseña `children` hasta la hora de inicio del partido y, desde entonces, `after` (el siguiente). */
export function UntilKickoff({ match, after, children }: { match: Pick<Match, 'date' | 'timeTbd'>; after: ReactNode; children: ReactNode }) {
  return hasStarted(match, useNow(0)) ? after : children;
}
