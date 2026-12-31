import type { LeagueResult, Match, Standing } from './models';

/**
 * Pronóstico de liga. Cada equipo tiene una fuerza de ataque y otra de defensa respecto a la
 * media de su grupo, estimadas con todos los resultados del grupo (Poisson con previa gamma:
 * con pocos partidos, la estimación se queda cerca de la media). La liga que queda se simula
 * muchas veces sorteando también esas fuerzas, para que la incertidumbre sea honesta.
 * Todo es determinista: mismos datos, mismo pronóstico.
 */

export interface Played { home: string; away: string; h: number; a: number; date: string }
interface Rating { goals: number; exposure: number }
export interface Model { mean: number; home: number; attack: Map<string, Rating>; defence: Map<string, Rating>; prior: number }

/** Peso de la previa, en goles. Elegido con scripts/backtest-forecast.ts. */
export const PRIOR = 6;
/** Ventaja de campo previa y su peso en partidos: se mezcla con la observada en el grupo. */
const HOME = 1.12, HOME_WEIGHT = 150;

const strength = (rating: Rating | undefined, prior: number) => rating ? (prior + rating.goals) / (prior + rating.exposure) : 1;

export function fit(played: Played[], prior = PRIOR): Model {
  const goals = played.reduce((sum, match) => sum + match.h + match.a, 0);
  const homeGoals = played.reduce((sum, match) => sum + match.h, 0);
  const mean = played.length ? goals / (2 * played.length) : 2;
  const ratio = played.length && goals > homeGoals ? Math.sqrt(homeGoals / (goals - homeGoals)) : HOME;
  const home = Math.exp((Math.log(Math.max(.5, ratio || HOME)) * played.length + Math.log(HOME) * HOME_WEIGHT) / (played.length + HOME_WEIGHT));
  const names = new Set(played.flatMap(match => [match.home, match.away]));
  const empty = () => new Map([...names].map(name => [name, { goals: 0, exposure: 0 }]));
  let attack = empty(), defence = empty();
  // Ataque y defensa dependen uno del otro: unas pocas vueltas bastan para que se estabilicen.
  for (let step = 0; step < 12; step++) {
    const nextAttack = empty(), nextDefence = empty();
    for (const { home: x, away: y, h, a } of played) {
      const add = (scorer: string, other: string, count: number, field: number) => {
        const scored = nextAttack.get(scorer)!, conceded = nextDefence.get(other)!;
        scored.goals += count; scored.exposure += mean * field * strength(defence.get(other), prior);
        conceded.goals += count; conceded.exposure += mean * field * strength(attack.get(scorer), prior);
      };
      add(x, y, h, home); add(y, x, a, 1 / home);
    }
    attack = nextAttack; defence = nextDefence;
  }
  return { mean, home, attack, defence, prior };
}

export const attackOf = (model: Model, name: string) => strength(model.attack.get(name), model.prior);
export const defenceOf = (model: Model, name: string) => strength(model.defence.get(name), model.prior);

export interface Outcome { home: number; draw: number; away: number }

/** Probabilidad de cada resultado. La binomial negativa añade a Poisson la duda sobre las fuerzas. */
export function outcome(model: Model, home: string, away: string, neutral = false): Outcome {
  const field = neutral ? 1 : model.home;
  const distribution = (scorer: string, other: string, factor: number) => {
    const mean = model.mean * factor * attackOf(model, scorer) * defenceOf(model, other);
    const shape = 1 / (1 / (model.prior + (model.attack.get(scorer)?.goals ?? 0)) + 1 / (model.prior + (model.defence.get(other)?.goals ?? 0)));
    const p = shape / (shape + mean), out = [p ** shape];
    for (let k = 1; k <= 30; k++) out.push(out[k - 1] * ((shape + k - 1) / k) * (1 - p));
    return out;
  };
  const x = distribution(home, away, field), y = distribution(away, home, 1 / field);
  const result = { home: 0, draw: 0, away: 0 };
  for (let i = 0; i < x.length; i++) for (let j = 0; j < y.length; j++) result[i > j ? 'home' : i < j ? 'away' : 'draw'] += x[i] * y[j];
  const total = result.home + result.draw + result.away;
  return { home: result.home / total, draw: result.draw / total, away: result.away / total };
}

export interface Fixture { home: string; away: string; neutral?: boolean }

/**
 * Cruces que quedan por jugar. Las vueltas de la liga salen de cuántas veces se cruza el club con
 * un mismo rival en su calendario. Se descartan los descansos y los equipos retirados.
 */
export function remaining(clubs: string[], played: Played[], calendar: Fixture[]): Fixture[] {
  const pair = (x: string, y: string) => x < y ? `${x}|${y}` : `${y}|${x}`;
  const valid = new Set(clubs);
  const meetings = new Map<string, number>();
  for (const { home, away } of calendar) if (valid.has(home) && valid.has(away)) meetings.set(pair(home, away), (meetings.get(pair(home, away)) ?? 0) + 1);
  const legs = Math.max(1, ...meetings.values());
  const done = new Map<string, number>();
  for (const { home, away } of played) done.set(`${home}|${away}`, (done.get(`${home}|${away}`) ?? 0) + 1);
  const known = new Map(calendar.map(match => [pair(match.home, match.away), match]));
  const out: Fixture[] = [];
  for (let i = 0; i < clubs.length; i++) for (let j = i + 1; j < clubs.length; j++) {
    const x = clubs[i], y = clubs[j], first = done.get(`${x}|${y}`) ?? 0, second = done.get(`${y}|${x}`) ?? 0;
    if (legs === 2) {
      if (!first && second < 2) out.push({ home: x, away: y });
      if (!second && first < 2) out.push({ home: y, away: x });
    } else for (let leg = first + second; leg < legs; leg++) {
      const fixture = legs === 1 ? known.get(pair(x, y)) : undefined;
      out.push(fixture ? { home: fixture.home, away: fixture.away } : { home: x, away: y, neutral: true });
    }
  }
  return out;
}

/** Generador con semilla (mulberry32): el pronóstico no cambia si no cambian los datos. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Projection {
  /** Probabilidad de acabar en cada puesto (índice 0 = primero). */
  positions: number[];
  /** Puntos finales: mediana y horquilla que contiene 8 de cada 10 temporadas simuladas. */
  points: { low: number; mid: number; high: number };
  /** Puestos entre los que acaba en 8 de cada 10. */
  range: { low: number; high: number };
}

export function simulate(model: Model, table: Pick<Standing, 'club' | 'points' | 'for' | 'against'>[], fixtures: Fixture[], club: string, runs = 4000): Projection {
  const next = random(20260919 + fixtures.length * 31 + table.length);
  const normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  // Marsaglia-Tsang; la forma siempre es mayor que 1 por la previa.
  const gamma = (shape: number) => {
    const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      const x = normal(), v = (1 + c * x) ** 3;
      if (v > 0 && Math.log(1 - next()) < .5 * x * x + d - d * v + d * Math.log(v)) return d * v;
    }
  };
  const poisson = (mean: number) => { const limit = Math.exp(-mean); let k = 0, product = next(); while (product > limit) { k++; product *= next(); } return k; };
  const index = new Map(table.map((row, i) => [row.club, i]));
  const draw = (rating: Rating | undefined) => gamma(model.prior + (rating?.goals ?? 0)) / (model.prior + (rating?.exposure ?? 0));
  const games = fixtures.map(match => ({ x: index.get(match.home)!, y: index.get(match.away)!, field: match.neutral ? 1 : model.home }));
  const own = index.get(club)!;
  const positions = table.map(() => 0), finals: number[] = [];
  for (let run = 0; run < runs; run++) {
    const attack = table.map(row => draw(model.attack.get(row.club))), defence = table.map(row => draw(model.defence.get(row.club)));
    const points = table.map(row => row.points), diff = table.map(row => row.for - row.against), goals = table.map(row => row.for);
    for (const { x, y, field } of games) {
      const h = poisson(model.mean * field * attack[x] * defence[y]), a = poisson(model.mean / field * attack[y] * defence[x]);
      if (h > a) points[x] += 3; else if (h < a) points[y] += 3; else { points[x]++; points[y]++; }
      diff[x] += h - a; diff[y] += a - h; goals[x] += h; goals[y] += a;
    }
    let position = 0;
    for (let i = 0; i < table.length; i++) if (i !== own && (points[i] - points[own] || diff[i] - diff[own] || goals[i] - goals[own]) > 0) position++;
    positions[position]++; finals.push(points[own]);
  }
  finals.sort((a, b) => a - b);
  const quantile = (q: number) => finals[Math.min(runs - 1, Math.floor(q * runs))];
  const at = (q: number) => { let sum = 0; for (let i = 0; i < positions.length; i++) { sum += positions[i] / runs; if (sum >= q) return i + 1; } return positions.length; };
  return { positions: positions.map(value => value / runs), points: { low: quantile(.1), mid: quantile(.5), high: quantile(.9) }, range: { low: at(.1), high: at(.9) } };
}

/** Resultados jugados de un grupo, sin los de equipos retirados (la federación los anula). */
export function playedIn(results: LeagueResult[], competitionId: string, clubs: string[]): Played[] {
  const valid = new Set(clubs);
  return results.filter(result => result.competitionId === competitionId && result.score && valid.has(result.home) && valid.has(result.away))
    .map(result => ({ home: result.home, away: result.away, h: result.score!.home, a: result.score!.away, date: result.date ?? '' }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Equipos en competición: fuera los que no han jugado ninguno cuando los demás ya llevan varios. */
export function activeRows<T extends Pick<Standing, 'played'>>(rows: T[]) {
  const most = Math.max(0, ...rows.map(row => row.played));
  return most >= 4 ? rows.filter(row => row.played > 0) : rows;
}

export const calendarOf = (matches: Match[]): Fixture[] => matches.map(({ home, away }) => ({ home, away }));

export interface Check { matches: number; hits: number; homeHits: number; logLoss: number; baseline: number; bins: { from: number; predicted: number; observed: number; count: number }[] }

/**
 * Examen del modelo: pronostica cada partido ya jugado sabiendo solo lo de días anteriores.
 * `homeHits` son los aciertos de apostar siempre por el de casa; `baseline`, el error de dar a
 * todos los partidos los porcentajes medios de victoria local, empate y visitante.
 */
export function check(groups: Played[][], prior = PRIOR, minimum = 3): Check {
  const tests: { p: Outcome; result: keyof Outcome }[] = [];
  for (const played of groups) {
    const days = [...new Set(played.map(match => match.date.slice(0, 10)))];
    for (const day of days) {
      const before = played.filter(match => match.date.slice(0, 10) < day);
      const seen = (name: string) => before.filter(match => match.home === name || match.away === name).length;
      const today = played.filter(match => match.date.slice(0, 10) === day && seen(match.home) >= minimum && seen(match.away) >= minimum);
      if (!today.length) continue;
      const model = fit(before, prior);
      for (const match of today) tests.push({ p: outcome(model, match.home, match.away), result: match.h > match.a ? 'home' : match.h < match.a ? 'away' : 'draw' });
    }
  }
  const count = tests.length || 1, share = (key: keyof Outcome) => tests.filter(item => item.result === key).length / count;
  const base = { home: share('home'), draw: share('draw'), away: share('away') };
  const favourite = (p: Outcome) => (Object.keys(p) as (keyof Outcome)[]).reduce((a, b) => p[b] > p[a] ? b : a);
  const events = tests.flatMap(({ p, result }) => (['home', 'draw', 'away'] as const).map(key => ({ p: p[key], hit: result === key })));
  const bins = [0, .2, .4, .6, .8].map(from => {
    const list = events.filter(event => event.p >= from && event.p < from + .2 + (from === .8 ? .01 : 0));
    return { from, count: list.length, predicted: list.reduce((sum, event) => sum + event.p, 0) / (list.length || 1), observed: list.filter(event => event.hit).length / (list.length || 1) };
  });
  return {
    matches: tests.length, hits: tests.filter(({ p, result }) => favourite(p) === result).length, homeHits: tests.filter(item => item.result === 'home').length,
    logLoss: tests.reduce((sum, { p, result }) => sum - Math.log(p[result]), 0) / count,
    baseline: tests.reduce((sum, { result }) => sum - Math.log(base[result]), 0) / count, bins,
  };
}
