// Endurecimiento de la auditoría de seguridad (migración 20261226100600_retuerto_seguridad):
// matriz de permisos inalterable, columnas privadas, auditoría sin datos sensibles,
// entrenadores limitados a sus equipos, agenda de fisio anónima y funciones internas cerradas.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { crearBd, type TestDb } from './db-helpers';

let t: TestDb;
before(async () => { t = await crearBd(); });

const rechaza = async (p: Promise<unknown>, patron: RegExp) => {
  await assert.rejects(p, (e: Error) => { assert.match(e.message, patron); return true; });
};

describe('matriz de permisos (V-10, V-11)', () => {
  test('ni admin puede cambiar recursos para ver datos de salud', async () => {
    await rechaza(t.como('admin', () => t.all(`update retuerto.recursos set sensible = false, leer = '{fisio,presidencia}' where tabla = 'lesiones'`)), /permission denied/);
    await rechaza(t.rpc('admin', 'retuerto_admin_guardar', { p_tabla: 'recursos', p_datos: { tabla: 'x', leer: [], escribir: [] } }), /permission denied/);
    await rechaza(t.rpc('admin', 'retuerto_admin_listar', { p_tabla: 'lesiones' }), /permiso/);
  });

  test('la auditoría tampoco se puede modificar', async () => {
    await rechaza(t.como('admin', () => t.all(`delete from retuerto.auditoria`)), /permission denied/);
  });

  test('el orden por defecto no admite SQL', async () => {
    await rechaza(t.db.exec(`update retuerto.recursos set orden = 'nombre; select pg_sleep(1)' where tabla = 'equipos'`), /recursos_orden_seguro/);
    await rechaza(t.db.exec(`update retuerto.recursos set orden = '(select 1)' where tabla = 'equipos'`), /recursos_orden_seguro/);
  });
});

describe('columnas privadas (V-12)', () => {
  test('el estado médico solo lo ven fisio, entrenador y coordinación', async () => {
    for (const perfil of ['admin', 'presidencia', 'tesoreria', 'loteria', 'tienda', 'secretaria'] as const) {
      const filas = await t.rpc<Record<string, unknown>[]>(perfil, 'retuerto_admin_listar', { p_tabla: 'jugadores' });
      assert.ok(filas.length > 0, perfil);
      assert.ok(filas.every(f => !('estado_medico' in f)), `${perfil} no debe ver estado_medico`);
    }
    for (const perfil of ['fisio', 'entrenador', 'coordinacion'] as const) {
      const filas = await t.rpc<Record<string, unknown>[]>(perfil, 'retuerto_admin_listar', { p_tabla: 'jugadores' });
      assert.ok(filas.length > 0 && filas.every(f => 'estado_medico' in f), `${perfil} debe ver estado_medico`);
    }
  });

  test('lotería y tienda no ven la fecha de nacimiento; secretaría sí', async () => {
    const loteria = await t.rpc<Record<string, unknown>[]>('loteria', 'retuerto_admin_listar', { p_tabla: 'jugadores' });
    assert.ok(loteria.every(f => !('fecha_nacimiento' in f)));
    const secretaria = await t.rpc<Record<string, unknown>[]>('secretaria', 'retuerto_admin_listar', { p_tabla: 'jugadores' });
    assert.ok(secretaria.every(f => 'fecha_nacimiento' in f));
  });

  test('no se puede filtrar por una columna privada ni escribirla sin permiso', async () => {
    await rechaza(t.rpc('tesoreria', 'retuerto_admin_listar', { p_tabla: 'jugadores', p_filtros: { estado_medico: 'lesionado' } }), /no válido/);
    const j = await t.one<{ id: string }>(`select id from retuerto.jugadores where estado_medico = 'apto' limit 1`);
    const res = await t.rpc<Record<string, unknown>>('secretaria', 'retuerto_admin_guardar', { p_tabla: 'jugadores', p_datos: { id: j.id, estado_medico: 'lesionado', dorsal: 7 } });
    assert.equal(res.dorsal, 7);
    assert.ok(!('estado_medico' in res));
    assert.equal((await t.one<{ e: string }>('select estado_medico as e from retuerto.jugadores where id = $1', [j.id])).e, 'apto');
  });
});

describe('auditoría sin datos sensibles (V-12, V-13)', () => {
  test('el IBAN no se copia a la auditoría que lee presidencia', async () => {
    const f = await t.one<{ id: string }>(`select f.id from retuerto.familias f where not exists (select 1 from retuerto.mandatos_sepa m where m.familia_id = f.id) limit 1`);
    await t.rpc('tesoreria', 'retuerto_admin_guardar', { p_tabla: 'mandatos_sepa', p_datos: { familia_id: f.id, titular: 'Titular de prueba', iban: 'ES9121000418450200051332', referencia: 'SEG-TEST-1' } });
    const filas = await t.rpc<{ antes: unknown; despues: unknown }[]>('presidencia', 'retuerto_admin_listar', { p_tabla: 'auditoria', p_filtros: { tabla: 'mandatos_sepa' } });
    assert.ok(filas.length > 0);
    assert.ok(!JSON.stringify(filas).includes('ES9121000418450200051332'));
  });

  test('una lesión no deja rastro del estado médico en la auditoría', async () => {
    const j = await t.one<{ id: string }>(`select id from retuerto.jugadores where estado_medico = 'apto' and activo limit 1`);
    const antes = await t.one<{ n: number }>(`select count(*)::int as n from retuerto.auditoria where tabla = 'jugadores' and registro_id = $1`, [j.id]);
    await t.rpc('fisio', 'retuerto_admin_guardar', { p_tabla: 'lesiones', p_datos: { jugador_id: j.id, descripcion: 'Esguince', estado: 'activa' } });
    assert.equal((await t.one<{ e: string }>('select estado_medico as e from retuerto.jugadores where id = $1', [j.id])).e, 'lesionado');
    const despues = await t.one<{ n: number }>(`select count(*)::int as n from retuerto.auditoria where tabla = 'jugadores' and registro_id = $1`, [j.id]);
    assert.equal(despues.n, antes.n);
    const rastro = await t.one<{ n: number }>(`select count(*)::int as n from retuerto.auditoria where tabla = 'jugadores' and (antes ? 'estado_medico' or despues ? 'estado_medico')`);
    assert.equal(rastro.n, 0);
  });
});

describe('entrenadores limitados a sus equipos (V-14, V-15)', () => {
  test('no ve ni marca la asistencia de otros equipos', async () => {
    const otro = await t.one<{ id: string }>(`select id from retuerto.equipos where slug = 'juvenil-a'`);
    const ent = await t.rpc<{ id: string }>('coordinacion', 'retuerto_admin_guardar', { p_tabla: 'entrenamientos', p_datos: { equipo_id: otro.id, inicio: '2031-01-10 18:00+01' } });
    const vistos = await t.rpc<{ id: string }[]>('entrenador', 'retuerto_admin_listar', { p_tabla: 'entrenamientos' });
    assert.ok(vistos.length > 0);
    assert.ok(!vistos.some(e => e.id === ent.id));
    const jugador = await t.one<{ id: string }>(`select id from retuerto.jugadores where equipo_id = $1 limit 1`, [otro.id]);
    await rechaza(t.rpc('entrenador', 'retuerto_asistencia_marcar', { p_entrenamiento_id: ent.id, p_marcas: { [jugador.id]: 'lesion' } }), /row-level security/);
    await rechaza(t.rpc('entrenador', 'retuerto_admin_guardar', { p_tabla: 'entrenamientos', p_datos: { equipo_id: otro.id, inicio: '2031-01-11 18:00+01' } }), /row-level security/);
  });

  test('el desplegable de jugadores solo trae los de sus equipos', async () => {
    const opciones = await t.rpc<{ grupo: string }[]>('entrenador', 'retuerto_admin_opciones', { p_tabla: 'jugadores' });
    assert.ok(opciones.length > 0);
    assert.ok(opciones.every(o => /Alev/i.test(o.grupo)));
    const familias = await t.rpc<unknown[]>('entrenador', 'retuerto_admin_opciones', { p_tabla: 'familias' });
    assert.deepEqual(familias, []);
  });
});

describe('salud fuera del ámbito sanitario (V-16)', () => {
  test('coordinación ve la agenda de fisio sin identificar al jugador', async () => {
    const agenda = await t.rpc<{ clinico: boolean; citas: { titulo: string; jugador_id: string | null; tipo: string | null }[] }>(
      'coordinacion', 'retuerto_fisio_agenda', { p_desde: '2026-12-01', p_hasta: '2027-01-31' });
    assert.equal(agenda.clinico, false);
    assert.ok(agenda.citas.every(c => c.titulo === 'Ocupado' && c.jugador_id === null && c.tipo === null));
  });

  test('las notificaciones a familias no se leen desde el panel', async () => {
    await rechaza(t.rpc('secretaria', 'retuerto_admin_listar', { p_tabla: 'notificaciones' }), /permiso/);
    await rechaza(t.rpc('admin', 'retuerto_admin_listar', { p_tabla: 'notificaciones' }), /permiso/);
  });
});

describe('funciones internas cerradas (R-05)', () => {
  test('una cuenta ajena al club no lee ajustes ni huecos', async () => {
    const valor = await t.como('extrano', () => t.one<{ v: unknown }>(`select retuerto.ajuste('pagos.instrucciones') as v`));
    assert.equal(valor.v, null);
    const tipo = await t.one<{ id: string }>(`select id from retuerto.fisio_tipos limit 1`);
    const huecos = await t.como('extrano', () => t.all(`select * from retuerto.huecos(current_date + 7, $1)`, [tipo.id]));
    assert.equal(huecos.length, 0);
    const familia = await t.como('familia', () => t.one<{ v: unknown }>(`select retuerto.ajuste('pagos.instrucciones') as v`));
    assert.ok(familia.v);
  });
});
