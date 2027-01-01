-- =============================================================================
-- SOLO BACKEND LOCAL (RETUERTO_PGLITE=1) Y TESTS. NUNCA EN PRODUCCIÓN.
-- -----------------------------------------------------------------------------
-- Personas, familias y datos FICTICIOS para probar cada perfil del panel y el
-- portal. Ningún nombre corresponde a nadie real. Fechas relativas a hoy.
-- =============================================================================

-- Staff: un usuario por perfil (los user_id los usa el selector de perfil local).
insert into retuerto.staff (user_id, email, nombre, telefono, roles, certificado_caduca) values
  ('00000000-0000-4000-8000-0000000000d1', 'admin@retuerto.local', 'Administración (pruebas)', null, '{admin}', current_date + 400),
  ('00000000-0000-4000-8000-0000000000d2', 'presidencia@retuerto.local', 'Presidencia (pruebas)', null, '{presidencia}', current_date + 300),
  ('00000000-0000-4000-8000-0000000000d3', 'tesoreria@retuerto.local', 'Tesorería (pruebas)', null, '{tesoreria}', current_date + 300),
  ('00000000-0000-4000-8000-0000000000d4', 'secretaria@retuerto.local', 'Secretaría (pruebas)', null, '{secretaria,comunicacion}', current_date + 200),
  ('00000000-0000-4000-8000-0000000000d5', 'coordinacion@retuerto.local', 'Coordinación (pruebas)', null, '{coordinacion}', current_date + 20),
  ('00000000-0000-4000-8000-0000000000d6', 'entrenador@retuerto.local', 'Entrenador Alevín (pruebas)', '600000006', '{entrenador}', current_date - 10),
  ('00000000-0000-4000-8000-0000000000d7', 'fisio@retuerto.local', 'Fisio Uno (pruebas)', '600000007', '{fisio}', current_date + 500),
  ('00000000-0000-4000-8000-0000000000d8', 'fisio2@retuerto.local', 'Fisio Dos (pruebas)', '600000008', '{fisio}', current_date + 500),
  ('00000000-0000-4000-8000-0000000000d9', 'loteria@retuerto.local', 'Lotería (pruebas)', null, '{loteria}', null),
  ('00000000-0000-4000-8000-0000000000da', 'tienda@retuerto.local', 'Tienda y eventos (pruebas)', null, '{tienda,eventos}', current_date + 100);

insert into retuerto.equipo_staff (equipo_id, staff_id)
select e.id, s.id from retuerto.equipos e, retuerto.staff s
 where e.slug in ('alevin-2015-a', 'alevin-2015-b') and s.email = 'entrenador@retuerto.local';

-- Familias ficticias, 1-2 jugadores cada una, repartidas por equipos.
with nombres as (
  select i,
         (array['Aitor','Unai','Iker','Mikel','Jon','Ander','Eneko','Asier','Gorka','Julen','Oier','Xabier','Hugo','Leo','Mario','Pablo','Alex','Martín','Lucas','Daniel'])[1 + (i * 7) % 20] as nombre,
         (array['Ejemplo','Pruebas','Ficticio','Demo','Muestra','Modelo','Prototipo','Ensayo','Simulado','Borrador'])[1 + i % 10] as ap1,
         (array['Uno','Dos','Tres','Cuatro','Cinco','Seis','Siete','Ocho'])[1 + (i * 3) % 8] as ap2
    from generate_series(1, 24) i
), fam as (
  insert into retuerto.familias (nombre, telefono, socio, numero_socio)
  select 'Familia ' || n.ap1 || ' ' || n.ap2 || ' ' || n.i, '6000001' || lpad(n.i::text, 2, '0'), n.i % 3 <> 0, case when n.i % 3 <> 0 then 100 + n.i end
    from nombres n
  returning id, numero_socio, nombre
)
select 1;

-- Tutores: la familia 1 es la de pruebas del portal (2 jugadores).
insert into retuerto.familia_tutores (familia_id, nombre, email, telefono, user_id)
select f.id, 'Tutor ' || f.nombre, case when f.nombre like '% 1' then 'familia@retuerto.local' else 'tutor' || row_number() over (order by f.created_at, f.nombre) || '@familias.local' end,
       f.telefono, case when f.nombre like '% 1' then '00000000-0000-4000-8000-0000000000f1'::uuid end
  from retuerto.familias f;

with eq as (
  select id, slug, row_number() over (order by orden) as n from retuerto.equipos
  where slug in ('alevin-2015-a', 'alevin-2015-b', 'infantil-honor', 'cadete-a', 'juvenil-a', 'benjamin-2017-a')
), fam as (
  select id, nombre, row_number() over (order by nombre) as n from retuerto.familias
)
insert into retuerto.jugadores (familia_id, equipo_id, nombre, apellidos, fecha_nacimiento, dorsal, autoriza_imagen)
select f.id,
       (select id from eq where eq.n = 1 + ((f.n + k) % 6)),
       (array['Aitor','Unai','Iker','Mikel','Jon','Ander','Eneko','Asier','Gorka','Julen','Oier','Xabier','Hugo','Leo','Mario','Pablo','Alex','Martín','Lucas','Daniel'])[1 + ((f.n * 7 + k * 3) % 20)::int],
       split_part(f.nombre, ' ', 2) || ' ' || split_part(f.nombre, ' ', 3),
       make_date(2008 + ((f.n + k) % 10)::int, 1 + (f.n % 12)::int, 1 + (f.n % 27)::int),
       (1 + (f.n * 3 + k) % 23)::smallint,
       f.n % 4 <> 0
  from fam f cross join generate_series(0, 1) k
 where k = 0 or f.n % 3 = 1;

-- Los dos jugadores de la familia de pruebas: uno en el alevín del entrenador de pruebas.
update retuerto.jugadores set equipo_id = (select id from retuerto.equipos where slug = 'alevin-2015-a'), nombre = 'Iker'
 where id = (select j.id from retuerto.jugadores j join retuerto.familia_tutores t on t.familia_id = j.familia_id
              where t.email = 'familia@retuerto.local' order by j.fecha_nacimiento limit 1);

-- Documentación: algunos caducados o pendientes para que aparezcan avisos.
insert into retuerto.documentos (jugador_id, tipo, estado, caduca)
select j.id, d.tipo,
       case when (row_number() over ()) % 7 = 0 then 'pendiente' else 'validado' end,
       case d.tipo when 'reconocimiento_medico' then current_date + ((row_number() over ()) % 90)::int - 20
                   when 'licencia' then make_date(2027, 6, 30) end
  from retuerto.jugadores j cross join (values ('licencia'), ('reconocimiento_medico'), ('autorizacion_imagen')) d(tipo);

-- Fisio: horario semanal (L-V tarde; sábado mañana) y citas de esta semana y la próxima.
insert into retuerto.fisio_horario (staff_id, dia_semana, desde, hasta)
select s.id, d, time '16:00', time '21:00' from retuerto.staff s, generate_series(1, 5) d where s.email = 'fisio@retuerto.local'
union all
select s.id, 6, time '09:30', time '13:30' from retuerto.staff s where s.email = 'fisio@retuerto.local'
union all
select s.id, d, time '17:00', time '20:30' from retuerto.staff s, (values (2), (4)) v(d) where s.email = 'fisio2@retuerto.local';

insert into retuerto.fisio_bloqueos (staff_id, inicio, fin, motivo, equipo_id)
select s.id,
       ((date_trunc('week', current_date) + interval '3 days')::date + time '19:00') at time zone 'Europe/Madrid',
       ((date_trunc('week', current_date) + interval '3 days')::date + time '21:00') at time zone 'Europe/Madrid',
       'Revisiones primer equipo', (select id from retuerto.equipos where slug = 'primer-equipo')
  from retuerto.staff s where s.email = 'fisio@retuerto.local';

with base as (
  select j.id as jugador_id, row_number() over (order by j.apellidos, j.nombre) as n from retuerto.jugadores j
), slots as (
  select b.jugador_id, b.n,
         -- Lunes a viernes, una cita por hora desde las 16:00 (sin solapes: máx. 45 min).
         (date_trunc('week', current_date)::date + ((b.n - 1) % 5)::int)
           + time '16:00' + make_interval(hours => ((b.n - 1) / 5)::int) as local_inicio
    from base b where b.n <= 18
)
insert into retuerto.fisio_citas (staff_id, jugador_id, tipo_id, inicio, fin, estado, motivo, origen)
select (select id from retuerto.staff where email = 'fisio@retuerto.local'),
       s.jugador_id,
       (select id from retuerto.fisio_tipos order by orden offset (s.n % 3) limit 1),
       s.local_inicio at time zone 'Europe/Madrid',
       (s.local_inicio + make_interval(mins => (select minutos from retuerto.fisio_tipos order by orden offset (s.n % 3) limit 1)::int)) at time zone 'Europe/Madrid',
       case when s.n % 6 = 0 then 'pendiente' else 'confirmada' end,
       (array['Molestias en el tobillo derecho', 'Sobrecarga en isquiotibiales', 'Revisión tras esguince', 'Dolor lumbar', null])[1 + (s.n % 5)::int],
       case when s.n % 2 = 0 then 'portal' else 'panel' end
  from slots s
 where extract(isodow from s.local_inicio) between 1 and 5;

insert into retuerto.lesiones (jugador_id, descripcion, zona, inicio, alta_prevista, estado)
select j.id, 'Esguince de tobillo grado I', 'Tobillo derecho', current_date - 10, current_date + 7, 'activa'
  from retuerto.jugadores j order by j.apellidos, j.nombre limit 1;
insert into retuerto.lesiones (jugador_id, descripcion, zona, inicio, alta_prevista, estado)
select j.id, 'Sobrecarga muscular', 'Isquiotibial izquierdo', current_date - 20, current_date + 3, 'recuperacion'
  from retuerto.jugadores j order by j.apellidos, j.nombre offset 3 limit 1;

-- Economía: presupuesto, cuota emitida (parte cobrada) y algunos gastos.
insert into retuerto.presupuestos (temporada, categoria_id, importe_centimos)
select '2026-2027', id, case clave
  when 'cuotas' then 3600000 when 'loteria' then 600000 when 'patrocinio' then 800000 when 'subvenciones' then 500000
  when 'tienda' then 200000 when 'eventos' then 300000 when 'federacion' then 1400000 when 'arbitrajes' then 900000
  when 'material' then 400000 when 'equipaciones' then 600000 when 'desplazamientos' then 300000 when 'seguros' then 250000
  else 100000 end
  from retuerto.categorias_contables;

insert into retuerto.cuotas_conceptos (nombre, temporada, importe_centimos, aplica, vence)
values ('Cuota temporada 2026-27', '2026-2027', 18000, 'jugador', current_date - 30),
       ('Cuota de socio 2026-27', '2026-2027', 3000, 'familia_socia', current_date + 15);

insert into retuerto.cargos (familia_id, jugador_id, concepto, origen, origen_id, importe_centimos, vence)
select j.familia_id, j.id, c.nombre || ' · ' || j.nombre, 'cuota', c.id, c.importe_centimos, c.vence
  from retuerto.jugadores j, retuerto.cuotas_conceptos c where c.aplica = 'jugador' and j.familia_id is not null;
insert into retuerto.cargos (familia_id, concepto, origen, origen_id, importe_centimos, vence)
select f.id, c.nombre, 'cuota', c.id, c.importe_centimos, c.vence
  from retuerto.familias f, retuerto.cuotas_conceptos c where c.aplica = 'familia_socia' and f.socio;

update retuerto.cargos set estado = 'pagado', metodo = (array['transferencia', 'efectivo', 'bizum', 'remesa'])[1 + (abs(hashtext(id::text)) % 4)],
       pagado_at = now() - make_interval(days => abs(hashtext(id::text)) % 80)
 where origen = 'cuota' and abs(hashtext(id::text)) % 10 < 7
   and familia_id <> (select familia_id from retuerto.familia_tutores where email = 'familia@retuerto.local');

insert into retuerto.movimientos (fecha, tipo, categoria_id, cuenta_id, importe_centimos, concepto, tercero, documento)
select current_date - d, 'gasto', (select id from retuerto.categorias_contables where clave = k), (select id from retuerto.cuentas where nombre = 'Banco'), imp, c, t, doc
  from (values
    (95, 'federacion', 1185000, 'Licencias federativas temporada 2026-27', 'Federación (ejemplo)', 'F-2026-001'),
    (70, 'equipaciones', 420000, 'Equipaciones de juego cantera', 'Proveedor deportivo (ejemplo)', 'FA-1182'),
    (60, 'arbitrajes', 182000, 'Arbitrajes septiembre-octubre', 'Comité de árbitros (ejemplo)', null),
    (40, 'material', 64500, 'Balones y petos', 'Tienda de deportes (ejemplo)', 'T-5521'),
    (25, 'seguros', 125000, 'Seguro de responsabilidad civil', 'Aseguradora (ejemplo)', 'P-778'),
    (12, 'desplazamientos', 38000, 'Autobús torneo infantil', 'Autocares (ejemplo)', 'A-219'),
    (5, 'loteria_compra', 480000, 'Compra de décimos Lotería del Niño', 'Administración de lotería (ejemplo)', null)
  ) v(d, k, imp, c, t, doc);

insert into retuerto.movimientos (fecha, tipo, categoria_id, cuenta_id, importe_centimos, concepto, tercero)
values (current_date - 50, 'ingreso', (select id from retuerto.categorias_contables where clave = 'patrocinio'), (select id from retuerto.cuentas where nombre = 'Banco'), 300000, 'Patrocinio camisetas (1er pago)', 'Patrocinador de ejemplo'),
       (current_date - 33, 'ingreso', (select id from retuerto.categorias_contables where clave = 'subvenciones'), (select id from retuerto.cuentas where nombre = 'Banco'), 250000, 'Subvención municipal deporte base', 'Ayuntamiento (ejemplo)');

-- Lotería del Niño: talonarios a jugadores + venta online.
insert into retuerto.loteria_sorteos (nombre, fecha_sorteo, numero, formato, precio_centimos, juega_centimos, unidades_total, venta_online, max_por_compra)
values ('Lotería del Niño 2027', make_date(2027, 1, 6), '27419', 'participacion', 500, 400, 1200, true, 20);

insert into retuerto.loteria_asignaciones (sorteo_id, jugador_id, familia_id, responsable, unidades, devueltas, cobrado_centimos, liquidado, entregado)
select s.id, j.id, j.familia_id, j.nombre || ' ' || j.apellidos, 25, (row_number() over ()) % 3 * 2,
       case when (row_number() over ()) % 4 = 0 then (25 - (row_number() over ()) % 3 * 2) * 500 else 0 end,
       (row_number() over ()) % 4 = 0, current_date - 20
  from retuerto.loteria_sorteos s, (select * from retuerto.jugadores order by apellidos, nombre limit 16) j;

insert into retuerto.loteria_pedidos (sorteo_id, familia_id, nombre, email, unidades, estado, canal)
select s.id, f.id, f.nombre, null, 2 + (row_number() over ()) % 4, case when (row_number() over ()) % 3 = 0 then 'reservado' else 'pagado' end, 'club'
  from retuerto.loteria_sorteos s, (select * from retuerto.familias order by nombre offset 2 limit 8) f;

-- Tienda y eventos
insert into retuerto.tienda_productos (nombre, categoria, descripcion, precio_centimos, tallas, personalizable, stock, orden) values
  ('Equipación de juego', 'equipacion', 'Camiseta, pantalón y medias oficiales.', 4500, '{6,8,10,12,14,S,M,L,XL}', true, null, 1),
  ('Chándal de paseo', 'paseo', 'Chaqueta y pantalón con escudo bordado.', 3800, '{6,8,10,12,14,S,M,L,XL}', false, null, 2),
  ('Sudadera del club', 'paseo', 'Sudadera con capucha, granate.', 2500, '{8,10,12,14,S,M,L,XL}', false, 30, 3),
  ('Bufanda Retuerto', 'accesorios', 'Bufanda de punto.', 1200, '{}', false, 40, 4),
  ('Mochila', 'bolsas', 'Mochila con compartimento para botas.', 2200, '{}', false, 0, 5);

insert into retuerto.eventos (titulo, descripcion, tipo, inicio, fin, lugar, precio_centimos, plazas, inscripcion_abierta, cierre_inscripcion) values
  ('Campus de Semana Santa 2027', 'Cuatro días de tecnificación para alevines e infantiles, de 9:30 a 13:30. Incluye camiseta y almuerzo.', 'campus',
   make_date(2027, 3, 29) + time '09:30', make_date(2027, 4, 1) + time '13:30', 'Campo de Ibarreta', 9000, 40, true, make_date(2027, 3, 15)),
  ('Torneo de Reyes', 'Torneo amistoso de benjamines y alevines.', 'torneo',
   make_date(2027, 1, 4) + time '10:00', make_date(2027, 1, 4) + time '14:00', 'Campo de Ibarreta', 0, null, true, make_date(2027, 1, 2)),
  ('Cena de Navidad del club', 'Cena de familias, jugadores y staff.', 'social',
   make_date(2027, 12, 18) + time '21:00', null, 'Por confirmar', 3000, 120, false, null);

insert into retuerto.inscripciones (evento_id, jugador_id, familia_id, estado)
select e.id, j.id, j.familia_id, 'confirmada'
  from retuerto.eventos e, (select * from retuerto.jugadores order by nombre limit 9) j where e.titulo = 'Torneo de Reyes';

-- Avisos
insert into retuerto.avisos (titulo, cuerpo, destino, equipo_id, fijado) values
  ('Horario de Navidad', 'Del 24 de diciembre al 6 de enero no hay entrenamientos, salvo el Torneo de Reyes.', 'familias', null, true),
  ('Recogida de equipaciones', 'Las equipaciones pedidas en noviembre se recogen el jueves de 18:00 a 20:00 en la oficina.', 'familias', null, false),
  ('Alevín 2015 A: entrenamiento del viernes', 'El viernes entrenamos a las 18:30 en medio campo.', 'equipo', (select id from retuerto.equipos where slug = 'alevin-2015-a'), false),
  ('Reunión de junta', 'Reunión de junta el martes a las 20:00 en la oficina.', 'staff', null, true);

-- Instalaciones: entrenamientos de esta semana en Ibarreta.
insert into retuerto.espacio_reservas (espacio_id, equipo_id, titulo, fraccion, inicio, fin)
select (select id from retuerto.espacios where nombre = 'Campo de Ibarreta'), e.id, 'Entrenamiento ' || e.nombre, v.fr,
       ((date_trunc('week', current_date)::date + v.dia) + v.h) at time zone 'Europe/Madrid',
       ((date_trunc('week', current_date)::date + v.dia) + v.h + interval '90 minutes') at time zone 'Europe/Madrid'
  from (values ('alevin-2015-a', 0, time '17:30', 'mitad_1'), ('alevin-2015-b', 0, time '17:30', 'mitad_2'),
               ('infantil-honor', 0, time '19:00', 'completo'), ('cadete-a', 1, time '19:00', 'completo'),
               ('juvenil-a', 2, time '20:00', 'completo'), ('alevin-2015-a', 2, time '17:30', 'mitad_1'),
               ('benjamin-2017-a', 2, time '17:30', 'mitad_2'), ('primer-equipo', 3, time '20:30', 'completo'),
               ('alevin-2015-a', 4, time '18:30', 'mitad_1')) v(slug, dia, h, fr)
  join retuerto.equipos e on e.slug = v.slug;

-- Asistencia: últimos entrenamientos del Alevín 2015 A.
insert into retuerto.entrenamientos (equipo_id, inicio, minutos)
select e.id, ((current_date - d) + time '17:30') at time zone 'Europe/Madrid', 90
  from retuerto.equipos e, (values (3), (5), (8), (10), (12)) v(d) where e.slug = 'alevin-2015-a';
insert into retuerto.asistencia (entrenamiento_id, jugador_id, estado)
select t.id, j.id, (array['presente','presente','presente','presente','falta','justificada','tarde'])[1 + abs(hashtext(t.id::text || j.id::text)) % 7]
  from retuerto.entrenamientos t join retuerto.jugadores j on j.equipo_id = t.equipo_id;

-- Patrocinio, voluntariado y material (todo de ejemplo).
insert into retuerto.patrocinadores (nombre, contacto, importe_centimos, inicio, fin, contraprestaciones, estado) values
  ('Patrocinador de ejemplo', 'Persona de contacto', 600000, make_date(2026, 7, 1), make_date(2027, 6, 30), 'Logo en la camiseta del primer equipo y valla en Ibarreta', 'activo'),
  ('Comercio de ejemplo', 'Persona de contacto', 120000, make_date(2026, 9, 1), current_date + 20, 'Valla publicitaria', 'activo'),
  ('Empresa interesada (ejemplo)', 'Persona de contacto', 250000, null, null, 'Propuesta: banner en la web', 'negociando');

insert into retuerto.voluntarios (nombre, telefono, puestos, certificado_caduca) values
  ('Voluntario Uno (ejemplo)', '600000101', '{cantina,mesa}', current_date + 200),
  ('Voluntaria Dos (ejemplo)', '600000102', '{cantina}', null),
  ('Voluntario Tres (ejemplo)', '600000103', '{mesa,arbitro}', current_date - 5);

insert into retuerto.turnos (titulo, puesto, inicio, fin, voluntario_id)
select 'Cantina sábado', 'cantina', ((date_trunc('week', current_date)::date + 5) + time '09:00') at time zone 'Europe/Madrid',
       ((date_trunc('week', current_date)::date + 5) + time '14:00') at time zone 'Europe/Madrid', id
  from retuerto.voluntarios where nombre like 'Voluntario Uno%';

insert into retuerto.material (nombre, categoria, cantidad, minimo, ubicacion, estado) values
  ('Balones talla 4', 'entrenamiento', 34, 20, 'Almacén Ibarreta', 'bueno'),
  ('Balones talla 5', 'entrenamiento', 12, 20, 'Almacén Ibarreta', 'reponer'),
  ('Petos (juego de 10)', 'entrenamiento', 8, 6, 'Almacén Ibarreta', 'bueno'),
  ('Conos', 'entrenamiento', 120, 50, 'Almacén Ibarreta', 'bueno'),
  ('Botiquín de campo', 'botiquin', 6, 6, 'Sala de fisioterapia', 'regular'),
  ('Porterías de fútbol 7', 'instalacion', 4, 4, 'Campo de Ibarreta', 'bueno');

insert into retuerto.material_prestamos (material_id, cantidad, equipo_id, responsable, salida, devolucion_prevista)
select m.id, 10, (select id from retuerto.equipos where slug = 'alevin-2015-a'), 'Entrenador Alevín (pruebas)', current_date - 3, current_date + 4
  from retuerto.material m where m.nombre = 'Balones talla 4';

-- Saldos de apertura ficticios: sin ellos el saldo de la demo sale negativo y parece un error.
update retuerto.cuentas set saldo_inicial_centimos = case nombre when 'Banco' then 2400000 when 'Caja' then 85000 else 0 end;
