import type { CategoryId, ClubData, FormResult, Match, Team } from './models';
import { byDate, isUpcoming } from './schedule';
import { goalsOf, resultFor, teamStats, type TeamStats } from './stats';

/**
 * Cálculos «visuales» a partir de los partidos: tira de la temporada, puntos
 * acumulados, logros, podios entre equipos y datos curiosos. Todo sale de los
 * marcadores publicados por la federación, así que funciona aunque todavía no
 * haya clasificaciones ni actas sincronizadas.
 */

/** Color de cada categoría, para reconocerla de un vistazo (agenda, cromos, mapa de calor). */
export const categoryColor: Record<CategoryId, string> = {
  senior: '#bb1037',
  juvenil: '#1f6feb',
  cadete: '#7c3aed',
  infantil: '#0f9d58',
  alevin: '#e8710a',
  benjamin: '#0891b2',
  otros: '#64748b',
};

export const finishedOf = (matches: Match[]) => matches
  .filter(match => match.status === 'finished' && match.score)
  .sort(byDate);

export interface TimelinePoint {
  match: Match;
  result: FormResult;
  own: number;
  rival: number;
  rivalName: string;
  points: number;
}

/** Partido a partido con los puntos acumulados. */
export function timeline(matches: Match[]): TimelinePoint[] {
  let points = 0;
  return finishedOf(matches).map(match => {
    const result = resultFor(match)!;
    const { own, rival } = goalsOf(match);
    points += result === 'W' ? 3 : result === 'D' ? 1 : 0;
    return { match, result, own, rival, rivalName: match.clubSide === 'home' ? match.away : match.home, points };
  });
}

export interface Badge {
  id: string;
  title: string;
  detail: string;
  icon: 'flame' | 'shield' | 'house' | 'zap' | 'trophy' | 'star' | 'target' | 'mountain';
  tone: 'gold' | 'red' | 'blue' | 'green' | 'violet';
}

/** Logros de un equipo: medallas que se ganan con lo que pasa en el campo. */
export function badges(matches: Match[], stats: TeamStats = teamStats(matches)): Badge[] {
  const line = timeline(matches);
  const list: Badge[] = [];
  const longest = (test: (point: TimelinePoint) => boolean) => {
    let best = 0, run = 0;
    for (const point of line) { run = test(point) ? run + 1 : 0; best = Math.max(best, run); }
    return best;
  };
  const wins = longest(point => point.result === 'W');
  const unbeaten = longest(point => point.result !== 'L');
  const bigWin = line.reduce((max, point) => Math.max(max, point.own - point.rival), 0);
  const mostGoals = line.reduce((max, point) => Math.max(max, point.own), 0);

  if (stats.won > 0) list.push({ id: 'first-win', title: 'Primera victoria', detail: `${stats.won} ${stats.won === 1 ? 'victoria' : 'victorias'} esta temporada`, icon: 'star', tone: 'gold' });
  if (wins >= 3) list.push({ id: 'streak', title: 'Racha de fuego', detail: `${wins} victorias seguidas`, icon: 'flame', tone: 'red' });
  if (unbeaten >= 5) list.push({ id: 'unbeaten', title: 'Imbatibles', detail: `${unbeaten} partidos sin perder`, icon: 'mountain', tone: 'violet' });
  if (stats.cleanSheets >= 3) list.push({ id: 'wall', title: 'El muro', detail: `${stats.cleanSheets} porterías a cero`, icon: 'shield', tone: 'blue' });
  if (stats.home.played >= 3 && stats.home.lost === 0) list.push({ id: 'fortress', title: 'Fortín en casa', detail: `Invictos en ${stats.home.played} partidos en casa`, icon: 'house', tone: 'green' });
  if (bigWin >= 4) list.push({ id: 'thrashing', title: 'Goleada', detail: `Victoria por ${bigWin} goles de diferencia`, icon: 'zap', tone: 'gold' });
  if (mostGoals >= 6) list.push({ id: 'festival', title: 'Festival de goles', detail: `${mostGoals} goles en un partido`, icon: 'target', tone: 'red' });
  if (stats.played >= 5 && stats.goalsFor / stats.played >= 3) list.push({ id: 'machine', title: 'Máquina de goles', detail: `${(stats.goalsFor / stats.played).toLocaleString('es-ES', { maximumFractionDigits: 1 })} goles por partido`, icon: 'trophy', tone: 'violet' });
  return list;
}

export interface TeamSummary {
  team: Team;
  stats: TeamStats;
  winRate: number;
  goalsPerMatch: number;
  againstPerMatch: number;
}

export function teamSummaries(data: Pick<ClubData, 'teams' | 'matches'>): TeamSummary[] {
  return data.teams.map(team => {
    const stats = teamStats(data.matches.filter(match => match.teamId === team.id));
    return {
      team, stats,
      winRate: stats.played ? stats.won / stats.played : 0,
      goalsPerMatch: stats.played ? stats.goalsFor / stats.played : 0,
      againstPerMatch: stats.played ? stats.goalsAgainst / stats.played : 0,
    };
  });
}

/** Partidos del próximo fin de semana (o de los próximos 7 días si no hay). */
export function weekendMatches(matches: Match[], now = Date.now()) {
  const upcoming = matches.filter(match => isUpcoming(match, now)).sort(byDate);
  if (!upcoming.length) return [];
  const first = new Date(upcoming[0].date!).getTime();
  return upcoming.filter(match => new Date(match.date!).getTime() < first + 4 * 86_400_000);
}
