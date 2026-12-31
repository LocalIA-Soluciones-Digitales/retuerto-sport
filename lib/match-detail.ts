import { playerUrl } from './players';
import { key } from './fvf/text';
import type { LeagueResult, Match, MatchLineup } from './models';

type Goal = { minute: number | null; type: 'normal' | 'penalty' | 'own' };
type Card = { minute: number | null; color: 'yellow' | 'second-yellow' | 'red' };

/** Un jugador tal como se pinta en la ficha (del Retuerto, con nombre; del rival, solo dorsal). */
export interface Man {
  key: string;
  number?: number;
  /** Nombre corto (solo jugadores del Retuerto). */
  short?: string;
  name?: string;
  href?: string;
  starter: boolean;
  in?: number | null;
  out?: number | null;
  goals: Goal[];
  cards: Card[];
}

export interface Side {
  name: string;
  club: boolean;
  men: Man[];
}

/** Líneas orientativas según los jugadores de campo (el acta no indica posiciones). */
const presets: Record<number, number[]> = {
  10: [4, 4, 2], 9: [4, 3, 2], 8: [3, 3, 2], 7: [3, 3, 1], 6: [2, 3, 1], 5: [2, 2, 1], 4: [2, 1, 1], 3: [1, 1, 1], 2: [1, 1], 1: [1],
};

/**
 * Coloca a los titulares: el portero (dorsal 1 o 13, o el primero del acta) y el resto
 * por dorsal en líneas de defensa a ataque. Es una disposición aproximada, no la táctica real.
 */
export function formation<T extends { number?: number }>(starters: T[]) {
  if (!starters.length) return { keeper: undefined, lines: [] as T[][], shape: '' };
  const keeper = starters.find(player => player.number === 1) ?? starters.find(player => player.number === 13) ?? starters[0];
  const field = starters.filter(player => player !== keeper).sort((a, b) => (a.number ?? 99) - (b.number ?? 99));
  const third = Math.ceil(field.length / 3);
  const sizes = presets[field.length] ?? [third, third, field.length - 2 * third].filter(Boolean);
  const lines: T[][] = [];
  let start = 0;
  for (const size of sizes) { lines.push(field.slice(start, start + size)); start += size; }
  return { keeper, lines, shape: sizes.join('-') };
}

/** Los dos equipos del acta: el Retuerto con nombres y el rival solo con dorsales. */
export function sidesOf(match: Match, lineup: MatchLineup, profileIds?: ReadonlySet<string>): { home: Side; away: Side } {
  const club: Side = {
    name: match.clubSide === 'home' ? match.home : match.away, club: true,
    men: lineup.players.map(player => ({
      key: player.playerId, number: player.number, short: player.short, name: player.name, href: !profileIds || profileIds.has(player.playerId) ? playerUrl(player.playerId) : undefined,
      starter: player.starter, in: player.in, out: player.out, goals: player.goals, cards: player.cards,
    })),
  };
  const rival: Side = {
    name: match.clubSide === 'home' ? match.away : match.home, club: false,
    men: (lineup.rival?.players ?? []).map((player, index) => ({
      key: `r${player.number ?? `i${index}`}`, number: player.number, starter: player.starter,
      in: player.in, out: player.out, goals: [
        ...player.goals,
        ...(player.number !== undefined && lineup.rival?.players.filter(p => p.number === player.number).length === 1
          ? lineup.rival.ownGoals.filter(goal => goal.number === player.number).map(goal => ({ minute: goal.minute, type: 'own' as const })) : []),
      ], cards: player.cards,
    })),
  };
  return match.clubSide === 'home' ? { home: club, away: rival } : { home: rival, away: club };
}

export interface TimelineEvent {
  side: 'home' | 'away';
  minute: number | null;
  kind: 'goal' | 'card' | 'sub';
  goal?: Goal['type'];
  card?: Card['color'];
  /** Quién: nombre del jugador del Retuerto o «Dorsal 9». */
  who: string;
  href?: string;
  /** En los cambios, quién sale. */
  outWho?: string;
  outHref?: string;
  /** Marcador tras el gol, si el acta cuadra con el resultado. */
  score?: [number, number];
}

const label = (man?: Man, number?: number) => man?.name ?? ((man?.number ?? number) !== undefined ? `Dorsal ${man?.number ?? number}` : 'Jugador');

/** Cronología de los dos equipos, ordenada por minuto, con el marcador tras cada gol. */
export function timelineOf(match: Match, lineup: MatchLineup, profileIds?: ReadonlySet<string>): TimelineEvent[] {
  const { home, away } = sidesOf(match, lineup, profileIds);
  const events: TimelineEvent[] = [];
  const other = (side: 'home' | 'away') => side === 'home' ? 'away' : 'home';
  for (const [sideName, side] of [['home', home], ['away', away]] as const) {
    for (const man of side.men) {
      // Un gol en propia puerta sube al marcador del otro equipo.
      for (const goal of man.goals) events.push({ side: goal.type === 'own' ? other(sideName) : sideName, minute: goal.minute, kind: 'goal', goal: goal.type, who: goal.type === 'own' && !side.club ? `${label(man)} (${side.name})` : label(man), href: man.href });
      for (const card of man.cards) events.push({ side: sideName, minute: card.minute, kind: 'card', card: card.color, who: label(man), href: man.href });
    }
    if (side.club) {
      const byId = new Map(side.men.map(man => [man.key, man]));
      for (const sub of lineup.subs) {
        const inMan = byId.get(sub.inId);
        events.push({ side: sideName, minute: sub.minute, kind: 'sub', who: label(inMan), href: inMan?.href, outWho: label(byId.get(sub.outId)), outHref: byId.get(sub.outId)?.href });
      }
    } else if (lineup.rival) {
      for (const sub of lineup.rival.subs) events.push({ side: sideName, minute: sub.minute, kind: 'sub', who: label(undefined, sub.inNumber), outWho: label(undefined, sub.outNumber) });
      // Goles del rival en su propia puerta: para el Retuerto.
      for (const own of lineup.rival.ownGoals.filter(goal => goal.number === undefined || side.men.filter(man => man.number === goal.number).length !== 1)) events.push({ side: other(sideName), minute: own.minute, kind: 'goal', goal: 'own', who: `${label(undefined, own.number)} (${side.name})` });
    }
  }
  const order = { goal: 0, card: 1, sub: 2 };
  events.sort((a, b) => (a.minute ?? 999) - (b.minute ?? 999) || order[a.kind] - order[b.kind]);
  const goals = events.filter(event => event.kind === 'goal');
  const homeGoals = goals.filter(event => event.side === 'home').length;
  const awayGoals = goals.length - homeGoals;
  if (match.score && lineup.rival && homeGoals === match.score.home && awayGoals === match.score.away && goals.every(event => event.minute !== null)) {
    let h = 0, a = 0;
    for (const event of goals) { if (event.side === 'home') h++; else a++; event.score = [h, a]; }
  }
  return events;
}

/** Cifras de un equipo para la comparativa. */
export function sideNumbers(side: Side, scored: number | undefined, subs: number) {
  const cards = side.men.flatMap(man => man.cards);
  return {
    goals: scored ?? side.men.reduce((sum, man) => sum + man.goals.filter(goal => goal.type !== 'own').length, 0),
    yellow: cards.filter(card => card.color === 'yellow').length,
    red: cards.filter(card => card.color !== 'yellow').length,
    subs,
    used: side.men.filter(man => man.starter || man.in !== undefined).length,
    called: side.men.length,
  };
}

/** true si el acta trae cambios, goles o tarjetas (en fútbol base muchas solo traen la convocatoria). */
export const isDetailed = (lineup: MatchLineup) => lineup.subs.length > 0 || lineup.players.some(player => player.goals.length || player.cards.length)
  || Boolean(lineup.rival && (lineup.rival.subs.length || lineup.rival.ownGoals.length || lineup.rival.players.some(player => player.goals.length || player.cards.length)));

/** El partido con su acta, buscando por id del partido o por código de acta. */
export function lineupFor(match: Match, lineups: MatchLineup[] = []) {
  return lineups.find(lineup => lineup.teamId === match.teamId && (lineup.matchId === match.externalId || lineup.matchId === match.id));
}

export const matchUrl = (match: Pick<Match, 'id'>) => `/partidos/${encodeURIComponent(match.id)}`;

/** Enlaces solo a fichas reales del club; los ids sintéticos requieren una coincidencia inequívoca. */
export function leagueMatchLinks(results: LeagueResult[], matches: Match[]): Record<string, string> {
  const links: Record<string, string> = {};
  for (const result of results) {
    if (!result.teamId) continue;
    const candidates = matches.filter(match => match.teamId === result.teamId && match.competitionId === result.competitionId && match.round === result.round
      && key(match.home) === key(result.home) && key(match.away) === key(result.away));
    const exact = candidates.filter(match => match.id === result.id || match.externalId === result.id);
    const match = exact.length === 1 ? exact[0] : candidates.length === 1 ? candidates[0] : undefined;
    if (match) links[result.id] = matchUrl(match);
  }
  return links;
}
