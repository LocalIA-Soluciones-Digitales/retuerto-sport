import type { CategoryId, ClubData, FormResult, Match, Team } from './models';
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
  .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));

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

export interface Podium {
  key: string;
  title: string;
  unit: string;
  rows: { team: Team; value: number; label: string }[];
}

/** Partidos mínimos para entrar en rankings y curiosidades «por partido». */
export const MIN_PLAYED = 3;

const fmt = (value: number, digits = 1) => value.toLocaleString('es-ES', { maximumFractionDigits: digits });

/** Top 5 de equipos del club en varias métricas (al estilo de los «líderes» de las ligas). */
export function podiums(summaries: TeamSummary[]): Podium[] {
  const played = summaries.filter(item => item.stats.played > 0);
  /** Las métricas por partido solo cuentan con un mínimo de partidos, para que un único resultado no lo decida todo. */
  const regular = played.filter(item => item.stats.played >= MIN_PLAYED);
  const top = (value: (item: TeamSummary) => number, label: (item: TeamSummary) => string, ascending = false, pool = played) =>
    [...pool].sort((a, b) => ascending ? value(a) - value(b) : value(b) - value(a))
      .slice(0, 5).map(item => ({ team: item.team, value: value(item), label: label(item) }));
  return [
    { key: 'winRate', title: 'Más victorias', unit: '% de partidos', rows: top(item => item.winRate, item => `${Math.round(item.winRate * 100)} %`, false, regular) },
    { key: 'goals', title: 'Más goleadores', unit: 'goles a favor', rows: top(item => item.stats.goalsFor, item => String(item.stats.goalsFor)) },
    { key: 'defence', title: 'Mejor defensa', unit: 'goles encajados por partido', rows: top(item => item.againstPerMatch, item => fmt(item.againstPerMatch), true, regular) },
    { key: 'clean', title: 'Porterías a cero', unit: 'partidos sin encajar', rows: top(item => item.stats.cleanSheets, item => String(item.stats.cleanSheets)).filter(row => row.value > 0) },
  ].filter(podium => podium.rows.length > 0);
}

export interface Fact {
  title: string;
  value: string;
  detail: string;
  href?: string;
  icon: Badge['icon'];
}

/** «¿Sabías que…?»: curiosidades de la temporada calculadas con los resultados. */
export function funFacts(data: Pick<ClubData, 'teams' | 'matches'>): Fact[] {
  const summaries = teamSummaries(data).filter(item => item.stats.played > 0);
  if (!summaries.length) return [];
  const finished = finishedOf(data.matches);
  const teamOf = (match: Match) => data.teams.find(team => team.id === match.teamId);
  const facts: Fact[] = [];
  const totalGoals = finished.reduce((sum, match) => sum + goalsOf(match).own, 0);
  facts.push({ title: 'Goles de todo el club', value: String(totalGoals), detail: `entre los ${summaries.length} equipos que ya han jugado`, icon: 'target' });

  const scorer = summaries.filter(item => item.stats.played >= MIN_PLAYED).sort((a, b) => b.goalsPerMatch - a.goalsPerMatch)[0];
  if (scorer) facts.push({ title: 'El equipo más goleador', value: scorer.team.name, detail: `${fmt(scorer.goalsPerMatch)} goles por partido`, href: `/equipos/${scorer.team.id}`, icon: 'zap' });

  const biggest = finished.map(match => ({ match, ...goalsOf(match) })).sort((a, b) => (b.own - b.rival) - (a.own - a.rival) || b.own - a.own)[0];
  if (biggest && biggest.own > biggest.rival) {
    const team = teamOf(biggest.match);
    facts.push({ title: 'La mayor goleada', value: `${biggest.own}-${biggest.rival}`, detail: `${team?.name ?? ''} contra ${biggest.match.clubSide === 'home' ? biggest.match.away : biggest.match.home}`, href: team ? `/equipos/${team.id}` : undefined, icon: 'trophy' });
  }

  const goalFest = finished.map(match => ({ match, total: match.score!.home + match.score!.away })).sort((a, b) => b.total - a.total)[0];
  if (goalFest && goalFest.total >= 5) {
    const team = teamOf(goalFest.match);
    facts.push({ title: 'El partido con más goles', value: `${goalFest.total} goles`, detail: `${goalFest.match.home} ${goalFest.match.score!.home}-${goalFest.match.score!.away} ${goalFest.match.away}`, href: team ? `/equipos/${team.id}` : undefined, icon: 'flame' });
  }

  const streaks = summaries.filter(item => item.stats.streak?.result === 'W').sort((a, b) => b.stats.streak!.count - a.stats.streak!.count);
  if (streaks[0] && streaks[0].stats.streak!.count >= 2) facts.push({ title: 'En racha', value: streaks[0].team.name, detail: `lleva ${streaks[0].stats.streak!.count} victorias seguidas`, href: `/equipos/${streaks[0].team.id}`, icon: 'flame' });

  const wall = summaries.filter(item => item.stats.played >= MIN_PLAYED).sort((a, b) => a.againstPerMatch - b.againstPerMatch)[0];
  if (wall) facts.push({ title: 'La defensa más dura', value: wall.team.name, detail: `solo ${fmt(wall.againstPerMatch)} goles encajados por partido`, href: `/equipos/${wall.team.id}`, icon: 'shield' });

  const home = finished.filter(match => match.clubSide === 'home');
  const homeWins = home.filter(match => resultFor(match) === 'W').length;
  if (home.length >= 5) facts.push({ title: 'Jugando en casa', value: `${Math.round((homeWins / home.length) * 100)} %`, detail: `de victorias en ${home.length} partidos como local`, icon: 'house' });

  const all = teamStats(finished);
  if (all.played) facts.push({ title: 'Sin goles en contra', value: String(all.cleanSheets), detail: `partidos con la portería a cero de ${all.played} jugados`, icon: 'shield' });
  return facts;
}

/** Partidos del próximo fin de semana (o de los próximos 7 días si no hay). */
export function weekendMatches(matches: Match[], now = Date.now()) {
  const upcoming = matches
    .filter(match => match.status !== 'finished' && match.date && new Date(match.date).getTime() >= now - 3 * 3600_000)
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
  if (!upcoming.length) return [];
  const first = new Date(upcoming[0].date!).getTime();
  return upcoming.filter(match => new Date(match.date!).getTime() < first + 4 * 86_400_000);
}
