import type { Match, MatchStatus } from './models';

const DAY = 86_400_000;
/**
 * Margen tras la hora de inicio durante el que un partido sigue considerándose «en juego» y no pendiente
 * de resultado. Dos horas: 90 minutos, descanso y descuento.
 */
export const MATCH_GRACE_MS = 2 * 3_600_000;

const time = (match: Match) => (match.date ? Date.parse(match.date) : NaN);
/** Orden cronológico real (las cadenas ISO con desfases +01:00/+02:00 no se pueden comparar como texto). */
export const byDate = (a: Match, b: Match) => (Number.isNaN(time(a)) ? Infinity : time(a)) - (Number.isNaN(time(b)) ? Infinity : time(b));

/**
 * Estado del partido en este momento. El estado que guarda la sincronización se calcula
 * cuando se ejecutó; si después la sincronización se retrasa, un partido ya jugado seguiría
 * marcado como «programado». Aquí se corrige con la hora actual, sin inventar resultados:
 * un partido pasado sin marcador queda «pendiente» (de que la federación publique el resultado).
 */
export function liveStatus(match: Match, now = Date.now()): MatchStatus {
  if (match.score) return 'finished';
  if (match.status === 'finished') return 'pending';
  if (match.status === 'postponed') return 'postponed';
  const at = time(match);
  if (Number.isNaN(at)) return 'pending';
  return at < now - MATCH_GRACE_MS ? 'pending' : 'scheduled';
}

export const withLiveStatus = (matches: Match[], now = Date.now()): Match[] =>
  matches.map(match => { const status = liveStatus(match, now); return status === match.status ? match : { ...match, status }; });

/** Por jugar: con fecha futura (o en juego) y sin resultado. Los aplazados sin nueva fecha no cuentan. */
export const isUpcoming = (match: Match, now = Date.now()) =>
  !match.score && match.status !== 'finished' && !Number.isNaN(time(match)) && time(match) >= now - MATCH_GRACE_MS;

/** Ha llegado la hora de inicio. Sin hora confirmada no se sabe, así que no cuenta. */
export const hasStarted = (match: Pick<Match, 'date' | 'timeTbd'>, now = Date.now()) =>
  Boolean(match.date) && !match.timeTbd && Date.parse(match.date!) <= now;

/** Próximo de verdad: por jugar y sin empezar. Desde su hora de inicio, el «próximo partido» es el siguiente. */
export const isNext = (match: Match, now = Date.now()) => isUpcoming(match, now) && !hasStarted(match, now);

/** Se está jugando, según la hora (la federación no da el marcador en directo). */
export const isPlaying = (match: Match, now = Date.now()) =>
  isUpcoming(match, now) && hasStarted(match, now) && match.status !== 'postponed';

/** Ya debería haberse jugado, pero la federación aún no ha publicado el marcador. */
export const awaitingResult = (match: Match, now = Date.now()) =>
  !match.score && !Number.isNaN(time(match)) && time(match) < now - MATCH_GRACE_MS && match.status !== 'postponed';

/** Sin fecha fijada por la federación (no es ni próximo ni pendiente de resultado). */
export const undated = (match: Match) => !match.score && Number.isNaN(time(match));

export const isFinished = (match: Match) => Boolean(match.score);

/** Agenda de portada: partidos de los próximos 7 días y resultados de la última jornada. */
export function homeSchedule(matches: Match[], now = Date.now()) {
  const upcoming = matches.filter(match => isUpcoming(match, now)).sort(byDate);
  const nextWeek = upcoming.filter(match => time(match) < now + 7 * DAY);
  const results = matches.filter(isFinished).sort((a, b) => byDate(b, a));
  const lastDay = results[0]?.date ? time(results[0]) : 0;
  return {
    upcoming,
    nextWeek,
    agenda: nextWeek.length ? nextWeek : upcoming.slice(0, 8),
    recent: results.filter(match => time(match) > lastDay - 4 * DAY).slice(0, 12),
  };
}

/** Hora a la que se pinta la página en el servidor: la primera que usa el navegador, para que las dos coincidan. */
export const renderTime = () => Date.now();
