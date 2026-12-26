import type { Category, CategoryId } from '../models';
import { clean, key, slugify } from './text';

export const categories: (Category & { singular: string; matchMinutes: number })[] = [
  { id: 'senior', name: 'Aficionados', singular: 'Aficionado', order: 0, matchMinutes: 90 },
  { id: 'juvenil', name: 'Juveniles', singular: 'Juvenil', order: 1, matchMinutes: 90 },
  { id: 'cadete', name: 'Cadetes', singular: 'Cadete', order: 2, matchMinutes: 80 },
  { id: 'infantil', name: 'Infantiles', singular: 'Infantil', order: 3, matchMinutes: 70 },
  { id: 'alevin', name: 'Alevines', singular: 'Alevín', order: 4, matchMinutes: 60 },
  { id: 'benjamin', name: 'Benjamines', singular: 'Benjamín', order: 5, matchMinutes: 50 },
  { id: 'otros', name: 'Otros equipos', singular: 'Equipo', order: 6, matchMinutes: 90 },
];

export const categoryById = (id: CategoryId) => categories.find(category => category.id === id) ?? categories[categories.length - 1];

/**
 * Prefijos con los que la federación etiqueta los equipos del club en el buscador
 * («1A - RETUERTO», «ALE A - SD RETUERTO SPORT 2016 A»…).
 */
const prefixRules: [RegExp, CategoryId][] = [
  [/^(HA|PA|[123]A|RF|[12]RF|HAS|RAS|1AS|SF)$/, 'senior'],
  [/^(HJ|HJT|PJ|[123]J|JS)$/, 'juvenil'],
  [/^(HC|PC|[123]C|CS|[12]CF)$/, 'cadete'],
  [/^(HI|ITB|INF.*|I[A-Z]?)$/, 'infantil'],
  [/^(AL.*)$/, 'alevin'],
  [/^(BEN.*)$/, 'benjamin'],
];

/** Respaldo por nombre de competición, cuando el prefijo no es concluyente. */
const competitionRules: [RegExp, CategoryId][] = [
  [/BENJAMIN/, 'benjamin'],
  [/ALEVIN/, 'alevin'],
  [/INFANTIL|TXIKI/, 'infantil'],
  [/CADETE|\b[HP123]C\b/, 'cadete'],
  [/JUVENIL|\b[HP123]J\b/, 'juvenil'],
  [/\b[HP123]A\b|AFICIONADO|REGIONAL|DIVISION DE HONOR/, 'senior'],
];

export function categorize(prefix: string, competition = ''): CategoryId {
  const p = key(prefix).replace(/\s+/g, ' ');
  for (const [pattern, id] of prefixRules) if (pattern.test(p)) return id;
  const c = key(competition);
  for (const [pattern, id] of competitionRules) if (pattern.test(c)) return id;
  return 'otros';
}

/** Nombre corto de la competición a partir del prefijo, para distinguir equipos con el mismo nombre. */
const prefixLabels: Record<string, string> = { HI: 'Honor', ITB: 'Txiki', HJT: 'Honor', HJ: 'Honor', HC: 'Honor', PJ: 'Preferente', PC: 'Preferente' };

export interface TeamNaming { name: string; slug: string }

/**
 * Nombre visible de un equipo. «RETUERTO» en aficionados es el primer equipo;
 * en el resto se usa la categoría y lo que distingue al equipo («Alevín 2016 A», «Cadete B»).
 */
export function nameTeams(
  teams: { teamCode: string; prefix: string; fvfName: string; categoryId: CategoryId }[],
  clubNames: string[],
  overrides: Record<string, { name?: string; slug?: string }> = {},
): Map<string, TeamNaming> {
  const clubKeys = clubNames.map(key).sort((a, b) => b.length - a.length);
  const base = teams.map(team => {
    let rest = key(team.fvfName);
    for (const clubKey of clubKeys) {
      if (rest.startsWith(clubKey)) { rest = rest.slice(clubKey.length).trim(); break; }
    }
    const suffix = rest;
    const category = categoryById(team.categoryId);
    const isFirstTeam = team.categoryId === 'senior' && !suffix;
    return { team, name: isFirstTeam ? 'Primer equipo' : clean(`${category.singular} ${suffix}`) };
  });
  const counts = new Map<string, number>();
  for (const { name } of base) counts.set(name, (counts.get(name) ?? 0) + 1);

  const result = new Map<string, TeamNaming>();
  const usedSlugs = new Set<string>();
  for (const { team, name } of base) {
    const override = overrides[team.teamCode] ?? {};
    let finalName = override.name ?? name;
    if (!override.name && (counts.get(name) ?? 0) > 1) {
      finalName = `${name} ${prefixLabels[key(team.prefix)] ?? team.prefix}`;
    }
    let slug = override.slug ?? slugify(finalName);
    if (usedSlugs.has(slug)) slug = `${slug}-${team.teamCode}`;
    usedSlugs.add(slug);
    result.set(team.teamCode, { name: finalName, slug });
  }
  return result;
}
