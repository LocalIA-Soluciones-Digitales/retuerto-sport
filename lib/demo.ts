import type { Category, Competition, Match, SportsData, Team } from './models';

/**
 * Datos ficticios que se muestran solo hasta la primera sincronización con la
 * federación (npm run sync). Los rivales y resultados son inventados.
 */
const categories: Category[] = [
  { id: 'senior', name: 'Aficionados', order: 0 }, { id: 'juvenil', name: 'Juveniles', order: 1 },
  { id: 'cadete', name: 'Cadetes', order: 2 }, { id: 'infantil', name: 'Infantiles', order: 3 },
  { id: 'alevin', name: 'Alevines', order: 4 }, { id: 'benjamin', name: 'Benjamines', order: 5 },
];
const teams: Team[] = [
  { id: 'primer-equipo', name: 'Primer equipo', fvfName: 'RETUERTO', categoryId: 'senior', competitionId: 'demo-senior', playerStats: true },
  { id: 'juvenil-a', name: 'Juvenil A', fvfName: 'RETUERTO "A"', categoryId: 'juvenil', competitionId: 'demo-juvenil', playerStats: false },
  { id: 'cadete-a', name: 'Cadete A', fvfName: 'RETUERTO "A"', categoryId: 'cadete', competitionId: 'demo-cadete', playerStats: false },
  { id: 'infantil-2013', name: 'Infantil 2013', fvfName: 'SD RETUERTO SPORT 2013', categoryId: 'infantil', competitionId: 'demo-infantil', playerStats: false },
  { id: 'alevin-2015', name: 'Alevín 2015', fvfName: 'SD RETUERTO SPORT 2015', categoryId: 'alevin', competitionId: 'demo-alevin', playerStats: false },
  { id: 'benjamin-2017', name: 'Benjamín 2017', fvfName: 'SD RETUERTO SPORT 2017', categoryId: 'benjamin', competitionId: 'demo-benjamin', playerStats: false },
];
const competitions: Competition[] = teams.map(team => ({
  id: team.competitionId, name: `Liga ${categories.find(c => c.id === team.categoryId)?.name} (demo)`, groupName: 'Grupo 1',
  categoryId: team.categoryId, seasonId: '2026-27',
}));
const opponents = ['CD Monteverde', 'UD Puerto Norte', 'FC Peña Azul', 'CD Ría Alta', 'SD Valle Viejo'];
const base = { source: 'Demostración', updatedAt: '2026-12-20T09:00:00+01:00', confirmation: 'unconfirmed' as const };

const matches: Match[] = teams.flatMap((team, index) => {
  const club = 'Retuerto Sport';
  const games: Match[] = [];
  for (let round = 1; round <= 6; round++) {
    const home = round % 2 === 1;
    const rival = opponents[(round + index) % opponents.length];
    const day = String(1 + round * 7 - 7).padStart(2, '0');
    const finished = round <= 4;
    const goals = [(round + index) % 4, (round * 2 + index) % 3];
    games.push({
      ...base, id: `${team.id}-${round}`, teamId: team.id, competitionId: team.competitionId, round,
      date: round === 6 ? null : `2026-${finished ? '11' : '12'}-${finished ? day : String(round * 3).padStart(2, '0')}T${String(10 + index).padStart(2, '0')}:30:00+01:00`,
      home: home ? club : rival, away: home ? rival : club, clubSide: home ? 'home' : 'away',
      venue: home ? 'Ibarreta' : 'Campo visitante', status: round === 6 ? 'pending' : finished ? 'finished' : 'scheduled',
      ...(finished ? { score: { home: goals[0], away: goals[1] } } : {}),
    });
  }
  return games;
});

export const demoData: SportsData = {
  sync: { source: 'demo', updatedAt: base.updatedAt, seasonId: '2026-27', warnings: [] },
  seasons: [{ id: '2026-27', name: '2026/27' }], categories, competitions, teams, matches,
  tables: teams.map(team => ({
    competitionId: team.competitionId,
    rows: [
      { position: 1, club: opponents[0], played: 4, won: 3, drawn: 1, lost: 0, for: 10, against: 3, points: 10, form: ['W', 'W', 'D', 'W'] },
      { position: 2, club: 'Retuerto Sport', teamId: team.id, played: 4, won: 2, drawn: 1, lost: 1, for: 7, against: 5, points: 7, form: ['W', 'L', 'D', 'W'] },
      { position: 3, club: opponents[1], played: 4, won: 2, drawn: 0, lost: 2, for: 6, against: 6, points: 6, form: ['L', 'W', 'W', 'L'] },
      { position: 4, club: opponents[2], played: 4, won: 0, drawn: 0, lost: 4, for: 2, against: 11, points: 0, form: ['L', 'L', 'L', 'L'] },
    ],
  })),
  scorers: [
    { competitionId: 'demo-senior', name: 'Jugador Ejemplo Uno', club: 'Retuerto Sport', teamId: 'primer-equipo', played: 4, goals: 4, penalties: 1 },
    { competitionId: 'demo-senior', name: 'Delantero Rival', club: opponents[0], played: 4, goals: 3, penalties: 0 },
    { competitionId: 'demo-senior', name: 'Jugador Ejemplo Dos', club: 'Retuerto Sport', teamId: 'primer-equipo', played: 4, goals: 2, penalties: 0 },
  ],
  players: [
    { teamId: 'primer-equipo', playerId: 'demo-1', name: 'Jugador Ejemplo Uno', called: 4, starts: 4, subIn: 0, minutes: 340, goals: 4, penaltyGoals: 1, ownGoals: 0, yellow: 1, red: 0, appearances: [] },
    { teamId: 'primer-equipo', playerId: 'demo-2', name: 'Jugador Ejemplo Dos', called: 4, starts: 3, subIn: 1, minutes: 290, goals: 2, penaltyGoals: 0, ownGoals: 0, yellow: 0, red: 0, appearances: [] },
    { teamId: 'primer-equipo', playerId: 'demo-3', name: 'Portero Ejemplo', called: 4, starts: 4, subIn: 0, minutes: 360, goals: 0, penaltyGoals: 0, ownGoals: 0, yellow: 0, red: 0, appearances: [] },
  ],
};
