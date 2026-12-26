/** Utilidades de fechas de calendario (día AAAA-MM-DD en hora de Madrid), sin dependencias de cliente. */
const keyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Día (AAAA-MM-DD) de una fecha ISO en hora de Madrid. */
export const dayKey = (iso: string) => keyFormat.format(new Date(iso));
/** Fecha de calendario a mediodía UTC, para que no cambie de día al formatear. */
export const fromKey = (key: string) => new Date(`${key}T12:00:00Z`);
export const toKey = (date: Date) => date.toISOString().slice(0, 10);
export const addDays = (key: string, days: number) => { const date = fromKey(key); date.setUTCDate(date.getUTCDate() + days); return toKey(date); };
/** Lunes de la semana de un día. */
export const weekStart = (key: string) => addDays(key, -((fromKey(key).getUTCDay() + 6) % 7));
export const keyLabel = (key: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { ...options, timeZone: 'UTC' }).format(fromKey(key));

/** «Semana del 4 al 10 de enero» (o «del 28 de diciembre al 3 de enero»). */
export function weekLabel(start: string) {
  const end = addDays(start, 6);
  const sameMonth = start.slice(5, 7) === end.slice(5, 7);
  return `del ${keyLabel(start, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} al ${keyLabel(end, { day: 'numeric', month: 'long' })}`;
}
