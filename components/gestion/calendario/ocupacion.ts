// Cálculos de la ocupación semanal: reparto de los partidos y quién entrena. Puro (se prueba en tests/).
import type { PartidoCasa } from '@/lib/gestion/federacion';

const clave = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** La federación todavía no ha dicho en qué campo se juega. */
export const campoPorConfirmar = (campo: string) => !campo.trim() || /por confirmar/i.test(campo);

/** ¿El partido se juega en este espacio? «Ibarreta» ↔ «Campo de Ibarreta». */
export const esDelEspacio = (campo: string, espacio: string) => {
  if (campoPorConfirmar(campo)) return false;
  const palabras = clave(campo).split(/[^a-z0-9]+/).filter(p => p.length > 3);
  return palabras.length > 0 && palabras.some(p => clave(espacio).includes(p));
};

export interface Tramo { id: string; dia: string; desde: number; hasta: number }

/**
 * Carriles para lo que coincide en el tiempo: los partidos no son reservas, así que la base de datos no
 * impide que choquen con un entrenamiento. Devuelve posición y ancho (0–1) solo de los grupos con choque.
 */
export function carriles(tramos: Tramo[]): Map<string, { x: number; ancho: number }> {
  const res = new Map<string, { x: number; ancho: number }>();
  const orden = [...tramos].sort((a, b) => a.dia.localeCompare(b.dia) || a.desde - b.desde || a.hasta - b.hasta);
  let grupo: { t: Tramo; carril: number }[] = [], fin = -1, dia = '';
  const cerrar = () => {
    const n = Math.max(0, ...grupo.map(g => g.carril)) + 1;
    if (n > 1) for (const g of grupo) res.set(g.t.id, { x: g.carril / n, ancho: 1 / n });
    grupo = [];
  };
  for (const t of orden) {
    if (t.dia !== dia || t.desde >= fin) { cerrar(); dia = t.dia; fin = -1; }
    let carril = 0;
    while (grupo.some(g => g.carril === carril && g.t.hasta > t.desde)) carril++;
    grupo.push({ t, carril });
    fin = Math.max(fin, t.hasta);
  }
  cerrar();
  return res;
}

/** «Entrenamiento Cadete A» → «Cadete A»: el nombre del equipo es lo que hay que leer. */
export const tituloReserva = (titulo: string, equipo?: string) => {
  const limpio = titulo.replace(/^entrenamiento\s+(de\s+|del\s+)?/i, '').trim();
  return equipo && (!limpio || /^entrenamiento$/i.test(titulo.trim()) || clave(limpio) === clave(equipo)) ? equipo : limpio || titulo;
};

export const partidosDeSemana = (partidos: PartidoCasa[], dias: string[]) => partidos.filter(p => dias.includes(p.dia));
