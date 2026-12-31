import { getClubData } from '../club';
import { categoryColor } from '../insights';

/** Equipos para el selector de avisos, por categoría. */
export async function equiposParaAvisos() {
  const { teams, categories } = await getClubData();
  const orden = (id: string) => categories.find(c => c.id === id)?.order ?? 99;
  return [...teams].sort((a, b) => orden(a.categoryId) - orden(b.categoryId))
    .map(t => ({ id: t.id, name: t.name, categoria: categories.find(c => c.id === t.categoryId)?.name ?? 'Otros', color: categoryColor[t.categoryId] }));
}
