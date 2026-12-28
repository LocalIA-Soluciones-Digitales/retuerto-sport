import type { Match, Standing, Table } from './models';
import { key } from './fvf/text';

/** Clasificación vigente del grupo, sin reconstruir datos históricos ni asignar rivales por aproximación. */
export function previewStandings(match: Match, tables: Table[]) {
  const table = tables.find(item => item.competitionId === match.competitionId);
  const rows = table?.rows ?? [];
  const unique = (matches: Standing[]) => matches.length === 1 ? matches[0] : undefined;
  const byName = (name: string) => unique(rows.filter(row => key(row.club) === key(name)));
  const own = unique(rows.filter(row => row.teamId === match.teamId))
    ?? byName(match.clubSide === 'home' ? match.home : match.away);
  const rival = byName(match.clubSide === 'home' ? match.away : match.home);
  const opponent = rival === own ? undefined : rival;
  return {
    home: match.clubSide === 'home' ? own : opponent,
    away: match.clubSide === 'away' ? own : opponent,
    updatedAt: table?.updatedAt,
  };
}
