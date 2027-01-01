import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LISTA_ROLES, paginaInicial, puedeVer, seccionesVisibles } from '../lib/gestion/roles';

const rutas = (...roles: string[]) => seccionesVisibles(roles).map(s => s.href);

test('fisio: solo ve fisioterapia y empieza en su jornada de hoy', () => {
  assert.deepEqual(rutas('fisio'), ['/gestion/fisio/hoy', '/gestion/fisio', '/gestion/fisio/lesiones', '/gestion/fisio/disponibilidad']);
  assert.equal(paginaInicial(['fisio']), '/gestion/fisio/hoy');
  assert.equal(puedeVer(['fisio'], '/gestion'), false);
  assert.equal(puedeVer(['fisio'], '/gestion/material'), false);
  assert.equal(puedeVer(['fisio'], '/gestion/fisio/jugador/x'), true);
});

test('directivo (presidencia): ve la gestión del club, nada de fisio ni de administración', () => {
  const r = rutas('presidencia');
  assert.ok(r.includes('/gestion') && r.includes('/gestion/contabilidad') && r.includes('/gestion/familias') && r.includes('/gestion/accesos'));
  assert.ok(!rutas('entrenador').includes('/gestion/accesos'));
  assert.ok(!r.some(h => h.startsWith('/gestion/fisio')));
  assert.ok(!r.includes('/gestion/usuarios') && !r.includes('/gestion/ajustes'));
});

test('las preguntas del chat y el registro de cambios solo los ve administración', () => {
  for (const ruta of ['/gestion/preguntas', '/gestion/auditoria']) {
    assert.ok(puedeVer(['admin'], ruta));
    for (const rol of LISTA_ROLES.filter(r => r !== 'admin')) assert.equal(puedeVer([rol], ruta), false, `${rol} ${ruta}`);
  }
});

test('sin roles (familia) no se ve ninguna sección del panel', () => {
  assert.deepEqual(rutas(), []);
  assert.equal(puedeVer([], '/gestion'), false);
});

test('la página inicial siempre es una sección que el rol puede ver', () => {
  for (const rol of ['admin', 'presidencia', 'entrenador', 'fisio', 'loteria']) assert.ok(puedeVer([rol], paginaInicial([rol])), rol);
});
