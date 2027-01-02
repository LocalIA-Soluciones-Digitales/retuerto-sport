import overrides from '../data/posiciones.json';

export type Position = 'portero' | 'defensa' | 'medio' | 'delantero';

export const positionGroups: { id: Position; label: string }[] = [
  { id: 'portero', label: 'Porteros' },
  { id: 'defensa', label: 'Defensas' },
  { id: 'medio', label: 'Centrocampistas' },
  { id: 'delantero', label: 'Delanteros' },
];

const valid = new Set<string>(['portero', 'defensa', 'medio', 'delantero']);
/** Puestos fijados a mano por el club (id de jugador → puesto). Mandan sobre el dorsal. */
const manual = new Map(Object.entries(overrides as Record<string, string>).filter(([, value]) => valid.has(value)) as [string, Position][]);

/**
 * Las actas de la federación no recogen la posición, así que, si el club no la ha
 * indicado en data/posiciones.json, se deduce del dorsal clásico (1-11, más 13 y 25
 * para porteros). Los dorsales altos quedan sin puesto.
 */
export function positionOf(playerId: string, number?: number): Position | undefined {
  const fixed = manual.get(playerId);
  if (fixed) return fixed;
  if (number === undefined) return undefined;
  if ([1, 13, 25].includes(number)) return 'portero';
  if (number >= 2 && number <= 5) return 'defensa';
  if ([6, 8, 10].includes(number)) return 'medio';
  if ([7, 9, 11].includes(number)) return 'delantero';
  return undefined;
}

export const isManualPosition = (playerId: string) => manual.has(playerId);

/** Cómo puede venir escrito el puesto en un acta (castellano, euskera y abreviaturas sin ambigüedad). */
const written: [RegExp, Position][] = [
  [/^(p|pt|ps|por|port|portero|portera|atezaina?)$/, 'portero'],
  [/^(def|dfc|ld|li|defensa|defentsa|atzelaria?|central|lateral( (derecho|izquierdo))?)$/, 'defensa'],
  [/^(med|mc|mcd|mco|medio|media|centrocampista|mediocentro|erdilaria?)$/, 'medio'],
  [/^(del|dc|ed|ei|delantero|delantera|extremo( (derecho|izquierdo))?|aurrelaria?)$/, 'delantero'],
];

/** Puesto escrito en el acta; undefined si no se reconoce («C», por ejemplo, es el capitán). */
export function parsePosition(text: string): Position | undefined {
  const value = text.normalize('NFD').replace(/[\u0300-\u036f.]/g, '').trim().toLowerCase();
  return written.find(([pattern]) => pattern.test(value))?.[1];
}

/** «GARCIA LOPEZ, IKER (DEF)» → nombre limpio y puesto. Los paréntesis que no son un puesto se respetan. */
export function splitPosition(text: string): { name: string; position?: Position } {
  const match = text.match(/^(.*\S)\s*\(([^()]+)\)$/);
  const position = match ? parsePosition(match[2]) : undefined;
  return match && position ? { name: match[1], position } : { name: text };
}

type Rosterable = { playerId: string; number?: number; goals: number; minutes: number; /** Puesto escrito en el acta: manda sobre todo lo demás. */ position?: Position };

/**
 * Reparte la plantilla por puestos. Los dorsales que no indican puesto (12, 14…) se
 * colocan a ojo para que el equipo quede equilibrado (≈40 % defensas y ≈25 % delanteros
 * entre los de campo): los que más marcan por minuto, delante; los que menos, atrás.
 */
export function assignPositions<T extends Rosterable>(players: T[]): Map<T, Position> {
  const result = new Map<T, Position>();
  const unknown: T[] = [];
  for (const player of players) {
    const position = player.position ?? positionOf(player.playerId, player.number);
    if (position) result.set(player, position); else unknown.push(player);
  }
  const count = (position: Position) => [...result.values()].filter(value => value === position).length;
  const field = players.length - count('portero');
  const needDefenders = Math.max(0, Math.round(field * 0.4) - count('defensa'));
  const needForwards = Math.max(0, Math.round(field * 0.25) - count('delantero'));
  const rate = (player: T) => player.goals / Math.max(player.minutes, 90);
  const ranked = [...unknown].sort((a, b) => rate(b) - rate(a) || b.goals - a.goals || (a.number ?? 99) - (b.number ?? 99));
  ranked.forEach((player, index) => {
    const fromEnd = ranked.length - 1 - index;
    result.set(player, index < needForwards ? 'delantero' : fromEnd < needDefenders && index >= needForwards ? 'defensa' : 'medio');
  });
  return result;
}

export function groupByPosition<T extends Rosterable>(players: T[]) {
  const positions = assignPositions(players);
  return positionGroups
    .map(group => ({ ...group, players: players.filter(player => positions.get(player) === group.id) }))
    .filter(group => group.players.length);
}

/** Orden de la plantilla: por dorsal y, a igualdad, por nombre. */
export const bySquadNumber = (a: { number?: number; name: string }, b: { number?: number; name: string }) =>
  (a.number ?? 99) - (b.number ?? 99) || a.name.localeCompare(b.name, 'es');

/** Puesto de cada jugador en cada equipo, el mismo que se ve en la plantilla. Clave: `equipo|jugador`. */
export function squadPositions<T extends Rosterable & { teamId: string; name: string }>(stats: T[]): Map<string, Position> {
  const teams = new Map<string, T[]>();
  for (const stat of stats) teams.set(stat.teamId, [...(teams.get(stat.teamId) ?? []), stat]);
  const result = new Map<string, Position>();
  for (const [teamId, squad] of teams)
    for (const [stat, position] of assignPositions(squad.sort(bySquadNumber))) result.set(`${teamId}|${stat.playerId}`, position);
  return result;
}
