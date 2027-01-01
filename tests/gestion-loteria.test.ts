import assert from 'node:assert/strict';
import test from 'node:test';
import { cuentaTalonario, dineroSorteo, otroNumero, porSemanas, situacionDe, sorteoInicial, type Pedido, type ResumenSorteo, type Talonario } from '../components/gestion/economia/loteria';

const t = (x: Partial<Talonario> = {}): Talonario => ({ id: 't', sorteo_id: 's', responsable: 'Ane', jugador_id: null, familia_id: null, unidades: 25, devueltas: 4, cobrado_centimos: 0, entregado: '2026-12-02', liquidado: false, ...x });
const p = (x: Partial<Pedido> = {}): Pedido => ({ id: 'p', sorteo_id: 's', familia_id: null, nombre: 'Jon', telefono: null, unidades: 2, importe_centimos: 1000, estado: 'reservado', canal: 'club', created_at: '2026-12-31T23:30:00Z', ...x });
const sorteo = (x: Partial<ResumenSorteo> = {}) => ({ id: 's', fecha_sorteo: '2027-01-06', formato: 'participacion', precio_centimos: 500, juega_centimos: 400, activo: true, asignadas: 21, vendidas_pedidos: 2, ...x }) as ResumenSorteo;

test('un talonario debe lo no devuelto menos lo entregado', () => {
  assert.deepEqual(cuentaTalonario(t(), 500), { vendidas: 21, total: 10500, debe: 10500, sobra: 0 });
  assert.deepEqual(cuentaTalonario(t({ cobrado_centimos: 11000 }), 500), { vendidas: 21, total: 10500, debe: 0, sobra: 500 });
  assert.equal(situacionDe(t(), 500), 'nada');
  assert.equal(situacionDe(t({ cobrado_centimos: 100 }), 500), 'parte');
  assert.equal(situacionDe(t({ cobrado_centimos: 10500 }), 500), 'cerrar');
  assert.equal(situacionDe(t({ liquidado: true }), 500), 'liquidado');
});

test('el dinero del sorteo: lo liquidado ya no debe y lo cancelado no cuenta', () => {
  const d = dineroSorteo(sorteo(), [t({ cobrado_centimos: 500 }), t({ liquidado: true, cobrado_centimos: 10000 })], [p(), p({ estado: 'pagado' }), p({ estado: 'entregado' }), p({ estado: 'cancelado' })]);
  assert.equal(d.cobrado, 10500 + 2000);
  assert.equal(d.debenTalonarios, 10000);
  assert.equal(d.debenPedidos, 1000);
  assert.equal(d.juega, 23 * 400);
});

test('semanas: por día de Madrid y sin contar dos veces', () => {
  const w = porSemanas(sorteo(), [t()], [p(), p({ estado: 'cancelado' })], '2027-01-01');
  assert.equal(w.length, 8);
  assert.equal(w.at(-1)!.hasta, '2027-01-01');
  assert.equal(w.at(-1)!.pedidos, 2);
  assert.equal(w.reduce((n, x) => n + x.talonarios, 0), 21);
});

test('se abre el próximo sorteo activo; si no, el último', () => {
  const a = { id: 'a', activo: true, fecha_sorteo: '2026-12-22' }, b = { id: 'b', activo: true, fecha_sorteo: '2027-01-06' }, c = { id: 'c', activo: false, fecha_sorteo: '2027-01-03' };
  assert.equal(sorteoInicial([b, a, c], '2027-01-01'), b);
  assert.equal(sorteoInicial([b, a, c], '2027-01-06'), b);
  assert.equal(sorteoInicial([a, b, c], '2027-02-01'), b);
  assert.equal(sorteoInicial([], '2027-02-01'), undefined);
});

test('otro número: copia fecha y precios, no el número ni las unidades', () => {
  assert.deepEqual(otroNumero(sorteo({ nombre: 'Navidad', numero: '27419', unidades_total: 1200, venta_online: true })),
    { nombre: 'Navidad', fecha_sorteo: '2027-01-06', formato: 'participacion', precio_centimos: 500, juega_centimos: 400 });
});
