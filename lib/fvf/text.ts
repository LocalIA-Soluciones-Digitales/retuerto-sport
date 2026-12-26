/** Utilidades de texto y fechas para el HTML de la plataforma NFG de la federación. */

/** Las páginas de la federación se sirven en ISO-8859-15. */
export function decodeLatin(bytes: ArrayBuffer | Uint8Array): string {
  return new TextDecoder('iso-8859-15').decode(bytes);
}

/** Colapsa espacios (incluidos &nbsp;) y recorta. */
export function clean(text: string | undefined | null): string {
  return (text ?? '').replace(/[\s\u00a0]+/g, ' ').trim();
}

/** Clave de comparación: sin tildes, mayúsculas, sin comillas ni puntuación. */
export function key(text: string): string {
  return clean(text)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/["'`´.,]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(text: string): string {
  return key(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** «LAS HERAS ESPANTOSO, JON» → «Jon Las Heras Espantoso». */
export function personName(raw: string): string {
  const value = clean(raw);
  const [surnames, given] = value.includes(',') ? value.split(',', 2).map(clean) : [value, ''];
  return titleCase([given, surnames].filter(Boolean).join(' '));
}

const particles = new Set(['de', 'del', 'y', 'da', 'dos', 'van', 'von']);
const articles = new Set(['la', 'las', 'los']);
export function titleCase(text: string): string {
  const words = clean(text).toLowerCase().split(' ');
  return words.map((word, index) => {
    // «de la Cruz» en minúscula, pero «Las Heras» en mayúscula.
    const lower = index > 0 && (particles.has(word) || (articles.has(word) && particles.has(words[index - 1])));
    return lower ? word : word.replace(/(^|[-'"(])(\p{L})/gu, (_, sep: string, letter: string) => sep + letter.toUpperCase());
  }).join(' ');
}

/** «RETUERTO "B"» → «Retuerto "B"»; respeta siglas cortas como C.D. o S.D. */
export function teamTitle(text: string): string {
  return clean(text).split(' ').map((word, index) => {
    if (index > 0 && particles.has(word.toLowerCase())) return word.toLowerCase();
    if (/^(?:[A-Z]\.){1,4}[A-Z]?\.?$/.test(word) || /^"[A-Z0-9]+"$/.test(word) || /^[A-Z]{1,2}$/.test(word)) return word;
    return titleCase(word);
  }).join(' ');
}

export function toInt(text: string | undefined | null, fallback = 0): number {
  const value = parseInt(clean(text).replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(value) ? value : fallback;
}

/** Desfase de Europe/Madrid (en minutos) para una fecha y hora locales. */
function madridOffsetMinutes(year: number, month: number, day: number, hour: number, minute: number): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Madrid', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date(guess));
  const get = (type: string) => Number(parts.find(part => part.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  return Math.round((asUtc - guess) / 60000);
}

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Convierte «13-12-2026» y «19:30» a ISO 8601 en Europe/Madrid.
 * Sin hora devuelve el mediodía del día y marca timeTbd.
 */
export function madridIso(date: string, time?: string | null): { iso: string; timeTbd: boolean } | null {
  const d = clean(date).match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (!d) return null;
  const [day, month, year] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const t = clean(time).match(/(\d{1,2}):(\d{2})/);
  const [hour, minute] = t ? [Number(t[1]), Number(t[2])] : [12, 0];
  const offset = madridOffsetMinutes(year, month, day, hour, minute);
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  return {
    iso: `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`,
    timeTbd: !t,
  };
}

/** Fecha en formato de la federación (dd-mm-aaaa) para un Date, en Europe/Madrid. */
export function fvfDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(date);
  const get = (type: string) => parts.find(part => part.type === type)?.value ?? '';
  return `${get('day')}-${get('month')}-${get('year')}`;
}
