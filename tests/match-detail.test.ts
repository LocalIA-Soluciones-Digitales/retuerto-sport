import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineupFrom, shortName } from '../lib/fvf/players';
import { formation, isDetailed, matchNumbers, timelineOf } from '../lib/match-detail';
import type { Match } from '../lib/models';

const sheet = {
  actaId: '900', teamCode: '1',
  players: [
    { id: '1', number: 1, name: 'PORTERO UNO, ANE', starter: true },
    ...Array.from({ length: 10 }, (_, i) => ({ id: String(i + 2), number: i + 2, name: `JUGADOR ${i + 2}, IKER`, starter: true })),
    { id: '20', number: 20, name: 'SUPLENTE VEINTE, JON', starter: false },
  ],
  subs: [{ inName: 'SUPLENTE VEINTE, JON', outName: 'JUGADOR 9, IKER', minute: 60 }],
  cards: [{ name: 'JUGADOR 4, IKER', minute: 30, color: 'yellow' as const }],
  goals: [{ name: 'SUPLENTE VEINTE, JON', minute: 75, type: 'penalty' as const }, { name: 'JUGADOR 9, IKER', minute: 10, type: 'normal' as const }],
};
const match: Match = {
  id: '900', teamId: 't', competitionId: 'c', round: 1, date: null, home: 'Retuerto', away: 'Rival', clubSide: 'home', venue: '',
  status: 'finished', score: { home: 3, away: 1 }, externalId: '900', source: 'test', updatedAt: '', confirmation: 'confirmed',
};

test('nombre corto con partículas', () => {
  assert.equal(shortName('RODRIGUEZ HERRERA, JULEN'), 'Julen Rodriguez');
  assert.equal(shortName('DE LA FUENTE GIL, ANA'), 'Ana De la Fuente');
});

test('acta: cambios, tarjetas, goles y cronología', () => {
  const lineup = lineupFrom('t', sheet);
  const sub = lineup.players.find(p => p.playerId === '20')!;
  assert.equal(sub.in, 60);
  assert.equal(lineup.players.find(p => p.playerId === '9')!.out, 60);
  assert.deepEqual(timelineOf(lineup).map(e => `${e.kind}${e.minute}`), ['goal10', 'card30', 'sub60', 'goal75']);
  const n = matchNumbers(match, lineup);
  assert.deepEqual([n.scored, n.penalties, n.benchGoals, n.unassigned, n.yellow, n.used], [3, 1, 1, 1, 1, 12]);
  assert.ok(isDetailed(lineup));
});

test('formación orientativa por dorsales', () => {
  const lineup = lineupFrom('t', sheet);
  const { keeper, shape } = formation(lineup.players.filter(p => p.starter));
  assert.equal(keeper?.number, 1);
  assert.equal(shape, '4-4-2');
});
