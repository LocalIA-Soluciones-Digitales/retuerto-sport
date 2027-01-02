import { finishedOf } from './insights';
import type { ClubData, FormResult, Match, Team } from './models';
import { homeSchedule, isNext } from './schedule';
import { teamStats } from './stats';

export interface TeamRow {
  team: Team;
  competition: string;
  position?: number;
  points?: number;
  played: number;
  form: FormResult[];
  last?: Match;
  next?: Match;
}

/** Una fila por equipo: dónde está en su liga (o sus puntos si no hay tabla), cómo llega y qué le toca. */
export function teamRows(data: Pick<ClubData, 'teams' | 'matches' | 'tables' | 'competitions'>): TeamRow[] {
  const { upcoming } = homeSchedule(data.matches);
  const finished = finishedOf(data.matches);
  return data.teams.map(team => {
    const stats = teamStats(data.matches.filter(match => match.teamId === team.id));
    const competition = data.competitions.find(item => item.id === team.competitionId);
    const standing = data.tables.find(table => table.competitionId === team.competitionId)?.rows.find(row => row.teamId === team.id);
    return {
      team,
      competition: [competition?.name, competition?.groupName].filter(Boolean).join(' · '),
      position: standing?.position,
      points: standing?.points ?? (stats.played ? stats.points : undefined),
      played: stats.played,
      form: stats.form.slice(-5),
      last: finished.filter(match => match.teamId === team.id).at(-1),
      next: upcoming.find(match => match.teamId === team.id && isNext(match)),
    };
  });
}
