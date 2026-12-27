import type { Category, Team } from './models';

/**
 * Orden del club: siempre del equipo más mayor al más pequeño.
 * Primero la categoría (aficionados → benjamines); dentro de ella, el primer equipo
 * y el «Honor» delante, luego por año de nacimiento (el más antiguo, más mayor),
 * después la letra (A, B, C) y el «Txiki» al final.
 */
function rankInCategory(name: string) {
  if (/primer equipo/i.test(name)) return -2;
  if (/honor/i.test(name)) return -1;
  if (/txiki/i.test(name)) return 10_000;
  const year = name.match(/\b(19|20)\d{2}\b/);
  return year ? Number(year[0]) : 5_000;
}

export function compareTeams(categories: Pick<Category, 'id' | 'order'>[]) {
  const order = new Map(categories.map(category => [category.id, category.order]));
  return (a: Pick<Team, 'name' | 'categoryId'>, b: Pick<Team, 'name' | 'categoryId'>) =>
    (order.get(a.categoryId) ?? 99) - (order.get(b.categoryId) ?? 99)
    || rankInCategory(a.name) - rankInCategory(b.name)
    || a.name.localeCompare(b.name, 'es', { numeric: true });
}
