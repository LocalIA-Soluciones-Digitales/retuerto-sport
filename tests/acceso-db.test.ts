// Solicitudes de acceso: quién las crea, quién las resuelve y qué fichas crean.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { EMAIL, crearBd, type TestDb } from './db-helpers';

let t: TestDb;
before(async () => { t = await crearBd(); });

const rechaza = async (p: Promise<unknown>, patron: RegExp) => {
  await assert.rejects(p, (e: Error) => { assert.match(e.message, patron); return true; });
};
const pedir = (email: string, tipo = 'familia', nombre = 'Ane Prueba') =>
  t.rpc<string>('service_role', 'retuerto_servicio_acceso_solicitar', { p_datos: { nombre, email, tipo, telefono: '600000000', detalle: 'Cadete A' } });
const idDe = async (email: string) => (await t.one<{ id: string }>('select id from retuerto.acceso_solicitudes where email = $1 order by created_at desc limit 1', [email])).id;

test('solo el servidor registra solicitudes y consulta emails', async () => {
  for (const quien of ['anon', 'familia', 'presidencia'] as const) {
    await rechaza(t.rpc(quien, 'retuerto_servicio_acceso_solicitar', { p_datos: {} }), /permission denied/);
    await rechaza(t.rpc(quien, 'retuerto_servicio_acceso_email', { p_email: 'x@y.es' }), /permission denied/);
  }
  await rechaza(t.rpc('anon', 'retuerto_acceso_listar'), /permission denied/);
});

test('una pendiente por email, sin pisar la primera; con ficha no se guarda', async () => {
  assert.equal(await pedir(' Ane@Ejemplo.com '), 'recibida');
  assert.equal(await pedir('ane@ejemplo.com', 'personal', 'Otra Persona'), 'recibida');
  const filas = await t.all<{ nombre: string; tipo: string }>(`select nombre, tipo from retuerto.acceso_solicitudes where email = 'ane@ejemplo.com'`);
  assert.deepEqual(filas, [{ nombre: 'Ane Prueba', tipo: 'familia' }]);
  assert.equal(await pedir(EMAIL.familia), 'registrado');
  assert.equal(await t.rpc('service_role', 'retuerto_servicio_acceso_email', { p_email: 'nadie@ejemplo.com' }), null);
  await rechaza(pedir('sin-arroba'), /check constraint/);
});

test('ni familia, ni entrenador, ni tesorería las ven o resuelven; nadie escribe la tabla a mano', async () => {
  const id = await idDe('ane@ejemplo.com');
  for (const quien of ['familia', 'entrenador', 'tesoreria'] as const) {
    await rechaza(t.rpc(quien, 'retuerto_acceso_listar'), /permiso/);
    await rechaza(t.rpc(quien, 'retuerto_acceso_resolver', { p_id: id, p_aceptar: true }), /permiso/);
  }
  await rechaza(t.como('presidencia', () => t.all(`update retuerto.acceso_solicitudes set email = 'otro@ejemplo.com'`)), /permission denied/);
});

test('la junta acepta a una familia: nueva, o en una que ya existe', async () => {
  const lista = await t.rpc<{ pendientes: { email: string }[]; familias: { id: string }[] }>('presidencia', 'retuerto_acceso_listar');
  assert.equal(lista.pendientes.length, 1);
  assert.equal(await t.rpc('presidencia', 'retuerto_acceso_pendientes'), 1);
  const id = await idDe('ane@ejemplo.com');
  await t.rpc('presidencia', 'retuerto_acceso_resolver', { p_id: id, p_aceptar: true, p_datos: { familia_nombre: 'Familia Prueba' } });
  const f = await t.one<{ nombre: string }>(`select f.nombre from retuerto.familias f join retuerto.familia_tutores ft on ft.familia_id = f.id where ft.email = 'ane@ejemplo.com'`);
  assert.equal(f.nombre, 'Familia Prueba');
  assert.equal(await t.rpc('service_role', 'retuerto_servicio_acceso_email', { p_email: 'ANE@ejemplo.com' }), 'alta');
  await rechaza(t.rpc('presidencia', 'retuerto_acceso_resolver', { p_id: id, p_aceptar: false }), /ya está resuelta/);

  await pedir('jon@ejemplo.com');
  const familia = lista.familias[0]!.id;
  await t.rpc('secretaria', 'retuerto_acceso_resolver', { p_id: await idDe('jon@ejemplo.com'), p_aceptar: true, p_datos: { familia_id: familia } });
  assert.equal((await t.one<{ familia_id: string }>(`select familia_id from retuerto.familia_tutores where email = 'jon@ejemplo.com'`)).familia_id, familia);
});

test('personal: lo acepta la junta, no secretaría, y sin repartir admin ni fisio', async () => {
  await pedir('mister@ejemplo.com', 'personal');
  const p_id = await idDe('mister@ejemplo.com');
  await rechaza(t.rpc('secretaria', 'retuerto_acceso_resolver', { p_id, p_aceptar: true, p_datos: { rol: 'entrenador' } }), /permiso/);
  await rechaza(t.rpc('presidencia', 'retuerto_acceso_resolver', { p_id, p_aceptar: true }), /función/);
  for (const rol of ['admin', 'fisio']) await rechaza(t.rpc('presidencia', 'retuerto_acceso_resolver', { p_id, p_aceptar: true, p_datos: { rol } }), /administración/);
  await t.rpc('presidencia', 'retuerto_acceso_resolver', { p_id, p_aceptar: true, p_datos: { rol: 'entrenador' } });
  assert.deepEqual((await t.one<{ roles: string[] }>(`select roles from retuerto.staff where email = 'mister@ejemplo.com'`)).roles, ['entrenador']);
});

test('rechazar no crea ninguna ficha y se puede volver a pedir', async () => {
  await pedir('spam@ejemplo.com');
  await t.rpc('presidencia', 'retuerto_acceso_resolver', { p_id: await idDe('spam@ejemplo.com'), p_aceptar: false });
  assert.equal(await t.rpc('service_role', 'retuerto_servicio_acceso_email', { p_email: 'spam@ejemplo.com' }), null);
  assert.equal(await pedir('spam@ejemplo.com'), 'recibida');
});

test('freno: más de 40 en una hora', async () => {
  await t.db.exec(`insert into retuerto.acceso_solicitudes (nombre, email, tipo) select 'Nombre', 'n' || i || '@ejemplo.com', 'familia' from generate_series(1, 40) i`);
  await rechaza(pedir('ultimo@ejemplo.com'), /muchas solicitudes/);
});
