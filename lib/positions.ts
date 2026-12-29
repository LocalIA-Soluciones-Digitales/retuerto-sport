import overrides from '../data/posiciones.json';

export type Position = 'portero' | 'defensa' | 'medio' | 'delantero';

export const positionGroups: { id: Position | 'otros'; label: string }[] = [
  { id: 'portero', label: 'Porteros' },
  { id: 'defensa', label: 'Defensas' },
  { id: 'medio', label: 'Centrocampistas' },
  { id: 'delantero', label: 'Delanteros' },
  { id: 'otros', label: 'Resto de la plantilla' },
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

export function groupByPosition<T extends { playerId: string; number?: number }>(players: T[]) {
  return positionGroups
    .map(group => ({ ...group, players: players.filter(player => (positionOf(player.playerId, player.number) ?? 'otros') === group.id) }))
    .filter(group => group.players.length);
}
