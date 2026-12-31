// Avisos al móvil: quién recibe qué, sin repetir y sin datos de salud.
import assert from 'node:assert/strict';
import { before, beforeEach, describe, test } from 'node:test';
import { crearBd, U, type Perfil, type TestDb } from './db-helpers';

let t: TestDb;
let jugador: { id: string; nombre: string; slug: string; equipo_id: string };
let tipo: string;
let staffFisio: string;
const P256 = 'B'.repeat(87);
const AUTH = 'a'.repeat(22);
const url = (n: string) => `https://fcm.googleapis.com/fcm/send/${n}`;
type Lote = { ids: number[]; dispositivos: { id: string; endpoint: string; avisos: { tipo: string; titulo: string; cuerpo: string; url: string }[] }[] };

const alta = (n: string, perfil: Perfil | null, preferencias: Record<string, unknown> = {}) =>
  t.rpc<Record<string, unknown>>('service_role', 'retuerto_servicio_push_guardar', { p_endpoint: url(n), p_clave: P256, p_auth: AUTH, p_user: perfil ? U[perfil] : null, p_preferencias: preferencias });
const reclamar = () => t.rpc<Lote>('service_role', 'retuerto_servicio_push_reclamar');
const recibe = (lote: Lote, n: string) => lote.dispositivos.find(d => d.endpoint === url(n))?.avisos ?? [];
const EN_CINCO_DIAS = new Date(Date.now() + 5 * 86_400_000).toISOString();
const partido = (cambios: Record<string, unknown> = {}) => ({ clave: 'k:1', partido_id: '100', equipo: jugador.slug, equipo_nombre: 'Mi equipo', local: 'Retuerto', visitante: 'Rival', campo: 'Ibarreta', fecha: EN_CINCO_DIAS, sin_hora: true, estado: 'scheduled', goles_local: null, goles_visitante: null, ...cambios });
const partidos = (...lista: unknown[]) => t.rpc<number>('service_role', 'retuerto_servicio_push_partidos', { p_partidos: lista });
// La hora a la que corren los tests no debe influir (de noche los avisos de partidos esperan).
const yaMismo = () => t.db.exec(`update retuerto.push_cola set enviar_desde = now() - interval '1 minute' where enviado_at is null`);

before(async () => {
  t = await crearBd();
  tipo = (await t.one<{ id: string }>(`select id from retuerto.fisio_tipos where nombre = 'Tratamiento'`)).id;
  staffFisio = (await t.one<{ id: string }>(`select id from retuerto.staff where email = 'fisio@retuerto.local'`)).id;
  jugador = await t.one(`select j.id, j.nombre, e.slug, e.id as equipo_id from retuerto.jugadores j join retuerto.familia_tutores ft on ft.familia_id = j.familia_id
    join retuerto.equipos e on e.id = j.equipo_id where ft.email = 'familia@retuerto.local' and j.activo limit 1`);
  // La primera entrada enlaza cada cuenta con su ficha.
  for (const p of ['familia', 'fisio', 'fisio2', 'entrenador', 'secretaria'] as const) await t.rpc(p, 'retuerto_yo');
});
beforeEach(() => t.db.exec(`truncate retuerto.push_dispositivos, retuerto.push_cola, retuerto.push_partidos; delete from retuerto.fisio_notas; delete from retuerto.fisio_citas`));

const pedirCita = async () => {
  const martes = (await t.one<{ d: string }>(`select to_char(min(d), 'YYYY-MM-DD') as d from generate_series(current_date + 2, current_date + 9, interval '1 day') d where extract(isodow from d) = 2`)).d;
  const [h] = await t.rpc<{ staff_id: string; inicio: string }[]>('familia', 'retuerto_portal_huecos', { p_fecha: martes, p_tipo_id: tipo, p_jugador_id: jugador.id });
  return { ...(await t.rpc<{ id: string }>('familia', 'retuerto_portal_reservar_cita', { p_jugador_id: jugador.id, p_tipo_id: tipo, p_staff_id: h!.staff_id, p_inicio: h!.inicio, p_motivo: 'Rodilla hinchada' })), staff_id: h!.staff_id };
};

describe('citas de fisio', () => {
  test('la familia recibe la confirmación y su fisio la cita nueva, sin nombre ni motivo', async () => {
    await alta('familia', 'familia'); await alta('fisio', 'fisio'); await alta('fisio2', 'fisio2'); await alta('anonimo', null);
    const cita = await pedirCita();
    const lote = await reclamar();
    const suyo = cita.staff_id === staffFisio ? 'fisio' : 'fisio2';
    assert.deepEqual(lote.dispositivos.map(d => d.endpoint).sort(), [url('familia'), url(suyo)].sort());
    assert.equal(recibe(lote, 'familia')[0]!.titulo, 'Cita de fisio confirmada');
    assert.equal(recibe(lote, suyo)[0]!.titulo, 'Nueva cita');
    assert.match(recibe(lote, suyo)[0]!.cuerpo, /^martes \d+ de [a-z]+, \d\d:\d\d$/);
    assert.ok(!JSON.stringify(lote).includes('Rodilla') && !JSON.stringify(lote).includes(jugador.nombre));
  });

  test('a quien cancela no se le avisa; al otro sí', async () => {
    await alta('familia', 'familia'); await alta('fisio', 'fisio'); await alta('fisio2', 'fisio2');
    const cita = await pedirCita();
    await t.db.exec('truncate retuerto.push_cola');
    await t.rpc('familia', 'retuerto_portal_cancelar_cita', { p_cita_id: cita.id });
    const lote = await reclamar();
    assert.equal(recibe(lote, 'familia').length, 0);
    assert.equal(lote.dispositivos.length, 1);
    assert.equal(lote.dispositivos[0]!.avisos[0]!.titulo, 'Cita cancelada');
  });

  test('con aceptación manual avisa al aceptar', async () => {
    await alta('familia', 'familia'); await alta('fisio', 'fisio');
    const inicio = `now() + interval '3 days'`;
    const { id } = await t.one<{ id: string }>(`insert into retuerto.fisio_citas (staff_id, jugador_id, inicio, fin, estado, origen) values ($1, $2, ${inicio}, ${inicio} + interval '30 minutes', 'pendiente', 'portal') returning id`, [staffFisio, jugador.id]);
    let lote = await reclamar();
    assert.equal(recibe(lote, 'familia').length, 0);
    assert.equal(recibe(lote, 'fisio')[0]!.titulo, 'Nueva cita por confirmar');
    await t.como('fisio', () => t.all(`update retuerto.fisio_citas set estado = 'confirmada' where id = $1`, [id]));
    lote = await reclamar();
    assert.equal(recibe(lote, 'familia')[0]!.titulo, 'Cita de fisio aceptada');
    assert.equal(recibe(lote, 'fisio').length, 0);
  });

  test('un fallo al encolar no impide guardar la cita', async () => {
    await alta('familia', 'familia');
    await t.db.exec('alter table retuerto.push_cola add constraint roto check (false) not valid');
    try { assert.ok((await pedirCita()).id); } finally { await t.db.exec('alter table retuerto.push_cola drop constraint roto'); }
  });
});

describe('partidos', () => {
  test('la primera carga no avisa; después, cada cambio una vez', async () => {
    await alta('todos', null, { ambito: 'todos' });
    assert.equal(await partidos(partido()), 0);
    assert.equal(await partidos(partido({ sin_hora: false })), 1);
    assert.equal(await partidos(partido({ sin_hora: false })), 0);
    await yaMismo();
    const [a] = recibe(await reclamar(), 'todos');
    assert.equal(a!.titulo, 'Horario confirmado · Mi equipo');
    assert.equal((await reclamar()).ids.length, 0);
  });

  test('resultado aunque cambie el id del partido, y no los antiguos', async () => {
    await alta('todos', null, { ambito: 'todos' });
    const ayer = new Date(Date.now() - 86_400_000).toISOString();
    const lejos = new Date(Date.now() - 20 * 86_400_000).toISOString();
    await partidos(partido({ fecha: ayer }), partido({ clave: 'k:2', fecha: lejos }));
    assert.equal(await partidos(partido({ fecha: ayer, partido_id: '999', estado: 'finished', goles_local: 2, goles_visitante: 1 }), partido({ clave: 'k:2', fecha: lejos, goles_local: 0, goles_visitante: 0 })), 1);
    await yaMismo();
    const [a] = recibe(await reclamar(), 'todos');
    assert.equal(a!.cuerpo, 'Retuerto 2 – 1 Rival');
    assert.equal(a!.url, '/partidos/999');
  });

  test('cada uno recibe solo los equipos que sigue', async () => {
    await alta('hijo', 'familia'); await alta('favorito', null, { equipos: [jugador.slug] }); await alta('sin-favorito', null);
    await alta('otro', null, { ambito: 'elegidos', equipos: ['equipo-ajeno'] }); await alta('apagado', null, { ambito: 'todos', horarios: false });
    await partidos(partido()); await partidos(partido({ sin_hora: false })); await yaMismo();
    assert.deepEqual((await reclamar()).dispositivos.map(d => d.endpoint).sort(), [url('favorito'), url('hijo')].sort());
  });
});

describe('recordatorios', () => {
  test('solo por la tarde y una vez', async () => {
    await alta('familia', 'familia'); await alta('fisio', 'fisio');
    const manana = `((now() at time zone 'Europe/Madrid')::date + 1 + time '17:30') at time zone 'Europe/Madrid'`;
    await t.db.exec(`insert into retuerto.fisio_citas (staff_id, jugador_id, inicio, fin, estado, created_at) values ('${staffFisio}', '${jugador.id}', ${manana}, ${manana} + interval '30 minutes', 'confirmada', now() - interval '2 days')`);
    await t.db.exec('truncate retuerto.push_cola');
    const fecha = (await t.one<{ f: string }>(`select to_char((${manana}) at time zone 'Europe/Madrid', 'YYYY-MM-DD"T"HH24:MI') as f`)).f;
    await partidos(partido({ sin_hora: false, fecha: (await t.one<{ i: Date }>(`select ${manana} as i`)).i.toISOString() }));
    const a = async (hora: string) => {
      const { i } = await t.one<{ i: Date }>(`select ((now() at time zone 'Europe/Madrid')::date + time '${hora}') at time zone 'Europe/Madrid' as i`);
      await t.rpc('service_role', 'retuerto_servicio_push_diario', { p_ahora: i });
      return (await t.one<{ n: number }>('select count(*)::int as n from retuerto.push_cola')).n;
    };
    assert.ok(fecha.endsWith('17:30'));
    assert.equal(await a('10:00'), 0);
    assert.equal(await a('18:00'), 3);
    assert.equal(await a('19:00'), 3);
    const lote = await reclamar();
    assert.deepEqual(recibe(lote, 'familia').map(x => x.titulo).sort(), ['Mañana juega · Mi equipo', 'Mañana tienes cita de fisio']);
    assert.deepEqual(recibe(lote, 'fisio').map(x => `${x.titulo}. ${x.cuerpo}`), ['Mañana tienes 1 cita. De 17:30 a 18:00']);
  });
});

describe('anuncios y pagos', () => {
  test('un anuncio de equipo llega a sus familias una sola vez', async () => {
    await alta('familia', 'familia'); await alta('fisio', 'fisio'); await alta('anonimo', null, { ambito: 'todos' });
    const { id } = await t.one<{ id: string }>(`insert into retuerto.avisos (titulo, cuerpo, destino, equipo_id) values ('Autobús', 'Salida a las 9', 'equipo', $1) returning id`, [jugador.equipo_id]);
    await t.db.exec(`update retuerto.avisos set publicado = false where id = '${id}'; update retuerto.avisos set publicado = true where id = '${id}'`);
    const lote = await reclamar();
    assert.equal(lote.ids.length, 1);
    assert.deepEqual(lote.dispositivos.map(d => d.endpoint), [url('familia')]);
  });
  test('un pago recibido llega a la familia', async () => {
    await alta('familia', 'familia');
    await t.db.exec(`insert into retuerto.notificaciones (familia_id, titulo, cuerpo, enlace) select familia_id, 'Pago recibido', '30 €', '/mi-club/pagos' from retuerto.familia_tutores where email = 'familia@retuerto.local'`);
    assert.equal(recibe(await reclamar(), 'familia')[0]!.tipo, 'pagos');
  });
});

describe('dispositivos', () => {
  test('sin sesión no se tocan las preferencias privadas; al salir deja de recibir lo privado', async () => {
    await alta('movil', 'familia', { pagos: false });
    const r = await alta('movil', null, { pagos: true, resultados: false });
    assert.equal(r.pagos, false);
    assert.equal(r.resultados, false);
    assert.ok(!('user_id' in r) && !('endpoint' in r));
    await t.rpc('service_role', 'retuerto_servicio_push_desvincular', { p_endpoint: url('movil') });
    await pedirCita();
    assert.equal((await reclamar()).ids.length, 0);
  });
  test('si el navegador renueva la suscripción se conserva la ficha, y las bajas se borran', async () => {
    await alta('vieja', 'familia', { ambito: 'todos' });
    const r = await t.rpc<{ ambito: string }>('service_role', 'retuerto_servicio_push_guardar', { p_endpoint: url('nueva'), p_clave: P256, p_auth: AUTH, p_user: null, p_preferencias: {}, p_anterior: url('vieja') });
    assert.equal(r.ambito, 'todos');
    await pedirCita();
    const lote = await reclamar();
    assert.equal(lote.dispositivos[0]!.endpoint, url('nueva'));
    await t.rpc('service_role', 'retuerto_servicio_push_cerrar', { p_ids: lote.ids, p_bajas: [lote.dispositivos[0]!.id] });
    assert.equal((await t.one<{ n: number }>('select count(*)::int as n from retuerto.push_dispositivos')).n, 0);
  });
  test('nadie con sesión puede leer dispositivos ni usar las funciones de servicio', async () => {
    await alta('x', 'familia');
    for (const p of ['admin', 'familia', 'fisio', 'anon'] as const) {
      await assert.rejects(t.rpc(p, 'retuerto_servicio_push_leer', { p_endpoint: url('x') }), /permission denied/);
      await assert.rejects(t.rpc(p, 'retuerto_servicio_push_reclamar'), /permission denied/);
    }
    assert.equal((await t.como('admin', () => t.all('select * from retuerto.push_dispositivos'))).length, 0);
  });
});
