-- =============================================================================
-- DATOS DE DEMOSTRACIÓN DEL PANEL /gestion (FICTICIOS, TEMPORALES)
-- -----------------------------------------------------------------------------
-- Rellenan todas las páginas del panel para enseñar cómo se ve con datos.
-- Ningún nombre, teléfono ni IBAN corresponde a nadie real. Fechas relativas a
-- hoy. El staff de demostración no tiene usuario (no puede entrar).
--
-- Todo va en UNA transacción: todas las filas comparten el mismo created_at
-- (now() de la transacción), que se guarda en ajustes 'demo.datos'. Así
-- demo_panel_quitar.sql borra exactamente estas filas y nada más.
--
-- Aplicar:  supabase db query --linked -f supabase/seed/demo_panel.sql
-- Quitar:   supabase db query --linked -f supabase/seed/demo_panel_quitar.sql
-- =============================================================================
begin;

do $$ begin
  if exists (select 1 from retuerto.ajustes where clave = 'demo.datos') then
    raise exception 'Los datos de demostración ya están cargados (ajustes demo.datos). Quítalos antes con demo_panel_quitar.sql';
  end if;
end $$;

insert into retuerto.ajustes (clave, valor, descripcion)
values ('demo.datos', to_jsonb(now()), 'Datos de demostración cargados (ficticios). Se quitan con supabase/seed/demo_panel_quitar.sql');

-- ---------------------------------------------------------------- Staff (sin usuario)
insert into retuerto.staff (email, nombre, telefono, roles, certificado_caduca) values
  ('presidencia@demo.retuerto.local', 'Josu Arregi Lekue', '600 100 201', '{presidencia}', current_date + 300),
  ('tesoreria@demo.retuerto.local', 'Maite Olabarria Sanz', '600 100 202', '{tesoreria}', current_date + 280),
  ('secretaria@demo.retuerto.local', 'Nerea Ugarte Gil', '600 100 203', '{secretaria,comunicacion}', current_date + 200),
  ('coordinacion@demo.retuerto.local', 'Iñaki Zubiaur Ortiz', '600 100 204', '{coordinacion}', current_date + 25),
  ('entrenador1@demo.retuerto.local', 'Gorka Bilbao Ruiz', '600 100 205', '{entrenador}', current_date - 12),
  ('entrenador2@demo.retuerto.local', 'Ane Larrea Pérez', '600 100 206', '{entrenador}', current_date + 410),
  ('entrenador3@demo.retuerto.local', 'Xabier Elorza Díaz', '600 100 207', '{entrenador}', current_date + 150),
  ('entrenador4@demo.retuerto.local', 'Julen Mendieta Gómez', '600 100 208', '{entrenador}', null),
  ('fisio@demo.retuerto.local', 'Leire Goikoetxea Martín', '600 100 209', '{fisio}', current_date + 500),
  ('fisio2@demo.retuerto.local', 'Asier Uriarte Romero', '600 100 210', '{fisio}', current_date + 480),
  ('loteria@demo.retuerto.local', 'Begoña Etxebarria Lázaro', '600 100 211', '{loteria}', null),
  ('tienda@demo.retuerto.local', 'Oier Agirre Navarro', '600 100 212', '{tienda,eventos}', current_date + 90);

insert into retuerto.equipo_staff (equipo_id, staff_id, funcion)
select e.id, s.id, v.funcion
  from (values ('alevin-2015-a', 'entrenador1', 'entrenador'), ('alevin-2015-b', 'entrenador1', 'entrenador'),
               ('infantil-honor', 'entrenador2', 'entrenador'), ('cadete-a', 'entrenador3', 'entrenador'),
               ('juvenil-a', 'entrenador4', 'entrenador'), ('benjamin-2017-a', 'entrenador2', 'segundo'),
               ('primer-equipo', 'entrenador3', 'preparador')) v(slug, quien, funcion)
  join retuerto.equipos e on e.slug = v.slug
  join retuerto.staff s on s.email = v.quien || '@demo.retuerto.local';

-- ---------------------------------------------------------------- Familias y jugadores
create temp table demo_nombres on commit drop as
select array['Aitor','Unai','Iker','Mikel','Jon','Ander','Eneko','Asier','Gorka','Julen','Oier','Xabier','Hugo','Leo','Mario','Pablo','Álex','Martín','Lucas','Daniel',
             'Ane','Irati','Nahia','Uxue','Lucía','Maialen','June','Laia','Sara','Naroa'] as nombres,
       array['Etxeberria','García','Fernández','Agirre','Uriarte','Zubizarreta','López','Martínez','Ibarra','Goikoetxea','Arrieta','Bilbao','Larrea','Ortiz',
             'Sánchez','Ruiz','Elorza','Mendieta','Olabarria','Ugarte','Arana','Basterretxea','Iturbe','Lasa','Otxoa','Pérez','Romero','Salazar','Txurruka','Zabala'] as apellidos;

insert into retuerto.familias (nombre, telefono, direccion, socio, numero_socio)
select 'Familia ' || a1 || ' ' || a2,
       '6' || lpad(((i * 7919) % 100000000)::text, 8, '0'),
       (array['C/ Ibarreta','Avda. del Ferrocarril','C/ Mayor','Pza. del Kiosko','C/ Zubiaurre'])[1 + i % 5] || ', ' || (1 + (i * 13) % 60),
       i % 4 <> 0, case when i % 4 <> 0 then 200 + i end
  from (select i, d.apellidos[1 + (i * 7) % 30] as a1, d.apellidos[1 + (i * 11 + (i / 30) * 7 + 3) % 30] as a2
          from generate_series(1, 110) i, demo_nombres d) x;

insert into retuerto.familia_tutores (familia_id, nombre, email, telefono)
select f.id,
       (array['Ana','Jon','Miren','Iñigo','Carmen','Koldo','Amaia','Javier','Arantza','David','Elena','Andoni'])[1 + (n % 12)::int] || ' ' || split_part(f.nombre, ' ', 2),
       'tutor' || n || '@demo.retuerto.local', f.telefono
  from (select f.*, row_number() over (order by f.numero_socio nulls last, f.nombre) as n from retuerto.familias f
         where f.created_at = now()) f;

-- Edad según categoría de cada equipo (temporada 2026-27).
with eq as (
  select id, categoria, row_number() over (order by orden) as n from retuerto.equipos
), fam as (
  select id, nombre, row_number() over (order by nombre) as n from retuerto.familias where created_at = now()
)
insert into retuerto.jugadores (familia_id, equipo_id, nombre, apellidos, fecha_nacimiento, dorsal, autoriza_imagen, estado_medico)
select f.id, e.id,
       d.nombres[1 + ((f.n * 7 + k * 13) % 30)::int],
       split_part(f.nombre, ' ', 2) || ' ' || split_part(f.nombre, ' ', 3),
       make_date(case e.categoria when 'senior' then 1996 + ((f.n + k) % 10)::int when 'juvenil' then 2008 + ((f.n + k) % 2)::int
                                   when 'cadete' then 2010 + ((f.n + k) % 2)::int when 'infantil' then 2012 + ((f.n + k) % 2)::int
                                   when 'alevin' then 2014 + ((f.n + k) % 2)::int else 2016 + ((f.n + k) % 2)::int end,
                 1 + (f.n % 12)::int, 1 + ((f.n * 3) % 27)::int),
       (1 + (f.n * 3 + k * 5) % 23)::smallint,
       (f.n + k) % 5 <> 0,
       'apto'
  from fam f cross join generate_series(0, 1) k cross join demo_nombres d
  join eq e on e.n = 1 + ((f.n * 2 + k * 7) % 18)
 where k = 0 or f.n % 3 <> 0;

-- Documentación: la mayoría validada, algunos pendientes, rechazados o caducando.
insert into retuerto.documentos (jugador_id, tipo, estado, caduca, notas)
select j.id, t.tipo,
       case when (j.n + t.o) % 11 = 0 then 'pendiente' when (j.n + t.o) % 17 = 0 then 'rechazado'
            when (j.n + t.o) % 13 = 0 then 'entregado' else 'validado' end,
       case t.tipo when 'reconocimiento_medico' then current_date + ((j.n * 37) % 330)::int - 30
                   when 'licencia' then make_date(2027, 6, 30) when 'dni' then current_date + 400 + (j.n % 900)::int end,
       case when (j.n + t.o) % 17 = 0 then 'Foto ilegible, volver a enviar' end
  from (select id, row_number() over (order by apellidos, nombre) as n from retuerto.jugadores where created_at = now()) j
 cross join (values ('licencia', 1), ('reconocimiento_medico', 2), ('autorizacion_imagen', 3), ('rgpd', 4), ('dni', 5)) t(tipo, o)
 where t.tipo <> 'dni' or j.n % 2 = 0;

insert into retuerto.mandatos_sepa (familia_id, titular, iban, referencia, firmado)
select f.id, (select t.nombre from retuerto.familia_tutores t where t.familia_id = f.id limit 1),
       'ES' || lpad((10 + n % 89)::text, 2, '0') || '0000' || lpad((n * 104729)::text, 16, '0'),
       'RET-DEMO-' || lpad(n::text, 4, '0'), current_date - (30 + n * 3)::int
  from (select id, row_number() over (order by nombre) as n from retuerto.familias where created_at = now()) f
 where n % 3 = 0;

insert into retuerto.socio_solicitudes (familia_id, nombre, email, telefono, mensaje, estado)
select f.id, t.nombre, t.email, t.telefono,
       (array['Queremos hacernos socios esta temporada.', 'Nos gustaría el carnet de socio para la familia.', null])[1 + (n % 3)::int],
       case when n % 4 = 1 then 'aceptada' else 'pendiente' end
  from (select f.id, row_number() over (order by f.nombre) as n from retuerto.familias f where f.created_at = now() and not f.socio) f
  join lateral (select * from retuerto.familia_tutores t where t.familia_id = f.id limit 1) t on true
 where n <= 6;

insert into retuerto.notificaciones (familia_id, titulo, cuerpo, enlace, leida)
select id, 'Bienvenidos a Mi club', 'Desde aquí podéis ver pagos, avisos y pedir cita con la fisio.', '/mi-club', n % 2 = 0
  from (select id, row_number() over (order by nombre) as n from retuerto.familias where created_at = now()) f;

-- ---------------------------------------------------------------- Fisioterapia
insert into retuerto.fisio_horario (staff_id, dia_semana, desde, hasta)
select s.id, d, time '16:00', time '21:00' from retuerto.staff s, generate_series(1, 5) d where s.email = 'fisio@demo.retuerto.local'
union all
select s.id, 6, time '09:30', time '13:30' from retuerto.staff s where s.email = 'fisio@demo.retuerto.local'
union all
select s.id, d, time '17:00', time '20:30' from retuerto.staff s, (values (2), (4)) v(d) where s.email = 'fisio2@demo.retuerto.local';

insert into retuerto.fisio_bloqueos (staff_id, inicio, fin, motivo, equipo_id)
select s.id,
       ((date_trunc('week', current_date) + interval '10 days')::date + time '19:00') at time zone 'Europe/Madrid',
       ((date_trunc('week', current_date) + interval '10 days')::date + time '21:00') at time zone 'Europe/Madrid',
       'Revisiones primer equipo', (select id from retuerto.equipos where slug = 'primer-equipo')
  from retuerto.staff s where s.email = 'fisio@demo.retuerto.local';

-- Citas de la semana pasada (realizadas), esta y la que viene. Una por hora y fisio, sin solapes.
with base as (
  select j.id as jugador_id, row_number() over (order by j.apellidos, j.nombre) as n
    from retuerto.jugadores j where j.created_at = now()
), huecos as (
  select row_number() over (order by sem, dia, h) as n, sem, dia, h
    from generate_series(-1, 1) sem, generate_series(0, 4) dia, generate_series(0, 3) h
   where (sem * 7 + dia + h) % 3 <> 0
), plan as (
  select h.*, b.jugador_id,
         (date_trunc('week', current_date)::date + (h.sem * 7 + h.dia)::int) + time '16:15' + make_interval(hours => h.h::int) as local_inicio
    from huecos h join base b on b.n = 1 + (h.n * 5) % (select count(*) from base)
)
insert into retuerto.fisio_citas (staff_id, jugador_id, tipo_id, inicio, fin, estado, motivo, origen)
select (select id from retuerto.staff where email = case when p.n % 4 = 0 then 'fisio2@demo.retuerto.local' else 'fisio@demo.retuerto.local' end),
       p.jugador_id, t.id,
       p.local_inicio at time zone 'Europe/Madrid',
       (p.local_inicio + make_interval(mins => t.minutos::int)) at time zone 'Europe/Madrid',
       case when p.local_inicio < now() at time zone 'Europe/Madrid' then (case when p.n % 9 = 0 then 'no_presentado' else 'realizada' end)
            when p.n % 7 = 0 then 'pendiente' when p.n % 11 = 0 then 'cancelada' else 'confirmada' end,
       (array['Molestias en el tobillo derecho', 'Sobrecarga en isquiotibiales', 'Revisión tras esguince', 'Dolor lumbar', 'Golpe en la rodilla', null])[1 + (p.n % 6)::int],
       case when p.n % 2 = 0 then 'portal' else 'panel' end
  from plan p
  cross join lateral (select id, minutos from retuerto.fisio_tipos order by orden offset (p.n % 4) limit 1) t
 where (p.n % 4 <> 0 or extract(isodow from p.local_inicio) in (2, 4)) and p.h < 4;

insert into retuerto.lesiones (jugador_id, descripcion, zona, inicio, alta_prevista, estado)
select j.id, v.descripcion, v.zona, current_date - v.hace, current_date + v.faltan, v.estado
  from (select id, row_number() over (order by apellidos, nombre) as n from retuerto.jugadores where created_at = now()) j
  join (values (2, 'Esguince de tobillo grado I', 'Tobillo derecho', 10, 7, 'activa'),
               (9, 'Sobrecarga muscular', 'Isquiotibial izquierdo', 20, 3, 'recuperacion'),
               (15, 'Contusión', 'Rodilla izquierda', 5, 10, 'activa'),
               (24, 'Tendinitis rotuliana', 'Rodilla derecha', 30, 14, 'recuperacion'),
               (33, 'Esguince de muñeca', 'Muñeca derecha', 60, -20, 'alta')) v(n, descripcion, zona, hace, faltan, estado) on v.n = j.n;

insert into retuerto.fisio_notas (jugador_id, lesion_id, texto)
select l.jugador_id, l.id, 'Evolución favorable. Trabajo de propiocepción y fuerza. Revisar en una semana.'
  from retuerto.lesiones l where l.created_at = now();

-- ---------------------------------------------------------------- Economía
insert into retuerto.presupuestos (temporada, categoria_id, importe_centimos)
select '2026-2027', id, case clave
  when 'cuotas' then 3600000 when 'loteria' then 600000 when 'patrocinio' then 800000 when 'subvenciones' then 500000
  when 'tienda' then 200000 when 'eventos' then 300000 when 'fisio' then 120000 when 'cantina' then 250000
  when 'federacion' then 1400000 when 'arbitrajes' then 900000 when 'material' then 400000 when 'equipaciones' then 600000
  when 'desplazamientos' then 300000 when 'seguros' then 250000 when 'instalaciones' then 350000 when 'loteria_compra' then 480000
  else 100000 end
  from retuerto.categorias_contables
on conflict (temporada, categoria_id) do nothing;

insert into retuerto.cuotas_conceptos (nombre, temporada, importe_centimos, aplica, vence)
values ('Cuota temporada 2026-27 (1er plazo)', '2026-2027', 9000, 'jugador', current_date - 80),
       ('Cuota temporada 2026-27 (2º plazo)', '2026-2027', 9000, 'jugador', current_date + 20),
       ('Cuota de socio 2026-27', '2026-2027', 3000, 'familia_socia', current_date - 40);

insert into retuerto.cargos (familia_id, jugador_id, concepto, origen, origen_id, importe_centimos, vence)
select j.familia_id, j.id, c.nombre || ' · ' || j.nombre, 'cuota', c.id, c.importe_centimos, c.vence
  from retuerto.jugadores j, retuerto.cuotas_conceptos c
 where c.aplica = 'jugador' and j.familia_id is not null and j.created_at = now() and c.created_at = now();
insert into retuerto.cargos (familia_id, concepto, origen, origen_id, importe_centimos, vence)
select f.id, c.nombre, 'cuota', c.id, c.importe_centimos, c.vence
  from retuerto.familias f, retuerto.cuotas_conceptos c
 where c.aplica = 'familia_socia' and f.socio and f.created_at = now() and c.created_at = now();
insert into retuerto.cargos (familia_id, jugador_id, concepto, origen, importe_centimos, vence)
select j.familia_id, j.id, 'Sesión de fisioterapia · ' || j.nombre, 'fisio', 2500, current_date - 5
  from (select *, row_number() over (order by nombre) as n from retuerto.jugadores where created_at = now()) j where n % 6 = 0;

-- Primer plazo y socio: casi todo cobrado (repartido en los últimos meses); segundo plazo: unos pocos.
update retuerto.cargos set estado = 'pagado',
       metodo = (array['transferencia', 'efectivo', 'bizum', 'remesa', 'online'])[1 + (abs(hashtext(id::text)) % 5)],
       pagado_at = now() - make_interval(days => case when concepto like '%2º plazo%' then abs(hashtext(id::text)) % 10
                                                       else 15 + abs(hashtext(id::text)) % 140 end)
 where created_at = now()
   and ((concepto not like '%2º plazo%' and abs(hashtext(id::text)) % 10 < 8)
     or (concepto like '%2º plazo%' and abs(hashtext(id::text)) % 10 < 3));
update retuerto.cargos set estado = 'anulado', notas = 'Baja a mitad de temporada'
 where created_at = now() and estado = 'pendiente' and abs(hashtext(id::text)) % 23 = 0;

insert into retuerto.movimientos (fecha, tipo, categoria_id, cuenta_id, importe_centimos, concepto, tercero, documento)
select current_date - d, 'gasto', (select id from retuerto.categorias_contables where clave = k),
       (select id from retuerto.cuentas where nombre = case when k in ('material', 'desplazamientos') and d % 2 = 0 then 'Caja' else 'Banco' end), imp, c, t, doc
  from (values
    (160, 'federacion', 1185000, 'Licencias federativas temporada 2026-27', 'Federación (demo)', 'F-2026-001'),
    (150, 'seguros', 125000, 'Seguro de responsabilidad civil', 'Aseguradora (demo)', 'P-778'),
    (130, 'equipaciones', 420000, 'Equipaciones de juego cantera', 'Proveedor deportivo (demo)', 'FA-1182'),
    (118, 'arbitrajes', 96000, 'Arbitrajes septiembre', 'Comité de árbitros (demo)', null),
    (100, 'material', 64500, 'Balones y petos', 'Tienda de deportes (demo)', 'T-5521'),
    (88, 'arbitrajes', 112000, 'Arbitrajes octubre', 'Comité de árbitros (demo)', null),
    (75, 'instalaciones', 90000, 'Mantenimiento del césped', 'Jardinería (demo)', 'J-310'),
    (62, 'desplazamientos', 38000, 'Autobús torneo infantil', 'Autocares (demo)', 'A-219'),
    (58, 'arbitrajes', 104000, 'Arbitrajes noviembre', 'Comité de árbitros (demo)', null),
    (45, 'fisio_gasto', 27500, 'Vendajes y material de fisioterapia', 'Ortopedia (demo)', 'O-88'),
    (35, 'loteria_compra', 480000, 'Compra de participaciones Lotería del Niño', 'Administración de lotería (demo)', null),
    (28, 'gestoria', 18000, 'Gestoría trimestral', 'Gestoría (demo)', 'G-2026-4'),
    (20, 'material', 32000, 'Conos y escaleras de coordinación', 'Tienda de deportes (demo)', 'T-5690'),
    (14, 'eventos_gasto', 65000, 'Trofeos Torneo de Navidad', 'Trofeos (demo)', 'TR-12'),
    (8, 'arbitrajes', 98000, 'Arbitrajes diciembre', 'Comité de árbitros (demo)', null),
    (4, 'desplazamientos', 22000, 'Furgoneta Cadete A', 'Alquiler (demo)', null)
  ) v(d, k, imp, c, t, doc);

insert into retuerto.movimientos (fecha, tipo, categoria_id, cuenta_id, importe_centimos, concepto, tercero)
select current_date - d, 'ingreso', (select id from retuerto.categorias_contables where clave = k),
       (select id from retuerto.cuentas where nombre = case when k = 'cantina' then 'Caja' else 'Banco' end), imp, c, t
  from (values
    (140, 'patrocinio', 300000, 'Patrocinio camisetas (1er pago)', 'Patrocinador principal (demo)'),
    (110, 'cantina', 42000, 'Cantina septiembre', null),
    (95, 'subvenciones', 250000, 'Subvención municipal deporte base', 'Ayuntamiento (demo)'),
    (80, 'cantina', 51500, 'Cantina octubre', null),
    (60, 'patrocinio', 120000, 'Valla publicitaria Ibarreta', 'Comercio local (demo)'),
    (50, 'cantina', 47800, 'Cantina noviembre', null),
    (30, 'patrocinio', 300000, 'Patrocinio camisetas (2º pago)', 'Patrocinador principal (demo)'),
    (18, 'eventos', 85000, 'Inscripciones Torneo de Navidad', null),
    (10, 'cantina', 39000, 'Cantina diciembre', null),
    (6, 'otros', 15000, 'Donativo', 'Particular (demo)'),
    (40, 'loteria', 180000, 'Liquidación de talonarios de lotería', null),
    (22, 'tienda', 96000, 'Venta de equipaciones y sudaderas', null),
    (12, 'loteria', 95000, 'Venta de lotería en la oficina', null)
  ) v(d, k, imp, c, t);

-- ---------------------------------------------------------------- Lotería
insert into retuerto.loteria_sorteos (nombre, fecha_sorteo, numero, formato, precio_centimos, juega_centimos, unidades_total, venta_online, max_por_compra)
values ('Lotería del Niño 2027', make_date(2027, 1, 6), '27419', 'participacion', 500, 400, 1200, true, 20);

insert into retuerto.loteria_asignaciones (sorteo_id, jugador_id, familia_id, responsable, unidades, devueltas, cobrado_centimos, liquidado, entregado)
select s.id, j.id, j.familia_id, j.nombre || ' ' || j.apellidos, 25, (j.n % 3) * 2,
       case when j.n % 3 = 0 then (25 - (j.n % 3) * 2) * 500 when j.n % 3 = 1 then 5000 else 0 end,
       j.n % 3 = 0, current_date - 30
  from retuerto.loteria_sorteos s,
       (select *, row_number() over (order by apellidos, nombre) as n from retuerto.jugadores where created_at = now() limit 30) j
 where s.created_at = now();

insert into retuerto.loteria_pedidos (sorteo_id, familia_id, nombre, email, telefono, unidades, estado, canal)
select s.id, f.id, f.nombre, null, f.telefono, 2 + f.n % 5,
       (array['reservado', 'pagado', 'pagado', 'entregado'])[1 + (f.n % 4)::int], case when f.n % 3 = 0 then 'online' else 'club' end
  from retuerto.loteria_sorteos s,
       (select *, row_number() over (order by nombre) as n from retuerto.familias where created_at = now() offset 4 limit 14) f
 where s.created_at = now();

-- ---------------------------------------------------------------- Tienda y eventos
insert into retuerto.tienda_productos (nombre, descripcion, precio_centimos, tallas, personalizable, stock, orden) values
  ('Equipación de juego', 'Camiseta, pantalón y medias oficiales.', 4500, '{6,8,10,12,14,S,M,L,XL}', true, null, 1),
  ('Chándal de paseo', 'Chaqueta y pantalón con escudo bordado.', 3800, '{6,8,10,12,14,S,M,L,XL}', false, null, 2),
  ('Sudadera del club', 'Sudadera con capucha, granate.', 2500, '{8,10,12,14,S,M,L,XL}', false, 30, 3),
  ('Anorak de invierno', 'Anorak acolchado con escudo.', 4200, '{8,10,12,14,S,M,L,XL}', false, 12, 4),
  ('Bufanda Retuerto', 'Bufanda de punto.', 1200, '{}', false, 40, 5),
  ('Mochila', 'Mochila con compartimento para botas.', 2200, '{}', false, 0, 6);

with p as (
  select f.id as familia_id, (select j.id from retuerto.jugadores j where j.familia_id = f.id limit 1) as jugador_id, f.n
    from (select id, row_number() over (order by nombre) as n from retuerto.familias where created_at = now()) f
   where f.n % 3 = 1
), ped as (
  insert into retuerto.tienda_pedidos (familia_id, jugador_id, estado, total_centimos, notas)
  select familia_id, jugador_id, (array['pendiente_pago', 'pagado', 'preparado', 'entregado', 'pagado'])[1 + (n % 5)::int],
         case when n % 2 = 0 then 4500 + 2500 else 3800 end,
         case when n % 4 = 0 then 'Recoger en la oficina' end
    from p
  returning id, total_centimos
)
insert into retuerto.tienda_lineas (pedido_id, producto_id, nombre, talla, personalizacion, cantidad, precio_centimos)
select ped.id, pr.id, pr.nombre, l.talla, l.pers, 1, pr.precio_centimos
  from ped
  cross join lateral (values ('Equipación de juego', '12', 'DORSAL 7'), ('Sudadera del club', 'M', null)) l(prod, talla, pers)
  join retuerto.tienda_productos pr on pr.nombre = l.prod and pr.created_at = now()
 where ped.total_centimos = 7000
union all
select ped.id, pr.id, pr.nombre, '10', null, 1, pr.precio_centimos
  from ped join retuerto.tienda_productos pr on pr.nombre = 'Chándal de paseo' and pr.created_at = now()
 where ped.total_centimos = 3800;

insert into retuerto.eventos (titulo, descripcion, tipo, inicio, fin, lugar, precio_centimos, plazas, inscripcion_abierta, cierre_inscripcion) values
  ('Campus de Semana Santa 2027', 'Cuatro días de tecnificación para alevines e infantiles, de 9:30 a 13:30. Incluye camiseta y almuerzo.', 'campus',
   make_date(2027, 3, 29) + time '09:30', make_date(2027, 4, 1) + time '13:30', 'Campo de Ibarreta', 9000, 40, true, make_date(2027, 3, 15)),
  ('Torneo de Reyes', 'Torneo amistoso de benjamines y alevines.', 'torneo',
   make_date(2027, 1, 4) + time '10:00', make_date(2027, 1, 4) + time '14:00', 'Campo de Ibarreta', 0, 64, true, make_date(2027, 1, 2)),
  ('Curso de primeros auxilios para entrenadores', 'Formación de 4 horas con certificado.', 'formacion',
   make_date(2027, 2, 13) + time '10:00', make_date(2027, 2, 13) + time '14:00', 'Oficina del club', 0, 20, true, make_date(2027, 2, 10)),
  ('Cena de fin de temporada', 'Cena de familias, jugadores y staff.', 'social',
   make_date(2027, 6, 18) + time '21:00', null, 'Por confirmar', 3000, 120, false, null);

insert into retuerto.inscripciones (evento_id, jugador_id, familia_id, estado, observaciones)
select e.id, j.id, j.familia_id,
       case when e.precio_centimos = 0 then 'confirmada' when j.n % 4 = 0 then 'pendiente_pago' else 'confirmada' end,
       case when j.n % 7 = 0 then 'Alergia a frutos secos' end
  from retuerto.eventos e
  join (select *, row_number() over (order by nombre, apellidos) as n from retuerto.jugadores where created_at = now()) j
    on (e.titulo = 'Torneo de Reyes' and j.n <= 22) or (e.titulo = 'Campus de Semana Santa 2027' and j.n between 10 and 27)
 where e.created_at = now();

-- ---------------------------------------------------------------- Avisos
insert into retuerto.avisos (titulo, cuerpo, destino, equipo_id, fijado) values
  ('Horario de Navidad', 'Del 24 de diciembre al 6 de enero no hay entrenamientos, salvo el Torneo de Reyes.', 'familias', null, true),
  ('Recogida de equipaciones', 'Las equipaciones pedidas en noviembre se recogen el jueves de 18:00 a 20:00 en la oficina.', 'familias', null, false),
  ('Lotería del Niño', 'Ya podéis liquidar los talonarios en la oficina o por Bizum. Fecha límite: 3 de enero.', 'familias', null, false),
  ('Alevín 2015 A: entrenamiento del viernes', 'El viernes entrenamos a las 18:30 en medio campo.', 'equipo', (select id from retuerto.equipos where slug = 'alevin-2015-a'), false),
  ('Cadete A: convocatoria', 'Convocatoria del sábado publicada. Quedamos a las 9:00 en Ibarreta.', 'equipo', (select id from retuerto.equipos where slug = 'cadete-a'), false),
  ('Reunión de junta', 'Reunión de junta el martes a las 20:00 en la oficina.', 'staff', null, true);

-- ---------------------------------------------------------------- Instalaciones
insert into retuerto.espacio_reservas (espacio_id, equipo_id, titulo, fraccion, inicio, fin)
select (select id from retuerto.espacios where nombre = 'Campo de Ibarreta'), e.id, 'Entrenamiento ' || e.nombre, v.fr,
       ((date_trunc('week', current_date)::date + s.sem * 7 + v.dia) + v.h) at time zone 'Europe/Madrid',
       ((date_trunc('week', current_date)::date + s.sem * 7 + v.dia) + v.h + interval '90 minutes') at time zone 'Europe/Madrid'
  from (values ('alevin-2015-a', 0, time '17:30', 'mitad_1'), ('alevin-2015-b', 0, time '17:30', 'mitad_2'),
               ('infantil-honor', 0, time '19:00', 'completo'), ('cadete-a', 1, time '19:00', 'completo'),
               ('benjamin-2017-a', 1, time '17:30', 'mitad_1'), ('benjamin-2018', 1, time '17:30', 'mitad_2'),
               ('juvenil-a', 2, time '20:00', 'completo'), ('alevin-2015-a', 2, time '17:30', 'mitad_1'),
               ('alevin-2016-a', 2, time '17:30', 'mitad_2'), ('cadete-b', 3, time '19:00', 'completo'),
               ('primer-equipo', 3, time '20:30', 'completo'), ('infantil-txiki', 4, time '17:30', 'mitad_1'),
               ('alevin-2015-a', 4, time '18:30', 'mitad_2'), ('juvenil-b', 4, time '20:00', 'completo')) v(slug, dia, h, fr)
  join retuerto.equipos e on e.slug = v.slug
 cross join generate_series(0, 1) s(sem);

insert into retuerto.espacio_reservas (espacio_id, titulo, fraccion, inicio, fin)
select (select id from retuerto.espacios where nombre = 'Campo de Ibarreta'), 'Partidos de liga (sábado)', 'completo',
       ((date_trunc('week', current_date)::date + 5) + time '09:00') at time zone 'Europe/Madrid',
       ((date_trunc('week', current_date)::date + 5) + time '14:00') at time zone 'Europe/Madrid';

-- ---------------------------------------------------------------- Asistencia
insert into retuerto.entrenamientos (equipo_id, inicio, minutos)
select e.id, ((current_date - d) + time '17:30') at time zone 'Europe/Madrid', 90
  from retuerto.equipos e, (values (3), (5), (8), (10), (12), (15), (17)) v(d)
 where e.slug in ('alevin-2015-a', 'infantil-honor', 'cadete-a');
insert into retuerto.asistencia (entrenamiento_id, jugador_id, estado)
select t.id, j.id, (array['presente','presente','presente','presente','presente','falta','justificada','tarde'])[1 + abs(hashtext(t.id::text || j.id::text)) % 8]
  from retuerto.entrenamientos t join retuerto.jugadores j on j.equipo_id = t.equipo_id
 where t.created_at = now() and j.created_at = now();

-- ---------------------------------------------------------------- Patrocinio, voluntariado y material
insert into retuerto.patrocinadores (nombre, contacto, importe_centimos, inicio, fin, contraprestaciones, estado) values
  ('Patrocinador principal (demo)', 'Persona de contacto', 600000, make_date(2026, 7, 1), make_date(2027, 6, 30), 'Logo en la camiseta del primer equipo y valla en Ibarreta', 'activo'),
  ('Comercio local (demo)', 'Persona de contacto', 120000, make_date(2026, 9, 1), current_date + 20, 'Valla publicitaria', 'activo'),
  ('Taller mecánico (demo)', 'Persona de contacto', 80000, make_date(2025, 9, 1), make_date(2026, 6, 30), 'Logo en los chándales', 'vencido'),
  ('Empresa interesada (demo)', 'Persona de contacto', 250000, null, null, 'Propuesta: banner en la web', 'negociando');

insert into retuerto.voluntarios (nombre, telefono, puestos, certificado_caduca) values
  ('Pedro Arana', '600 200 101', '{cantina,mesa}', current_date + 200),
  ('Itziar Lasa', '600 200 102', '{cantina}', null),
  ('Koldo Iturbe', '600 200 103', '{mesa,arbitro}', current_date - 5),
  ('Rosa Salazar', '600 200 104', '{taquilla,cantina}', current_date + 365),
  ('Unai Txurruka', '600 200 105', '{montaje}', current_date + 120);

insert into retuerto.turnos (titulo, puesto, inicio, fin, voluntario_id)
select v.titulo, v.puesto,
       ((date_trunc('week', current_date)::date + v.dia) + v.desde) at time zone 'Europe/Madrid',
       ((date_trunc('week', current_date)::date + v.dia) + v.hasta) at time zone 'Europe/Madrid',
       (select id from retuerto.voluntarios where nombre = v.quien and created_at = now())
  from (values ('Cantina sábado mañana', 'cantina', 5, time '09:00', time '14:00', 'Pedro Arana'),
               ('Mesa de partido', 'mesa', 5, time '10:00', time '12:00', 'Koldo Iturbe'),
               ('Cantina sábado tarde', 'cantina', 5, time '16:00', time '20:00', null),
               ('Taquilla primer equipo', 'taquilla', 6, time '11:00', time '13:00', 'Rosa Salazar'),
               ('Montaje Torneo de Reyes', 'montaje', 7, time '09:00', time '10:00', null)) v(titulo, puesto, dia, desde, hasta, quien);

insert into retuerto.material (nombre, categoria, cantidad, minimo, ubicacion, estado) values
  ('Balones talla 4', 'entrenamiento', 34, 20, 'Almacén Ibarreta', 'bueno'),
  ('Balones talla 5', 'entrenamiento', 12, 20, 'Almacén Ibarreta', 'reponer'),
  ('Petos (juego de 10)', 'entrenamiento', 8, 6, 'Almacén Ibarreta', 'bueno'),
  ('Conos', 'entrenamiento', 120, 50, 'Almacén Ibarreta', 'bueno'),
  ('Vallas de salto', 'entrenamiento', 10, 12, 'Almacén Ibarreta', 'regular'),
  ('Equipaciones de portero', 'equipacion', 9, 8, 'Oficina', 'bueno'),
  ('Botiquín de campo', 'botiquin', 6, 6, 'Sala de fisioterapia', 'regular'),
  ('Porterías de fútbol 7', 'instalacion', 4, 4, 'Campo de Ibarreta', 'bueno'),
  ('Banderines de córner', 'partido', 8, 8, 'Almacén Ibarreta', 'bueno');

insert into retuerto.material_prestamos (material_id, cantidad, equipo_id, responsable, salida, devolucion_prevista)
select m.id, v.cantidad, (select id from retuerto.equipos where slug = v.slug), v.resp, current_date - v.hace, current_date + v.faltan
  from (values ('Balones talla 4', 10, 'alevin-2015-a', 'Gorka Bilbao Ruiz', 3, 4),
               ('Petos (juego de 10)', 2, 'cadete-a', 'Xabier Elorza Díaz', 12, -2),
               ('Conos', 30, 'infantil-honor', 'Ane Larrea Pérez', 1, 13)) v(nombre, cantidad, slug, resp, hace, faltan)
  join retuerto.material m on m.nombre = v.nombre and m.created_at = now();

-- Saldos de apertura (sin ellos el saldo sale negativo). El valor previo era 0;
-- demo_panel_quitar.sql lo devuelve a 0.
update retuerto.cuentas set saldo_inicial_centimos = case nombre when 'Banco' then 2400000 when 'Caja' then 85000 else 0 end
 where saldo_inicial_centimos = 0;

commit;
