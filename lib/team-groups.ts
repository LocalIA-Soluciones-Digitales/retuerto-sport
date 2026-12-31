import { categoryColor } from './insights';
import type { ClubData } from './models';

/** Equipos agrupados por categoría para el menú de equipos y el filtro de Partidos. */
export interface TeamGroup {
  id: string; category: string; color: string; age: string; born: string;
  teams: { id: string; name: string; sub: string; position?: number; points?: number }[];
}

/** Edad de cada categoría (fútbol federado): límite de edad y años de nacimiento respecto al inicio de la temporada. */
const AGES: Partial<Record<string, { label: string; from?: number; to?: number }>> = {
  senior: { label: 'Absoluta' },
  juvenil: { label: 'Sub-19', from: 18, to: 16 },
  cadete: { label: 'Sub-16', from: 15, to: 14 },
  infantil: { label: 'Sub-14', from: 13, to: 12 },
  alevin: { label: 'Sub-12', from: 11, to: 10 },
  benjamin: { label: 'Sub-10', from: 9, to: 8 },
};

/** Equipos por categoría (del primer equipo a los benjamines) con su competición y su puesto, para el menú. */
export function teamGroups(data: ClubData): TeamGroup[] {
  const startYear = Number(data.seasons[0]?.name.slice(0, 4)) || new Date().getFullYear();
  return [...data.categories].sort((a, b) => a.order - b.order).map(category => {
    const age = AGES[category.id];
    return {
      id: category.id,
      category: category.name,
      color: categoryColor[category.id],
      age: age?.label ?? '',
      born: age?.from ? `Nacidos ${startYear - age.from}–${startYear - age.to!}` : 'Mayores de 18',
      teams: data.teams.filter(team => team.categoryId === category.id).map(team => {
        const competition = data.competitions.find(item => item.id === team.competitionId);
        const row = data.tables.find(table => table.competitionId === team.competitionId)?.rows.find(item => item.teamId === team.id);
        return { id: team.id, name: team.name, sub: competition ? [competition.name, competition.groupName].filter(Boolean).join(' · ') : '', position: row?.position, points: row?.points };
      }),
    };
  }).filter(group => group.teams.length);
}
