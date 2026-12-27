// Reglas de reserva de fisio (una cita activa, faltas) y citas pedidas por el entrenador.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { crearBd, type TestDb } from './db-helpers';

let t: TestDb;
let tipo: string;
let suyo: string; // jugador de la familia de pruebas en un equipo del entrenador de pruebas
let ajeno: string; // jugador de un equipo que no lleva ese entrenador
let martes: string[];

const rechaza = async (p: Promise<unknown>, patron: RegExp) => {
  await assert.rejects(p, (e: Error) => { assert.match(e.message, patron); return true; });
};
type Hueco = { staff_id: string; inicio: string };

before(async () => {
  t = await crearBd();
  tipo = (await t.one<{ id: string }>(`select id from retuerto.fisio_tipos where nombre = 'Tratamiento'`)).id;
  suyo = (await t.one<{ id: string }>(`
    select j.id from retuerto.jugadores j join retuerto.familia_tutores ft on ft.familia_id = j.familia_id
      join retuerto.equipo_staff es on es.equipo_id = j.equipo_id join retuerto.staff s on s.id = es.staff_id
     where ft.email = 'familia@retuerto.local' and s.email = 'entrenador@retuerto.local' limit 1`)).id;
  ajeno = (await t.one<{ id: string }>(`
    select j.id from retuerto.jugadores j where j.activo and j.equipo_id not in (
      select es.equipo_id from retuerto.equipo_staff es join retuerto.staff s on s.id = es.staff_id where s.email = 'entrenador@retuerto.local') limit 1`)).id;
  martes = (await t.all<{ d: string }>(`select to_char(d, 'YYYY-MM-DD') as d from generate_series(current_date + 2, current_date + 22, interval '1 day') d where extract(isodow from d) = 2`)).map(r => r.d);
});

const huecos = (perfil: 'familia' | 'entrenador', fecha: string, jugador = suyo) =>
  t.rpc<Hueco[]>(perfil, perfil === 'familia' ? 'retuerto_portal_huecos' : 'retuerto_entrenador_huecos', { p_fecha: fecha, p_tipo_id: tipo, p_jugador_id: jugador });

describe('reglas de reserva', () => {
  test('una cita activa por jugador', async () => {
    const [h] = await huecos('familia', martes[0]!);
    await t.rpc('familia', 'retuerto_portal_reservar_cita', { p_jugador_id: suyo, p_tipo_id: tipo, p_staff_id: h!.staff_id, p_inicio: h!.inicio });
    const otro = (await huecos('familia', martes[1]!))[0]!;
    await rechaza(t.rpc('familia', 'retuerto_portal_reservar_cita', { p_jugador_id: suyo, p_tipo_id: tipo, p_staff_id: otro.staff_id, p_inicio: otro.inicio }), /Ya tiene una cita/);
    // El entrenador tampoco se la salta.
    await rechaza(t.rpc('entrenador', 'retuerto_entrenador_reservar_cita', { p_jugador_id: suyo, p_tipo_id: tipo, p_staff_id: otro.staff_id, p_inicio: otro.inicio }), /Ya tiene una cita/);
    const portal = await t.rpc<{ jugadores: { id: string; activas: number; proxima: string | null }[] }>('familia', 'retuerto_portal_fisio');
    assert.equal(portal.jugadores.find(j => j.id === suyo)?.activas, 1);
    await t.db.exec(`update retuerto.fisio_citas set estado = 'cancelada' where jugador_id = '${suyo}'`);
  });

  test('con dos faltas recientes la familia no reserva, pero el entrenador sí', async () => {
    const staff = (await t.one<{ id: string }>(`select id from retuerto.staff where email = 'fisio@retuerto.local'`)).id;
    await t.db.exec(`insert into retuerto.fisio_citas (staff_id, jugador_id, inicio, fin, estado) values
      ('${staff}', '${suyo}', now() - interval '10 days', now() - interval '10 days' + interval '30 minutes', 'no_presentado'),
      ('${staff}', '${suyo}', now() - interval '20 days', now() - interval '20 days' + interval '30 minutes', 'no_presentado')`);
    const h = (await huecos('familia', martes[1]!))[0]!;
    await rechaza(t.rpc('familia', 'retuerto_portal_reservar_cita', { p_jugador_id: suyo, p_tipo_id: tipo, p_staff_id: h.staff_id, p_inicio: h.inicio }), /faltado a 2 citas/);
    const cita = await t.rpc<{ id: string; estado: string }>('entrenador', 'retuerto_entrenador_reservar_cita', { p_jugador_id: suyo, p_tipo_id: tipo, p_staff_id: h.staff_id, p_inicio: h.inicio });
    assert.equal(cita.estado, 'confirmada');
    const fila = await t.one<{ origen: string; familia_id: string }>('select origen, familia_id from retuerto.fisio_citas where id = $1', [cita.id]);
    assert.equal(fila.origen, 'entrenador');
    const aviso = await t.one<{ cuerpo: string }>('select cuerpo from retuerto.notificaciones where familia_id = $1 order by created_at desc limit 1', [fila.familia_id]);
    assert.match(aviso.cuerpo, /ha pedido cita de fisio/);
    // Con la regla desactivada (0) la familia vuelve a poder.
    await t.rpc('entrenador', 'retuerto_entrenador_cancelar_cita', { p_cita_id: cita.id });
    assert.equal((await t.one<{ e: string }>('select estado as e from retuerto.fisio_citas where id = $1', [cita.id])).e, 'cancelada');
    await t.rpc('admin', 'retuerto_ajustes_guardar', { p_clave: 'fisio.faltas_max', p_valor: 0 });
    await t.rpc('familia', 'retuerto_portal_reservar_cita', { p_jugador_id: suyo, p_tipo_id: tipo, p_staff_id: h.staff_id, p_inicio: h.inicio });
  });
});

describe('entrenador', () => {
  test('solo ve a los jugadores de sus equipos y sin datos de salud', async () => {
    const datos = await t.rpc<{ jugadores: { id: string }[]; citas: Record<string, unknown>[] }>('entrenador', 'retuerto_entrenador_fisio');
    assert.ok(datos.jugadores.some(j => j.id === suyo));
    assert.ok(!datos.jugadores.some(j => j.id === ajeno));
    assert.ok(datos.citas.length > 0);
    for (const c of datos.citas) { assert.ok(!('motivo' in c)); assert.ok(!('tipo' in c)); }
  });

  test('no reserva ni ve huecos de jugadores ajenos; otros roles no entran', async () => {
    await rechaza(huecos('entrenador', martes[2]!, ajeno), /no es de tus equipos/);
    await rechaza(t.rpc('tesoreria', 'retuerto_entrenador_fisio'), /permiso/);
    await rechaza(t.rpc('familia', 'retuerto_entrenador_fisio'), /permiso/);
  });
});
