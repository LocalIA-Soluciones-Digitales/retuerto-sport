import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aApunte, CLUB, memoriaProveedores, repetido } from '../lib/albaranes/apunte';
import { leerGasto, type OcrCaja } from '../lib/albaranes/ocr';

/** Documento inventado: cada renglón se parte en trozos separados por 2+ espacios, como los da el OCR. */
const doc = (...renglones: string[]): OcrCaja[] => renglones.flatMap((r, fila) =>
  [...r.matchAll(/\S+(?: \S+)*/g)].map(m => ({ text: m[0], x: m.index * 10, y: fila * 30, width: m[0].length * 10, height: 20 })));

const FACTURA = doc(
  'DEPORTES EJEMPLO, S.L.                      FACTURA',
  'CIF: B12345674',
  'Cliente: SD RETUERTO SPORT',
  'Factura nº: FV-2026/0012        Fecha: 14/11/2026',
  'Descripción              Cantidad    Precio    Importe',
  'BALON FUTBOL TALLA 5     10          20,00     200,00',
  'CONOS ENTRENAMIENTO      5           10,00     50,00',
  'Base imponible    %IVA    Cuota',
  '250,00            21,00   52,50',
  'TOTAL FACTURA                                  302,50',
);
const CATEGORIAS = [{ id: 'c-mat', clave: 'material', tipo: 'gasto' }, { id: 'c-equi', clave: 'equipaciones', tipo: 'gasto' }];
const gasto = (x: object) => ({ id: '1', fecha: '2026-11-14', tipo: 'gasto', importe_centimos: 30250, categoria_id: 'c-equi', tercero: 'Deportes Ejemplo', documento: 'FV-2026/0012', notas: 'CIF: B12345674', ...x });

test('factura: saca proveedor, CIF, número, fecha, IVA y total', () => {
  const g = leerGasto(FACTURA, { propios: CLUB });
  assert.equal(g.proveedor, 'DEPORTES EJEMPLO, S.L.');
  assert.deepEqual([g.tipo, g.cif, g.numero, g.fecha, g.total], ['factura', 'B12345674', 'FV-2026/0012', '2026-11-14', 302.5]);
  assert.deepEqual(g.iva, [{ tipo: 21, base: 250, cuota: 52.5 }]);
  assert.equal(g.lineas.length, 2);
});

test('el apunte sale relleno, en céntimos y con la categoría del club', () => {
  const b = aApunte(leerGasto(FACTURA, { propios: CLUB }), [], CATEGORIAS)!;
  assert.equal(b.fijos.importe_centimos, 30250);
  assert.equal(b.fijos.tipo, 'gasto');
  assert.equal(b.fijos.categoria_id, 'c-mat');
  assert.match(String(b.fijos.notas), /CIF: B12345674\nIVA 21 %: base 250,00 €, cuota 52,50 €/);
  assert.deepEqual(b.avisos, []);
});

test('el club nunca es el proveedor', () => {
  const g = leerGasto(doc('SD RETUERTO SPORT', 'ALBARAN 540025    Fecha: 02/12/2026', 'TOTAL    45,00'), { propios: CLUB });
  assert.doesNotMatch(g.proveedor ?? '', /retuerto/i);
});

test('memoria: reconoce por CIF y propone el nombre y la categoría del último gasto', () => {
  const m = memoriaProveedores([gasto({ fecha: '2026-09-01', categoria_id: 'c-mat' }), gasto({ id: '2' })]);
  assert.equal(m.length, 1);
  const g = leerGasto(FACTURA, { memoria: m, propios: CLUB });
  assert.deepEqual([g.proveedor, g.categoria], ['Deportes Ejemplo', 'c-equi']);
});

test('memoria: un CIF repetido en varios proveedores es el del club y no identifica a nadie', () => {
  const m = memoriaProveedores([gasto({}), gasto({ id: '2', tercero: 'Otra empresa' })]);
  assert.deepEqual(m.map(p => p.cif), [null, null]);
});

test('avisa si el documento ya está apuntado, y no si cambia el número', () => {
  const g = leerGasto(FACTURA, { propios: CLUB });
  assert.ok(repetido(g, [gasto({})]));
  assert.equal(repetido(g, [gasto({ documento: 'FV-2026/0013' })]), null);
  assert.match(aApunte(g, [gasto({})], CATEGORIAS)!.avisos.join(), /ya está apuntado/);
});

test('sin nada que leer no se inventa un apunte; si falta algo, lo dice', () => {
  assert.equal(aApunte(leerGasto(doc('hola que tal')), [], CATEGORIAS), null);
  const b = aApunte(leerGasto(doc('FERRETERIA EJEMPLO, S.L.', 'ALBARAN 540025', 'TOTAL    45,00'), { propios: CLUB }), [], CATEGORIAS)!;
  assert.match(b.avisos.join(), /la fecha/);
  assert.equal('fecha' in b.fijos, false);
});
