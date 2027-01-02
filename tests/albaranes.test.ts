import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agrupar, numeroDePagina, partirFoto, separar, unir, type Hoja } from '../lib/albaranes/agrupar';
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

// Varios a la vez ------------------------------------------------------------------------------
const O = { propios: CLUB };
const hoja = (archivo: number, cajas: OcrCaja[], pagina = 1): Hoja => ({ id: `${archivo}-${pagina}`, archivo, nombre: `${archivo}.jpg`, pagina, cajas, alto: 1000 });
const albaran = (numero: string, total: string, extra = '') => doc(`PANADERIA EJEMPLO, S.L.      ${extra}`, 'CIF: B12345674', `ALBARAN Nº ${numero}        Fecha: 02/12/2026`, 'Descripción     Cantidad    Precio    Importe', `PAN             1           ${total}     ${total}`, `TOTAL ALBARAN                         ${total}`);
const forma = (hojas: Hoja[]) => agrupar(hojas, O).map(d => [d.hojas.map(h => h.id).join('+'), d.copias.map(h => h.id).join('+')]);
const FACTURA_1 = doc('DEPORTES EJEMPLO, S.L.      Pág. 1/2', 'CIF: B12345674', 'Factura nº: FV-2026/0012        Fecha: 14/11/2026', 'Descripción      Cantidad    Precio    Importe', 'BALON            10          20,00     200,00', 'Suma y sigue                            200,00');
const FACTURA_2 = doc('DEPORTES EJEMPLO, S.L.      Pág. 2/2', 'Factura nº: FV-2026/0012        Fecha: 14/11/2026', 'Descripción      Cantidad    Precio    Importe', 'CONOS            5           10,00     50,00', 'Base imponible    %IVA    Cuota', '250,00            21,00   52,50', 'TOTAL FACTURA                          302,50');

test('varios: albaranes distintos del mismo proveedor no se juntan, en fotos ni en un PDF', () => {
  assert.deepEqual(forma([hoja(0, albaran('540025', '45,00')), hoja(1, albaran('540026', '45,00'))]), [['0-1', ''], ['1-1', '']]);
  assert.deepEqual(forma([hoja(0, albaran('540025', '45,00')), hoja(0, albaran('540026', '12,00'), 2)]), [['0-1', ''], ['0-2', '']]);
});

test('varios: las hojas de una factura se unen aunque vengan desordenadas y con otro albarán en medio', () => {
  const d = agrupar([hoja(0, FACTURA_2), hoja(1, albaran('540025', '45,00')), hoja(2, FACTURA_1)], O);
  assert.deepEqual(d.map(x => x.hojas.map(h => h.id)), [['2-1', '0-1'], ['1-1']]);
  assert.equal(d[0]!.leido.total, 302.5);
  assert.equal(d[0]!.leido.lineas.length, 2);
});

test('varios: la misma foto dos veces cuenta una', () => {
  assert.deepEqual(forma([hoja(0, albaran('540025', '45,00')), hoja(1, albaran('540025', '45,00'))]), [['0-1', '1-1']]);
});

test('varios: las condiciones generales de un PDF van con su factura; una foto que no se entiende, aparte', () => {
  const letra = doc('CONDICIONES GENERALES DE VENTA', 'El comprador acepta las condiciones.');
  assert.deepEqual(forma([hoja(0, FACTURA), hoja(0, letra, 2)]), [['0-1+0-2', '']]);
  assert.deepEqual(forma([hoja(0, FACTURA), hoja(1, letra)]), [['0-1', ''], ['1-1', '']]);
});

test('varios: dos albaranes en una foto se parten, al lado o uno encima del otro; uno solo, no', () => {
  const a = albaran('540025', '45,00'), b = albaran('540026', '12,00');
  const lado = partirFoto(hoja(0, [...a, ...b.map(c => ({ ...c, x: c.x + 900 }))]), O), encima = partirFoto(hoja(0, [...a, ...b.map(c => ({ ...c, y: c.y + 400 }))]), O);
  for (const l of [lado, encima]) assert.deepEqual(agrupar(l, O).map(d => [d.leido.numero, d.leido.total]), [['540025', 45], ['540026', 12]]);
  assert.equal(partirFoto(hoja(0, FACTURA), O).length, 1);
});

test('varios: una factura que detalla sus albaranes es un solo documento', () => {
  const f = doc('DEPORTES EJEMPLO, S.L.', 'CIF: B12345674', 'Factura nº: FV-2026/0012        Fecha: 30/11/2026', 'Descripción      Cantidad    Precio    Importe',
    'Albarán: 7A-4446  Fecha: 20/11/2026', 'BALON            10          20,00     200,00', 'Albarán: 7A-4501  Fecha: 25/11/2026', 'CONOS            5           10,00     50,00', 'TOTAL FACTURA                          250,00');
  assert.equal(partirFoto(hoja(0, f), O).length, 1);
});

test('varios: se puede corregir a mano, uniendo y separando', () => {
  const [a, b] = agrupar([hoja(0, albaran('540025', '45,00')), hoja(1, albaran('540026', '12,00'))], O);
  const junto = unir(a!, b!, O);
  assert.equal(junto.hojas.length, 2);
  assert.deepEqual(separar(junto, O).map(d => d.leido.total), [45, 12]);
});

test('número de página: en una frase o en su casilla', () => {
  assert.deepEqual(numeroDePagina(doc('Hoja 2 de 3')), { n: 2, de: 3 });
  assert.deepEqual(numeroDePagina(doc('FECHA      PAGINA', '1/2/2026   1/2')), { n: 1, de: 2 });
  assert.equal(numeroDePagina(doc('Fecha 2/12')), null);
});
