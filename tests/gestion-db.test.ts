// Base de datos de la gestión del club: migraciones, permisos por rol (RLS),
// datos de salud, portal de familias, cobros → contabilidad, lotería, tienda,
// eventos, instalaciones y reversión. Postgres real en memoria (PGlite).
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { RECURSOS, type Recurso } from '../lib/gestion/recursos';
import { CATEGORIAS_TIENDA } from '../lib/gestion/tienda';
import { crearBd, read, REVERSIONES, type TestDb } from './db-helpers';

let t: TestDb;
before(async () => { t = await crearBd(); });

const rechaza = async (p: Promise<unknown>, patron: RegExp) => {
  await assert.rejects(p, (e: Error) => { assert.match(e.message, patron); return true; });
};

describe('arranque', () => {
  test('las migraciones y los seeds cargan', async () => {
    const { n } = await t.one<{ n: number }>('select count(*)::int as n from retuerto.equipos');
    assert.equal(n, 18);
    const { j } = await t.one<{ j: number }>('select count(*)::int as j from retuerto.jugadores');
    assert.ok(j > 20);
  });

  test('todas las tablas del schema tienen RLS y están en recursos', async () => {
    const sin = await t.all<{ tabla: string }>(`
      select c.relname as tabla from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'retuerto' and c.relkind = 'r' and (not c.relrowsecurity or c.relname not in (select tabla from retuerto.recursos))`);
    assert.deepEqual(sin, []);
  });

  test('formularios: lo que se puede dejar vacío no choca con un campo obligatorio de la base de datos', async () => {
    const obligatorios = await t.all<{ tabla: string; columna: string }>(`select table_name tabla, column_name columna from information_schema.columns where table_schema = 'retuerto' and is_nullable = 'NO'`);
    const mal = (Object.values(RECURSOS) as Recurso[]).flatMap(r => r.campos
      .filter(c => !c.requerido && !c.soloLectura && c.defecto === undefined && ['texto', 'textarea', 'fecha', 'fechahora', 'hora', 'numero', 'dinero', 'ref'].includes(c.tipo)
        && obligatorios.some(o => o.tabla === r.tabla && o.columna === c.clave)).map(c => `${r.tabla}.${c.clave}`));
    assert.deepEqual(mal, []);
  });
});

describe('seguridad', () => {
  test('anon no ejecuta ninguna RPC ni ve el schema', async () => {
    await rechaza(t.rpc('anon', 'retuerto_yo'), /permission denied/);
    await rechaza(t.rpc('anon', 'retuerto_admin_listar', { p_tabla: 'familias' }), /permission denied/);
    await rechaza(t.como('anon', () => t.all('select * from retuerto.familias')), /permission denied/);
  });

  test('ninguna RPC de public es ejecutable por anon', async () => {
    const abiertas = await t.all<{ f: string }>(`
      select p.proname as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname like 'retuerto\\_%' and has_function_privilege('anon', p.oid, 'execute')`);
    assert.deepEqual(abiertas, []);
  });

  test('las RPC de servicio solo las ejecuta service_role', async () => {
    await rechaza(t.rpc('tesoreria', 'retuerto_servicio_marcar_pagados', { p_ids: [], p_stripe_session: 'x', p_importe_centimos: 0 }), /permission denied/);
  });

  test('una cuenta sin ficha no ve nada', async () => {
    const yo = await t.rpc<{ roles: string[]; staff: unknown; familia: unknown }>('extrano', 'retuerto_yo');
    assert.deepEqual(yo.roles, []);
    assert.equal(yo.staff, null);
    assert.equal(yo.familia, null);
    await rechaza(t.rpc('extrano', 'retuerto_admin_listar', { p_tabla: 'jugadores' }), /permiso/);
    const filas = await t.como('extrano', () => t.all('select * from retuerto.jugadores'));
    assert.equal(filas.length, 0);
    await rechaza(t.rpc('extrano', 'retuerto_portal_inicio'), /no está vinculada/);
  });

  test('la familia no lee tablas directamente', async () => {
    const filas = await t.como('familia', () => t.all('select * from retuerto.cargos'));
    assert.equal(filas.length, 0);
    await rechaza(t.rpc('familia', 'retuerto_admin_listar', { p_tabla: 'cargos' }), /permiso/);
  });

  test('cada rol ve solo lo suyo', async () => {
    await rechaza(t.rpc('fisio', 'retuerto_admin_listar', { p_tabla: 'movimientos' }), /permiso/);
    await rechaza(t.rpc('entrenador', 'retuerto_admin_listar', { p_tabla: 'familias' }), /permiso/);
    await rechaza(t.rpc('loteria', 'retuerto_admin_listar', { p_tabla: 'mandatos_sepa' }), /permiso/);
    const mov = await t.rpc<unknown[]>('presidencia', 'retuerto_admin_listar', { p_tabla: 'movimientos' });
    assert.ok(mov.length > 0);
  });

  test('presidencia añade, edita y borra lo deportivo y lo del club, y apunta gastos, pero no toca cobros, cuentas, talonarios ni pedidos', async () => {
    const uno = async (sql: string) => (await t.one<{ id: string }>(sql)).id;
    const equipo = await uno(`select id from retuerto.equipos where slug = 'juvenil-b'`), jugador = await uno('select id from retuerto.jugadores limit 1');
    const familia = await uno('select id from retuerto.familias limit 1'), persona = await uno('select id from retuerto.staff limit 1'), espacio = await uno('select id from retuerto.espacios limit 1');
    const casos: [string, Record<string, unknown>, Record<string, unknown>][] = [
      ['loteria_sorteos', { nombre: 'Prueba', numero: '01234', fecha_sorteo: '2027-12-22', precio_centimos: 500, juega_centimos: 400, unidades_total: 10 }, { unidades_total: 20 }],
      ['avisos', { titulo: 'Hola', destino: 'familias' }, { fijado: true }],
      ['noticias', { titulo: 'Noticia' }, { destacada: true }],
      ['eventos', { titulo: 'Cena', inicio: '2027-03-05T20:00:00Z' }, { publicado: true }],
      ['voluntarios', { nombre: 'Ana' }, { telefono: '600000000' }],
      ['turnos', { titulo: 'Cantina', inicio: '2027-03-06T08:00:00Z', fin: '2027-03-06T10:00:00Z' }, { puesto: 'cantina' }],
      ['tienda_productos', { nombre: 'Gorra', precio_centimos: 900 }, { activo: false }],
      ['espacios', { nombre: 'Campo prueba' }, { orden: 3 }],
      ['equipos', { nombre: 'Equipo prueba', slug: 'equipo-prueba', categoria: 'otro', temporada: '2026-2027' }, { activo: false }],
      ['jugadores', { nombre: 'Jugador prueba', equipo_id: equipo }, { dorsal: 9 }],
      ['familias', { nombre: 'Familia prueba' }, { telefono: '600000000' }],
      ['equipo_staff', { equipo_id: equipo, staff_id: persona }, { funcion: 'delegado' }],
      ['familia_tutores', { familia_id: familia, nombre: 'Tutor', email: 'tutor.prueba@ejemplo.com' }, { nombre: 'Tutora' }],
      ['documentos', { jugador_id: jugador, tipo: 'otro' }, { estado: 'validado' }],
      ['espacio_reservas', { espacio_id: espacio, titulo: 'Prueba', inicio: '2027-08-06T08:00:00Z', fin: '2027-08-06T09:00:00Z' }, { titulo: 'Prueba 2' }],
      ['movimientos', { tipo: 'gasto', importe_centimos: 30250, concepto: 'Albarán de prueba', fecha: '2026-12-14' }, { conciliado: true }],
    ];
    for (const [p_tabla, datos, cambio] of casos) {
      const { id } = await t.rpc<{ id: string }>('presidencia', 'retuerto_admin_guardar', { p_tabla, p_datos: datos });
      await t.rpc('presidencia', 'retuerto_admin_guardar', { p_tabla, p_datos: { id, ...cambio } });
      await t.rpc('presidencia', 'retuerto_admin_borrar', { p_tabla, p_id: id });
    }
    for (const p_tabla of ['loteria_asignaciones', 'loteria_pedidos', 'tienda_pedidos', 'cargos', 'cuentas', 'categorias_contables', 'mandatos_sepa'])
      await rechaza(t.rpc('presidencia', 'retuerto_admin_guardar', { p_tabla, p_datos: {} }), /permiso/);
  });

  test('los permisos de escritura del panel son los de la base de datos', async () => {
    const bd = new Map((await t.all<{ tabla: string; escribir: string[] }>('select tabla, escribir from retuerto.recursos')).map(r => [r.tabla, r.escribir]));
    for (const r of Object.values(RECURSOS) as Recurso[]) assert.deepEqual([...r.escribir].sort(), [...bd.get(r.tabla) ?? []].sort(), r.tabla);
  });

  test('el entrenador solo ve los jugadores de sus equipos', async () => {
    const jugadores = await t.rpc<{ equipo_id: string }[]>('entrenador', 'retuerto_admin_listar', { p_tabla: 'jugadores' });
    const suyos = await t.all<{ id: string }>(`select e.id from retuerto.equipos e where e.slug in ('alevin-2015-a', 'alevin-2015-b')`);
    assert.ok(jugadores.length > 0);
    assert.ok(jugadores.every(j => suyos.some(s => s.id === j.equipo_id)));
  });

  test('el entrenador no puede enviar avisos a todas las familias', async () => {
    await rechaza(t.rpc('entrenador', 'retuerto_admin_guardar', { p_tabla: 'avisos', p_datos: { titulo: 'Hola', destino: 'familias' } }), /tus equipos/);
    const otro = await t.one<{ id: string }>(`select id from retuerto.equipos where slug = 'juvenil-a'`);
    await rechaza(t.rpc('entrenador', 'retuerto_admin_guardar', { p_tabla: 'avisos', p_datos: { titulo: 'Hola', destino: 'equipo', equipo_id: otro.id } }), /tus equipos/);
    const suyo = await t.one<{ id: string }>(`select id from retuerto.equipos where slug = 'alevin-2015-a'`);
    const ok = await t.rpc<{ id: string }>('entrenador', 'retuerto_admin_guardar', { p_tabla: 'avisos', p_datos: { titulo: 'Entreno', destino: 'equipo', equipo_id: suyo.id } });
    assert.ok(ok.id);
  });

  test('datos de salud: solo fisio, ni admin ni presidencia', async () => {
    const lesiones = await t.rpc<unknown[]>('fisio', 'retuerto_admin_listar', { p_tabla: 'lesiones' });
    assert.ok(lesiones.length > 0);
    await rechaza(t.rpc('admin', 'retuerto_admin_listar', { p_tabla: 'lesiones' }), /permiso/);
    await rechaza(t.rpc('admin', 'retuerto_admin_listar', { p_tabla: 'fisio_notas' }), /permiso/);
    await rechaza(t.rpc('presidencia', 'retuerto_admin_listar', { p_tabla: 'fisio_citas' }), /permiso/);
    const filas = await t.como('admin', () => t.all('select * from retuerto.lesiones'));
    assert.equal(filas.length, 0);
    // El admin ve la ocupación de la agenda, sin motivo ni teléfono.
    const agenda = await t.rpc<{ clinico: boolean; citas: { motivo: string | null; telefono: string | null }[] }>('admin', 'retuerto_fisio_agenda', { p_desde: '2020-01-01', p_hasta: '2020-02-01' });
    assert.equal(agenda.clinico, false);
    await rechaza(t.rpc('admin', 'retuerto_fisio_ficha', { p_jugador_id: '00000000-0000-0000-0000-000000000000' }), /Solo fisioterapia/);
  });

  test('la auditoría no guarda datos de salud', async () => {
    const a = await t.one<{ n: number }>(`select count(*)::int as n from retuerto.auditoria where tabla = 'lesiones' and (antes is not null or despues is not null)`);
    assert.equal(a.n, 0);
  });

  test('admin gestiona usuarios y no puede quitarse su propio rol', async () => {
    const nuevo = await t.rpc<{ id: string; email: string }>('admin', 'retuerto_usuarios_guardar', { p_datos: { email: ' Nueva@Club.local ', nombre: 'Nueva', roles: ['fisio', 'loteria'] } });
    assert.equal(nuevo.email, 'nueva@club.local');
    const yo = await t.one<{ id: string }>(`select id from retuerto.staff where email = 'admin@retuerto.local'`);
    await rechaza(t.rpc('admin', 'retuerto_usuarios_guardar', { p_datos: { id: yo.id, email: 'admin@retuerto.local', nombre: 'A', roles: ['fisio'] } }), /propio rol/);
    await rechaza(t.rpc('presidencia', 'retuerto_usuarios_guardar', { p_datos: { email: 'x@x.es', nombre: 'X', roles: ['admin'] } }), /permiso/);
    await rechaza(t.rpc('admin', 'retuerto_usuarios_guardar', { p_datos: { email: 'y@y.es', nombre: 'Y', roles: ['superpoder'] } }), /check/);
  });

  test('el CRUD genérico no acepta tablas ni filtros fuera de la lista', async () => {
    await rechaza(t.rpc('admin', 'retuerto_admin_listar', { p_tabla: 'pg_authid' }), /no válida/);
    await rechaza(t.rpc('admin', 'retuerto_admin_listar', { p_tabla: 'jugadores', p_filtros: { 'nombre; drop table x': 1 } }), /no válido/);
    await rechaza(t.rpc('admin', 'retuerto_admin_listar', { p_tabla: 'jugadores', p_filtros: { nombre__like: 'a' } }), /no válido/);
  });
});

describe('vinculación de cuentas', () => {
  test('el primer acceso enlaza al tutor por su email', async () => {
    const f = await t.one<{ id: string }>(`select familia_id as id from retuerto.familia_tutores where email = 'tutor2@familias.local'`);
    await t.db.exec(`set test.uid = '00000000-0000-4000-8000-000000000123'; set test.email = 'tutor2@familias.local'; set role authenticated;`);
    const yo = (await t.one<{ r: { familia: { id: string } } }>('select public.retuerto_yo() as r')).r;
    await t.db.exec('reset role; reset test.uid; reset test.email;');
    assert.equal(yo.familia.id, f.id);
  });
});

describe('fisio', () => {
  test('la familia ve huecos libres, reserva y la fisio la ve en su agenda', async () => {
    const jugador = await t.one<{ id: string }>(`select j.id from retuerto.jugadores j join retuerto.familia_tutores ft on ft.familia_id = j.familia_id where ft.email = 'familia@retuerto.local' limit 1`);
    const tipo = await t.one<{ id: string }>(`select id from retuerto.fisio_tipos where nombre = 'Tratamiento'`);
    // Primer día laborable dentro de una semana (siempre en el futuro y con horario).
    const { fecha } = await t.one<{ fecha: string }>(`select to_char(d, 'YYYY-MM-DD') as fecha from generate_series(current_date + 3, current_date + 10, interval '1 day') d where extract(isodow from d) = 2 limit 1`);
    const huecos = await t.rpc<{ staff_id: string; inicio: string }[]>('familia', 'retuerto_portal_huecos', { p_fecha: fecha, p_tipo_id: tipo.id, p_jugador_id: jugador.id });
    assert.ok(huecos.length > 0);
    const h = huecos[0]!;
    const cita = await t.rpc<{ id: string; estado: string }>('familia', 'retuerto_portal_reservar_cita', { p_jugador_id: jugador.id, p_tipo_id: tipo.id, p_staff_id: h.staff_id, p_inicio: h.inicio, p_motivo: 'Molestia en la rodilla' });
    assert.equal(cita.estado, 'confirmada');
    // El mismo hueco ya no aparece y no se puede volver a reservar.
    const despues = await t.rpc<{ staff_id: string; inicio: string }[]>('familia', 'retuerto_portal_huecos', { p_fecha: fecha, p_tipo_id: tipo.id, p_jugador_id: jugador.id });
    assert.ok(!despues.some(x => x.staff_id === h.staff_id && x.inicio === h.inicio));
    await rechaza(t.rpc('familia', 'retuerto_portal_reservar_cita', { p_jugador_id: jugador.id, p_tipo_id: tipo.id, p_staff_id: h.staff_id, p_inicio: h.inicio }), /ya no está libre|Ya tiene una cita/);
    const agenda = await t.rpc<{ clinico: boolean; citas: { id: string; motivo: string }[] }>('fisio', 'retuerto_fisio_agenda', { p_desde: fecha, p_hasta: fecha });
    assert.equal(agenda.clinico, true);
    assert.equal(agenda.citas.find(c => c.id === cita.id)?.motivo, 'Molestia en la rodilla');
  });

  test('la familia no puede reservar para un jugador ajeno', async () => {
    const ajeno = await t.one<{ id: string }>(`select j.id from retuerto.jugadores j where j.familia_id <> (select familia_id from retuerto.familia_tutores where email = 'familia@retuerto.local') limit 1`);
    const tipo = await t.one<{ id: string }>(`select id from retuerto.fisio_tipos limit 1`);
    await rechaza(t.rpc('familia', 'retuerto_portal_huecos', { p_fecha: '2030-01-01', p_tipo_id: tipo.id, p_jugador_id: ajeno.id }), /no encontrado/);
  });

  test('la fisio mueve una cita: sin solapes y la familia recibe un aviso', async () => {
    const citas = await t.all<{ id: string; inicio: string; fin: string; staff_id: string; familia_id: string }>(
      `select id, inicio::text, fin::text, staff_id, familia_id from retuerto.fisio_citas where estado = 'confirmada' and familia_id is not null order by inicio limit 2`);
    const [a, b] = citas as [typeof citas[0], typeof citas[0]];
    await rechaza(t.rpc('fisio', 'retuerto_admin_guardar', { p_tabla: 'fisio_citas', p_datos: { id: a.id, inicio: b.inicio, fin: b.fin, staff_id: b.staff_id } }), /ocupado/);
    await t.rpc('fisio', 'retuerto_admin_guardar', { p_tabla: 'fisio_citas', p_datos: { id: a.id, inicio: '2031-03-03 10:00+01', fin: '2031-03-03 10:30+01' } });
    const aviso = await t.one<{ titulo: string }>(`select titulo from retuerto.notificaciones where familia_id = $1 order by created_at desc limit 1`, [a.familia_id]);
    assert.equal(aviso.titulo, 'Cita de fisioterapia cambiada');
  });

  test('una lesión cambia el estado médico que ve el entrenador', async () => {
    const j = await t.one<{ id: string }>(`select id from retuerto.jugadores where estado_medico = 'apto' limit 1`);
    const l = await t.rpc<{ id: string }>('fisio', 'retuerto_admin_guardar', { p_tabla: 'lesiones', p_datos: { jugador_id: j.id, descripcion: 'Contusión', estado: 'activa' } });
    assert.equal((await t.one<{ e: string }>('select estado_medico as e from retuerto.jugadores where id = $1', [j.id])).e, 'lesionado');
    await t.rpc('fisio', 'retuerto_admin_guardar', { p_tabla: 'lesiones', p_datos: { id: l.id, estado: 'alta' } });
    assert.equal((await t.one<{ e: string }>('select estado_medico as e from retuerto.jugadores where id = $1', [j.id])).e, 'apto');
  });
});

describe('economía', () => {
  test('cobrar un cargo crea el ingreso; deshacerlo lo borra', async () => {
    const c = await t.one<{ id: string; importe_centimos: number }>(`select id, importe_centimos from retuerto.cargos where estado = 'pendiente' limit 1`);
    await t.rpc('tesoreria', 'retuerto_admin_guardar', { p_tabla: 'cargos', p_datos: { id: c.id, estado: 'pagado', metodo: 'efectivo', pagado_at: new Date().toISOString() } });
    const m = await t.one<{ importe_centimos: string; cuenta: string; categoria: string }>(
      `select m.importe_centimos::text, cu.nombre as cuenta, ca.clave as categoria from retuerto.movimientos m
         join retuerto.cuentas cu on cu.id = m.cuenta_id join retuerto.categorias_contables ca on ca.id = m.categoria_id where m.cargo_id = $1`, [c.id]);
    assert.equal(Number(m.importe_centimos), c.importe_centimos);
    assert.equal(m.cuenta, 'Caja');
    assert.equal(m.categoria, 'cuotas');
    // El apunte automático no se toca a mano.
    const mov = await t.one<{ id: string }>('select id from retuerto.movimientos where cargo_id = $1', [c.id]);
    await rechaza(t.rpc('tesoreria', 'retuerto_admin_borrar', { p_tabla: 'movimientos', p_id: mov.id }), /viene de un cobro/);
    await t.rpc('tesoreria', 'retuerto_admin_guardar', { p_tabla: 'cargos', p_datos: { id: c.id, estado: 'pendiente', metodo: null, pagado_at: null } });
    assert.equal((await t.one<{ n: number }>('select count(*)::int as n from retuerto.movimientos where cargo_id = $1', [c.id])).n, 0);
  });

  test('emitir una cuota dos veces no duplica cargos', async () => {
    const concepto = await t.rpc<{ id: string }>('tesoreria', 'retuerto_admin_guardar', { p_tabla: 'cuotas_conceptos', p_datos: { nombre: 'Seguro deportivo', temporada: '2026-2027', importe_centimos: 1500, aplica: 'jugador' } });
    const a = await t.rpc<{ creados: number }>('tesoreria', 'retuerto_cuotas_emitir', { p_concepto_id: concepto.id });
    const b = await t.rpc<{ creados: number }>('tesoreria', 'retuerto_cuotas_emitir', { p_concepto_id: concepto.id });
    assert.ok(a.creados > 0);
    assert.equal(b.creados, 0);
  });

  test('resumen de contabilidad con presupuesto', async () => {
    const r = await t.rpc<{ categorias: { nombre: string; presupuesto_centimos: number | null }[]; meses: unknown[] }>('presidencia', 'retuerto_contabilidad_resumen', { p_temporada: '2026-2027' });
    assert.equal(r.meses.length, 12);
    assert.ok(r.categorias.some(c => c.presupuesto_centimos));
    await rechaza(t.rpc('fisio', 'retuerto_contabilidad_resumen'), /permiso/);
  });

  test('el webhook marca pagado solo si el importe cuadra y es idempotente', async () => {
    const { familia_id } = await t.one<{ familia_id: string }>(`select familia_id from retuerto.familia_tutores where email = 'familia@retuerto.local'`);
    const pendientes = await t.all<{ id: string; importe_centimos: number }>(`select id, importe_centimos from retuerto.cargos where familia_id = $1 and estado = 'pendiente'`, [familia_id]);
    assert.ok(pendientes.length > 0);
    const ids = pendientes.map(p => p.id);
    const total = pendientes.reduce((s, p) => s + p.importe_centimos, 0);
    const para = await t.rpc<{ cargos: unknown[] }>('familia', 'retuerto_portal_cargos_para_pago', { p_ids: ids });
    assert.equal(para.cargos.length, ids.length);
    await rechaza(t.rpc('service_role', 'retuerto_servicio_marcar_pagados', { p_ids: ids, p_stripe_session: 'cs_1', p_importe_centimos: total - 1 }), /distinto/);
    assert.equal(await t.rpc('service_role', 'retuerto_servicio_marcar_pagados', { p_ids: ids, p_stripe_session: 'cs_1', p_importe_centimos: total }), ids.length);
    assert.equal(await t.rpc('service_role', 'retuerto_servicio_marcar_pagados', { p_ids: ids, p_stripe_session: 'cs_1', p_importe_centimos: total }), 0);
    const online = await t.one<{ n: number }>(`select count(*)::int as n from retuerto.movimientos m join retuerto.cuentas c on c.id = m.cuenta_id where m.cargo_id = any($1) and c.tipo = 'pasarela'`, [ids]);
    assert.equal(online.n, ids.length);
  });
});

describe('lotería', () => {
  test('compra online: precio de la base de datos, cargo y stock', async () => {
    const portal = await t.rpc<{ sorteos: { id: string; disponibles: number; precio_centimos: number }[] }>('familia', 'retuerto_portal_loteria');
    const s = portal.sorteos[0]!;
    const compra = await t.rpc<{ cargo_id: string; importe_centimos: number }>('familia', 'retuerto_portal_comprar_loteria', { p_sorteo_id: s.id, p_unidades: 3 });
    assert.equal(compra.importe_centimos, 3 * s.precio_centimos);
    await rechaza(t.rpc('familia', 'retuerto_portal_comprar_loteria', { p_sorteo_id: s.id, p_unidades: 500 }), /entre 1 y/);
    // No se puede asignar más de lo que queda.
    const quedan = (await t.rpc<{ sorteos: { disponibles: number }[] }>('familia', 'retuerto_portal_loteria')).sorteos[0]!.disponibles;
    assert.equal(quedan, s.disponibles - 3);
    await rechaza(t.rpc('loteria', 'retuerto_admin_guardar', { p_tabla: 'loteria_asignaciones', p_datos: { sorteo_id: s.id, responsable: 'X', unidades: quedan + 1 } }), /No quedan suficientes/);
    // Al pagarlo, el pedido pasa a pagado.
    await t.rpc('tesoreria', 'retuerto_admin_guardar', { p_tabla: 'cargos', p_datos: { id: compra.cargo_id, estado: 'pagado', metodo: 'bizum', pagado_at: new Date().toISOString() } });
    const resumen = await t.rpc<{ id: string; pagadas_pedidos: number }[]>('loteria', 'retuerto_loteria_resumen');
    assert.ok(resumen.find(r => r.id === s.id)!.pagadas_pedidos >= 3);
  });

  test('el navegador no puede fijar el importe de un pedido', async () => {
    const s = await t.one<{ id: string; precio_centimos: number }>('select id, precio_centimos from retuerto.loteria_sorteos limit 1');
    const p = await t.rpc<{ importe_centimos: number }>('loteria', 'retuerto_admin_guardar', { p_tabla: 'loteria_pedidos', p_datos: { sorteo_id: s.id, nombre: 'Venta en barra', unidades: 2, importe_centimos: 1 } });
    assert.equal(p.importe_centimos, 2 * s.precio_centimos);
  });
});

describe('tienda y eventos', () => {
  test('pedido de tienda con talla obligatoria y stock', async () => {
    const tienda = await t.rpc<{ productos: { id: string; nombre: string; categoria: string; tallas: string[]; agotado: boolean }[] }>('familia', 'retuerto_portal_tienda');
    const sudadera = tienda.productos.find(p => p.nombre === 'Sudadera del club')!;
    const mochila = tienda.productos.find(p => p.nombre === 'Mochila')!;
    assert.equal(mochila.agotado, true);
    assert.deepEqual([sudadera.categoria, mochila.categoria], ['paseo', 'bolsas']);
    await rechaza(t.rpc('familia', 'retuerto_portal_pedir_tienda', { p_jugador_id: null, p_lineas: [{ producto_id: sudadera.id, cantidad: 1 }] }), /talla/);
    await rechaza(t.rpc('familia', 'retuerto_portal_pedir_tienda', { p_jugador_id: null, p_lineas: [{ producto_id: mochila.id, cantidad: 1 }] }), /stock/);
    const ok = await t.rpc<{ total_centimos: number }>('familia', 'retuerto_portal_pedir_tienda', { p_jugador_id: null, p_lineas: [{ producto_id: sudadera.id, talla: 'M', cantidad: 2 }] });
    assert.equal(ok.total_centimos, 5000);
  });

  test('la base de datos admite las categorías del formulario y ninguna más', async () => {
    const crear = (categoria: string) => t.rpc<{ id: string; categoria: string }>('presidencia', 'retuerto_admin_guardar', { p_tabla: 'tienda_productos', p_datos: { nombre: 'Prueba', precio_centimos: 100, categoria } });
    for (const [c] of CATEGORIAS_TIENDA) {
      const p = await crear(c);
      assert.equal(p.categoria, c);
      await t.rpc('presidencia', 'retuerto_admin_borrar', { p_tabla: 'tienda_productos', p_id: p.id });
    }
    await rechaza(crear('inventada'), /./);
  });

  test('inscripción a un evento con plazas y lista de espera', async () => {
    const jugadores = await t.all<{ id: string }>(`select j.id from retuerto.jugadores j join retuerto.familia_tutores ft on ft.familia_id = j.familia_id where ft.email = 'familia@retuerto.local'`);
    const ev = await t.rpc<{ id: string }>('tienda', 'retuerto_admin_guardar', { p_tabla: 'eventos', p_datos: { titulo: 'Clinic de porteros', inicio: '2031-05-01 10:00+02', precio_centimos: 1000, plazas: 1, inscripcion_abierta: true } });
    const a = await t.rpc<{ estado: string }>('familia', 'retuerto_portal_inscribir', { p_evento_id: ev.id, p_jugador_id: jugadores[0]!.id });
    assert.equal(a.estado, 'pendiente_pago');
    await rechaza(t.rpc('familia', 'retuerto_portal_inscribir', { p_evento_id: ev.id, p_jugador_id: jugadores[0]!.id }), /ya está inscrito/);
    if (jugadores[1]) {
      const b = await t.rpc<{ estado: string }>('familia', 'retuerto_portal_inscribir', { p_evento_id: ev.id, p_jugador_id: jugadores[1].id });
      assert.equal(b.estado, 'lista_espera');
    }
  });
});

describe('instalaciones', () => {
  test('medio campo: dos mitades caben, el campo entero no', async () => {
    const e = await t.one<{ id: string }>(`select id from retuerto.espacios where nombre = 'Campo de Ibarreta'`);
    const base = { espacio_id: e.id, inicio: '2031-02-03 18:00+01', fin: '2031-02-03 19:30+01' };
    const m1 = await t.rpc<{ id: string }>('coordinacion', 'retuerto_admin_guardar', { p_tabla: 'espacio_reservas', p_datos: { ...base, titulo: 'A', fraccion: 'mitad_1' } });
    await t.rpc('coordinacion', 'retuerto_admin_guardar', { p_tabla: 'espacio_reservas', p_datos: { ...base, titulo: 'B', fraccion: 'mitad_2' } });
    await rechaza(t.rpc('coordinacion', 'retuerto_admin_guardar', { p_tabla: 'espacio_reservas', p_datos: { ...base, titulo: 'C', fraccion: 'completo' } }), /ya está reservado/);
    const rep = await t.rpc<{ creadas: number }>('coordinacion', 'retuerto_instalaciones_repetir', { p_reserva_id: m1.id, p_hasta: '2031-03-03' });
    assert.equal(rep.creadas, 4);
  });
});

describe('reversión', () => {
  test('la reversión borra todo lo del club y nada más', async () => {
    const otra = await crearBd({ demo: false });
    for (const f of REVERSIONES) await otra.db.exec(read(`rollback/${f}`));
    const resto = await otra.one<{ n: number }>(`select count(*)::int as n from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'retuerto%'`);
    assert.equal(resto.n, 0);
    const esquema = await otra.one<{ n: number }>(`select count(*)::int as n from pg_namespace where nspname = 'retuerto'`);
    assert.equal(esquema.n, 0);
    const clientes = await otra.one<{ n: number }>('select count(*)::int as n from public.clientes');
    assert.equal(clientes.n, 1);
  });
});
