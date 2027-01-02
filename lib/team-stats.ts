import { timeline, type TimelinePoint } from './insights';
import type { LeagueResult, Match, PlayerStat, Scorer, Standing, Team } from './models';
import type { TeamStats } from './stats';
import { scorerProfileId, type LinkedScorer } from './players';
import { teamTitle } from './fvf/text';

const norm = (name: string) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/["'.]/g, '').replace(/\s+/g, ' ').trim();

export interface EvolutionPoint { round: number; value: number; label: string; result?: TimelinePoint['result'] }
export interface Evolution {
  /** «position»: puesto calculado con todas las jornadas del grupo; «points»: puntos acumulados. */
  kind: 'position' | 'points';
  points: EvolutionPoint[];
  /** Total de equipos (para el eje de puestos) o máximo de puntos posible (para el de puntos). */
  max: number;
  /** Ritmo del líder: puntos por jornada que lleva el primero (solo en la curva de puntos). */
  leaderPace?: number;
  /** Histórico reconstruido con los resultados que cuadran con la tabla oficial actual. */
  reconciled?: boolean;
}

/**
 * Si TODOS los totales coinciden con la clasificación oficial, sabemos qué
 * resultados cuentan actualmente. Esto permite reconstruir grupos con descansos,
 * aplazados o equipos cuyos partidos han sido anulados y ya figuran con 0 PJ.
 * No modifica los datos de origen y no supone que las jornadas estuvieran completas.
 */
function reconciledResults(results: LeagueResult[], official: Standing[]) {
  const names = new Set(official.map(row => norm(row.club)));
  const active = official.filter(row => row.played > 0);
  if (names.size !== official.length || active.length < 2) return null;
  const totals = new Map(active.map(row => [norm(row.club), { played: 0, won: 0, drawn: 0, lost: 0, for: 0, against: 0, points: 0 }]));
  const valid: LeagueResult[] = [];
  for (const result of results) {
    if (result.status !== 'finished' || !result.score) continue;
    const h = norm(result.home), a = norm(result.away);
    if (!names.has(h) || !names.has(a) || h === a || !Number.isInteger(result.round) || result.round < 1) return null;
    const home = totals.get(h), away = totals.get(a);
    // Un equipo con cero partidos oficiales no tiene resultados válidos.
    if (!home || !away) continue;
    const add = (row: typeof home, gf: number, ga: number) => {
      row.played++; row.for += gf; row.against += ga;
      if (gf > ga) { row.won++; row.points += 3; }
      else if (gf === ga) { row.drawn++; row.points++; }
      else row.lost++;
    };
    add(home, result.score.home, result.score.away);
    add(away, result.score.away, result.score.home);
    valid.push(result);
  }
  const exact = active.every(row => {
    const total = totals.get(norm(row.club))!;
    return total.played === row.played && total.won === row.won && total.drawn === row.drawn &&
      total.lost === row.lost && total.for === row.for && total.against === row.against && total.points === row.points;
  });
  return exact ? { results: valid, table: active } : null;
}

/**
 * Puesto del equipo tras cada jornada, recalculando la clasificación con todos los
 * resultados del grupo (3 puntos, diferencia y goles a favor para desempatar).
 */
function positionEvolution(results: LeagueResult[], clubNames: string[], official: Standing[], reconciled = false): EvolutionPoint[] {
  if (!official.length) return [];
  const table = new Map(official.map(row => [norm(row.club), { points: 0, diff: 0, goals: 0 }]));
  if (table.size !== official.length) return [];
  const own = new Set(clubNames.map(norm));
  if ([...table.keys()].filter(name => own.has(name)).length !== 1) return [];
  const out: EvolutionPoint[] = [];
  const rounds = [...new Set(results.map(result => result.round))].sort((a, b) => a - b);
  for (const [index, round] of rounds.entries()) {
    // Sin reconciliación, solo se admite el histórico continuo de jornadas completas.
    // Con reconciliación se puede trabajar con los resultados válidos de cada jornada.
    if (!reconciled && round !== index + 1) break;
    const fixtures = results.filter(result => result.round === round);
    const names = fixtures.flatMap(result => [norm(result.home), norm(result.away)]);
    if ((!reconciled && fixtures.length !== Math.floor(table.size / 2)) ||
        new Set(names).size !== names.length || names.some(name => !table.has(name)) ||
        fixtures.some(result => result.status !== 'finished' || !result.score)) break;
    for (const result of fixtures) {
      const home = table.get(norm(result.home))!, away = table.get(norm(result.away))!;
      const { home: h, away: a } = result.score!;
      home.goals += h; away.goals += a; home.diff += h - a; away.diff += a - h;
      if (h > a) home.points += 3; else if (h < a) away.points += 3; else { home.points++; away.points++; }
    }
    const order = [...table.entries()].sort(([, x], [, y]) => y.points - x.points || y.diff - x.diff || y.goals - x.goals);
    const indexOwn = order.findIndex(([name]) => own.has(name));
    out.push({ round, value: indexOwn + 1, label: `${indexOwn + 1}º` });
  }
  return out;
}

export function evolution(matches: Match[], results: LeagueResult[], table: Standing[]): Evolution {
  const line = timeline(matches);
  const clubNames = [...new Set(matches.map(match => match.clubSide === 'home' ? match.home : match.away))];
  const verified = reconciledResults(results, table);
  const hasExcluded = table.some(row => row.played === 0 && results.some(result => result.status === 'finished' && result.score && [norm(result.home), norm(result.away)].includes(norm(row.club))));
  const latestPlayedRound = Math.max(0, ...line.map(point => point.match.round));
  const byPosition = verified ? positionEvolution(verified.results.filter(result => result.round <= latestPlayedRound), clubNames, verified.table, true) : hasExcluded ? [] : positionEvolution(results, clubNames, table);
  if (byPosition.length >= 2 && (byPosition.at(-1)?.round ?? 0) >= latestPlayedRound - 3) {
    return { kind: 'position', points: byPosition, max: table.length, reconciled: Boolean(verified) };
  }
  const leader = table[0];
  const playedRounds = [...new Set(line.map(point => point.match.round))].sort((a, b) => a - b);
  let total = 0;
  const points = playedRounds.map(round => {
    const played = line.filter(point => point.match.round === round);
    total += played.reduce((sum, point) => sum + (point.result === 'W' ? 3 : point.result === 'D' ? 1 : 0), 0);
    return { round, value: total, label: String(total) };
  });
  return { kind: 'points', points, max: Math.max(3, line.length * 3),
    leaderPace: leader && leader.played ? leader.points / leader.played : undefined };
}

export interface PointsBlock { start: number; end: number; played: number; points: number; possible: number; complete: boolean }

/** Jornadas reales: los aplazados y descansos no cuentan como derrotas ni puntos posibles. */
export function pointsBlocks(line: TimelinePoint[]): PointsBlock[] {
  const blocks = new Map<number, TimelinePoint[]>();
  for (const point of line) {
    const round = point.match.round;
    if (!Number.isInteger(round) || round < 1) continue;
    const start = Math.floor((round - 1) / 5) * 5 + 1;
    blocks.set(start, [...(blocks.get(start) ?? []), point]);
  }
  return [...blocks.entries()].sort(([a], [b]) => a - b).map(([start, list]) => ({
    start, end: start + 4, played: list.length,
    points: list.reduce((sum, point) => sum + (point.result === 'W' ? 3 : point.result === 'D' ? 1 : 0), 0),
    possible: 3 * list.length, complete: list.length === 5 && new Set(list.map(p => p.match.round)).size === 5,
  }));
}

/** Racha actual en palabras: «4 partidos sin perder», «3 victorias seguidas», «2 partidos sin ganar». */
export function currentRun(line: Pick<TimelinePoint, 'result'>[]) {
  if (!line.length) return null;
  const last = [...line].reverse();
  const count = (test: (point: Pick<TimelinePoint, 'result'>) => boolean) => { let n = 0; for (const point of last) { if (!test(point)) break; n++; } return n; };
  const wins = count(point => point.result === 'W');
  const unbeaten = count(point => point.result !== 'L');
  const winless = count(point => point.result !== 'W');
  const losses = count(point => point.result === 'L');
  if (wins >= 2) return { value: wins, text: wins === 1 ? 'victoria' : 'victorias seguidas', tone: 'good' as const };
  if (unbeaten >= 2) return { value: unbeaten, text: 'partidos sin perder', tone: 'good' as const };
  if (losses >= 2) return { value: losses, text: 'derrotas seguidas', tone: 'bad' as const };
  if (winless >= 2) return { value: winless, text: 'partidos sin ganar', tone: 'bad' as const };
  const result = last[0]!.result;
  return { value: 1, text: result === 'W' ? 'victoria en el último partido' : result === 'D' ? 'empate en el último partido' : 'derrota en el último partido', tone: result === 'L' ? 'bad' as const : 'good' as const };
}

/** La racha más larga de la temporada que cumple una condición. */
export function longestRun(line: TimelinePoint[], test: (point: TimelinePoint) => boolean) {
  let best = 0, run = 0;
  for (const point of line) { run = test(point) ? run + 1 : 0; best = Math.max(best, run); }
  return best;
}

export interface SideSummary { won: number; drawn: number; lost: number; goalsFor: number; goalsAgainst: number; points: number; played: number }
export function sideSummary(line: TimelinePoint[], side: 'home' | 'away'): SideSummary {
  const list = line.filter(point => point.match.clubSide === side);
  const won = list.filter(point => point.result === 'W').length;
  const drawn = list.filter(point => point.result === 'D').length;
  return {
    won, drawn, lost: list.length - won - drawn, played: list.length,
    goalsFor: list.reduce((sum, point) => sum + point.own, 0),
    goalsAgainst: list.reduce((sum, point) => sum + point.rival, 0),
    points: won * 3 + drawn,
  };
}

/** Récords de la temporada a partir de los partidos jugados. */
export function records(line: TimelinePoint[], stats: TeamStats) {
  const worst = [...line].filter(point => point.result === 'L').sort((a, b) => (b.rival - b.own) - (a.rival - a.own) || b.rival - a.rival)[0];
  const wildest = [...line].sort((a, b) => (b.own + b.rival) - (a.own + a.rival))[0];
  const scored = line.filter(point => point.own > 0).length;
  return {
    worst,
    wildest,
    scoredIn: scored,
    cleanSheets: stats.cleanSheets,
    longestWin: longestRun(line, point => point.result === 'W'),
    longestUnbeaten: longestRun(line, point => point.result !== 'L'),
  };
}

/** La tabla pública de goleadores no está disponible en todos los grupos.
 * Como respaldo usamos exclusivamente los datos individuales del mismo equipo
 * ya publicados y calculados desde las actas (goals excluye los goles en propia).
 * No mezclamos ambas fuentes, para no duplicar ni atribuir goles sin identificar. */
export function teamScorers(team: Team, scorers: Scorer[], players: PlayerStat[]) {
  if (!team.playerStats) return { rows: [] as LinkedScorer[], source: 'none' as const };
  const official = scorers.filter(scorer => scorer.competitionId === team.competitionId &&
    scorer.teamId === team.id && scorer.goals > 0).map(scorer => ({ ...scorer, playerId: scorerProfileId(scorer, players) }));
  const local = players.filter(player => player.teamId === team.id && player.goals > 0).map(player => ({
    competitionId: team.competitionId, teamId: team.id, name: player.name, playerId: player.playerId,
    club: teamTitle(team.fvfName), played: player.starts + player.subIn, goals: player.goals,
    penalties: player.penaltyGoals,
  }));
  const rows = [...(official.length ? official : local)].sort((a, b) => b.goals - a.goals || (official.length ? 0 : a.name.localeCompare(b.name, 'es')));
  return { rows, source: official.length ? 'federation' as const : local.length ? 'sheets' as const : 'none' as const };
}
