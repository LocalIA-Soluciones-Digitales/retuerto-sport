import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestRun, firstGoal, goalEvents, goalPhases, tally, weekendOf, type GoalEvent, type StatMatch, type StatTeam } from '../lib/club-stats';
import type { MatchLineup } from '../lib/models';

const team = (id: string, minutes = 90): StatTeam => ({ id, name: id, categoryId: 'senior', color: '#000', minutes, path: [], rounds: 0, zones: {}, next: [] });
const match = (own: number, against: number, goals?: GoalEvent[], teamId = 'a'): StatMatch => ({
  id: `${own}-${against}`, teamId, date: '2026-10-17T10:00:00+02:00', home: true, rival: 'X', own, against,
  result: own > against ? 'W' : own < against ? 'L' : 'D', href: '/', goals,
});

test('el fin de semana agrupa de lunes a domingo', () => {
  assert.equal(weekendOf('2026-10-17T10:00:00+02:00'), '2026-10-17');
  assert.equal(weekendOf('2026-10-18T10:00:00+02:00'), '2026-10-17');
  assert.equal(weekendOf('2026-12-04T20:00:00+01:00'), '2026-12-05');
  assert.equal(weekendOf('2026-10-19T20:00:00+02:00'), '2026-10-24');
});

test('los tramos se reparten según la duración de cada categoría', () => {
  const phases = goalPhases([
    match(2, 0, [{ minute: 1, own: true }, { minute: 90, own: true }]),
    match(1, 1, [{ minute: 40, own: true }, { minute: 41, own: false }], 'b'),
  ], [team('a'), team('b', 80)]);
  assert.deepEqual(phases.map(phase => [phase.own, phase.against]), [[1, 0], [0, 0], [1, 0], [0, 1], [0, 0], [1, 0]]);
});

test('primer gol y remontadas; se descarta el empate en el mismo minuto', () => {
  const data = firstGoal([
    match(2, 1, [{ minute: 5, own: false }, { minute: 20, own: true }, { minute: 60, own: true }]),
    match(1, 0, [{ minute: 5, own: true }]),
    match(1, 1, [{ minute: 5, own: true }, { minute: 5, own: false }]),
    match(3, 0),
  ]);
  assert.equal(data.scored.played, 1);
  assert.equal(data.conceded.played, 1);
  assert.equal(data.comebacks.length, 1);
});

test('las actas que no cuadran con el marcador no se usan; los goles en propia puerta cambian de lado', () => {
  const player = (goals: { minute: number | null; type: 'normal' | 'penalty' | 'own' }[]) => ({ playerId: 'p', name: 'P', short: 'P', starter: true, goals, cards: [] });
  const lineup = (goals: Parameters<typeof player>[0]): MatchLineup => ({ matchId: '1', teamId: 'a', players: [player(goals)], subs: [], rival: { players: [], subs: [], ownGoals: [{ minute: 3, number: 4 }] } });
  assert.deepEqual(goalEvents(lineup([{ minute: 9, type: 'own' }]), 1, 1), [{ minute: 3, own: true }, { minute: 9, own: false }]);
  assert.equal(goalEvents(lineup([{ minute: 9, type: 'normal' }]), 1, 0), undefined);
  assert.equal(goalEvents(lineup([{ minute: null, type: 'normal' }]), 2, 0), undefined);
});

test('recuento y rachas con empate entre equipos', () => {
  const matches = [match(1, 0), match(2, 0), match(0, 1), match(3, 1, undefined, 'b'), match(3, 1, undefined, 'b')];
  assert.deepEqual(tally(matches), { played: 5, W: 4, D: 0, L: 1, goalsFor: 9, goalsAgainst: 3, cleanSheets: 2, points: 12 });
  const run = bestRun(matches, [team('a'), team('b')], item => item.result === 'W');
  assert.equal(run.value, 2);
  assert.deepEqual(run.teams.map(item => item.id), ['a', 'b']);
});
