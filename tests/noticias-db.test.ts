// Noticias de la web: quién las escribe, qué ve el público y qué pasa con sus fotos.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { crearBd, type Perfil, type TestDb } from './db-helpers';

let t: TestDb;
before(async () => { t = await crearBd(); });
interface Noticia { id: string; slug: string; fotos: string[] }
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(3000, 7)]).toString('base64');
const guardar = (p: Perfil, d: Record<string, unknown>) => t.rpc<Noticia>(p, 'retuerto_admin_guardar', { p_tabla: 'noticias', p_datos: d });
const subir = (p: Perfil) => t.rpc<string>(p, 'retuerto_noticias_foto_subir', { p_datos: JPG });
const web = async () => (await t.rpc<{ slug: string; titulo: string }[]>('service_role', 'retuerto_servicio_noticias')).map(n => n.slug);
const publica = (id: string) => t.rpc<string | null>('service_role', 'retuerto_servicio_noticia_foto', { p_id: id });

describe('noticias de la web', () => {
  test('la bienvenida conserva su dirección', async () => assert.deepEqual(await web(), ['bienvenida']));

  test('la dirección sale del título, no se repite y no cambia al editar', async () => {
    const a = await guardar('presidencia', { titulo: '¡Gana el Juvenil «A» en Peñota!' }), b = await guardar('presidencia', { titulo: '¡Gana el Juvenil «A» en Peñota!' });
    assert.equal(a.slug, 'gana-el-juvenil-a-en-penota');
    assert.equal(b.slug, 'gana-el-juvenil-a-en-penota-2');
    assert.equal((await guardar('presidencia', { id: a.id, titulo: 'Otro', slug: 'otro' })).slug, a.slug);
    assert.equal((await guardar('presidencia', { titulo: '¿¿??' })).slug, 'noticia');
  });

  test('ni los borradores ni las de otro día salen en la web, tampoco sus fotos', async () => {
    const f = await subir('presidencia');
    const n = await guardar('presidencia', { titulo: 'Borrador', publicada: false, fotos: [f] });
    const futura = await guardar('presidencia', { titulo: 'Futura', fecha: '2999-01-01' });
    assert.ok(!(await web()).some(s => s === n.slug || s === futura.slug));
    assert.equal(await publica(f), null);
    assert.ok(await t.rpc('presidencia', 'retuerto_noticias_foto', { p_id: f }));
    await assert.rejects(guardar('presidencia', { id: n.id, publicada: true }), /autorización de imagen/);
    await guardar('presidencia', { id: n.id, publicada: true, fotos_autorizadas: true });
    assert.ok((await web()).includes(n.slug));
    assert.ok(await publica(f));
    await guardar('presidencia', { id: n.id, fotos: [] });
    assert.equal(await publica(f), null);
  });

  test('solo escribe presidencia (y admin)', async () => {
    for (const p of ['secretaria', 'coordinacion', 'entrenador', 'tesoreria', 'familia'] as const) {
      await assert.rejects(guardar(p, { titulo: 'X' }), /permiso/);
      await assert.rejects(subir(p), /permiso/);
      await assert.rejects(t.rpc(p, 'retuerto_servicio_noticias'), /permission denied/);
    }
    await assert.rejects(t.rpc('anon', 'retuerto_servicio_noticias'), /permission denied/);
    await assert.rejects(t.como('admin', () => t.all('select * from retuerto.noticia_fotos')), /permission denied/);
    const { id } = await guardar('admin', { titulo: 'De admin' });
    await t.rpc('presidencia', 'retuerto_admin_borrar', { p_tabla: 'noticias', p_id: id });
  });
});
