import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyCapturedGoals, repairCapturedOwnGoals } from '../lib/fvf/captured-goals';
import { aggregatePlayers, clubSheetFrom, lineupFrom, type ClubSheet } from '../lib/fvf/players';
import { sidesOf, timelineOf } from '../lib/match-detail';
import type { Match } from '../lib/models';
import type { MatchSheet } from '../lib/fvf/parsers';

const home = [{ name: 'LOCAL, UNO', number: 9 }];
const away = [{ name: 'VISITANTE, UNO', number: 4 }];
const rows = [
  { name: home[0].name, minute: 10, home: 1, away: 0 },
  { name: away[0].name, minute: 20, home: 2, away: 0 },
  { name: home[0].name, minute: 30, home: 2, away: 1 },
  { name: away[0].name, minute: 40, home: 2, away: 2 },
];

test('cruza el autor con el incremento exacto del marcador en ambos equipos', () => {
  const result = classifyCapturedGoals(rows, home, away);
  assert.equal(result.consistent, true);
  assert.deepEqual(result.score, { home: 2, away: 2 });
  assert.deepEqual(result.goals.map(g => g.type), ['normal', 'own', 'own', 'normal']);
});

test('no inventa tipos si el incremento o la autoría son ambiguos', () => {
  for (const row of [
    { ...rows[0], home: 2 },
    { ...rows[0], away: 1 },
    { ...rows[0], name: 'DESCONOCIDO' },
  ]) assert.equal(classifyCapturedGoals([row], home, away).consistent, false);
  assert.equal(classifyCapturedGoals([rows[0]], home, [...away, home[0]]).consistent, false);
});

const team = (name: string, starters: typeof home) => ({ name, starters, bench: [], cards: [], subs: [] });
const sheet: MatchSheet = { actaId: 'test', home: team('Local', home), away: team('Visitante', away), goals: classifyCapturedGoals(rows, home, away).goals };
const verified = clubSheetFrom(sheet, 'home', 'code');
const existing: ClubSheet = {
  ...verified,
  goals: verified.goals.map(g => ({ ...g, type: g.minute === 10 ? 'penalty' : 'normal' })),
  rival: { ...verified.rival!, goals: verified.rival!.goals.map(g => ({ ...g, type: 'normal' })) },
};

test('reparación conservadora: mantiene penaltis, exige coincidencia y es idempotente', () => {
  const result = repairCapturedOwnGoals(existing, verified)!;
  assert.ok(result);
  assert.deepEqual(result.goals.map(g => g.type), ['penalty', 'own']);
  assert.deepEqual(result.rival!.goals.map(g => g.type), ['own', 'normal']);
  assert.deepEqual(repairCapturedOwnGoals(result, verified), result);
  assert.deepEqual(existing.goals.map(g => g.type), ['penalty', 'normal']);
  assert.equal(repairCapturedOwnGoals(existing, { ...verified, goals: verified.goals.slice(1) }), null);
  assert.equal(repairCapturedOwnGoals(existing, { ...verified, teamCode: 'other' }), null);
});

test('el gol en propia puerta no incrementa los goles del jugador y aparece una sola vez en la cronología', () => {
  const corrected = repairCapturedOwnGoals(existing, verified)!;
  const [player] = aggregatePlayers('local', [corrected], 90);
  assert.equal(player.goals, 1);
  assert.equal(player.ownGoals, 1);
  assert.equal(player.penaltyGoals, 1);
  assert.deepEqual(player.appearances[0].goalMinutes, [10]);
  const lineup = lineupFrom('local', corrected);
  const match = { id: 'test', clubSide: 'home', home: 'Local', away: 'Visitante', score: {home: 2, away: 2} } as Match;
  const events = timelineOf(match, lineup);
  assert.deepEqual(events.map(e => [e.side, e.goal, e.score]), [
    ['home', 'penalty', [1, 0]], ['home', 'own', [2, 0]],
    ['away', 'own', [2, 1]], ['away', 'normal', [2, 2]],
  ]);
  assert.equal(sidesOf(match, lineup).away.men[0].goals.filter(g => g.type === 'own').length, 1);
  const unresolved = { ...lineup, rival: { ...lineup.rival!, ownGoals: [{ minute: 20 }] } };
  assert.equal(timelineOf(match, unresolved).length, 4);
  assert.equal(sidesOf(match, unresolved).away.men[0].goals.filter(g => g.type === 'own').length, 0);
});
