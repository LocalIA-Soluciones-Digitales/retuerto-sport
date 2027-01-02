import assert from 'node:assert/strict';
import test from 'node:test';
import type { Match } from '../lib/models';
import { awaitingResult, byDate, homeSchedule, isNext, isPlaying, isUpcoming, liveStatus, withLiveStatus } from '../lib/schedule';
import { weekendMatches } from '../lib/insights';
import { parseTeamPage } from '../lib/fvf/parsers';

const now = Date.parse('2027-01-10T12:00:00+01:00');
const base: Omit<Match, 'id' | 'date' | 'status'> = {
  teamId: 'alevin-2016-a', competitionId: 'c1', round: 1, home: 'Retuerto', away: 'Rival', clubSide: 'home',
  venue: 'Ibarreta', source: 'test', updatedAt: '2027-01-01T00:00:00Z', confirmation: 'confirmed',
};
const match = (id: string, date: string | null, status: Match['status'], score?: Match['score']): Match =>
  ({ ...base, id, date, status, ...(score ? { score } : {}) });

test('un partido ya pasado que la sincronización dejó como «programado» no es próximo', () => {
  const stale = match('a', '2027-01-04T11:00:00+01:00', 'scheduled');
  assert.equal(isUpcoming(stale, now), false);
  assert.equal(liveStatus(stale, now), 'pending');
  assert.equal(awaitingResult(stale, now), true);
  assert.equal(homeSchedule([stale], now).upcoming.length, 0);
  assert.equal(weekendMatches([stale], now).length, 0);
});

test('un partido en juego (menos de 2 h desde el inicio) sigue en la agenda', () => {
  const live = match('b', '2027-01-10T10:30:00+01:00', 'scheduled');
  assert.equal(isUpcoming(live, now), true);
  assert.equal(liveStatus(live, now), 'scheduled');
});

test('al llegar la hora de inicio, el próximo partido es el siguiente y el que empieza está en juego', () => {
  const started = match('n1', '2027-01-10T12:00:00+01:00', 'scheduled');
  const later = match('n2', '2027-01-10T18:00:00+01:00', 'scheduled');
  assert.deepEqual([started, later].filter(item => isNext(item, now)).map(item => item.id), ['n2']);
  assert.equal(isNext(started, now - 60_000), true);
  assert.equal(isPlaying(started, now), true);
  assert.equal(isPlaying(later, now), false);
  assert.equal(isPlaying({ ...started, timeTbd: true }, now), false);
});

test('a las 2 h del inicio deja de ser próximo y queda pendiente de resultado', () => {
  const justEnded = match('b2', '2027-01-10T09:55:00+01:00', 'scheduled');
  assert.equal(isUpcoming(justEnded, now), false);
  assert.equal(withLiveStatus([justEnded], now)[0].status, 'pending');
});

test('un partido con marcador siempre está finalizado y nunca se inventa un resultado', () => {
  const done = match('c', '2027-01-03T11:00:00+01:00', 'scheduled', { home: 2, away: 1 });
  assert.equal(liveStatus(done, now), 'finished');
  const [fixed] = withLiveStatus([match('d', '2027-01-03T11:00:00+01:00', 'scheduled')], now);
  assert.equal(fixed.status, 'pending');
  assert.equal(fixed.score, undefined);
});

test('los aplazados y los partidos sin fecha no son próximos ni pendientes de resultado', () => {
  assert.equal(liveStatus(match('e', '2027-01-03T11:00:00+01:00', 'postponed'), now), 'postponed');
  assert.equal(awaitingResult(match('e', '2027-01-03T11:00:00+01:00', 'postponed'), now), false);
  const noDate = match('f', null, 'pending');
  assert.equal(isUpcoming(noDate, now), false);
  assert.equal(awaitingResult(noDate, now), false);
});

test('ordena por instante real aunque cambie el horario de verano', () => {
  // 01:30 +02:00 (23:30 UTC del día anterior) es anterior a 00:45 +01:00 (23:45 UTC).
  const summer = match('g', '2026-10-25T01:30:00+02:00', 'scheduled');
  const winter = match('h', '2026-10-25T00:45:00+01:00', 'scheduled');
  assert.deepEqual([winter, summer].sort(byDate).map(item => item.id), ['g', 'h']);
});

test('los últimos resultados son solo partidos con marcador', () => {
  const list = [
    match('i', '2027-01-09T11:00:00+01:00', 'finished', { home: 1, away: 0 }),
    match('j', '2027-01-09T13:00:00+01:00', 'scheduled'),
  ];
  assert.deepEqual(homeSchedule(list, now).recent.map(item => item.id), ['i']);
});

test('ficha de equipo: si la federación omite el rival, la fecha no se toma por su nombre', () => {
  const html = `<table><tr><td><h5>4</h5></td><td><h5>RETUERTO </h5> <h5 style="font-size:12px;">14-11-2026 &nbsp;</h5></td><td><h5> - </h5></td></tr>
  <tr><td><h5>5</h5></td><td><h5>LEKEITIO </h5> <h5>RETUERTO </h5> <h5 style="font-size:12px;">21-11-2026 &nbsp;10:00</h5></td><td><h5> - </h5></td></tr></table>`;
  const page = parseTeamPage(html);
  assert.deepEqual(page.fixtures[0], { round: 4, home: 'RETUERTO', away: '', date: '14-11-2026', time: null, score: null });
  assert.deepEqual(page.fixtures[1], { round: 5, home: 'LEKEITIO', away: 'RETUERTO', date: '21-11-2026', time: '10:00', score: null });
});
