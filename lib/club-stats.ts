import { categories } from './fvf/teams';
import { categoryColor } from './insights';
import { matchUrl } from './match-detail';
import type { CategoryId, ClubData, FormResult, MatchLineup } from './models';
import { isUpcoming } from './schedule';
import { standingZones, type StandingZone } from './standing-zones';
import { goalsOf, resultFor } from './stats';
import { evolution } from './team-stats';
import { activeRows, attackOf, calendarOf, check, defenceOf, fit, outcome, playedIn, remaining, simulate, type Check, type Played, type Projection } from './forecast';

/**
 * Datos del panel de /estadisticas. `clubStats` prepara en el servidor filas pequeñas y
 * serializables; el resto son cálculos puros que el panel repite en el navegador cada vez
 * que se cambia de categoría.
 */

export interface GoalEvent { minute: number; own: boolean }

export interface StatMatch {
  id: string;
  teamId: string;
  /** Fecha del partido (ISO). */
  date: string;
  home: boolean;
  rival: string;
  own: number;
  against: number;
  result: FormResult;
  href: string;
  /** Goles en orden, solo si el acta trae todos los minutos y cuadra con el marcador. */
  goals?: GoalEvent[];
}

export interface StatTeam {
  id: string;
  name: string;
  categoryId: CategoryId;
  color: string;
  /** Duración del partido en su categoría. */
  minutes: number;
  league?: { name: string; position: number; size: number; points: number; /** Puntos hasta el líder o, si es líder, ventaja sobre el segundo. */ gap: number };
  /** Fuerza respecto a la media de su grupo (1 = media). En defensa, menos es mejor. */
  strength?: { attack: number; defence: number };
  /** Puesto tras cada jornada. */
  path: { round: number; position: number }[];
  rounds: number;
  zones: Partial<Record<StandingZone, number[]>>;
  forecast?: Projection;
  next: NextMatch[];
}

export interface NextMatch {
  id: string; teamId: string; date: string; timeTbd: boolean; home: boolean; rival: string; href: string;
  /** Probabilidades vistas desde el Retuerto. */
  chance?: { W: number; D: number; L: number };
}

export interface ClubStats {
  season: string; teams: StatTeam[]; matches: StatMatch[]; categories: { id: string; name: string }[];
  /** Examen del pronóstico con los partidos ya jugados. */
  check: Check;
}

/** En fútbol 8 (alevín y benjamín) no se pronostica: ligas cortas y niños de 8 a 11 años. */
const FORECAST = new Set<CategoryId>(['senior', 'juvenil', 'cadete', 'infantil']);

/** Goles del partido según el acta; undefined si falta algún minuto o no suma el marcador. */
export function goalEvents(lineup: MatchLineup | undefined, own: number, against: number): GoalEvent[] | undefined {
  if (!lineup || own + against === 0) return undefined;
  const events: { minute: number | null; own: boolean }[] = [
    ...lineup.players.flatMap(player => player.goals.map(goal => ({ minute: goal.minute, own: goal.type !== 'own' }))),
    ...(lineup.rival?.players ?? []).flatMap(player => player.goals.filter(goal => goal.type !== 'own').map(goal => ({ minute: goal.minute, own: false }))),
    ...(lineup.rival?.ownGoals ?? []).map(goal => ({ minute: goal.minute, own: true })),
  ];
  const complete = events.filter((event): event is GoalEvent => event.minute !== null);
  if (complete.length !== events.length) return undefined;
  if (complete.filter(event => event.own).length !== own || complete.filter(event => !event.own).length !== against) return undefined;
  return complete.sort((a, b) => a.minute - b.minute);
}

export function clubStats(data: Pick<ClubData, 'teams' | 'matches' | 'tables' | 'categories' | 'seasons' | 'lineups' | 'competitions' | 'results'>): ClubStats {
  const lineups = new Map((data.lineups ?? []).map(lineup => [lineup.matchId, lineup]));
  const examined: Played[][] = [];
  const teams = data.teams.map((team): StatTeam => {
    const rows = data.tables.find(table => table.competitionId === team.competitionId)?.rows ?? [];
    const row = rows.find(item => item.teamId === team.id);
    const reference = row && rows.find(item => item.position === (row.position === 1 ? 2 : 1));
    const own = data.matches.filter(match => match.teamId === team.id);
    const club = own.length ? own[0].clubSide === 'home' ? own[0].home : own[0].away : '';
    const active = activeRows(rows), clubs = active.map(item => item.club);
    const results = data.results?.filter(result => result.competitionId === team.competitionId) ?? [];
    const played = playedIn(results, team.competitionId, clubs);
    const model = played.length >= clubs.length && clubs.includes(club) ? fit(played) : undefined;
    const predicts = Boolean(model) && FORECAST.has(team.categoryId);
    const left = predicts ? remaining(clubs, played, calendarOf(own)) : [];
    if (predicts) examined.push(played);
    const evo = evolution(own, results, rows);
    const zones = standingZones(team.competitionId, data.seasons[0]?.id);
    const competition = data.competitions.find(item => item.id === team.competitionId);
    const next = own.filter(match => isUpcoming(match) && match.date && clubs.includes(match.clubSide === 'home' ? match.away : match.home))
      .sort((a, b) => a.date!.localeCompare(b.date!)).slice(0, 3).map((match): NextMatch => {
        const p = predicts ? outcome(model!, match.home, match.away) : undefined, home = match.clubSide === 'home';
        return {
          id: match.id, teamId: team.id, date: match.date!, timeTbd: Boolean(match.timeTbd), home, rival: home ? match.away : match.home, href: matchUrl(match),
          ...(p ? { chance: { W: home ? p.home : p.away, D: p.draw, L: home ? p.away : p.home } } : {}),
        };
      });
    return {
      // El último punto es siempre el puesto oficial: los desempates de la federación no son solo por goles.
      path: evo.kind === 'position' ? evo.points.map((point, index, all) => ({ round: point.round, position: row && index === all.length - 1 ? row.position : point.value })) : [],
      rounds: Math.max(0, ...own.map(match => match.round)), next,
      zones: zones ? { promotion: zones.promotion, playoff: zones.playoff, relegation: zones.relegation } : {},
      ...(model ? { strength: { attack: attackOf(model, club), defence: defenceOf(model, club) } } : {}),
      ...(predicts && left.length ? { forecast: simulate(model!, active, left, club) } : {}),
      id: team.id, name: team.name, categoryId: team.categoryId, color: categoryColor[team.categoryId],
      minutes: categories.find(item => item.id === team.categoryId)?.matchMinutes ?? 90,
      ...(row ? { league: { name: [competition?.name, competition?.groupName].filter(Boolean).join(' · '), position: row.position, size: rows.length, points: row.points, gap: Math.abs((reference?.points ?? row.points) - row.points) } } : {}),
    };
  });
  const matches = data.matches.filter(match => match.status === 'finished' && match.score && match.date).map((match): StatMatch => {
    const { own, rival } = goalsOf(match);
    const goals = goalEvents(match.externalId ? lineups.get(match.externalId) : undefined, own, rival);
    return {
      id: match.id, teamId: match.teamId, date: match.date!, home: match.clubSide === 'home',
      rival: match.clubSide === 'home' ? match.away : match.home,
      own, against: rival, result: resultFor(match)!, href: matchUrl(match), ...(goals ? { goals } : {}),
    };
  }).sort((a, b) => a.date.localeCompare(b.date));
  return {
    season: data.seasons[0]?.name ?? '', teams, matches, check: check(examined),
    categories: data.categories.filter(category => teams.some(team => team.categoryId === category.id)).map(({ id, name }) => ({ id, name })),
  };
}

export interface Tally { played: number; W: number; D: number; L: number; goalsFor: number; goalsAgainst: number; cleanSheets: number; points: number }

export function tally(matches: StatMatch[]): Tally {
  const sum: Tally = { played: 0, W: 0, D: 0, L: 0, goalsFor: 0, goalsAgainst: 0, cleanSheets: 0, points: 0 };
  for (const match of matches) {
    sum.played += 1;
    sum[match.result] += 1;
    sum.goalsFor += match.own;
    sum.goalsAgainst += match.against;
    if (match.against === 0) sum.cleanSheets += 1;
    sum.points += match.result === 'W' ? 3 : match.result === 'D' ? 1 : 0;
  }
  return sum;
}

/** Sábado de la semana (de lunes a domingo) en la que se juega el partido: «2026-10-17». */
export function weekendOf(date: string) {
  const day = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 6 - (day.getUTCDay() || 7));
  return day.toISOString().slice(0, 10);
}

export const weekends = (matches: StatMatch[]) => [...new Set(matches.map(match => weekendOf(match.date)))].sort();

/** Seis tramos iguales del partido, para poder juntar categorías que juegan 50, 70, 80 o 90 minutos. */
export const PHASES = ['Inicio', 'Mitad', 'Final', 'Inicio', 'Mitad', 'Final'] as const;

export function goalPhases(matches: StatMatch[], teams: StatTeam[]) {
  const duration = new Map(teams.map(team => [team.id, team.minutes]));
  const phases = PHASES.map(() => ({ own: 0, against: 0 }));
  for (const match of matches) for (const goal of match.goals ?? []) {
    const minutes = duration.get(match.teamId) ?? 90;
    const index = Math.min(PHASES.length - 1, Math.max(0, Math.floor(((goal.minute - 1) / minutes) * PHASES.length)));
    phases[index][goal.own ? 'own' : 'against'] += 1;
  }
  return phases;
}

/** Qué pasa según quién marca primero, y partidos ganados tras ir perdiendo. */
export function firstGoal(matches: StatMatch[]) {
  const scored: StatMatch[] = [], conceded: StatMatch[] = [], comebacks: StatMatch[] = [];
  for (const match of matches) {
    const goals = match.goals;
    // Dos goles de lados distintos en el mismo minuto: el acta no dice cuál fue antes.
    if (!goals?.length || goals.some(goal => goal.minute === goals[0].minute && goal.own !== goals[0].own)) continue;
    (goals[0].own ? scored : conceded).push(match);
    if (match.result === 'W' && !goals[0].own) comebacks.push(match);
  }
  return { scored: tally(scored), conceded: tally(conceded), comebacks };
}

/** Racha más larga de cada equipo que cumple una condición, de mayor a menor. */
export function bestRun(matches: StatMatch[], teams: StatTeam[], test: (match: StatMatch) => boolean) {
  let best = { value: 0, teams: [] as StatTeam[] };
  for (const team of teams) {
    let run = 0, longest = 0;
    for (const match of matches) if (match.teamId === team.id) { run = test(match) ? run + 1 : 0; longest = Math.max(longest, run); }
    if (longest > best.value) best = { value: longest, teams: [team] };
    else if (longest === best.value && longest > 0) best.teams.push(team);
  }
  return best;
}
