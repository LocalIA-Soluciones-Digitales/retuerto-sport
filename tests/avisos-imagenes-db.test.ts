// Fotos de los anuncios: quién las sube, quién las ve y qué pasa al quitarlas.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { crearBd, U, type Perfil, type TestDb } from './db-helpers';

let t: TestDb;
before(async () => { t = await crearBd(); });
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(3000, 7)]).toString('base64');
const subir = (p: Perfil, datos = JPG) => t.rpc<string>(p, 'retuerto_avisos_imagen_subir', { p_datos: datos });
const ver = (p: Perfil, id: string) => t.rpc<string | null>(p, 'retuerto_avisos_imagen', { p_id: id });
const guardar = (p: Perfil, datos: Record<string, unknown>) => t.rpc<{ id: string; imagenes: string[] }>(p, 'retuerto_admin_guardar', { p_tabla: 'avisos', p_datos: datos });
const existe = async (id: string) => (await t.all('select 1 from retuerto.aviso_imagenes where id = $1', [id])).length === 1;

describe('fotos de los anuncios', () => {
  test('presidencia publica con fotos en su orden y la familia las ve', async () => {
    const a = await subir('presidencia'), b = await subir('presidencia');
    assert.equal(await ver('familia', a), null, 'sin publicar no la ve nadie más');
    const aviso = await guardar('presidencia', { titulo: 'Cartel', destino: 'familias', imagenes: [b, a] });
    assert.deepEqual(aviso.imagenes, [b, a]);
    assert.equal((await ver('familia', a))?.replace(/\s/g, ''), JPG);
    const inicio = await t.rpc<{ avisos: { id: string; imagenes: string[] }[] }>('familia', 'retuerto_portal_inicio');
    assert.deepEqual(inicio.avisos.find(x => x.id === aviso.id)?.imagenes, [b, a]);

    await guardar('presidencia', { id: aviso.id, fijado: true });
    assert.ok(await existe(a), 'fijar no toca las fotos');
    await guardar('presidencia', { id: aviso.id, imagenes: [a] });
    assert.ok(!(await existe(b)), 'la que se quita se borra');
    await guardar('presidencia', { id: aviso.id, publicado: false });
    assert.equal(await ver('familia', a), null, 'oculto: la familia deja de verla');
    await t.rpc('presidencia', 'retuerto_admin_borrar', { p_tabla: 'avisos', p_id: aviso.id });
    assert.ok(!(await existe(a)), 'al borrar el anuncio se borran');
  });

  test('las de otro equipo y las del staff no las ve la familia; un extraño, ninguna', async () => {
    const otro = await t.one<{ id: string }>(`select id from retuerto.equipos where id not in (select j.equipo_id from retuerto.jugadores j
      join retuerto.familia_tutores f on f.familia_id = j.familia_id where f.user_id = $1 and j.equipo_id is not null) limit 1`, [U.familia]);
    for (const destino of [{ destino: 'equipo', equipo_id: otro.id }, { destino: 'staff' }]) {
      const id = await subir('secretaria');
      await guardar('secretaria', { titulo: 'X', ...destino, imagenes: [id] });
      assert.equal(await ver('familia', id), null);
      assert.equal(await ver('extrano', id), null);
      assert.ok(await ver('entrenador', id));
    }
  });

  test('no se puede subir sin permiso, ni algo que no es un JPEG, ni usar la foto de otro', async () => {
    await assert.rejects(subir('familia'), /permiso/);
    await assert.rejects(subir('tesoreria'), /permiso/);
    await assert.rejects(t.rpc('anon', 'retuerto_avisos_imagen_subir', { p_datos: JPG }), /permission denied/);
    await assert.rejects(t.como('admin', () => t.all('select * from retuerto.aviso_imagenes')), /permission denied/);
    await assert.rejects(subir('presidencia', Buffer.alloc(500, 60).toString('base64')), /no es válida/);
    await assert.rejects(subir('presidencia', Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(717000)]).toString('base64')), /pesa demasiado/);
    const suya = await subir('secretaria');
    await assert.rejects(guardar('presidencia', { titulo: 'X', destino: 'familias', imagenes: [suya] }), /ya no está disponible/);
    const mia = await subir('presidencia');
    await assert.rejects(guardar('presidencia', { titulo: 'X', destino: 'familias', imagenes: [mia, mia] }), /ya no está disponible/);
  });
});
