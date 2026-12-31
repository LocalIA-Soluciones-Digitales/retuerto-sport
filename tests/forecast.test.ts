import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeRows, attackOf, check, defenceOf, fit, outcome, remaining, simulate, type Played } from '../lib/forecast';

const game = (home: string, away: string, h: number, a: number, day = 1): Played => ({ home, away, h, a, date: `2026-10-${String(day).padStart(2, '0')}` });
const row = (club: string, points: number) => ({ club, points, for: points, against: 0 });
const league = [game('A', 'B', 5, 0), game('B', 'C', 1, 1, 2), game('C', 'A', 0, 4, 3), game('A', 'C', 3, 1, 4), game('B', 'A', 0, 3, 5)];

test('el equipo que golea tiene más ataque y mejor defensa, sin irse al extremo', () => {
  const model = fit(league);
  assert.ok(attackOf(model, 'A') > 1.2 && attackOf(model, 'A') < 3);
  assert.ok(defenceOf(model, 'A') < 1 && attackOf(model, 'B') < 1);
  assert.equal(attackOf(model, 'desconocido'), 1);
});

test('las probabilidades suman 1 y el campo ayuda', () => {
  const model = fit(league), home = outcome(model, 'A', 'B'), away = outcome(model, 'B', 'A');
  assert.ok(Math.abs(home.home + home.draw + home.away - 1) < 1e-9);
  assert.ok(home.home > away.away && home.home > .6);
});

test('partidos que quedan: ida y vuelta, una vuelta y tres vueltas; sin descansos', () => {
  const clubs = ['A', 'B', 'C'];
  const double = remaining(clubs, [game('A', 'B', 1, 0)], [{ home: 'A', away: 'B' }, { home: 'B', away: 'A' }, { home: 'A', away: 'Descansa' }]);
  assert.equal(double.length, 5);
  assert.ok(!double.some(match => match.home === 'A' && match.away === 'B'));
  const single = remaining(clubs, [game('A', 'B', 1, 0)], [{ home: 'A', away: 'B' }, { home: 'C', away: 'A' }]);
  assert.deepEqual(single, [{ home: 'C', away: 'A' }, { home: 'B', away: 'C', neutral: true }]);
  assert.equal(remaining(clubs, [], [{ home: 'A', away: 'B' }, { home: 'B', away: 'A' }, { home: 'A', away: 'B' }]).length, 9);
});

test('la simulación es repetible, suma 1 y respeta lo que ya está decidido', () => {
  const model = fit(league), table = [row('A', 30), row('B', 4), row('C', 1)];
  const left = [{ home: 'B', away: 'C' }], first = simulate(model, table, left, 'A', 500);
  assert.deepEqual(first, simulate(model, table, left, 'A', 500));
  assert.deepEqual(first.positions, [1, 0, 0]);
  const second = simulate(model, table, left, 'B', 500);
  assert.ok(Math.abs(second.positions.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.equal(second.positions[0], 0);
});

test('el examen solo usa partidos anteriores y los retirados no compiten', () => {
  assert.equal(check([league], 6, 3).matches, 0);
  assert.equal(check([[...league, game('A', 'B', 2, 0, 9)]], 6, 3).matches, 1);
  assert.equal(activeRows([{ played: 9 }, { played: 0 }]).length, 1);
  assert.equal(activeRows([{ played: 1 }, { played: 0 }]).length, 2);
});
