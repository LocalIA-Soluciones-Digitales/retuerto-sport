// Color, nombre y edad de cada categoría en el panel: los mismos colores que en la web pública.
import { categoryColor } from '../insights';

export interface CategoriaPanel { id: string; nombre: string; edad: string; color: string }

export const CATEGORIAS: CategoriaPanel[] = [
  { id: 'senior', nombre: 'Sénior', edad: 'Absoluta', color: categoryColor.senior },
  { id: 'femenino', nombre: 'Femenino', edad: '', color: '#be185d' },
  { id: 'juvenil', nombre: 'Juvenil', edad: 'Sub-19', color: categoryColor.juvenil },
  { id: 'cadete', nombre: 'Cadete', edad: 'Sub-16', color: categoryColor.cadete },
  { id: 'infantil', nombre: 'Infantil', edad: 'Sub-14', color: categoryColor.infantil },
  { id: 'alevin', nombre: 'Alevín', edad: 'Sub-12', color: categoryColor.alevin },
  { id: 'benjamin', nombre: 'Benjamín', edad: 'Sub-10', color: categoryColor.benjamin },
  { id: 'prebenjamin', nombre: 'Prebenjamín', edad: 'Sub-8', color: '#a16207' },
  { id: 'otro', nombre: 'Otros', edad: '', color: categoryColor.otros },
];

export const categoriaDe = (id: unknown): CategoriaPanel => CATEGORIAS.find(c => c.id === id) ?? CATEGORIAS[CATEGORIAS.length - 1]!;
/** Variable CSS con el color (la usan los estilos del panel como --cat). */
export const tinte = (color: string) => ({ '--cat': color }) as React.CSSProperties;

/** Equipo del panel, lo justo para agrupar y pintar. */
export interface EquipoPanel { id: string; nombre: string; slug: string; categoria: string; orden: number; activo: boolean }

/** De mayor a menor edad y, dentro de cada categoría, por el orden que pone el club. */
export const ordenarEquipos = <T extends Pick<EquipoPanel, 'categoria' | 'orden' | 'nombre'>>(lista: T[]): T[] => {
  const n = (e: T) => { const i = CATEGORIAS.findIndex(c => c.id === e.categoria); return i < 0 ? 99 : i; };
  return [...lista].sort((a, b) => n(a) - n(b) || Number(a.orden ?? 0) - Number(b.orden ?? 0) || a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
};
