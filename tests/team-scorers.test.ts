import { test } from 'node:test';
import assert from 'node:assert/strict';
import { teamScorers } from '../lib/team-stats';
import type { PlayerStat, Scorer, Team } from '../lib/models';
const team: Team = { id: 'b', name: 'B', fvfName: 'RETUERTO "B"', categoryId: 'senior', competitionId: 'g', playerStats: true };
const player = (name: string, goals: number, teamId = 'b'): PlayerStat => ({
  teamId, playerId: name, name, starts: 3, subIn: 2, called: 6, minutes: 300, goals, penaltyGoals: goals ? 1 : 0, ownGoals: 2, yellow: 0, red: 0, appearances: [],
});
const scorer = (teamId: string): Scorer => ({ competitionId: 'g', teamId, name: 'Oficial', club: 'Retuerto', played: 5, goals: 4, penalties: 0 });

test('cuando faltan goleadores oficiales del equipo, utiliza solo los goles de sus actas', () => {
  const result = teamScorers(team, [scorer('otro')], [player('A', 1), player('B', 3), player('Propia', 0), player('Ajeno', 10, 'otro')]);
  assert.equal(result.source, 'sheets');
  assert.deepEqual(result.rows.map(p => [p.name, p.goals, p.played, p.penalties]), [['B', 3, 5, 1], ['A', 1, 5, 1]]);
});

test('la lista oficial no se mezcla con actas y no incluye otros equipos', () => {
  const result = teamScorers(team, [scorer('otro'), scorer('b')], [player('A', 2)]);
  assert.equal(result.source, 'federation');
  assert.deepEqual(result.rows.map(x => x.name), ['Oficial']);
});

test('sin goleadores identificados o sin permiso de publicación no inventa datos', () => {
  assert.deepEqual(teamScorers(team, [], [player('A', 0)]), { source: 'none', rows: [] });
  assert.deepEqual(teamScorers({ ...team, playerStats: false }, [scorer('b')], [player('A', 2)]), { source: 'none', rows: [] });
});

test('enlaza el goleador oficial solo si el nombre identifica un jugador del mismo equipo', () => {
  const official = { ...scorer('b'), name: 'Álvaro Pérez' };
  const ap = { ...player('Alvaro Perez', 4), playerId: 'p-42' };
  const rival = { ...ap, teamId: 'otro', playerId: 'p-99' };
  assert.equal(teamScorers(team, [official], [ap, rival]).rows[0].playerId, 'p-42');
  assert.equal(teamScorers(team, [official], [rival]).rows[0].playerId, undefined);
  assert.equal(teamScorers(team, [official], [ap, { ...ap, playerId: 'p-43' }]).rows[0].playerId, undefined);
  assert.equal(teamScorers(team, [], [ap]).rows[0].playerId, 'p-42');
});
