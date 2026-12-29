import type { ClubData } from '../models';

export type PushEvent = { key: string; version: string; team_id: string | null; title: string; body: string; url: string };
const day = 86400000;
export function publicEvents(data: ClubData, now = Date.now()): PushEvent[] {
  const events: PushEvent[] = data.announcements.filter(n => !n.expires || n.expires >= new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Madrid'}).format(now)).map(n => ({
    key: 'news:' + n.slug, version: 'published', team_id: null, title: n.title.slice(0, 100), body: n.excerpt.slice(0, 170) || 'Lee la noticia en la aplicación.', url: '/anuncios/' + n.slug,
  }));
  // Nunca se envían resultados de demostración ni se deducen marcadores del reloj.
  if (data.sync.source !== 'fvf') return events;
  for (const match of data.matches) {
    const team = data.teams.find(t => t.id === match.teamId);
    if (!team) continue;
    const date = match.date ? Date.parse(match.date) : NaN;
    const id = 'match:' + data.sync.seasonId + ':' + team.id + ':' + match.id;
    const url = '/equipos/' + team.id;
    if (match.score && match.confirmation === 'confirmed' && date >= now - 7 * day && date <= now) {
      events.push({key: id + ':result', version: match.score.home + '-' + match.score.away, team_id: team.id, title: 'Resultado · ' + team.name, body: match.home + ' ' + match.score.home + ' – ' + match.score.away + ' ' + match.away, url});
    } else if (!match.score && match.status === 'postponed' && date >= now - 2 * day && date <= now + 21 * day) {
      events.push({key: id + ':schedule', version: 'postponed', team_id: team.id, title: 'Partido aplazado · ' + team.name, body: match.home + ' – ' + match.away, url});
    } else if (!match.score && match.status === 'scheduled' && !match.timeTbd && match.confirmation === 'confirmed' && date > now && date <= now + 21 * day) {
      const shown = new Intl.DateTimeFormat('es-ES', {timeZone:'Europe/Madrid', weekday:'short', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}).format(date);
      events.push({key: id + ':schedule', version: JSON.stringify([date, match.venue]), team_id: team.id, title: 'Horario confirmado · ' + team.name, body: match.home + ' – ' + match.away + ' · ' + shown + (match.venue ? ' · ' + match.venue : ''), url});
    }
  }
  return events;
}
