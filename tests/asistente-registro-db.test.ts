// Registro de preguntas que el asistente no entiende: qué se guarda y quién lo ve.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { anonimizar } from '../lib/asistente-registro';
import { crearBd, type TestDb } from './db-helpers';

let t: TestDb;
before(async () => { t = await crearBd(); });
const apuntar = (texto: string) => { const p = anonimizar(texto)!; return t.rpc('service_role', 'retuerto_servicio_asistente_registrar', { p_clave: p.clave, p_pregunta: p.pregunta }); };
const ver = (quien: Parameters<TestDb['rpc']>[0]) => t.rpc<{ id: string; pregunta: string; veces: number }[]>(quien, 'retuerto_asistente_listar');

test('se guarda sin emails, teléfonos, documentos ni nombres de quien se presenta', () => {
  const de = (q: string) => anonimizar(q)?.pregunta;
  assert.equal(de('mi correo es ane@ejemplo.com y no va'), 'mi correo es (email) y no va');
  assert.equal(de('llamadme al 600 12 34 56 porfa'), 'llamadme al (número) porfa');
  assert.equal(de('mi dni es 12345678Z vale'), 'mi dni es (documento) vale');
  assert.equal(de('Hola me llamo Ane Prueba y tengo una duda'), 'Hola me llamo (nombre) y tengo una duda');
  assert.equal(de('puedo llevar al perro'), 'puedo llevar al perro');
  for (const nada of ['???', 'sí', 'zzz']) assert.equal(de(nada), undefined);
});
test('agrupa las repetidas y las más preguntadas van primero', async () => {
  await apuntar('hay baños'); await apuntar('¿Puedo llevar al perro?'); await apuntar('puedo llevar al PERRO');
  const lista = await ver('admin');
  assert.deepEqual(lista.map(p => [p.pregunta, p.veces]), [['¿Puedo llevar al perro?', 2], ['hay baños', 1]]);
});
test('solo escribe el servidor; solo ve y quita administración', async () => {
  for (const quien of ['anon', 'familia', 'admin'] as const) await assert.rejects(t.rpc(quien, 'retuerto_servicio_asistente_registrar', { p_clave: 'hola', p_pregunta: 'hola' }), /permission denied/);
  await assert.rejects(ver('anon'), /permission denied/);
  for (const quien of ['familia', 'entrenador', 'fisio', 'presidencia', 'secretaria', 'coordinacion'] as const) await assert.rejects(ver(quien), /permiso/);
  for (const quien of ['familia', 'presidencia'] as const) assert.equal((await t.como(quien, () => t.all('select * from retuerto.asistente_preguntas'))).length, 0);
  const [primera] = await ver('admin');
  await assert.rejects(t.rpc('presidencia', 'retuerto_asistente_quitar', { p_id: primera.id }), /permiso/);
  await t.rpc('admin', 'retuerto_asistente_quitar', { p_id: primera.id });
  assert.equal((await ver('admin')).length, 1);
});
test('a los 90 días se borran y la tabla tiene tope', async () => {
  await t.one(`update retuerto.asistente_preguntas set ultima_at = now() - interval '91 days' returning id`);
  await apuntar('pregunta nueva');
  assert.deepEqual((await t.all<{ pregunta: string }>('select pregunta from retuerto.asistente_preguntas')).map(p => p.pregunta), ['pregunta nueva']);
  await t.all(`insert into retuerto.asistente_preguntas (clave, pregunta) select 'relleno ' || n, 'relleno ' || n from generate_series(1, 999) n`);
  await apuntar('una mas que no cabe');
  await apuntar('pregunta nueva');
  assert.equal((await t.one<{ n: number }>('select count(*)::int n from retuerto.asistente_preguntas')).n, 1000);
  assert.equal((await ver('admin'))[0].veces, 2);
});
