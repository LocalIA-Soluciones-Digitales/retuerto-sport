import { matchUrl } from './match-detail';

export const squadUrl = (teamId: string) => `/equipos/${encodeURIComponent(teamId)}?vista=plantilla#equipo-pestanas`;
export const roundUrl = (teamId: string, round: number) => `/equipos/${encodeURIComponent(teamId)}?vista=temporada&partidos=jornadas&jornada=${round}#partidos`;
export const roundMatchUrl = (href: string) => `${href}?desde=jornada`;
export const playerFromMatch = (href: string | undefined, matchId: string) => href ? `${href}?partido=${encodeURIComponent(matchId)}` : undefined;
export const playerMatchBack = (id: string | null, validIds: readonly string[]) =>
  id && validIds.includes(id) ? matchUrl({ id }) : null;
