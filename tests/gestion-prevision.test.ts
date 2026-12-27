import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prever } from '../components/gestion/economia/prevision';

const meses = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06']
  .map((mes, i) => ({ mes, ingresos: i < 6 ? 1000 : 0, gastos: i < 6 ? 600 : 0 }));

test('sin presupuesto, proyecta el ritmo de los meses cerrados', () => {
  const p = prever(meses, '2026-12', 0, 0);
  assert.equal(p.reales, 6);
  assert.equal(p.restantes, 6);
  assert.equal(p.ritmoIngresos, 1000);
  assert.equal(p.ingresosCierre, 12000);
  assert.equal(p.gastosCierre, 7200);
  assert.equal(p.metodoIngresos, 'ritmo');
  assert.equal(p.meses.filter(m => m.previsto).length, 6);
});

test('con presupuesto pendiente, reparte lo que falta', () => {
  const p = prever(meses, '2026-12', 18000, 6000);
  assert.equal(p.metodoIngresos, 'presupuesto');
  assert.equal(p.ingresosCierre, 18000);
  // El gasto ya superó el presupuesto (3600 < 6000 no): falta 2400 → 400/mes.
  assert.equal(p.gastosCierre, 6000);
});

test('temporada cerrada: no hay previsión', () => {
  const p = prever(meses, '2027-07', 0, 0);
  assert.equal(p.restantes, 0);
  assert.equal(p.metodoGastos, 'cerrada');
  assert.equal(p.resultadoCierre, 2400);
});
