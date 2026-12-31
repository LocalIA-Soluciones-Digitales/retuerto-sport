import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leagueSchedule } from '../lib/league-schedule';
import { leagueMatchLinks } from '../lib/match-detail';
import type { Match, LeagueResult } from '../lib/models';

const m: Match = { id: 's-j34', teamId: 's', competitionId: 'group', round: 34, date: '2027-05-23T12:00:00+02:00', timeTbd: true, home: 'Retuerto B', away: 'Rival B', clubSide: 'home', venue: '', status: 'scheduled', source: 'FVF', updatedAt: '', confirmation: 'confirmed' };
const r: LeagueResult = { id: 'official', competitionId: 'group', round: 34, date: null, home: 'Other A', away: 'Other B', status: 'pending' };

test('las jornadas futuras muestran todos los cruces conocidos y enlazan el partido del club', () => {
  const result = leagueSchedule([r], [m], 'group');
  assert.equal(result.length, 2);
  assert.equal(result.find(x => x.teamId === 's')?.timeTbd, true);
  assert.deepEqual(leagueMatchLinks(result, [m]), { 's-j34': '/partidos/s-j34' });
  assert.equal(result.every(x => x.score === undefined), true);
});

test('la sincronización completa añade los cruces sin duplicar el partido del club', () => {
  const result = leagueSchedule([r, { ...m, id: 'actual', status: 'finished', score: { home: 2, away: 1 } }], [m], 'group');
  assert.equal(result.length, 2);
  assert.equal(result.find(x => x.teamId === 's')?.score?.home, 2);
  assert.deepEqual(leagueMatchLinks(result, [m]), { actual: '/partidos/s-j34' });
});

test('conserva una hora oficial publicada cuando la ficha del equipo solo trae el día', () => {
  const official: LeagueResult = { ...m, id: 'group', date: '2027-05-23T18:45:00+02:00', timeTbd: false };
  const [fixture] = leagueSchedule([official], [m], 'group');
  assert.equal(fixture.date, official.date);
  assert.equal(fixture.timeTbd, false);
});
