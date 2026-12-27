import type { LineupPlayer, Match, MatchLineup } from './models';

/** Líneas orientativas según los jugadores de campo (el acta no indica posiciones). */
const presets: Record<number, number[]> = {
  10: [4, 4, 2], 9: [4, 3, 2], 8: [3, 3, 2], 7: [3, 3, 1], 6: [2, 3, 1], 5: [2, 2, 1], 4: [2, 1, 1], 3: [1, 1, 1], 2: [1, 1], 1: [1],
};

/**
 * Coloca el once en el campo: el portero (dorsal 1 o 13, o el primero del acta) y el resto
 * por dorsal en líneas de defensa a ataque. Es una disposición aproximada, no la táctica real.
 */
export function formation(starters: LineupPlayer[]) {
  if (!starters.length) return { keeper: undefined, lines: [] as LineupPlayer[][], shape: '' };
  const keeper = starters.find(player => player.number === 1) ?? starters.find(player => player.number === 13) ?? starters[0];
  const field = starters.filter(player => player !== keeper).sort((a, b) => (a.number ?? 99) - (b.number ?? 99));
  const sizes = presets[field.length] ?? [Math.ceil(field.length / 3), Math.ceil(field.length / 3), field.length - 2 * Math.ceil(field.length / 3)].filter(Boolean);
  const lines: LineupPlayer[][] = [];
  let start = 0;
  for (const size of sizes) { lines.push(field.slice(start, start + size)); start += size; }
  return { keeper, lines, shape: sizes.join('-') };
}

export type TimelineEvent =
  | { kind: 'goal'; minute: number | null; player: LineupPlayer; type: 'normal' | 'penalty' | 'own' }
  | { kind: 'card'; minute: number | null; player: LineupPlayer; color: 'yellow' | 'second-yellow' | 'red' }
  | { kind: 'sub'; minute: number | null; player: LineupPlayer; out: LineupPlayer };

/** Cronología del Retuerto ordenada por minuto (los eventos sin minuto, al final). */
export function timelineOf(lineup: MatchLineup): TimelineEvent[] {
  const byId = new Map(lineup.players.map(player => [player.playerId, player]));
  const events: TimelineEvent[] = [];
  for (const player of lineup.players) {
    for (const goal of player.goals) events.push({ kind: 'goal', minute: goal.minute, player, type: goal.type });
    for (const card of player.cards) events.push({ kind: 'card', minute: card.minute, player, color: card.color });
  }
  for (const sub of lineup.subs) {
    const player = byId.get(sub.inId);
    const out = byId.get(sub.outId);
    if (player && out) events.push({ kind: 'sub', minute: sub.minute, player, out });
  }
  const order = { goal: 0, card: 1, sub: 2 };
  return events.sort((a, b) => (a.minute ?? 999) - (b.minute ?? 999) || order[a.kind] - order[b.kind]);
}

/** Cifras del partido a partir del acta y del marcador. */
export function matchNumbers(match: Match, lineup: MatchLineup) {
  const goals = lineup.players.flatMap(player => player.goals.filter(goal => goal.type !== 'own').map(goal => ({ ...goal, player })));
  const cards = lineup.players.flatMap(player => player.cards);
  const used = lineup.players.filter(player => player.starter || player.in !== undefined);
  const scored = match.score ? (match.clubSide === 'home' ? match.score.home : match.score.away) : goals.length;
  return {
    scored,
    penalties: goals.filter(goal => goal.type === 'penalty').length,
    benchGoals: goals.filter(goal => !goal.player.starter).length,
    scorers: new Set(goals.map(goal => goal.player.playerId)).size,
    /** Goles del marcador que el acta no atribuye a ningún jugador (p. ej. en propia puerta del rival). */
    unassigned: Math.max(0, scored - goals.length),
    ownGoals: lineup.players.reduce((sum, player) => sum + player.goals.filter(goal => goal.type === 'own').length, 0),
    yellow: cards.filter(card => card.color === 'yellow').length,
    red: cards.filter(card => card.color !== 'yellow').length,
    subs: lineup.subs.length,
    called: lineup.players.length,
    used: used.length,
    starters: lineup.players.filter(player => player.starter).length,
  };
}

/** true si el acta trae cambios, goles o tarjetas (en fútbol base muchas solo traen la convocatoria). */
export const isDetailed = (lineup: MatchLineup) => lineup.subs.length > 0 || lineup.players.some(player => player.goals.length || player.cards.length);

/** El partido con su acta, buscando por id del partido o por código de acta. */
export function lineupFor(match: Match, lineups: MatchLineup[] = []) {
  return lineups.find(lineup => lineup.teamId === match.teamId && (lineup.matchId === match.externalId || lineup.matchId === match.id));
}

export const matchUrl = (match: Pick<Match, 'id'>) => `/partidos/${encodeURIComponent(match.id)}`;
