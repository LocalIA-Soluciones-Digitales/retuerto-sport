import type { SyncInfo } from './models';

/** Horas a partir de las que la web avisa de que los datos no se están actualizando. */
const NOTICE_HOURS = 36;

/** Devuelve las horas sin actualizar si conviene avisar al visitante; si no, null. */
export function staleHours(sync: SyncInfo, now = Date.now()): number | null {
  if (sync.source !== 'fvf') return null;
  const hours = (now - Date.parse(sync.updatedAt)) / 3_600_000;
  return hours > NOTICE_HOURS ? Math.floor(hours) : null;
}
