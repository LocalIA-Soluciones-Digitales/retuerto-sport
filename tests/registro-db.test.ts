// El Registro de cambios cubre equipos, eventos, anuncios, documentación, reservas y tienda
// (migración 20270102150000_retuerto_registro_ampliado).
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { crearBd, EMAIL, type TestDb } from './db-helpers';

let t: TestDb;
before(async () => { t = await crearBd(); });

const TABLAS = ['equipos', 'eventos', 'avisos', 'documentos', 'espacio_reservas', 'tienda_productos', 'tienda_pedidos'];
interface Fila { email: string; accion: string; antes: Record<string, unknown> | null; despues: Record<string, unknown> | null }

describe('registro de cambios ampliado', () => {
  for (const tabla of TABLAS) test(`borrar en ${tabla} deja constancia de quién fue y qué había`, async () => {
    const { id } = await t.one<{ id: string }>(`insert into retuerto.${tabla} ${{
      equipos: `(slug, nombre, categoria, temporada) values ('prueba-registro', 'Prueba', 'Prueba', '2026-2027')`,
      eventos: `(titulo, inicio) values ('Prueba', now())`,
      avisos: `(titulo) values ('Prueba')`,
      documentos: `(jugador_id, tipo, notas) select j.id, 'otro', 'dato privado' from retuerto.jugadores j where not exists (select 1 from retuerto.documentos d where d.jugador_id = j.id and d.tipo = 'otro') limit 1`,
      espacio_reservas: `(espacio_id, titulo, inicio, fin) select id, 'Prueba', '2030-01-01 10:00+00', '2030-01-01 11:00+00' from retuerto.espacios limit 1`,
      tienda_productos: `(nombre, precio_centimos) values ('Prueba', 100)`,
      tienda_pedidos: `(familia_id, total_centimos, notas) select id, 100, 'dato privado' from retuerto.familias limit 1`,
    }[tabla]} returning id`);
    await t.como('admin', () => t.all(`delete from retuerto.${tabla} where id = $1`, [id]));
    const filas = await t.all<Fila>('select email, accion, antes, despues from retuerto.auditoria where tabla = $1 and registro_id = $2 order by id', [tabla, id]);
    assert.deepEqual(filas.map(f => f.accion), ['insert', 'delete']);
    assert.equal(filas[1].email, EMAIL.admin);
    assert.equal(filas[1].antes?.id, id);
    assert.ok(!JSON.stringify(filas).includes('dato privado'));
  });

  test('un cambio guarda el valor de antes y el de después', async () => {
    const p = await t.one<{ id: string; precio_centimos: number }>('select id, precio_centimos from retuerto.tienda_productos limit 1');
    await t.rpc('presidencia', 'retuerto_admin_guardar', { p_tabla: 'tienda_productos', p_datos: { id: p.id, precio_centimos: p.precio_centimos + 100 } });
    const f = await t.one<Fila>(`select * from retuerto.auditoria where tabla = 'tienda_productos' and accion = 'update' and registro_id = $1 order by id desc limit 1`, [p.id]);
    assert.equal(f.email, EMAIL.presidencia);
    assert.equal(f.antes?.precio_centimos, p.precio_centimos);
    assert.equal(f.despues?.precio_centimos, p.precio_centimos + 100);
  });
});
