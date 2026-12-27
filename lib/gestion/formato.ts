// Formato de importes y fechas, siempre en hora de Madrid. Compartido con el navegador.

export const ZONA = 'Europe/Madrid';

const eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
export const euros = (centimos: number | string | null | undefined) => centimos == null || centimos === '' ? '—' : eur.format(Number(centimos) / 100);

const fmt = (opciones: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, ...opciones });
const fFecha = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
const fFechaCorta = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
const fHora = fmt({ hour: '2-digit', minute: '2-digit', hour12: false });
const fFechaHora = fmt({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

/** Las fechas sin hora (YYYY-MM-DD) se tratan como días, sin zona. */
const comoFecha = (v: string | Date) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T12:00:00Z`) : new Date(v);

export const fecha = (v: string | Date | null | undefined) => v ? fFecha.format(comoFecha(v)) : '—';
export const fechaCorta = (v: string | Date | null | undefined) => v ? fFechaCorta.format(comoFecha(v)) : '—';
export const hora = (v: string | Date | null | undefined) => v ? fHora.format(new Date(v)) : '—';
export const fechaHora = (v: string | Date | null | undefined) => v ? fFechaHora.format(new Date(v)) : '—';

/** Partes de una fecha en hora de Madrid. */
export function partesMadrid(d: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(d).map(x => [x.type, x.value]));
  return { y: +p.year!, m: +p.month!, d: +p.day!, h: +p.hour! % 24, min: +p.minute!, s: +p.second! };
}

/** 'YYYY-MM-DD' de hoy (o de una fecha) en Madrid. */
export function diaMadrid(d: Date = new Date()): string {
  const p = partesMadrid(d);
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}

/** Hora local de Madrid ('YYYY-MM-DDTHH:mm') → instante ISO (con cambio de hora). */
export function madridAIso(local: string): string {
  const [f, h = '00:00'] = local.split('T');
  const [y, m, d] = f!.split('-').map(Number);
  const [hh, mm] = h.split(':').map(Number);
  const objetivo = Date.UTC(y!, m! - 1, d!, hh!, mm!);
  let t = objetivo;
  for (let i = 0; i < 2; i++) {
    const p = partesMadrid(new Date(t));
    t += objetivo - Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
  }
  return new Date(t).toISOString();
}

/** Instante ISO → 'YYYY-MM-DDTHH:mm' en hora de Madrid (para <input type="datetime-local">). */
export function isoAMadrid(iso: string | null | undefined): string {
  if (!iso) return '';
  const p = partesMadrid(new Date(iso));
  const z = (n: number) => String(n).padStart(2, '0');
  return `${p.y}-${z(p.m)}-${z(p.d)}T${z(p.h)}:${z(p.min)}`;
}

/** Suma días a un 'YYYY-MM-DD'. */
export function sumarDias(dia: string, n: number): string {
  const t = new Date(`${dia}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** Lunes de la semana de un 'YYYY-MM-DD'. */
export function lunesDe(dia: string): string {
  const dow = new Date(`${dia}T12:00:00Z`).getUTCDay();
  return sumarDias(dia, -((dow + 6) % 7));
}

export const temporadaDe = (dia: string) => {
  const [y, m] = dia.split('-').map(Number);
  return m! >= 7 ? `${y}-${y! + 1}` : `${y! - 1}-${y}`;
};
