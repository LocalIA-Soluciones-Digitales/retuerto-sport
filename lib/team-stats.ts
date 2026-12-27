import { timeline, type TimelinePoint } from './insights';
import type { LeagueResult, Match, Standing } from './models';
import type { TeamStats } from './stats';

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
}

/**
 * Puesto del equipo tras cada jornada, recalculando la clasificación con todos los
 * resultados del grupo (3 puntos, diferencia y goles a favor para desempatar).
 */
function positionEvolution(results: LeagueResult[], clubNames: string[]): EvolutionPoint[] {
  const rounds = [...new Set(results.filter(result => result.score).map(result => result.round))].sort((a, b) => a - b);
  const table = new Map<string, { points: number; diff: number; goals: number }>();
  const row = (name: string) => table.get(name) ?? (table.set(name, { points: 0, diff: 0, goals: 0 }), table.get(name)!);
  for (const result of results) { row(norm(result.home)); row(norm(result.away)); }
  const own = new Set(clubNames.map(norm));
  const out: EvolutionPoint[] = [];
  for (const round of rounds) {
    for (const result of results.filter(item => item.round === round && item.score)) {
      const home = row(norm(result.home)), away = row(norm(result.away));
      const { home: h, away: a } = result.score!;
      home.goals += h; away.goals += a; home.diff += h - a; away.diff += a - h;
      if (h > a) home.points += 3; else if (h < a) away.points += 3; else { home.points += 1; away.points += 1; }
    }
    const order = [...table.entries()].sort(([, x], [, y]) => y.points - x.points || y.diff - x.diff || y.goals - x.goals);
    const index = order.findIndex(([name]) => own.has(name));
    if (index >= 0) out.push({ round, value: index + 1, label: `${index + 1}º` });
  }
  return out;
}

export function evolution(matches: Match[], results: LeagueResult[], table: Standing[]): Evolution {
  const line = timeline(matches);
  const clubNames = [...new Set(matches.map(match => match.clubSide === 'home' ? match.home : match.away))];
  const byPosition = results.length ? positionEvolution(results, clubNames) : [];
  if (byPosition.length >= 2) {
    const teams = new Set(results.flatMap(result => [norm(result.home), norm(result.away)])).size;
    return { kind: 'position', points: byPosition, max: Math.max(teams, table.length) };
  }
  const leader = table[0];
  return {
    kind: 'points',
    points: line.map(point => ({ round: point.match.round, value: point.points, label: String(point.points), result: point.result })),
    max: Math.max(3, line.length * 3),
    leaderPace: leader && leader.played ? leader.points / leader.played : undefined,
  };
}

/** Racha actual en palabras: «4 partidos sin perder», «3 victorias seguidas», «2 partidos sin ganar». */
export function currentRun(line: TimelinePoint[]) {
  if (!line.length) return null;
  const last = [...line].reverse();
  const count = (test: (point: TimelinePoint) => boolean) => { let n = 0; for (const point of last) { if (!test(point)) break; n++; } return n; };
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
