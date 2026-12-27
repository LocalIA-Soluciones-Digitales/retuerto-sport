// Servicios para familias: alta de socio desde «Mi club» y lotería reservada por persona.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { crearBd, type TestDb } from './db-helpers';

let t: TestDb;
before(async () => { t = await crearBd(); });

const rechaza = async (p: Promise<unknown>, patron: RegExp) => {
  await assert.rejects(p, (e: Error) => { assert.match(e.message, patron); return true; });
};

interface Socio { socio: boolean; numero_socio: number | null; solicitud: { estado: string } | null }

describe('socios', () => {
  test('una familia pide el alta, secretaría la acepta y recibe número', async () => {
    await t.one(`update retuerto.familias f set socio = false, numero_socio = null
                  from retuerto.familia_tutores ft where ft.familia_id = f.id and ft.user_id = $1`, ['00000000-0000-4000-8000-0000000000f1']);
    const antes = await t.rpc<Socio>('familia', 'retuerto_portal_socio');
    assert.equal(antes.socio, false);

    const { id } = await t.rpc<{ id: string }>('familia', 'retuerto_portal_solicitar_socio', { p_mensaje: 'Queremos apoyar al club' });
    await rechaza(t.rpc('familia', 'retuerto_portal_solicitar_socio'), /pendiente/);
    assert.equal((await t.rpc<Socio>('familia', 'retuerto_portal_socio')).solicitud?.estado, 'pendiente');

    // Ni lotería ni entrenador ven las solicitudes; secretaría sí.
    assert.equal((await t.como('entrenador', () => t.all('select * from retuerto.socio_solicitudes'))).length, 0);
    assert.equal((await t.como('secretaria', () => t.all('select * from retuerto.socio_solicitudes'))).length, 1);
    await rechaza(t.rpc('loteria', 'retuerto_admin_guardar', { p_tabla: 'socio_solicitudes', p_datos: { id, estado: 'aceptada' } }), /permiso/);

    const { max } = await t.one<{ max: number }>('select coalesce(max(numero_socio), 0)::int as max from retuerto.familias');
    await t.rpc('secretaria', 'retuerto_admin_guardar', { p_tabla: 'socio_solicitudes', p_datos: { id, estado: 'aceptada' } });
    const despues = await t.rpc<Socio>('familia', 'retuerto_portal_socio');
    assert.equal(despues.socio, true);
    assert.equal(despues.numero_socio, max + 1);
    await rechaza(t.rpc('familia', 'retuerto_portal_solicitar_socio'), /ya es socia/);
  });

  test('sin familia vinculada no se puede pedir', async () => {
    await rechaza(t.rpc('extrano', 'retuerto_portal_solicitar_socio'), /familia/i);
  });
});

describe('lotería por persona', () => {
  test('la reserva queda a nombre de quien se indica', async () => {
    const portal = await t.rpc<{ sorteos: { id: string }[]; personas: string[] }>('familia', 'retuerto_portal_loteria');
    assert.ok(portal.personas.length > 0);
    const para = portal.personas[0]!;
    const r = await t.rpc<{ para: string; cargo_id: string }>('familia', 'retuerto_portal_comprar_loteria',
      { p_sorteo_id: portal.sorteos[0]!.id, p_unidades: 2, p_para: para });
    assert.equal(r.para, para);
    const pedidos = (await t.rpc<{ pedidos: { para: string; estado: string }[] }>('familia', 'retuerto_portal_loteria')).pedidos;
    assert.equal(pedidos[0]!.para, para);
    assert.equal(pedidos[0]!.estado, 'reservado');
    const { concepto } = await t.one<{ concepto: string }>('select concepto from retuerto.cargos where id = $1', [r.cargo_id]);
    assert.match(concepto, new RegExp(para));
  });

  test('anon no puede reservar', async () => {
    await rechaza(t.rpc('anon', 'retuerto_portal_comprar_loteria', { p_sorteo_id: '00000000-0000-4000-8000-000000000000', p_unidades: 1 }), /permission denied/);
  });
});
