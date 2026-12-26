import type { Match } from './models';

const DAY = 86_400_000;

/** Agenda de portada: partidos de los próximos 7 días y resultados de la última jornada. */
export function homeSchedule(matches: Match[], now = Date.now()) {
  const upcoming = matches
    .filter(match => match.status !== 'finished' && match.date && new Date(match.date).getTime() >= now - 3 * 3600_000)
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
  const nextWeek = upcoming.filter(match => new Date(match.date!).getTime() < now + 7 * DAY);
  const results = matches.filter(match => match.status === 'finished').sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const lastDay = results[0]?.date ? new Date(results[0].date).getTime() : 0;
  return {
    upcoming,
    nextWeek,
    agenda: nextWeek.length ? nextWeek : upcoming.slice(0, 8),
    recent: results.filter(match => new Date(match.date ?? 0).getTime() > lastDay - 4 * DAY).slice(0, 12),
  };
}
