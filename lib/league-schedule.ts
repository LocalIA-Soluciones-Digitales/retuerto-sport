import type { LeagueResult, Match } from './models';
import { key } from './fvf/text';

/** Une dos fuentes oficiales ya disponibles, sin deducir cruces ni marcadores. Solo para la vista de jornadas. */
export function leagueSchedule(results: LeagueResult[], matches: Match[], competitionId: string): LeagueResult[] {
  const fixtures = new Map<string, LeagueResult>();
  const fixtureKey = (m: Pick<LeagueResult, 'round' | 'home' | 'away'>) => `${m.round}|${key(m.home)}|${key(m.away)}`;
  for (const result of results) {
    if (result.competitionId !== competitionId) continue;
    fixtures.set(fixtureKey(result), result);
  }

  for (const match of matches) {
    if (match.competitionId !== competitionId) continue;
    const k = fixtureKey(match);
    const previous = fixtures.get(k);
    const score = previous?.score ?? match.score;
    // El calendario de equipo contiene la fecha/hora confirmada del club.
    const groupHasConfirmedTime = previous?.date && previous.timeTbd === false;
    const preferClubDate = Boolean(match.date && (!match.timeTbd || !groupHasConfirmedTime));
    const date = preferClubDate ? match.date : previous?.date ?? match.date;
    const timeTbd = preferClubDate ? Boolean(match.timeTbd) : previous?.timeTbd ?? match.timeTbd;
    fixtures.set(k, {
      id: previous?.id ?? match.id, competitionId, round: match.round,
      home: match.home, away: match.away, teamId: match.teamId,
      date, timeTbd,
      status: score ? 'finished' : match.status === 'postponed' || previous?.status === 'postponed' ? 'postponed' : match.status,
      ...(score ? { score } : {}),
    });
  }
  return [...fixtures.values()].sort((a, b) => a.round - b.round || (a.date ?? '\uffff').localeCompare(b.date ?? '\uffff') || a.home.localeCompare(b.home, 'es'));
}
