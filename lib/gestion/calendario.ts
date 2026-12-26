// Utilidades puras de calendario (hora de Madrid). Compartidas con el navegador.
import { madridAIso, partesMadrid, sumarDias } from './formato';

const z = (n: number) => String(n).padStart(2, '0');

/** Día ('YYYY-MM-DD') y minuto del día en Madrid de un instante. */
export function enMadrid(iso: string): { dia: string; min: number } {
  const p = partesMadrid(new Date(iso));
  return { dia: `${p.y}-${z(p.m)}-${z(p.d)}`, min: p.h * 60 + p.min };
}

/** Día + minuto del día en Madrid → instante ISO. */
export const aIso = (dia: string, min: number) => madridAIso(`${dia}T${z(Math.floor(min / 60))}:${z(min % 60)}`);

/** 'HH:MM' a partir de minutos del día. */
export const hhmm = (min: number) => `${z(Math.floor(min / 60))}:${z(min % 60)}`;

/** 'HH:MM[:SS]' → minutos del día. */
export const aMinutos = (h: string) => {
  const [a, b] = h.split(':').map(Number);
  return (a ?? 0) * 60 + (b ?? 0);
};

export const ajustar = (min: number, paso = 15) => Math.round(min / paso) * paso;

/** Los 7 días (lunes a domingo) de la semana que empieza en `lunes`. */
export const diasSemana = (lunes: string) => Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));

/** Día ISO de la semana: 1 = lunes … 7 = domingo. */
export const diaIso = (dia: string) => ((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;

const fDia = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
const fMes = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const fLargo = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
export const etiquetaDia = (dia: string) => fDia.format(new Date(`${dia}T12:00:00Z`));
export const etiquetaLarga = (dia: string) => fLargo.format(new Date(`${dia}T12:00:00Z`));

/** «22 – 28 de diciembre de 2026» o «29 dic – 4 ene 2027». */
export function etiquetaRango(desde: string, hasta: string) {
  if (desde === hasta) return etiquetaLarga(desde);
  const [a, b] = [new Date(`${desde}T12:00:00Z`), new Date(`${hasta}T12:00:00Z`)];
  if (a.getUTCMonth() === b.getUTCMonth()) return `${a.getUTCDate()} – ${b.getUTCDate()} de ${fMes.format(b)}`;
  const corto = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return `${corto.format(a)} – ${corto.format(b)} ${b.getUTCFullYear()}`;
}

/** Minutos entre dos instantes. */
export const duracion = (inicio: string, fin: string) => Math.round((new Date(fin).getTime() - new Date(inicio).getTime()) / 60000);
