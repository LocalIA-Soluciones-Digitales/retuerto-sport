// Cálculos de ocupación de la agenda (puros, en hora de Madrid).
import { aMinutos, diaIso, enMadrid } from '@/lib/gestion/calendario';
import type { Agenda, Cita } from './tipos';

export interface Ocupacion {
  /** Minutos de atención (horario menos bloqueos). */
  disponible: number;
  /** Minutos con cita. */
  ocupado: number;
  citas: number;
  pendientes: number;
}

const solape = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));

/** Tramo [ini, fin) en minutos del día `dia` de un intervalo ISO (0 si no cae ese día). */
function tramo(dia: string, inicio: string, fin: string): [number, number] | null {
  const i = enMadrid(inicio);
  const f = enMadrid(fin);
  if (i.dia > dia || f.dia < dia) return null;
  const a = i.dia < dia ? 0 : i.min;
  const b = f.dia > dia ? 24 * 60 : f.min;
  return b > a ? [a, b] : null;
}

/** Ocupación de un día para los fisios indicados. */
export function ocupacionDia(dia: string, datos: Agenda, fisios: Set<string>): Ocupacion {
  let disponible = 0;
  for (const h of datos.horario) {
    if (h.dia_semana !== diaIso(dia) || !fisios.has(h.staff_id)) continue;
    const [h0, h1] = [aMinutos(h.desde), aMinutos(h.hasta)];
    let libre = h1 - h0;
    for (const b of datos.bloqueos) {
      if (b.staff_id !== h.staff_id) continue;
      const t = tramo(dia, b.inicio, b.fin);
      if (t) libre -= solape(h0, h1, t[0], t[1]);
    }
    disponible += Math.max(0, libre);
  }
  let ocupado = 0, citas = 0, pendientes = 0;
  for (const c of datos.citas) {
    if (!fisios.has(c.staff_id)) continue;
    const t = tramo(dia, c.inicio, c.fin);
    if (!t || enMadrid(c.inicio).dia !== dia) continue;
    ocupado += t[1] - t[0];
    citas++;
    if (c.estado === 'pendiente') pendientes++;
  }
  return { disponible, ocupado, citas, pendientes };
}

export const sumar = (xs: Ocupacion[]): Ocupacion => xs.reduce((a, x) => ({
  disponible: a.disponible + x.disponible, ocupado: a.ocupado + x.ocupado, citas: a.citas + x.citas, pendientes: a.pendientes + x.pendientes,
}), { disponible: 0, ocupado: 0, citas: 0, pendientes: 0 });

/** 0–1, o null si ese día no hay horario. */
export const porcentaje = (o: Ocupacion) => o.disponible > 0 ? Math.min(1, o.ocupado / o.disponible) : null;

/** «3 h 30 min», «45 min». */
export function horas(min: number) {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
}

/** Citas de cada día (por día de inicio), ordenadas por hora. */
export function citasPorDia(citas: Cita[]) {
  const m = new Map<string, Cita[]>();
  for (const c of [...citas].sort((a, b) => a.inicio.localeCompare(b.inicio))) {
    const d = enMadrid(c.inicio).dia;
    m.set(d, [...(m.get(d) ?? []), c]);
  }
  return m;
}
