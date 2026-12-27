import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aIso, aMinutos, ajustar, diaIso, diasSemana, enMadrid, hhmm } from '../lib/gestion/calendario';

test('ida y vuelta entre hora de Madrid e instante, en invierno y en verano', () => {
  assert.equal(aIso('2026-12-28', 17 * 60), '2026-12-28T16:00:00.000Z');
  assert.equal(aIso('2027-07-05', 9 * 60 + 30), '2027-07-05T07:30:00.000Z');
  assert.deepEqual(enMadrid('2026-12-28T16:00:00.000Z'), { dia: '2026-12-28', min: 17 * 60 });
  assert.deepEqual(enMadrid('2027-07-05T07:30:00+00:00'), { dia: '2027-07-05', min: 9 * 60 + 30 });
});

test('cambio de hora de marzo: las 10:00 siguen siendo las 10:00', () => {
  assert.equal(aIso('2027-03-28', 10 * 60), '2027-03-28T08:00:00.000Z');
  assert.equal(aIso('2027-03-27', 10 * 60), '2027-03-27T09:00:00.000Z');
});

test('semana, día ISO y redondeos', () => {
  assert.deepEqual(diasSemana('2026-12-28'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(diaIso('2026-12-28'), 1);
  assert.equal(diaIso('2027-01-03'), 7);
  assert.equal(ajustar(68), 75);
  assert.equal(ajustar(52), 45);
  assert.equal(hhmm(17 * 60 + 5), '17:05');
  assert.equal(aMinutos('16:30:00'), 990);
});
