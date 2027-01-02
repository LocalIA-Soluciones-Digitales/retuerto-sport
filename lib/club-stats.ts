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
  round: number;
  /** Puesto actual del rival en el grupo. */
  rivalPosition?: number;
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
  /** Su puesto en el grupo en cada aspecto del juego. */
  ranks: GroupRank[];
  /** Puntos por partido, de media, de los rivales ya jugados y de los que quedan. */
  schedule?: { faced: number; left: number; games: number };
  rivals: Rival[];
  /** Goleadores según las actas, de más a menos goles. */
  scorers: { id: string; name: string; goals: number; played: number }[];
}

export type RankKey = 'for' | 'against' | 'home' | 'away' | 'recent' | 'clean';
export interface GroupRank { key: RankKey; value: number; position: number; size: number; /** Otros equipos con el mismo valor. */ tied: number; /** Media del grupo. */ mean: number }

export interface Rival {
  club: string; position: number; points: number;
  /** Goles por partido. */
  scored: number; conceded: number;
  /** Últimos cinco resultados, del más antiguo al más reciente. */
  form: FormResult[];
  /** Partidos que quedan contra él, vistos desde el Retuerto. `home` falta si no se sabe el campo. */
  left: { home?: boolean; W: number; D: number; L: number }[];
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

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / (values.length || 1);
const pointsFor = (own: number, against: number) => own > against ? 3 : own === against ? 1 : 0;

/** Partidos de un equipo cualquiera del grupo, vistos desde su lado. */
const gamesOf = (played: Played[], club: string) => played.filter(match => match.home === club || match.away === club)
  .map(match => match.home === club ? { home: true, own: match.h, against: match.a } : { home: false, own: match.a, against: match.h });
type Game = ReturnType<typeof gamesOf>[number];
const perGame = (games: Game[]) => mean(games.map(game => pointsFor(game.own, game.against)));

const ASPECTS: { key: RankKey; /** undefined si no hay partidos con los que medirlo. */ value: (games: Game[]) => number | undefined; less?: boolean }[] = [
  { key: 'recent', value: games => perGame(games.slice(-5)) },
  { key: 'home', value: games => games.some(game => game.home) ? perGame(games.filter(game => game.home)) : undefined },
  { key: 'away', value: games => games.some(game => !game.home) ? perGame(games.filter(game => !game.home)) : undefined },
  { key: 'for', value: games => mean(games.map(game => game.own)) },
  { key: 'against', value: games => mean(games.map(game => game.against)), less: true },
  { key: 'clean', value: games => mean(games.map(game => game.against === 0 ? 1 : 0)) },
];

/** Puesto de un equipo dentro de su grupo en cada aspecto; los empatados comparten puesto. */
export function groupRanks(played: Played[], clubs: string[], club: string): GroupRank[] {
  const games = clubs.map(name => ({ name, games: gamesOf(played, name) })).filter(item => item.games.length);
  return ASPECTS.flatMap(({ key, value, less }) => {
    const all = games.flatMap(item => { const result = value(item.games); return result === undefined ? [] : [{ name: item.name, value: result }]; });
    const own = all.find(item => item.name === club);
    if (!own || all.length < 3) return [];
    return [{
      key, value: own.value, size: all.length, tied: all.filter(item => Math.abs(item.value - own.value) < 1e-9).length - 1, mean: mean(all.map(item => item.value)),
      position: 1 + all.filter(item => (less ? own.value - item.value : item.value - own.value) > 1e-9).length,
    }];
  });
}

export function clubStats(data: Pick<ClubData, 'players' | 'teams' | 'matches' | 'tables' | 'categories' | 'seasons' | 'lineups' | 'competitions' | 'results'>): ClubStats {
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
    const left = model ? remaining(clubs, played, calendarOf(own)) : [];
    if (model) examined.push(played);
    const evo = evolution(own, results, rows);
    const zones = standingZones(team.competitionId, data.seasons[0]?.id);
    const competition = data.competitions.find(item => item.id === team.competitionId);
    const next = own.filter(match => isUpcoming(match) && match.date && clubs.includes(match.clubSide === 'home' ? match.away : match.home))
      .sort((a, b) => a.date!.localeCompare(b.date!)).slice(0, 5).map((match): NextMatch => {
        const p = model ? outcome(model, match.home, match.away) : undefined, home = match.clubSide === 'home';
        return {
          id: match.id, teamId: team.id, date: match.date!, timeTbd: Boolean(match.timeTbd), home, rival: home ? match.away : match.home, href: matchUrl(match),
          ...(p ? { chance: { W: home ? p.home : p.away, D: p.draw, L: home ? p.away : p.home } } : {}),
        };
      });
    const pace = new Map(clubs.map(name => [name, perGame(gamesOf(played, name))]));
    const ahead = left.filter(match => match.home === club || match.away === club);
    const faced = played.filter(match => match.home === club || match.away === club).map(match => match.home === club ? match.away : match.home);
    const rivals = active.filter(item => item.club !== club).sort((a, b) => a.position - b.position).map((item): Rival => {
      const games = gamesOf(played, item.club);
      return {
        club: item.club, position: item.position, points: item.points,
        scored: mean(games.map(game => game.own)), conceded: mean(games.map(game => game.against)),
        form: games.slice(-5).map(game => game.own > game.against ? 'W' : game.own < game.against ? 'L' : 'D'),
        left: model ? ahead.filter(match => match.home === item.club || match.away === item.club).map(match => {
          const p = outcome(model, match.home, match.away, match.neutral), home = match.home === club;
          return { ...(match.neutral ? {} : { home }), W: home ? p.home : p.away, D: p.draw, L: home ? p.away : p.home };
        }) : [],
      };
    });
    return {
      ranks: clubs.includes(club) ? groupRanks(played, clubs, club) : [], rivals: clubs.includes(club) ? rivals : [],
      ...(ahead.length && faced.length ? { schedule: {
        faced: mean(faced.map(name => pace.get(name)!)), left: mean(ahead.map(match => pace.get(match.home === club ? match.away : match.home)!)), games: ahead.length,
      } } : {}),
      scorers: team.playerStats ? data.players.filter(player => player.teamId === team.id && player.goals > 0)
        .map(player => ({ id: player.playerId, name: player.name, goals: player.goals, played: player.starts + player.subIn }))
        .sort((a, b) => b.goals - a.goals || a.played - b.played || a.name.localeCompare(b.name, 'es')) : [],
      // El último punto es siempre el puesto oficial: los desempates de la federación no son solo por goles.
      path: evo.kind === 'position' ? evo.points.map((point, index, all) => ({ round: point.round, position: row && index === all.length - 1 ? row.position : point.value })) : [],
      rounds: Math.max(0, ...own.map(match => match.round)), next,
      zones: zones ? { promotion: zones.promotion, playoff: zones.playoff, relegation: zones.relegation } : {},
      ...(model ? { strength: { attack: attackOf(model, club), defence: defenceOf(model, club) } } : {}),
      ...(model && left.length ? { forecast: simulate(model, active, left, club) } : {}),
      id: team.id, name: team.name, categoryId: team.categoryId, color: categoryColor[team.categoryId],
      minutes: categories.find(item => item.id === team.categoryId)?.matchMinutes ?? 90,
      ...(row ? { league: { name: [competition?.name, competition?.groupName].filter(Boolean).join(' · '), position: row.position, size: rows.length, points: row.points, gap: Math.abs((reference?.points ?? row.points) - row.points) } } : {}),
    };
  });
  const places = new Map(teams.flatMap(team => team.rivals.map(rival => [`${team.id}|${rival.club}`, rival.position] as const)));
  const matches = data.matches.filter(match => match.status === 'finished' && match.score && match.date).map((match): StatMatch => {
    const { own, rival } = goalsOf(match);
    const goals = goalEvents(match.externalId ? lineups.get(match.externalId) : undefined, own, rival);
    const opponent = match.clubSide === 'home' ? match.away : match.home, rivalPosition = places.get(`${match.teamId}|${opponent}`);
    return {
      id: match.id, teamId: match.teamId, date: match.date!, home: match.clubSide === 'home', round: match.round,
      rival: opponent, ...(rivalPosition ? { rivalPosition } : {}),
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
    sum.points += pointsFor(match.own, match.against);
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

/**
 * Cómo acaban los partidos según el marcador al descanso, y puntos que se ganan o se escapan en el
 * último sexto del partido (desde el 75 en los de 90 minutos). Cuentan también los 0-0 de los
 * equipos cuyas actas traen minutos: sin ellos, el descanso con empate saldría mejor o peor de lo real.
 */
export function halfTime(matches: StatMatch[], teams: StatTeam[]) {
  const duration = new Map(teams.map(team => [team.id, team.minutes]));
  const detailed = new Set(matches.filter(match => match.goals).map(match => match.teamId));
  const list = matches.filter(match => match.goals || (match.own + match.against === 0 && detailed.has(match.teamId)));
  const groups = { ahead: [] as StatMatch[], level: [] as StatMatch[], behind: [] as StatMatch[] };
  let won = 0, lost = 0;
  for (const match of list) {
    const minutes = duration.get(match.teamId) ?? 90;
    const at = (limit: number) => {
      const goals = (match.goals ?? []).filter(goal => goal.minute <= limit), own = goals.filter(goal => goal.own).length;
      return { own, against: goals.length - own };
    };
    const half = at(minutes / 2), late = at(minutes * 5 / 6);
    groups[half.own > half.against ? 'ahead' : half.own < half.against ? 'behind' : 'level'].push(match);
    const change = pointsFor(match.own, match.against) - pointsFor(late.own, late.against);
    if (change > 0) won += change; else lost -= change;
  }
  return { played: list.length, ahead: tally(groups.ahead), level: tally(groups.level), behind: tally(groups.behind), late: { won, lost } };
}

/** Resultados contra los de arriba, la mitad y los de abajo de cada grupo, según la tabla de hoy. */
export function byLevel(matches: StatMatch[], teams: StatTeam[]) {
  const sizes = new Map(teams.map(team => [team.id, team.rivals.length + 1]));
  const levels: StatMatch[][] = [[], [], []];
  for (const match of matches) {
    const size = sizes.get(match.teamId) ?? 0;
    if (match.rivalPosition && size) levels[Math.min(2, Math.floor(((match.rivalPosition - 1) / size) * 3))].push(match);
  }
  return levels.map(tally);
}

/** Partidos por diferencia de goles, de ganar por 3 o más a perder por 3 o más. */
export function margins(matches: StatMatch[]) {
  const sizes = [3, 2, 1, 0, -1, -2, -3];
  return sizes.map(size => ({ size, count: matches.filter(match => Math.max(-3, Math.min(3, match.own - match.against)) === size).length }));
}

/** Puntos por partido en los cinco últimos y en toda la temporada. Con menos de seis partidos no hay con qué comparar. */
export function momentum(matches: StatMatch[]) {
  const recent = tally(matches.slice(-5)), season = tally(matches);
  const now = recent.points / (recent.played || 1), usual = season.points / (season.played || 1);
  return { now, usual, change: matches.length >= 6 ? now - usual : undefined };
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
