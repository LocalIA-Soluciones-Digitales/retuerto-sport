-- =============================================================================
-- SD Retuerto Sport — endurecimiento de seguridad y privacidad (auditoría 26/12/2026)
-- -----------------------------------------------------------------------------
-- Aditiva: corrige las migraciones anteriores sin reescribirlas, de modo que se
-- puede aplicar tanto si aquellas ya están en el Supabase compartido como si no.
--
--   V-10  La matriz de permisos (recursos) y la auditoría son de solo lectura desde
--         la web, también para admin y para las cuentas de LocalIA (is_developer).
--   V-11  recursos.orden solo admite columnas y direcciones (se inserta en SQL).
--   V-12  Columnas privadas por rol (estado_medico, fecha_nacimiento) en el CRUD
--         genérico y columnas que nunca se copian a la auditoría.
--   V-13  El IBAN no se copia a la auditoría.
--   V-14  El entrenador solo lee y escribe entrenamientos/asistencia de sus equipos.
--   V-15  Los desplegables de jugadores y familias respetan los permisos de lectura.
--   V-16  Los roles no sanitarios ven la agenda de fisio sin identificar al jugador;
--         las notificaciones (pueden mencionar citas) no se leen desde el panel;
--         el concepto del cargo de fisio no incluye el tipo de tratamiento.
--   R-05  retuerto.ajuste() y retuerto.huecos() ya no responden a cualquier
--         usuario autenticado del proyecto compartido.
-- =============================================================================

-- V-10 · Tablas de solo lectura -----------------------------------------------------
alter table retuerto.recursos add column if not exists solo_lectura boolean not null default false;
-- Columnas privadas: {"columna": ["rol", …]}. Comprobación estricta: admin solo pasa si se nombra.
alter table retuerto.recursos add column if not exists columnas_privadas jsonb not null default '{}'
  check (jsonb_typeof(columnas_privadas) = 'object');
-- Columnas que nunca se copian a la auditoría (datos de salud, IBAN…).
alter table retuerto.recursos add column if not exists ocultar_auditoria text[] not null default '{}';

-- V-11 · El orden por defecto se concatena en SQL: solo identificadores y direcciones.
alter table retuerto.recursos drop constraint if exists recursos_orden_seguro;
alter table retuerto.recursos add constraint recursos_orden_seguro
  check (orden ~ '^[a-z_]+( (asc|desc))?( nulls (first|last))?(, [a-z_]+( (asc|desc))?( nulls (first|last))?)*$');

update retuerto.recursos set solo_lectura = true where tabla in ('recursos', 'auditoria');

create or replace function retuerto.aplicar_politicas()
returns void language plpgsql set search_path = '' as $$
declare
  v record;
  v_tablas text[];
  v_tabla text;
begin
  -- Se lee la lista antes: recursos también es una de las tablas que se modifican.
  v_tablas := (select array_agg(tabla order by tabla) from retuerto.recursos);
  foreach v_tabla in array v_tablas loop
    select r.tabla, r.solo_lectura into v from retuerto.recursos r where r.tabla = v_tabla;
    execute format('alter table retuerto.%I enable row level security', v.tabla);
    execute format('drop policy if exists recurso_leer on retuerto.%I', v.tabla);
    execute format('drop policy if exists recurso_insertar on retuerto.%I', v.tabla);
    execute format('drop policy if exists recurso_actualizar on retuerto.%I', v.tabla);
    execute format('drop policy if exists recurso_borrar on retuerto.%I', v.tabla);
    execute format('create policy recurso_leer on retuerto.%I for select to authenticated using (retuerto.puede(%L, ''leer''))', v.tabla, v.tabla);
    execute format('revoke all on retuerto.%I from public, anon', v.tabla);
    if v.solo_lectura then
      -- Ni políticas ni privilegios de escritura: ni siquiera admin la modifica desde la web.
      execute format('revoke insert, update, delete, truncate on retuerto.%I from authenticated', v.tabla);
      execute format('grant select on retuerto.%I to authenticated', v.tabla);
    else
      execute format('create policy recurso_insertar on retuerto.%I for insert to authenticated with check (retuerto.puede(%L, ''escribir''))', v.tabla, v.tabla);
      execute format('create policy recurso_actualizar on retuerto.%I for update to authenticated using (retuerto.puede(%L, ''escribir'')) with check (retuerto.puede(%L, ''escribir''))', v.tabla, v.tabla, v.tabla);
      execute format('create policy recurso_borrar on retuerto.%I for delete to authenticated using (retuerto.puede(%L, ''escribir''))', v.tabla, v.tabla);
      execute format('grant select, insert, update, delete on retuerto.%I to authenticated', v.tabla);
    end if;
    execute format('grant all on retuerto.%I to service_role', v.tabla);
  end loop;
end;
$$;
revoke all on function retuerto.aplicar_politicas() from public, anon, authenticated;

-- V-12/V-13 · Columnas privadas y auditoría sin datos sensibles ---------------------------
update retuerto.recursos set
  columnas_privadas = jsonb_build_object(
    -- Dato de salud: solo quien lo necesita para su trabajo (admin no).
    'estado_medico', jsonb_build_array('fisio', 'entrenador', 'coordinacion'),
    -- Edad de menores: no para lotería, tienda ni tesorería.
    'fecha_nacimiento', jsonb_build_array('admin', 'presidencia', 'secretaria', 'coordinacion', 'fisio', 'eventos')),
  ocultar_auditoria = array['estado_medico', 'notas']
 where tabla = 'jugadores';
update retuerto.recursos set ocultar_auditoria = array['iban', 'titular'] where tabla = 'mandatos_sepa';
update retuerto.recursos set ocultar_auditoria = array['notas'] where tabla in ('familias', 'staff', 'patrocinadores');

-- V-16 · Las notificaciones a familias pueden mencionar citas de fisio: solo por el portal.
update retuerto.recursos set leer = '{}', escribir = '{}', sensible = true where tabla = 'notificaciones';

select retuerto.aplicar_politicas();

-- Columnas que el usuario actual NO puede ver de una tabla.
create or replace function retuerto.columnas_ocultas(p_tabla text)
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(c.key), '{}')
    from retuerto.recursos r, jsonb_each(r.columnas_privadas) c
   where r.tabla = p_tabla
     and not retuerto.tiene_rol_estricto(array(select jsonb_array_elements_text(c.value)));
$$;
revoke all on function retuerto.columnas_ocultas(text) from public, anon;
grant execute on function retuerto.columnas_ocultas(text) to authenticated, service_role;

create or replace function retuerto.auditar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_recurso retuerto.recursos;
  v_sensible boolean;
  v_ocultar text[];
  v_antes jsonb;
  v_despues jsonb;
  v_fila jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  select * into v_recurso from retuerto.recursos where tabla = tg_table_name;
  v_sensible := coalesce(v_recurso.sensible, false);
  v_ocultar := coalesce(v_recurso.ocultar_auditoria, '{}');
  if not v_sensible then
    v_antes := case when tg_op <> 'INSERT' then to_jsonb(old) - v_ocultar end;
    v_despues := case when tg_op <> 'DELETE' then to_jsonb(new) - v_ocultar end;
    -- Si solo han cambiado columnas ocultas (p. ej. el estado médico), no queda rastro.
    if tg_op = 'UPDATE' and (v_antes - 'updated_at') = (v_despues - 'updated_at') then return null; end if;
  end if;
  insert into retuerto.auditoria (user_id, email, tabla, accion, registro_id, antes, despues)
  values (auth.uid(), auth.jwt() ->> 'email', tg_table_name, lower(tg_op), (v_fila ->> 'id')::uuid, v_antes, v_despues);
  return null;
end;
$$;

-- Limpia lo que ya se hubiera auditado con datos sensibles.
update retuerto.auditoria a set antes = a.antes - r.ocultar_auditoria, despues = a.despues - r.ocultar_auditoria
  from retuerto.recursos r
 where r.tabla = a.tabla and cardinality(r.ocultar_auditoria) > 0;

-- CRUD genérico: sin columnas privadas, ni para leer, ni para filtrar, ni para escribir.
create or replace function public.retuerto_admin_listar(p_tabla text, p_filtros jsonb default '{}', p_limite integer default 1000)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  v_where text := '';
  v_orden text;
  v_clave text;
  v_valor jsonb;
  v_col text;
  v_op text;
  v_tipo text;
  v_res jsonb;
  v_ocultas text[];
begin
  v_orden := retuerto.recurso_valido(p_tabla);
  if not retuerto.puede(p_tabla, 'leer') and not retuerto.lee_filtrado(p_tabla) then
    raise exception 'No tienes permiso para ver esta sección' using errcode = '42501';
  end if;
  v_ocultas := retuerto.columnas_ocultas(p_tabla);
  for v_clave, v_valor in select * from jsonb_each(coalesce(p_filtros, '{}')) loop
    v_col := split_part(v_clave, '__', 1);
    v_op := coalesce(nullif(split_part(v_clave, '__', 2), ''), 'eq');
    select format_type(a.atttypid, a.atttypmod) into v_tipo from pg_attribute a
     where a.attrelid = format('retuerto.%I', p_tabla)::regclass and a.attname = v_col and a.attnum > 0 and not a.attisdropped;
    -- Filtrar por una columna privada revelaría su valor: se trata como inexistente.
    if v_tipo is null or v_col = any (v_ocultas) or v_op not in ('eq', 'gte', 'lte', 'gt', 'lt', 'in') then
      raise exception 'Filtro no válido: %', v_clave using errcode = '22023';
    end if;
    if v_op = 'in' then
      v_where := v_where || format(' and t.%I = any (array(select jsonb_array_elements_text(%L::jsonb))::%s[])', v_col, v_valor, v_tipo);
    elsif jsonb_typeof(v_valor) = 'null' then
      v_where := v_where || format(' and t.%I is null', v_col);
    else
      v_where := v_where || format(' and t.%I %s %L::%s', v_col,
        case v_op when 'eq' then '=' when 'gte' then '>=' when 'lte' then '<=' when 'gt' then '>' else '<' end,
        v_valor #>> '{}', v_tipo);
    end if;
  end loop;
  execute format('select coalesce(jsonb_agg(s.x), ''[]''::jsonb) from (select to_jsonb(t) - %L::text[] as x from retuerto.%I t where true %s order by %s limit %s) s',
                 v_ocultas, p_tabla, v_where, v_orden, least(greatest(coalesce(p_limite, 1000), 1), 5000))
    into v_res;
  return v_res;
end;
$$;

create or replace function public.retuerto_admin_guardar(p_tabla text, p_datos jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := nullif(p_datos ->> 'id', '')::uuid;
  v_cols text;
  v_res jsonb;
  v_ocultas text[];
begin
  perform retuerto.recurso_valido(p_tabla);
  if not retuerto.puede(p_tabla, 'escribir') then
    raise exception 'No tienes permiso para modificar esta sección' using errcode = '42501';
  end if;
  v_ocultas := retuerto.columnas_ocultas(p_tabla);
  select string_agg(quote_ident(a.attname), ', ' order by a.attnum) into v_cols
    from pg_attribute a
   where a.attrelid = format('retuerto.%I', p_tabla)::regclass and a.attnum > 0 and not a.attisdropped
     and a.attgenerated = '' and a.attidentity = ''
     and a.attname <> all (array['id', 'created_at', 'updated_at', 'created_by', 'autor_id'])
     and a.attname <> all (v_ocultas)
     and p_datos ? a.attname;
  if v_id is null then
    if v_cols is null then raise exception 'No hay datos que guardar' using errcode = '22023'; end if;
    execute format('insert into retuerto.%I as t (%s) select %s from jsonb_populate_record(null::retuerto.%I, $1) returning to_jsonb(t)',
                   p_tabla, v_cols, v_cols, p_tabla) into v_res using p_datos;
  else
    if v_cols is null then raise exception 'No hay cambios que guardar' using errcode = '22023'; end if;
    execute format('update retuerto.%I as t set (%s) = (select %s from jsonb_populate_record(null::retuerto.%I, $1)) where t.id = $2 returning to_jsonb(t)',
                   p_tabla, v_cols, v_cols, p_tabla) into v_res using p_datos, v_id;
    if v_res is null then raise exception 'No encontrado o sin permiso' using errcode = 'P0002'; end if;
  end if;
  return v_res - v_ocultas;
end;
$$;

-- V-14 · Entrenamientos y asistencia: el entrenador, solo de sus equipos --------------------
create or replace function retuerto.puede_equipo(p_equipo uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select retuerto.tiene_rol('{coordinacion}')
      or not retuerto.tiene_rol_estricto('{entrenador}')
      or p_equipo in (select retuerto.mis_equipos());
$$;

create or replace function retuerto.puede_asistencia(p_entrenamiento uuid, p_jugador uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select retuerto.tiene_rol('{coordinacion}')
      or not retuerto.tiene_rol_estricto('{entrenador}')
      or exists (select 1 from retuerto.entrenamientos e join retuerto.jugadores j on j.equipo_id = e.equipo_id
                  where e.id = p_entrenamiento and j.id = p_jugador and e.equipo_id in (select retuerto.mis_equipos()));
$$;
revoke all on function retuerto.puede_equipo(uuid), retuerto.puede_asistencia(uuid, uuid) from public, anon;
grant execute on function retuerto.puede_equipo(uuid), retuerto.puede_asistencia(uuid, uuid) to authenticated, service_role;

drop policy if exists equipo_propio on retuerto.entrenamientos;
create policy equipo_propio on retuerto.entrenamientos as restrictive for all to authenticated
  using (retuerto.puede_equipo(equipo_id)) with check (retuerto.puede_equipo(equipo_id));
drop policy if exists equipo_propio on retuerto.asistencia;
create policy equipo_propio on retuerto.asistencia as restrictive for all to authenticated
  using (retuerto.puede_asistencia(entrenamiento_id, jugador_id)) with check (retuerto.puede_asistencia(entrenamiento_id, jugador_id));

-- V-15 · Desplegables según los permisos de lectura ----------------------------------------
create or replace function public.retuerto_admin_opciones(p_tabla text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not retuerto.es_staff() then raise exception 'No tienes permiso' using errcode = '42501'; end if;
  return case p_tabla
    when 'equipos' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre) order by orden, nombre), '[]') from retuerto.equipos where activo)
    when 'familias' then case when retuerto.puede('familias', 'leer')
      then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre) order by nombre), '[]') from retuerto.familias where activa)
      else '[]'::jsonb end
    -- Quien lee jugadores, todos; el entrenador, solo los de sus equipos; el resto, ninguno.
    when 'jugadores' then (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'label', btrim(j.nombre || ' ' || j.apellidos), 'grupo', e.nombre) order by j.apellidos, j.nombre), '[]')
                             from retuerto.jugadores j left join retuerto.equipos e on e.id = j.equipo_id
                            where j.activo and (retuerto.puede('jugadores', 'leer')
                                  or (retuerto.tiene_rol_estricto('{entrenador}') and j.equipo_id in (select retuerto.mis_equipos()))))
    when 'staff' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre, 'roles', roles) order by nombre), '[]') from retuerto.staff where activo)
    when 'fisios' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre) order by nombre), '[]') from retuerto.staff where activo and 'fisio' = any (roles))
    when 'espacios' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre, 'divisible', divisible) order by orden, nombre), '[]') from retuerto.espacios where activo)
    when 'cuentas' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre) order by orden, nombre), '[]') from retuerto.cuentas where activa)
    when 'categorias_contables' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre, 'grupo', tipo) order by tipo, orden, nombre), '[]') from retuerto.categorias_contables where activa)
    when 'fisio_tipos' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre, 'minutos', minutos, 'color', color) order by orden, nombre), '[]') from retuerto.fisio_tipos where activo)
    when 'loteria_sorteos' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre) order by fecha_sorteo desc), '[]') from retuerto.loteria_sorteos)
    when 'voluntarios' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre) order by nombre), '[]') from retuerto.voluntarios where activo)
    when 'material' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre) order by nombre), '[]') from retuerto.material)
    when 'eventos' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', titulo) order by inicio desc), '[]') from retuerto.eventos)
    when 'tienda_productos' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre) order by orden, nombre), '[]') from retuerto.tienda_productos)
    else null end;
end;
$$;

-- V-16 · Agenda de fisio: quien no es fisio ve solo la ocupación ---------------------------
create or replace function public.retuerto_fisio_agenda(p_desde date, p_hasta date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_clinico boolean := retuerto.tiene_rol_estricto('{fisio}');
  v_ini timestamptz := p_desde::timestamp at time zone 'Europe/Madrid';
  v_fin timestamptz := (p_hasta + 1)::timestamp at time zone 'Europe/Madrid';
begin
  if not retuerto.tiene_rol('{fisio,coordinacion}') then raise exception 'No tienes permiso' using errcode = '42501'; end if;
  if p_hasta < p_desde or p_hasta - p_desde > 62 then raise exception 'Rango no válido' using errcode = '22023'; end if;
  return jsonb_build_object(
    'clinico', v_clinico,
    'fisios', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre) order by s.nombre), '[]')
                 from retuerto.staff s where s.activo and 'fisio' = any (s.roles)),
    'tipos', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'nombre', t.nombre, 'minutos', t.minutos, 'color', t.color,
                'precio_centimos', t.precio_centimos, 'reservable_online', t.reservable_online) order by t.orden, t.nombre), '[]')
                from retuerto.fisio_tipos t where t.activo),
    'horario', (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'staff_id', h.staff_id, 'dia_semana', h.dia_semana,
                  'desde', to_char(h.desde, 'HH24:MI'), 'hasta', to_char(h.hasta, 'HH24:MI'))), '[]') from retuerto.fisio_horario h),
    'bloqueos', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'staff_id', b.staff_id, 'inicio', b.inicio, 'fin', b.fin,
                   'motivo', b.motivo, 'equipo', e.nombre, 'equipo_id', b.equipo_id)), '[]')
                   from retuerto.fisio_bloqueos b left join retuerto.equipos e on e.id = b.equipo_id
                  where b.inicio < v_fin and b.fin > v_ini),
    'citas', (select coalesce(jsonb_agg(case when v_clinico then jsonb_build_object(
                'id', c.id, 'staff_id', c.staff_id, 'inicio', c.inicio, 'fin', c.fin, 'estado', c.estado, 'origen', c.origen,
                'tipo_id', c.tipo_id, 'tipo', t.nombre, 'color', coalesce(t.color, '#6b7280'),
                'jugador_id', c.jugador_id, 'titulo', coalesce(btrim(j.nombre || ' ' || j.apellidos), c.titulo),
                'equipo', e.nombre, 'motivo', c.motivo,
                'telefono', coalesce((select ft.telefono from retuerto.familia_tutores ft where ft.familia_id = c.familia_id and ft.telefono is not null order by ft.created_at limit 1), f.telefono),
                'estado_medico', j.estado_medico)
              else jsonb_build_object(
                -- Ocupación sin identificar al jugador ni el tratamiento (dato de salud).
                'id', c.id, 'staff_id', c.staff_id, 'inicio', c.inicio, 'fin', c.fin, 'estado', c.estado,
                'titulo', 'Ocupado', 'color', '#6b7280',
                'tipo_id', null, 'tipo', null, 'jugador_id', null, 'equipo', null, 'motivo', null, 'telefono', null, 'estado_medico', null)
              end order by c.inicio), '[]')
                from retuerto.fisio_citas c
                left join retuerto.fisio_tipos t on t.id = c.tipo_id
                left join retuerto.jugadores j on j.id = c.jugador_id
                left join retuerto.equipos e on e.id = j.equipo_id
                left join retuerto.familias f on f.id = c.familia_id
               where c.inicio < v_fin and c.fin > v_ini and c.estado <> 'cancelada'));
end;
$$;

-- V-16 · El cargo de una cita no dice qué tratamiento es -----------------------------------
create or replace function public.retuerto_portal_reservar_cita(p_jugador_id uuid, p_tipo_id uuid, p_staff_id uuid, p_inicio timestamptz, p_motivo text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_jugador retuerto.jugadores := retuerto.jugador_de_mi_familia(p_jugador_id);
  v_tipo retuerto.fisio_tipos;
  v_cita retuerto.fisio_citas;
  v_auto boolean := coalesce((retuerto.ajuste('fisio.confirmacion_automatica', 'true') #>> '{}')::boolean, true);
begin
  select * into v_tipo from retuerto.fisio_tipos where id = p_tipo_id and activo and reservable_online;
  if v_tipo.id is null then raise exception 'Tipo de cita no disponible' using errcode = 'P0002'; end if;
  if length(coalesce(p_motivo, '')) > 500 then raise exception 'El motivo es demasiado largo' using errcode = '22023'; end if;
  if (p_inicio at time zone 'Europe/Madrid')::date > (now() at time zone 'Europe/Madrid')::date + coalesce((retuerto.ajuste('fisio.dias_max', '30') #>> '{}')::int, 30)
     or not exists (select 1 from retuerto.huecos((p_inicio at time zone 'Europe/Madrid')::date, p_tipo_id, v_jugador.id) h
                     where h.staff_id = p_staff_id and h.inicio = p_inicio) then
    raise exception 'Ese hueco ya no está libre. Elige otro.' using errcode = '23P01';
  end if;
  insert into retuerto.fisio_citas (staff_id, jugador_id, tipo_id, inicio, fin, estado, motivo, origen)
  values (p_staff_id, v_jugador.id, v_tipo.id, p_inicio, p_inicio + make_interval(mins => v_tipo.minutos),
          case when v_auto then 'confirmada' else 'pendiente' end, nullif(btrim(p_motivo), ''), 'portal')
  returning * into v_cita;
  if coalesce(v_tipo.precio_centimos, 0) > 0 then
    insert into retuerto.cargos (familia_id, jugador_id, concepto, origen, origen_id, importe_centimos, vence)
    values (v_cita.familia_id, v_jugador.id, format('Fisioterapia · %s', to_char(p_inicio at time zone 'Europe/Madrid', 'DD/MM/YYYY')),
            'fisio', v_cita.id, v_tipo.precio_centimos, (p_inicio at time zone 'Europe/Madrid')::date);
  end if;
  return jsonb_build_object('id', v_cita.id, 'estado', v_cita.estado, 'inicio', v_cita.inicio);
end;
$$;

-- R-05 · Funciones internas que no deben responder a cualquier cuenta del proyecto compartido
create or replace function retuerto.ajuste(p_clave text, p_defecto jsonb default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  -- El staff lee todos los ajustes; las familias, solo los que usa el portal.
  select case when retuerto.es_staff() or (retuerto.mi_familia_id() is not null and (p_clave like 'fisio.%' or p_clave = 'pagos.instrucciones'))
              then coalesce((select valor from retuerto.ajustes where clave = p_clave), p_defecto)
              else p_defecto end;
$$;

create or replace function retuerto.huecos(p_fecha date, p_tipo_id uuid, p_jugador_id uuid default null)
returns table (staff_id uuid, fisio text, inicio timestamptz, fin timestamptz)
language sql stable security definer set search_path = '' as $$
  with tipo as (select minutos from retuerto.fisio_tipos where id = p_tipo_id and activo),
  equipo as (select equipo_id from retuerto.jugadores where id = p_jugador_id),
  franjas as (
    select h.staff_id, s.nombre,
           g.t::timestamp at time zone 'Europe/Madrid' as inicio,
           (g.t + make_interval(mins => (select minutos from tipo)))::timestamp at time zone 'Europe/Madrid' as fin
      from retuerto.fisio_horario h
      join retuerto.staff s on s.id = h.staff_id and s.activo and 'fisio' = any (s.roles)
      cross join lateral generate_series(p_fecha + h.desde, p_fecha + h.hasta - make_interval(mins => (select minutos from tipo)),
                                         interval '15 minutes') as g(t)
     where h.dia_semana = extract(isodow from p_fecha) and exists (select 1 from tipo)
       -- Solo staff del club o familias vinculadas.
       and (retuerto.es_staff() or retuerto.mi_familia_id() is not null))
  select f.staff_id, f.nombre, f.inicio, f.fin from franjas f
   where f.inicio >= now() + make_interval(hours => coalesce((retuerto.ajuste('fisio.antelacion_horas', '2') #>> '{}')::int, 2))
     and not exists (select 1 from retuerto.fisio_citas c where c.staff_id = f.staff_id and c.estado not in ('cancelada', 'no_presentado')
                      and c.inicio < f.fin and c.fin > f.inicio)
     and not exists (select 1 from retuerto.fisio_bloqueos b where b.staff_id = f.staff_id and b.inicio < f.fin and b.fin > f.inicio
                      and (b.equipo_id is null or b.equipo_id is distinct from (select equipo_id from equipo)))
   order by f.inicio, f.nombre;
$$;

-- Las RPC nuevas o sustituidas de public: misma política que el resto (nunca anon).
do $$
declare
  f record;
begin
  for f in select p.oid::regprocedure as firma, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'retuerto\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
    if f.proname like 'retuerto\_servicio\_%' then
      execute format('grant execute on function %s to service_role', f.firma);
    else
      execute format('grant execute on function %s to authenticated, service_role', f.firma);
    end if;
  end loop;
end;
$$;
