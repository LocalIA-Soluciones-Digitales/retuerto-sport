import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aBorrador, deBorrador, seVe } from '../components/gestion/borrador';
import { PRESENTACION } from '../components/gestion/presentacion';
import { avancePeriodo, enLaWeb, estadoPatrocinio, porPreparar, siguientePaso, situacionDoc, vigencia, type LineaTienda, type PedidoTienda } from '../components/gestion/resumenes';
import { RECURSOS, recurso, type ClaveRecurso } from '../lib/gestion/recursos';

const hoy = '2027-01-01';
const pedido = (id: string, estado: PedidoTienda['estado']): PedidoTienda => ({ id, estado, familia_id: 'f', jugador_id: null, total_centimos: 1000, notas: null, created_at: '' });
const linea = (pedido_id: string, nombre: string, talla: string | null, cantidad = 1, personalizacion: string | null = null): LineaTienda => ({ id: `${pedido_id}${nombre}${talla}`, pedido_id, producto_id: null, nombre, talla, personalizacion, cantidad, precio_centimos: 100 });

test('tienda: solo se prepara lo pagado, sumado por talla y en orden', () => {
  const l = porPreparar([pedido('a', 'pagado'), pedido('b', 'pagado'), pedido('c', 'pendiente_pago')],
    [linea('a', 'Sudadera', 'M'), linea('b', 'Sudadera', '12', 2, 'ANE 7'), linea('b', 'Sudadera', 'M'), linea('c', 'Sudadera', 'M', 9), linea('a', 'Gorra', null)]);
  assert.deepEqual(l.map(p => [p.producto, p.total]), [['Sudadera', 4], ['Gorra', 1]]);
  assert.deepEqual(l[0]!.tallas, [{ talla: '12', cantidad: 2, nombres: ['ANE 7 ×2'] }, { talla: 'M', cantidad: 2, nombres: [] }]);
});

test('tienda: un pedido sin pagar no se puede pasar de estado a mano', () => {
  assert.equal(siguientePaso('pendiente_pago'), null);
  assert.equal(siguientePaso('pagado'), 'preparado');
  assert.equal(siguientePaso('preparado'), 'entregado');
});

test('patrocinio: un acuerdo activo con la fecha pasada cuenta como vencido', () => {
  assert.equal(estadoPatrocinio({ estado: 'activo', fin: '2026-12-31' }, hoy), 'vencido');
  assert.equal(estadoPatrocinio({ estado: 'activo', fin: hoy }, hoy), 'activo');
  assert.equal(estadoPatrocinio({ estado: 'activo', fin: null }, hoy), 'activo');
  assert.equal(avancePeriodo('2026-01-01', '2028-01-01', hoy), 0.5);
  assert.equal(avancePeriodo(null, '2028-01-01', hoy), null);
});

test('patrocinio: reconoce a los que ya salen en la web', () => {
  assert.equal(enLaWeb('Loizaga Construcciones')?.logo, '/patrocinadores/loizaga.svg');
  assert.equal(enLaWeb('Pollito · Cervecería tradicional')?.logo, '/patrocinadores/pollito.png');
  assert.equal(enLaWeb('Talleres Pérez'), null);
  assert.equal(enLaWeb(''), null);
});

test('documentos y certificados: caducado manda sobre validado', () => {
  assert.equal(situacionDoc({ estado: 'validado', caduca: '2026-12-31' }, hoy), 'caducado');
  assert.equal(situacionDoc({ estado: 'validado', caduca: '2027-01-20' }, hoy), 'pronto');
  assert.equal(situacionDoc({ estado: 'validado', caduca: null }, hoy), 'bien');
  assert.equal(situacionDoc({ estado: 'entregado', caduca: null }, hoy), 'revisar');
  assert.equal(situacionDoc({ estado: 'rechazado', caduca: null }, hoy), 'rechazado');
  assert.deepEqual([vigencia(null, hoy), vigencia('2027-01-31', hoy), vigencia('2027-02-01', hoy)], ['falta', 'pronto', 'bien']);
});

test('formularios: los bloques solo nombran campos que existen', () => {
  for (const clave of Object.keys(RECURSOS) as ClaveRecurso[]) {
    const r = recurso(clave), p = PRESENTACION[r.tabla];
    assert.ok(p, `falta la presentación de ${clave}`);
    const claves = p.bloques.flatMap(([, c]) => c);
    assert.equal(new Set(claves).size, claves.length, `${clave}: campo repetido`);
    for (const c of claves) assert.ok(r.campos.some(x => x.clave === c), `${clave}.${c}`);
  }
});

test('formularios: un campo que no se ve no se exige y se guarda vacío', () => {
  const r = recurso('avisos'), b = { ...aBorrador(r, null), titulo: 'Hola' };
  assert.equal(seVe(r.campos.find(c => c.clave === 'equipo_id')!, b), false);
  const bien = deBorrador(r, { ...b, equipo_id: 'x' }, true);
  assert.equal(bien.error, undefined);
  assert.equal(bien.datos.equipo_id, null);
  assert.match(deBorrador(r, { ...b, destino: 'equipo' }, true).error ?? '', /Equipo/);
});

test('formularios: un anuncio no se guarda con fotos a medio subir', () => {
  const r = recurso('avisos'), b = { ...aBorrador(r, null), titulo: 'Hola' };
  assert.deepEqual(deBorrador(r, b, true).datos.imagenes, []);
  assert.match(deBorrador(r, { ...b, imagenes: ['a', 'subiendo:x'] }, true).error ?? '', /subiendo/);
  assert.deepEqual(deBorrador(r, { ...b, imagenes: ['b', 'a'] }, true).datos.imagenes, ['b', 'a']);
});

test('formularios: número de lotería de 5 cifras e importes vacíos con su valor por defecto', () => {
  const r = recurso('loteria_sorteos'), b = { ...aBorrador(r, null), nombre: 'Navidad', fecha_sorteo: '2027-12-22', numero: '123', precio_centimos: '5', juega_centimos: '4', unidades_total: '100' };
  assert.match(deBorrador(r, b, true).error ?? '', /5 cifras/);
  const { datos, error } = deBorrador(r, { ...b, numero: '01234' }, true);
  assert.equal(error, undefined);
  assert.equal(datos.numero, '01234');
  const ev = recurso('eventos');
  assert.equal(deBorrador(ev, { ...aBorrador(ev, null), titulo: 'Cena', inicio: '2027-06-18T21:00', precio_centimos: '' }, true).datos.precio_centimos, 0);
  const pat = recurso('patrocinadores');
  assert.equal(deBorrador(pat, { ...aBorrador(pat, null), nombre: 'X', importe_centimos: '' }, true).datos.importe_centimos, 0);
});
