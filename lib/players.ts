import { squadPositions, type Position } from './positions';
import type { ClubData, Match, PlayerAppearance, PlayerStat, Scorer, Team } from './models';

/** Un jugador del club con sus estadísticas en cada equipo en el que ha jugado. */
export interface ClubPlayer {
  id: string;
  name: string;
  number?: number;
  /** Equipo principal: en el que más minutos ha jugado. */
  team: Team;
  teams: Team[];
  stats: PlayerStat[];
  total: PlayerTotals;
}

export interface PlayerTotals {
  called: number;
  starts: number;
  subIn: number;
  played: number;
  minutes: number;
  goals: number;
  penaltyGoals: number;
  yellow: number;
  red: number;
}

export function totals(stats: PlayerStat[]): PlayerTotals {
  const sum = (pick: (stat: PlayerStat) => number) => stats.reduce((acc, stat) => acc + pick(stat), 0);
  return {
    called: sum(s => s.called), starts: sum(s => s.starts), subIn: sum(s => s.subIn), played: sum(s => s.starts + s.subIn),
    minutes: sum(s => s.minutes), goals: sum(s => s.goals), penaltyGoals: sum(s => s.penaltyGoals), yellow: sum(s => s.yellow), red: sum(s => s.red),
  };
}

export function clubPlayers(data: Pick<ClubData, 'players' | 'teams'>): ClubPlayer[] {
  const byId = new Map<string, PlayerStat[]>();
  for (const stat of data.players) byId.set(stat.playerId, [...(byId.get(stat.playerId) ?? []), stat]);
  const players: ClubPlayer[] = [];
  for (const [id, stats] of byId) {
    const sorted = [...stats].sort((a, b) => b.minutes - a.minutes || b.called - a.called);
    const teams = sorted.map(stat => data.teams.find(team => team.id === stat.teamId)).filter((team): team is Team => Boolean(team));
    if (!teams.length) continue;
    players.push({ id, name: sorted[0].name, number: sorted[0].number, team: teams[0], teams, stats: sorted, total: totals(sorted) });
  }
  return players.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export const playerUrl = (id: string) => `/jugadores/${encodeURIComponent(id)}`;

/** La tabla oficial de goleadores no incluye el identificador de jugador.
 * Solo enlazamos si hay una coincidencia inequívoca dentro del mismo equipo. */
export type LinkedScorer = Scorer & { playerId?: string };
const nameKey = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function scorerProfileId(scorer: Scorer, players: PlayerStat[]): string | undefined {
  if (!scorer.teamId) return undefined;
  const ids = new Set(players.filter(player => player.teamId === scorer.teamId &&
    nameKey(player.name) === nameKey(scorer.name) && player.playerId).map(player => player.playerId));
  return ids.size === 1 ? [...ids][0] : undefined;
}

/** Métricas derivadas para comparar jugadores. */
export function derived(total: PlayerTotals) {
  return {
    goalsPer90: total.minutes ? (total.goals * 90) / total.minutes : 0,
    minutesPerGoal: total.goals ? Math.round(total.minutes / total.goals) : null,
    minutesPerMatch: total.played ? Math.round(total.minutes / total.played) : 0,
    startRate: total.called ? total.starts / total.called : 0,
  };
}

/** Goles por tramos de 15 minutos a partir de los minutos de las actas. */
export function goalBuckets(appearances: PlayerAppearance[], matchMinutes = 90) {
  const size = 15;
  const buckets = Array.from({ length: Math.ceil(matchMinutes / size) }, (_, index) => ({
    label: `${index * size}-${Math.min((index + 1) * size, matchMinutes)}'`, goals: 0,
  }));
  for (const appearance of appearances) {
    for (const minute of appearance.goalMinutes) {
      const index = Math.min(buckets.length - 1, Math.floor(Math.max(0, minute - 1) / size));
      buckets[index].goals += 1;
    }
  }
  return buckets;
}

/** Partidos de un jugador con el contexto del partido. */
export function appearanceRows(stats: PlayerStat[], matches: Match[], teams: Team[]) {
  const byExternal = new Map(matches.filter(match => match.externalId).map(match => [match.externalId!, match]));
  return stats.flatMap(stat => stat.appearances.map(appearance => ({
    appearance,
    match: byExternal.get(appearance.matchId),
    team: teams.find(team => team.id === stat.teamId),
  }))).sort((a, b) => (b.match?.date ?? '').localeCompare(a.match?.date ?? ''));
}

export const leaderboard = <T,>(items: T[], value: (item: T) => number, limit = 10) =>
  [...items].filter(item => value(item) > 0).sort((a, b) => value(b) - value(a)).slice(0, limit);

/** Fila plana y serializable para los componentes de cliente (buscador, rankings, comparador). */
export interface PlayerRow {
  id: string;
  name: string;
  number?: number;
  teamId: string;
  teamName: string;
  categoryId: string;
  /** Puesto orientativo en su equipo principal (ver lib/positions.ts). */
  position?: Position;
  metrics: Record<string, number>;
}

export function playerRows(players: ClubPlayer[]): PlayerRow[] {
  const positions = squadPositions(players.flatMap(player => player.stats));
  return players.map(player => {
    const extra = derived(player.total);
    return {
      id: player.id, name: player.name, number: player.number,
      teamId: player.team.id, teamName: player.team.name, categoryId: player.team.categoryId,
      position: positions.get(`${player.team.id}|${player.id}`),
      metrics: {
        ...player.total,
        cards: player.total.yellow + player.total.red,
        goalsPer90: Math.round(extra.goalsPer90 * 100) / 100,
        minutesPerMatch: extra.minutesPerMatch,
        startRate: Math.round(extra.startRate * 100) / 100,
      },
    };
  });
}
