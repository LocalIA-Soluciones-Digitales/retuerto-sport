import { playerUrl } from './players';
import { key } from './fvf/text';
import type { LeagueResult, Match, MatchLineup, PlayerStat } from './models';
import { assignPositions, isManualPosition, positionOf, type Position } from './positions';

type Goal = { minute: number | null; type: 'normal' | 'penalty' | 'own' };
type Card = { minute: number | null; color: 'yellow' | 'second-yellow' | 'red' };

/** Un jugador tal como se pinta en la ficha (del Retuerto, con nombre; del rival, solo dorsal). */
export interface Man {
  key: string;
  number?: number;
  /** Puesto escrito en el acta, si lo trae. */
  position?: Position;
  /** Goles y minutos de la temporada (solo Retuerto), para colocar a quien no tiene puesto. */
  season?: { goals: number; minutes: number };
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

type Starter = Pick<Man, 'key' | 'number' | 'position' | 'goals' | 'season'>;

/**
 * Coloca a los titulares en defensa, medio y delantera. Manda el puesto escrito en el acta;
 * si no, el indicado por el club; si no, el dorsal clásico (2-5, 6-8-10, 7-9-11). El resto
 * completa las líneas por descarte: los que más marcan, delante; los que menos, atrás.
 * `known` indica que todos los puestos son reales y, por tanto, que el dibujo también lo es.
 */
export function formation<T extends Starter>(starters: T[]) {
  if (!starters.length) return { keeper: undefined, lines: [] as T[][], shape: '', known: false };
  const fixed = (player: T) => player.position ?? (isManualPosition(player.key) ? positionOf(player.key) : undefined);
  const free = starters.filter(player => !fixed(player));
  const keeper = starters.find(player => fixed(player) === 'portero')
    ?? [1, 13, 25].map(number => free.find(player => player.number === number)).find(Boolean) ?? free[0] ?? starters[0];
  const field = starters.filter(player => player !== keeper).sort((a, b) => (a.number ?? 99) - (b.number ?? 99));
  const entries = field.map(player => {
    const position = fixed(player);
    const scored = player.season ?? { goals: player.goals.filter(goal => goal.type !== 'own').length, minutes: 90 };
    return {
      player, playerId: player.key, ...scored, position: position === 'portero' ? undefined : position,
      // Con el portero ya elegido, un 1, un 13 o un 25 de campo no dice nada del puesto.
      number: [1, 13, 25].includes(player.number ?? 0) ? undefined : player.number,
    };
  });
  const positions = assignPositions(entries);
  const lines = (['defensa', 'medio', 'delantero'] as const)
    .map(line => entries.filter(entry => positions.get(entry) === line).map(entry => entry.player)).filter(line => line.length);
  return { keeper, lines, shape: lines.map(line => line.length).join('-'), known: free.length === 0 };
}

/** Los dos equipos del acta: el Retuerto con nombres y el rival solo con dorsales. */
export function sidesOf(match: Match, lineup: MatchLineup, profileIds?: ReadonlySet<string>, stats: PlayerStat[] = []): { home: Side; away: Side } {
  const season = new Map(stats.filter(stat => stat.teamId === lineup.teamId).map(stat => [stat.playerId, { goals: stat.goals, minutes: stat.minutes }]));
  const club: Side = {
    name: match.clubSide === 'home' ? match.home : match.away, club: true,
    men: lineup.players.map(player => ({
      key: player.playerId, number: player.number, position: player.position, season: season.get(player.playerId), short: player.short, name: player.name, href: !profileIds || profileIds.has(player.playerId) ? playerUrl(player.playerId) : undefined,
      starter: player.starter, in: player.in, out: player.out, goals: player.goals, cards: player.cards,
    })),
  };
  const rival: Side = {
    name: match.clubSide === 'home' ? match.away : match.home, club: false,
    men: (lineup.rival?.players ?? []).map((player, index) => ({
      key: `r${player.number ?? `i${index}`}`, number: player.number, position: player.position, starter: player.starter,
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
