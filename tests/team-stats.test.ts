import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evolution, pointsBlocks, sideSummary } from '../lib/team-stats';
import { timeline } from '../lib/insights';
import type { Match, LeagueResult, Standing } from '../lib/models';

function match(round: number, home: number, away: number, clubSide: 'home' | 'away' = 'home'): Match {
  return { id: String(round), teamId: 'club', competitionId: 'test', round, date: `2026-09-${String(round).padStart(2, '0')}T12:00:00Z`, home: clubSide === 'home' ? 'Club' : 'Rival', away: clubSide === 'home' ? 'Rival' : 'Club', clubSide, venue: '', status: 'finished', score: { home, away }, source: 'test', updatedAt: '', confirmation: 'confirmed' };
}
const row = (club: string, position: number): Standing => ({ club, position, played: 2, won: 1, drawn: 0, lost: 1, for: 1, against: 1, points: 3 });
const game = (r: number, home: string, away: string, h: number, a: number): LeagueResult => ({ id: `${r}-${home}`, competitionId: 'test', round: r, date: null, home, away, status: 'finished', score: { home: h, away: a } });

test('bloques por jornada real: aplazados y resultados fuera de orden no se cuentan dos veces ni como derrotas', () => {
  const games = [match(6, 1, 0), match(1, 2, 0), match(3, 1, 1), match(7, 1, 0, 'away')];
  const blocks = pointsBlocks(timeline(games));
  assert.deepEqual(blocks.map(({ start, played, points, possible, complete }) => ({ start, played, points, possible, complete })), [
    { start: 1, played: 2, points: 4, possible: 6, complete: false },
    { start: 6, played: 2, points: 3, possible: 6, complete: false },
  ]);
  assert.equal(sideSummary(timeline(games), 'away').lost, 1);
});

test('histórico de puestos solo con jornadas completas; no confunde el último parcial con posición oficial', () => {
  const table = ['Club', 'Rival', 'Otro', 'Cuarto'].map(row);
  const games = [game(1, 'Club', 'Rival', 2, 0), game(1, 'Otro', 'Cuarto', 0, 0), game(2, 'Club', 'Otro', 1, 0), game(2, 'Rival', 'Cuarto', 0, 0), game(3, 'Club', 'Cuarto', 0, 1)];
  const e = evolution([match(1, 2, 0), match(2, 1, 0), match(3, 0, 1)], games, table);
  assert.equal(e.kind, 'position');
  assert.deepEqual(e.points.map(p => p.round), [1, 2]);
  assert.equal(e.points.at(-1)?.value, 1);
  assert.equal(evolution([match(1, 2, 0), match(2, 1, 0)], games.slice(0, 1), table).kind, 'points');
});
