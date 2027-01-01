// Seguimiento clínico: fases, aviso del entrenador, sesión de hoy, citas en serie, pautas y accesos.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { crearBd, type Perfil, type TestDb } from './db-helpers';

let t: TestDb;
let suyo: string;
let ajeno: string;
let fisio: string;

const rechaza = async (p: Promise<unknown>, patron: RegExp) => {
  await assert.rejects(p, (e: Error) => { assert.match(e.message, patron); return true; });
};
const guardar = <T>(perfil: Perfil, tabla: string, datos: Record<string, unknown>) => t.rpc<T>(perfil, 'retuerto_admin_guardar', { p_tabla: tabla, p_datos: datos });
const medico = async (id: string) => (await t.one<{ e: string }>('select estado_medico as e from retuerto.jugadores where id = $1', [id])).e;
const nuevaCita = async (inicio: string, jugador: string | null = suyo) => (await t.one<{ id: string }>(
  `insert into retuerto.fisio_citas (staff_id, jugador_id, titulo, inicio, fin) select $1, $2::uuid, case when $2::uuid is null then 'Grupo' end, x, x + interval '30 minutes' from (select (${inicio}) as x) y returning id`, [fisio, jugador])).id;

before(async () => {
  t = await crearBd();
  suyo = (await t.one<{ id: string }>(`
    select j.id from retuerto.jugadores j join retuerto.familia_tutores ft on ft.familia_id = j.familia_id
      join retuerto.equipo_staff es on es.equipo_id = j.equipo_id join retuerto.staff s on s.id = es.staff_id
     where ft.email = 'familia@retuerto.local' and s.email = 'entrenador@retuerto.local' limit 1`)).id;
  ajeno = (await t.one<{ id: string }>(`
    select j.id from retuerto.jugadores j where j.activo and j.equipo_id not in (
      select es.equipo_id from retuerto.equipo_staff es join retuerto.staff s on s.id = es.staff_id where s.email = 'entrenador@retuerto.local') limit 1`)).id;
  fisio = (await t.one<{ id: string }>(`select id from retuerto.staff where email = 'fisio@retuerto.local'`)).id;
  await t.db.exec('delete from retuerto.fisio_notas; delete from retuerto.lesiones; delete from retuerto.fisio_citas; delete from retuerto.fisio_bloqueos');
});

describe('lesión de principio a fin', () => {
  let lesion: string;

  test('el entrenador avisa solo de los suyos y una vez; fisio lo ve por valorar', async () => {
    await rechaza(t.rpc('entrenador', 'retuerto_entrenador_avisar_lesion', { p_jugador_id: ajeno, p_descripcion: 'Golpe' }), /no es de tus equipos/);
    await rechaza(t.rpc('familia', 'retuerto_entrenador_avisar_lesion', { p_jugador_id: suyo, p_descripcion: 'Golpe' }), /permiso/);
    await rechaza(t.rpc('entrenador', 'retuerto_entrenador_avisar_lesion', { p_jugador_id: suyo, p_descripcion: ' ' }), /en una frase/);
    await t.rpc('entrenador', 'retuerto_entrenador_avisar_lesion', { p_jugador_id: suyo, p_descripcion: 'Se ha torcido el tobillo' });
    await rechaza(t.rpc('entrenador', 'retuerto_entrenador_avisar_lesion', { p_jugador_id: suyo, p_descripcion: 'Otra vez' }), /ya tiene un aviso/);
    assert.equal(await medico(suyo), 'lesionado');
    const hoy = await t.rpc<{ por_valorar: { id: string; jugador_id: string; avisa: string }[] }>('fisio', 'retuerto_fisio_hoy');
    assert.equal(hoy.por_valorar.length, 1);
    assert.equal(hoy.por_valorar[0]!.jugador_id, suyo);
    assert.ok(hoy.por_valorar[0]!.avisa);
    lesion = hoy.por_valorar[0]!.id;
  });

  test('el entrenador ve la fase y las indicaciones, nunca la lesión', async () => {
    await guardar('fisio', 'lesiones', { id: lesion, estado: 'grupo', descripcion: 'Esguince grado I', zona: 'Tobillo', indicaciones: 'Sin contacto', pautas: 'Hielo 10 min' });
    assert.equal(await medico(suyo), 'recuperacion');
    const bajas = await t.rpc<Record<string, unknown>[]>('entrenador', 'retuerto_entrenador_bajas');
    assert.equal(bajas.length, 1);
    assert.deepEqual(Object.keys(bajas[0]!).sort(), ['equipo', 'estado', 'indicaciones', 'jugador', 'jugador_id', 'vuelta']);
    assert.equal(bajas[0]!.estado, 'grupo');
    assert.equal(bajas[0]!.indicaciones, 'Sin contacto');
    assert.doesNotMatch(JSON.stringify(bajas), /Esguince|Tobillo|Hielo/);
    await rechaza(t.rpc('presidencia', 'retuerto_entrenador_bajas'), /permiso/);
  });

  test('no ve las bajas de otros equipos', async () => {
    await guardar('fisio', 'lesiones', { jugador_id: ajeno, descripcion: 'Contusión', estado: 'activa' });
    const bajas = await t.rpc<{ jugador_id: string }[]>('entrenador', 'retuerto_entrenador_bajas');
    assert.deepEqual(bajas.map(b => b.jugador_id), [suyo]);
  });

  test('la familia lee las pautas de los suyos, sin diagnóstico, y recibe un solo aviso', async () => {
    const avisos = () => t.one<{ n: number }>(`select count(*)::int as n from retuerto.notificaciones where titulo = 'Pautas de fisioterapia'`);
    const pautas = await t.rpc<Record<string, unknown>[]>('familia', 'retuerto_portal_pautas');
    assert.equal(pautas.length, 1);
    assert.deepEqual(Object.keys(pautas[0]!).sort(), ['id', 'jugador', 'texto']);
    assert.equal((await avisos()).n, 1);
    await guardar('fisio', 'lesiones', { id: lesion, pautas: 'Hielo 15 min' });
    assert.equal((await avisos()).n, 1);
  });

  test('al dar el alta se pone la fecha, vuelve a apto y desaparecen las pautas; reabrir la quita', async () => {
    const alta = () => t.one<{ alta: string | null }>('select alta::text from retuerto.lesiones where id = $1', [lesion]);
    await guardar('fisio', 'lesiones', { id: lesion, estado: 'alta' });
    assert.ok((await alta()).alta);
    assert.equal(await medico(suyo), 'apto');
    assert.deepEqual(await t.rpc('familia', 'retuerto_portal_pautas'), []);
    await guardar('fisio', 'lesiones', { id: lesion, estado: 'activa' });
    assert.equal((await alta()).alta, null);
  });
});

describe('sesiones', () => {
  test('cerrar una cita guarda la nota unida a la cita y a la lesión', async () => {
    const lesion = (await t.one<{ id: string }>('select id from retuerto.lesiones where jugador_id = $1', [suyo])).id;
    const otra = (await t.one<{ id: string }>('select id from retuerto.lesiones where jugador_id = $1', [ajeno])).id;
    const id = await nuevaCita(`now() - interval '2 days'`);
    assert.equal((await t.rpc<{ sin_cerrar: unknown[] }>('fisio', 'retuerto_fisio_hoy')).sin_cerrar.length, 1);
    await rechaza(t.rpc('entrenador', 'retuerto_fisio_cerrar_cita', { p_cita_id: id }), /Solo fisioterapia/);
    await rechaza(t.rpc('fisio', 'retuerto_fisio_cerrar_cita', { p_cita_id: id, p_lesion_id: otra }), /no es de este jugador/);
    await rechaza(t.rpc('fisio', 'retuerto_fisio_cerrar_cita', { p_cita_id: id, p_dolor: 11 }), /dolor/);
    // Si la nota falla, la cita sigue abierta.
    assert.equal((await t.one<{ e: string }>('select estado as e from retuerto.fisio_citas where id = $1', [id])).e, 'confirmada');
    await t.rpc('fisio', 'retuerto_fisio_cerrar_cita', { p_cita_id: id, p_texto: 'Mejora', p_dolor: 4, p_lesion_id: lesion });
    const n = await t.one<{ cita_id: string; lesion_id: string; dolor: number }>('select * from retuerto.fisio_notas');
    assert.deepEqual([n.cita_id, n.lesion_id, n.dolor], [id, lesion, 4]);
    await rechaza(t.rpc('fisio', 'retuerto_fisio_cerrar_cita', { p_cita_id: id }), /ya está cerrada/);
    assert.equal((await t.rpc<{ sin_cerrar: unknown[] }>('fisio', 'retuerto_fisio_hoy')).sin_cerrar.length, 0);
  });

  test('sin nada que apuntar no crea nota, y solo fisio ve la jornada', async () => {
    await t.rpc('fisio', 'retuerto_fisio_cerrar_cita', { p_cita_id: await nuevaCita(`now() - interval '3 days'`) });
    assert.equal((await t.all('select 1 from retuerto.fisio_notas')).length, 1);
    for (const p of ['admin', 'coordinacion', 'entrenador', 'familia'] as const) await rechaza(t.rpc(p, 'retuerto_fisio_hoy'), /Solo fisioterapia/);
  });

  test('repetir: misma hora de Madrid aunque cambie el horario, y se salta lo ocupado y lo bloqueado', async () => {
    // El 28-03-2027 cambia la hora en España.
    const id = await nuevaCita(`timestamp '2027-03-16 17:00' at time zone 'Europe/Madrid'`);
    await nuevaCita(`timestamp '2027-03-23 17:15' at time zone 'Europe/Madrid'`, ajeno);
    await t.db.exec(`insert into retuerto.fisio_bloqueos (staff_id, inicio, fin, motivo) values ('${fisio}', timestamp '2027-04-06 16:00' at time zone 'Europe/Madrid', timestamp '2027-04-06 21:00' at time zone 'Europe/Madrid', 'Vacaciones')`);
    const r = await t.rpc<{ creadas: number; saltadas: string[] }>('fisio', 'retuerto_fisio_repetir_cita', { p_cita_id: id, p_semanas: 4 });
    assert.equal(r.creadas, 2);
    assert.equal(r.saltadas.length, 2);
    const horas = await t.all<{ h: string }>(`select to_char(inicio at time zone 'Europe/Madrid', 'MM-DD HH24:MI') as h from retuerto.fisio_citas where jugador_id = $1 and inicio > '2027-03-20' order by inicio`, [suyo]);
    assert.deepEqual(horas.map(x => x.h), ['03-30 17:00', '04-13 17:00']);
    await rechaza(t.rpc('coordinacion', 'retuerto_fisio_repetir_cita', { p_cita_id: id, p_semanas: 1 }), /Solo fisioterapia/);
    await rechaza(t.rpc('fisio', 'retuerto_fisio_repetir_cita', { p_cita_id: id, p_semanas: 50 }), /no válido/);
  });
});

describe('ficha', () => {
  test('lo importante es solo de fisio y abrir la ficha queda registrado una vez por hora', async () => {
    await guardar('fisio', 'fisio_fichas', { jugador_id: suyo, importante: 'Alergia al ibuprofeno' });
    await rechaza(t.rpc('admin', 'retuerto_admin_listar', { p_tabla: 'fisio_fichas' }), /permiso/);
    const f = await t.rpc<{ ficha: { importante: string } }>('fisio', 'retuerto_fisio_ficha', { p_jugador_id: suyo });
    await t.rpc('fisio', 'retuerto_fisio_ficha', { p_jugador_id: suyo });
    assert.equal(f.ficha.importante, 'Alergia al ibuprofeno');
    const filas = await t.all<{ antes: unknown; despues: unknown }>(`select * from retuerto.auditoria where tabla = 'fisio_fichas' and accion = 'ver'`);
    assert.equal(filas.length, 1);
    assert.equal((await t.all(`select 1 from retuerto.auditoria where (antes::text || despues::text) like '%ibuprofeno%'`)).length, 0);
  });
});
