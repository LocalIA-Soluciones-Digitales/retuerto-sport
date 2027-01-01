import assert from 'node:assert/strict';
import test from 'node:test';
import { conceptoBase, cuando, lineasDelDia, mesesTemporada, telefonoWhatsapp, urgenciaDe, type Apunte } from '../components/gestion/economia/apuntes';
import { carriles, esDelEspacio, tituloReserva } from '../components/gestion/calendario/ocupacion';

const apunte = (id: string, x: Partial<Apunte> = {}): Apunte => ({ id, fecha: '2026-12-30', tipo: 'ingreso', concepto: `Cuota · ${id}`, importe_centimos: 9000, categoria_id: 'c', cuenta_id: 'b', tercero: null, documento: null, cargo_id: id, conciliado: false, ...x });

test('conceptoBase quita el nombre del jugador', () => {
  assert.equal(conceptoBase('Cuota 2026-27 (1er plazo) · Ane'), 'Cuota 2026-27 (1er plazo)');
  assert.equal(conceptoBase('Lotería Navidad · 2 × nº 123 · Jon'), 'Lotería Navidad');
  assert.equal(conceptoBase('Cuota de socio'), 'Cuota de socio');
});

test('lineasDelDia agrupa solo cobros automáticos iguales', () => {
  const l = lineasDelDia([apunte('1'), apunte('2'), apunte('3', { cargo_id: null }), apunte('4', { cuenta_id: 'caja' })]);
  assert.deepEqual(l.map(x => x.tipo), ['varios', 'uno', 'uno']);
  assert.equal(l[0]!.tipo === 'varios' && l[0]!.total, 18000);
});

test('urgencia y plazos', () => {
  const hoy = '2027-01-01';
  assert.equal(urgenciaDe(null, hoy), 'aldia');
  assert.equal(urgenciaDe('2027-01-01', hoy), 'aldia');
  assert.equal(urgenciaDe('2026-12-31', hoy), 'leve');
  assert.equal(urgenciaDe('2026-12-02', hoy), 'leve');
  assert.equal(urgenciaDe('2026-12-01', hoy), 'medio');
  assert.equal(urgenciaDe('2026-11-01', hoy), 'grave');
  assert.equal(cuando('2026-12-31', hoy), 'Venció hace 1 día');
  assert.equal(cuando('2027-01-03', hoy), 'Vence en 2 días');
});

test('meses de la temporada, de julio a junio', () => {
  const m = mesesTemporada('2026-2027');
  assert.equal(m.length, 12);
  assert.deepEqual([m[0], m[5], m[6], m[11]], ['2026-07', '2026-12', '2027-01', '2027-06']);
});

test('teléfono para WhatsApp', () => {
  assert.equal(telefonoWhatsapp('600 11 22 33'), '34600112233');
  assert.equal(telefonoWhatsapp('+34 600112233'), '34600112233');
  assert.equal(telefonoWhatsapp('0034600112233'), '34600112233');
  assert.equal(telefonoWhatsapp('1234'), null);
  assert.equal(telefonoWhatsapp(null), null);
});

test('ocupación: campo, carriles y título', () => {
  assert.ok(esDelEspacio('Ibarreta', 'Campo de Ibarreta'));
  assert.ok(!esDelEspacio('Por confirmar', 'Campo de Ibarreta'));
  assert.ok(!esDelEspacio('Arteagabeitia C.p.', 'Campo de Ibarreta'));
  const c = carriles([{ id: 'a', dia: 'd', desde: 0, hasta: 90 }, { id: 'b', dia: 'd', desde: 60, hasta: 120 }, { id: 'c', dia: 'd', desde: 120, hasta: 180 }]);
  assert.deepEqual(c.get('b'), { x: 0.5, ancho: 0.5 });
  assert.equal(c.has('c'), false);
  assert.equal(tituloReserva('Entrenamiento Cadete A', 'Cadete A'), 'Cadete A');
  assert.equal(tituloReserva('Entrenamiento', 'Cadete A'), 'Cadete A');
  assert.equal(tituloReserva('Partidos de liga (sábado)'), 'Partidos de liga (sábado)');
});
