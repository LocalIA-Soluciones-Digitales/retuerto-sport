import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentRun, evolution, sideSummary } from '../lib/team-stats';
import { timeline } from '../lib/insights';
import type { LeagueResult, Match } from '../lib/models';

const result = (round: number, home: string, away: string, h: number, a: number): LeagueResult =>
  ({ id: `${round}${home}`, competitionId: 'g', round, date: `2026-10-${10 + round}T10:00:00+02:00`, home, away, status: 'finished', score: { home: h, away: a } });
const match = (round: number, home: string, away: string, h: number, a: number): Match =>
  ({ id: `m${round}`, teamId: 't', competitionId: 'g', round, date: `2026-10-${10 + round}T10:00:00+02:00`, home, away, clubSide: home === 'Retuerto' ? 'home' : 'away', venue: '', status: 'finished', score: { home: h, away: a }, source: 'test', updatedAt: '2026-10-20T00:00:00Z', confirmation: 'confirmed' });

test('puesto jornada a jornada recalculado con todos los resultados del grupo', () => {
  const results = [
    result(1, 'Retuerto', 'A', 0, 2), result(1, 'B', 'C', 1, 1),
    result(2, 'A', 'B', 0, 1), result(2, 'C', 'Retuerto', 0, 3),
  ];
  const matches = [match(1, 'Retuerto', 'A', 0, 2), match(2, 'C', 'Retuerto', 0, 3)];
  const evo = evolution(matches, results, []);
  assert.equal(evo.kind, 'position');
  assert.deepEqual(evo.points.map(point => point.value), [4, 2]);
  assert.equal(evo.max, 4);
});

test('sin jornadas completas: curva de puntos y ritmo del líder', () => {
  const matches = [match(1, 'Retuerto', 'A', 2, 0), match(2, 'B', 'Retuerto', 1, 1)];
  const evo = evolution(matches, [], [{ position: 1, club: 'A', played: 2, won: 2, drawn: 0, lost: 0, for: 4, against: 0, points: 6 }]);
  assert.equal(evo.kind, 'points');
  assert.deepEqual(evo.points.map(point => point.value), [3, 4]);
  assert.equal(evo.leaderPace, 3);
});

test('racha actual y resumen de casa y fuera', () => {
  const line = timeline([match(1, 'Retuerto', 'A', 0, 1), match(2, 'B', 'Retuerto', 1, 1), match(3, 'Retuerto', 'C', 2, 0)]);
  assert.deepEqual(currentRun(line), { value: 2, text: 'partidos sin perder', tone: 'good' });
  assert.deepEqual(sideSummary(line, 'home'), { won: 1, drawn: 0, lost: 1, played: 2, goalsFor: 2, goalsAgainst: 1, points: 3 });
});
