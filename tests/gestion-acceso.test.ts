import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destinoSeguro, entroConEnlace, errorContrasenaNueva } from '../lib/gestion/acceso';

test('tras entrar solo se va a páginas propias', () => {
  for (const ok of ['/gestion', '/gestion/cuenta', '/mi-club/pagos', '/acceso/contrasena']) assert.equal(destinoSeguro(ok), ok);
  for (const no of ['https://example.com', '//example.com', '/gestionar', '/acceso', '/acceso/contrasena/x', '/mi-club/../x', '/gestion?x=1', null, undefined]) assert.equal(destinoSeguro(no), '');
});

test('sin la contraseña actual solo vale un enlace del correo reciente', () => {
  const ahora = Date.UTC(2027, 0, 1, 12);
  const hace = (min: number) => ahora / 1000 - min * 60;
  assert.equal(entroConEnlace([{ method: 'recovery', timestamp: hace(2) }], ahora), true);
  assert.equal(entroConEnlace([{ method: 'otp', timestamp: hace(29) }], ahora), true);
  assert.equal(entroConEnlace([{ method: 'otp', timestamp: hace(31) }], ahora), false);
  assert.equal(entroConEnlace([{ method: 'password', timestamp: hace(1) }], ahora), false);
  assert.equal(entroConEnlace(['otp'], ahora), false);
  assert.equal(entroConEnlace(undefined, ahora), false);
});

test('la contraseña nueva: mínimo ocho caracteres y repetida igual', () => {
  assert.match(errorContrasenaNueva('corta', 'corta')!, /8 caracteres/);
  assert.match(errorContrasenaNueva('larga-de-sobra', 'otra-distinta')!, /no coinciden/);
  assert.equal(errorContrasenaNueva('larga-de-sobra', 'larga-de-sobra'), null);
});
