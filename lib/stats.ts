import type { FormResult, Match } from './models';

export interface TeamStats {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  cleanSheets: number;
  points: number;
  home: { played: number; won: number; drawn: number; lost: number };
  away: { played: number; won: number; drawn: number; lost: number };
  form: FormResult[];
  biggestWin?: Match;
  streak?: { result: FormResult; count: number };
}

export const resultFor = (match: Match): FormResult | null => {
  if (!match.score) return null;
  const own = match.clubSide === 'home' ? match.score.home : match.score.away;
  const rival = match.clubSide === 'home' ? match.score.away : match.score.home;
  return own > rival ? 'W' : own < rival ? 'L' : 'D';
};

export const goalsOf = (match: Match) => {
  if (!match.score) return { own: 0, rival: 0 };
  return match.clubSide === 'home'
    ? { own: match.score.home, rival: match.score.away }
    : { own: match.score.away, rival: match.score.home };
};

/** Estadísticas de un conjunto de partidos desde el punto de vista del Retuerto. */
export function teamStats(matches: Match[]): TeamStats {
  const finished = matches.filter(match => match.status === 'finished' && match.score)
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
  const empty = () => ({ played: 0, won: 0, drawn: 0, lost: 0 });
  const stats: TeamStats = { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, cleanSheets: 0, points: 0, home: empty(), away: empty(), form: [] };
  let bestMargin = 0;
  for (const match of finished) {
    const result = resultFor(match)!;
    const { own, rival } = goalsOf(match);
    const split = stats[match.clubSide];
    stats.played += 1; split.played += 1;
    if (result === 'W') { stats.won += 1; split.won += 1; stats.points += 3; }
    else if (result === 'D') { stats.drawn += 1; split.drawn += 1; stats.points += 1; }
    else { stats.lost += 1; split.lost += 1; }
    stats.goalsFor += own;
    stats.goalsAgainst += rival;
    if (rival === 0) stats.cleanSheets += 1;
    if (own - rival > bestMargin) { bestMargin = own - rival; stats.biggestWin = match; }
  }
  const results = finished.map(match => resultFor(match)!);
  stats.form = results.slice(-5);
  if (results.length) {
    const last = results[results.length - 1];
    let count = 0;
    for (let index = results.length - 1; index >= 0 && results[index] === last; index--) count++;
    stats.streak = { result: last, count };
  }
  return stats;
}

export const formLabel: Record<FormResult, string> = { W: 'Victoria', D: 'Empate', L: 'Derrota' };
export const formShort: Record<FormResult, string> = { W: 'V', D: 'E', L: 'D' };

export const average = (value: number, total: number) => total ? (value / total).toLocaleString('es-ES', { maximumFractionDigits: 2 }) : '–';
export const percent = (value: number, total: number) => total ? `${Math.round((value / total) * 100)} %` : '–';
