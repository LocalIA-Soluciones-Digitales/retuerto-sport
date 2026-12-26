-- =============================================================================
-- SD Retuerto Sport — RPC: única puerta de entrada desde la web
-- -----------------------------------------------------------------------------
--   retuerto_yo                 quién soy (staff con roles y/o tutor de familia)
--   retuerto_admin_*            CRUD genérico del panel. SECURITY INVOKER: la RLS
--                               de retuerto.recursos decide; solo tablas registradas.
--   retuerto_panel_*, _fisio_*, _contabilidad_*, _loteria_*, _cuotas_*, …
--                               informes y acciones del panel (exigen rol).
--   retuerto_portal_*           portal de familias. SECURITY DEFINER, siempre
--                               filtrado por retuerto.mi_familia_id().
--   retuerto_servicio_*         solo service_role (webhook de Stripe).
-- =============================================================================

-- Quién soy ------------------------------------------------------------------------
create or replace function public.retuerto_yo()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_staff retuerto.staff;
  v_tutor retuerto.familia_tutores;
begin
  if auth.uid() is null then return null; end if;
  perform retuerto.vincular_usuario();
  select * into v_staff from retuerto.staff where user_id = auth.uid() and activo;
  select * into v_tutor from retuerto.familia_tutores where user_id = auth.uid();
  return jsonb_build_object(
    'email', auth.jwt() ->> 'email',
    'roles', to_jsonb(retuerto.mis_roles()),
    'staff', case when v_staff.id is not null then jsonb_build_object('id', v_staff.id, 'nombre', v_staff.nombre) end,
    'familia', case when v_tutor.id is not null then jsonb_build_object(
      'id', v_tutor.familia_id, 'tutor', v_tutor.nombre,
      'nombre', (select nombre from retuerto.familias where id = v_tutor.familia_id)) end);
end;
$$;

-- CRUD genérico ---------------------------------------------------------------------
-- Devuelve el orden por defecto de la tabla, o error si no está registrada.
create or replace function retuerto.recurso_valido(p_tabla text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  v_orden text := (select orden from retuerto.recursos where tabla = p_tabla);
begin
  if v_orden is null then
    raise exception 'Sección no válida' using errcode = '22023';
  end if;
  return v_orden;
end;
$$;

create or replace function retuerto.lee_filtrado(p_tabla text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select retuerto.tiene_rol_estricto(leer_filtrado) from retuerto.recursos where tabla = p_tabla), false);
$$;
revoke all on function retuerto.lee_filtrado(text) from public, anon;
grant execute on function retuerto.lee_filtrado(text) to authenticated, service_role;

-- Filtros: {"columna": valor} (igual; null = is null), "columna__gte"/"__lte"/
-- "__gt"/"__lt" (rango), "columna__in" (lista). Columnas comprobadas contra el catálogo.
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
begin
  v_orden := retuerto.recurso_valido(p_tabla);
  if not retuerto.puede(p_tabla, 'leer') and not retuerto.lee_filtrado(p_tabla) then
    raise exception 'No tienes permiso para ver esta sección' using errcode = '42501';
  end if;
  for v_clave, v_valor in select * from jsonb_each(coalesce(p_filtros, '{}')) loop
    v_col := split_part(v_clave, '__', 1);
    v_op := coalesce(nullif(split_part(v_clave, '__', 2), ''), 'eq');
    select format_type(a.atttypid, a.atttypmod) into v_tipo from pg_attribute a
     where a.attrelid = format('retuerto.%I', p_tabla)::regclass and a.attname = v_col and a.attnum > 0 and not a.attisdropped;
    if v_tipo is null or v_op not in ('eq', 'gte', 'lte', 'gt', 'lt', 'in') then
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
  execute format('select coalesce(jsonb_agg(s.x), ''[]''::jsonb) from (select to_jsonb(t) as x from retuerto.%I t where true %s order by %s limit %s) s',
                 p_tabla, v_where, v_orden, least(greatest(coalesce(p_limite, 1000), 1), 5000))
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
begin
  perform retuerto.recurso_valido(p_tabla);
  if not retuerto.puede(p_tabla, 'escribir') then
    raise exception 'No tienes permiso para modificar esta sección' using errcode = '42501';
  end if;
  select string_agg(quote_ident(a.attname), ', ' order by a.attnum) into v_cols
    from pg_attribute a
   where a.attrelid = format('retuerto.%I', p_tabla)::regclass and a.attnum > 0 and not a.attisdropped
     and a.attgenerated = '' and a.attidentity = ''
     and a.attname <> all (array['id', 'created_at', 'updated_at', 'created_by', 'autor_id'])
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
  return v_res;
end;
$$;

create or replace function public.retuerto_admin_borrar(p_tabla text, p_id uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  v_borrado uuid;
begin
  perform retuerto.recurso_valido(p_tabla);
  if not retuerto.puede(p_tabla, 'escribir') then
    raise exception 'No tienes permiso para modificar esta sección' using errcode = '42501';
  end if;
  execute format('delete from retuerto.%I where id = $1 returning id', p_tabla) into v_borrado using p_id;
  if v_borrado is null then raise exception 'No encontrado o sin permiso' using errcode = 'P0002'; end if;
  return true;
end;
$$;

-- Ajustes del club (clave → valor): solo admin.
create or replace function public.retuerto_ajustes_guardar(p_clave text, p_valor jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform retuerto.exigir_rol('{admin}');
  insert into retuerto.ajustes (clave, valor) values (p_clave, p_valor)
  on conflict (clave) do update set valor = excluded.valor;
end;
$$;

-- Usuarios del panel: solo admin da de alta y cambia roles.
create or replace function public.retuerto_usuarios_listar()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform retuerto.exigir_rol('{admin}');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'email', s.email, 'nombre', s.nombre, 'telefono', s.telefono,
            'roles', s.roles, 'activo', s.activo, 'vinculado', s.user_id is not null, 'certificado_caduca', s.certificado_caduca,
            'equipos', (select coalesce(jsonb_agg(e.nombre order by e.orden), '[]') from retuerto.equipo_staff es join retuerto.equipos e on e.id = es.equipo_id where es.staff_id = s.id))
            order by s.activo desc, s.nombre), '[]') from retuerto.staff s);
end;
$$;

create or replace function public.retuerto_usuarios_guardar(p_datos jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := nullif(p_datos ->> 'id', '')::uuid;
  v_roles text[] := array(select jsonb_array_elements_text(coalesce(p_datos -> 'roles', '[]')));
  v_res retuerto.staff;
begin
  perform retuerto.exigir_rol('{admin}');
  -- Nadie se quita a sí mismo el rol de admin (evita quedarse sin administradores).
  if v_id = retuerto.mi_staff_id() and not ('admin' = any (v_roles)) then
    raise exception 'No puedes quitarte tu propio rol de administración' using errcode = '22023';
  end if;
  if v_id is null then
    insert into retuerto.staff (email, nombre, telefono, roles, certificado_caduca, activo)
    values (lower(btrim(p_datos ->> 'email')), btrim(p_datos ->> 'nombre'), nullif(p_datos ->> 'telefono', ''), v_roles,
            nullif(p_datos ->> 'certificado_caduca', '')::date, coalesce((p_datos ->> 'activo')::boolean, true))
    returning * into v_res;
  else
    update retuerto.staff set email = lower(btrim(p_datos ->> 'email')), nombre = btrim(p_datos ->> 'nombre'),
           telefono = nullif(p_datos ->> 'telefono', ''), roles = v_roles,
           certificado_caduca = nullif(p_datos ->> 'certificado_caduca', '')::date,
           activo = coalesce((p_datos ->> 'activo')::boolean, true),
           -- Si cambia el email, se desvincula la cuenta anterior.
           user_id = case when email = lower(btrim(p_datos ->> 'email')) then user_id end
     where id = v_id returning * into v_res;
    if v_res.id is null then raise exception 'Usuario no encontrado' using errcode = 'P0002'; end if;
  end if;
  return to_jsonb(v_res);
end;
$$;

-- Opciones para desplegables: id + etiqueta, sin exponer el resto de columnas.
-- Solo para quien es staff; las tablas sensibles nunca.
create or replace function public.retuerto_admin_opciones(p_tabla text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not retuerto.es_staff() then raise exception 'No tienes permiso' using errcode = '42501'; end if;
  return case p_tabla
    when 'equipos' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre) order by orden, nombre), '[]') from retuerto.equipos where activo)
    when 'familias' then (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', nombre) order by nombre), '[]') from retuerto.familias where activa)
    when 'jugadores' then (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'label', btrim(j.nombre || ' ' || j.apellidos), 'grupo', e.nombre) order by j.apellidos, j.nombre), '[]')
                             from retuerto.jugadores j left join retuerto.equipos e on e.id = j.equipo_id where j.activo)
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

-- Inicio del panel: lo que importa hoy, según los roles ---------------------------------
create or replace function public.retuerto_panel_inicio()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_hoy date := (now() at time zone 'Europe/Madrid')::date;
  v_res jsonb := '{}';
  v_temporada text := retuerto.temporada_de(v_hoy);
  v_rango record;
begin
  if not retuerto.es_staff() then raise exception 'No tienes permiso' using errcode = '42501'; end if;
  select * into v_rango from retuerto.temporada_rango(v_temporada);
  v_res := v_res || jsonb_build_object('temporada', v_temporada, 'hoy', v_hoy);

  if retuerto.tiene_rol('{fisio}') then
    v_res := v_res || jsonb_build_object('fisio', jsonb_build_object(
      'citas_hoy', (select count(*) from retuerto.fisio_citas where (inicio at time zone 'Europe/Madrid')::date = v_hoy and estado in ('pendiente', 'confirmada')),
      'pendientes', (select count(*) from retuerto.fisio_citas where estado = 'pendiente' and inicio > now()),
      'lesionados', (select count(*) from retuerto.jugadores where activo and estado_medico <> 'apto')));
  end if;
  if retuerto.tiene_rol('{tesoreria,presidencia}') then
    v_res := v_res || jsonb_build_object('economia', jsonb_build_object(
      'saldo_centimos', (select coalesce(sum(saldo_inicial_centimos), 0) from retuerto.cuentas where activa)
        + (select coalesce(sum(case tipo when 'ingreso' then importe_centimos else -importe_centimos end), 0) from retuerto.movimientos),
      'pendiente_centimos', (select coalesce(sum(importe_centimos), 0) from retuerto.cargos where estado = 'pendiente'),
      'vencido_centimos', (select coalesce(sum(importe_centimos), 0) from retuerto.cargos where estado = 'pendiente' and vence < v_hoy),
      'ingresos_temporada', (select coalesce(sum(importe_centimos), 0) from retuerto.movimientos where tipo = 'ingreso' and fecha between v_rango.desde and v_rango.hasta),
      'gastos_temporada', (select coalesce(sum(importe_centimos), 0) from retuerto.movimientos where tipo = 'gasto' and fecha between v_rango.desde and v_rango.hasta)));
  end if;
  if retuerto.tiene_rol('{loteria,tesoreria,presidencia}') then
    v_res := v_res || jsonb_build_object('loteria', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'nombre', s.nombre, 'total', s.unidades_total, 'comprometidas', retuerto.loteria_comprometidas(s.id))), '[]')
      from retuerto.loteria_sorteos s where s.activo));
  end if;
  if retuerto.tiene_rol('{secretaria,coordinacion}') then
    v_res := v_res || jsonb_build_object('secretaria', jsonb_build_object(
      'documentos_caducados', (select count(*) from retuerto.documentos d join retuerto.jugadores j on j.id = d.jugador_id where j.activo and d.caduca < v_hoy),
      'documentos_por_caducar', (select count(*) from retuerto.documentos d join retuerto.jugadores j on j.id = d.jugador_id where j.activo and d.caduca between v_hoy and v_hoy + 30),
      'documentos_pendientes', (select count(*) from retuerto.documentos d join retuerto.jugadores j on j.id = d.jugador_id where j.activo and d.estado in ('pendiente', 'rechazado')),
      'certificados_caducados', (select count(*) from retuerto.staff where activo and (certificado_caduca is null or certificado_caduca < v_hoy))
                              + (select count(*) from retuerto.voluntarios where activo and (certificado_caduca is null or certificado_caduca < v_hoy)),
      'jugadores', (select count(*) from retuerto.jugadores where activo),
      'familias', (select count(*) from retuerto.familias where activa)));
  end if;
  if retuerto.tiene_rol('{coordinacion,entrenador}') then
    v_res := v_res || jsonb_build_object('instalaciones_hoy', (select coalesce(jsonb_agg(jsonb_build_object(
      'titulo', r.titulo, 'espacio', e.nombre, 'fraccion', r.fraccion, 'inicio', r.inicio, 'fin', r.fin) order by r.inicio), '[]')
      from retuerto.espacio_reservas r join retuerto.espacios e on e.id = r.espacio_id
      where (r.inicio at time zone 'Europe/Madrid')::date = v_hoy));
  end if;
  if retuerto.tiene_rol('{tienda}') then
    v_res := v_res || jsonb_build_object('tienda', jsonb_build_object(
      'por_preparar', (select count(*) from retuerto.tienda_pedidos where estado = 'pagado'),
      'sin_pagar', (select count(*) from retuerto.tienda_pedidos where estado = 'pendiente_pago')));
  end if;
  if retuerto.tiene_rol('{eventos,coordinacion}') then
    v_res := v_res || jsonb_build_object('eventos', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'titulo', e.titulo, 'inicio', e.inicio, 'plazas', e.plazas,
      'inscritos', (select count(*) from retuerto.inscripciones i where i.evento_id = e.id and i.estado in ('confirmada', 'pendiente_pago'))) order by e.inicio), '[]')
      from retuerto.eventos e where e.inicio >= now() and e.inicio < now() + interval '60 days'));
  end if;
  v_res := v_res || jsonb_build_object('avisos', (select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id, 'titulo', a.titulo, 'cuerpo', a.cuerpo, 'created_at', a.created_at) order by a.fijado desc, a.created_at desc), '[]')
    from (select * from retuerto.avisos where destino = 'staff' and publicado and (caduca is null or caduca >= v_hoy) order by fijado desc, created_at desc limit 5) a));
  return v_res;
end;
$$;

-- Fisio: agenda --------------------------------------------------------------------
-- Fisio ve todo. Admin/coordinación ven la ocupación, sin motivo ni notas (RGPD).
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
    'citas', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', c.id, 'staff_id', c.staff_id, 'inicio', c.inicio, 'fin', c.fin, 'estado', c.estado, 'origen', c.origen,
                'tipo_id', c.tipo_id, 'tipo', t.nombre, 'color', coalesce(t.color, '#6b7280'),
                'jugador_id', c.jugador_id, 'titulo', coalesce(btrim(j.nombre || ' ' || j.apellidos), c.titulo),
                'equipo', e.nombre,
                'motivo', case when v_clinico then c.motivo end,
                'telefono', case when v_clinico then coalesce((select ft.telefono from retuerto.familia_tutores ft where ft.familia_id = c.familia_id and ft.telefono is not null order by ft.created_at limit 1), f.telefono) end,
                'estado_medico', case when v_clinico then j.estado_medico end) order by c.inicio), '[]')
                from retuerto.fisio_citas c
                left join retuerto.fisio_tipos t on t.id = c.tipo_id
                left join retuerto.jugadores j on j.id = c.jugador_id
                left join retuerto.equipos e on e.id = j.equipo_id
                left join retuerto.familias f on f.id = c.familia_id
               where c.inicio < v_fin and c.fin > v_ini and c.estado <> 'cancelada'));
end;
$$;

-- Ficha clínica de un jugador (solo fisio).
create or replace function public.retuerto_fisio_ficha(p_jugador_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not retuerto.tiene_rol_estricto('{fisio}') then raise exception 'Solo fisioterapia' using errcode = '42501'; end if;
  return (select jsonb_build_object(
    'jugador', jsonb_build_object('id', j.id, 'nombre', btrim(j.nombre || ' ' || j.apellidos), 'equipo', e.nombre,
                                  'fecha_nacimiento', j.fecha_nacimiento, 'estado_medico', j.estado_medico),
    'lesiones', (select coalesce(jsonb_agg(to_jsonb(l) order by l.inicio desc), '[]') from retuerto.lesiones l where l.jugador_id = j.id),
    'notas', (select coalesce(jsonb_agg(to_jsonb(n) order by n.created_at desc), '[]') from retuerto.fisio_notas n where n.jugador_id = j.id),
    'citas', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'inicio', c.inicio, 'estado', c.estado, 'tipo', t.nombre, 'motivo', c.motivo) order by c.inicio desc), '[]')
                from retuerto.fisio_citas c left join retuerto.fisio_tipos t on t.id = c.tipo_id where c.jugador_id = j.id))
    from retuerto.jugadores j left join retuerto.equipos e on e.id = j.equipo_id where j.id = p_jugador_id);
end;
$$;

-- Huecos libres de un día para un tipo de cita (portal y panel) ------------------------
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
     where h.dia_semana = extract(isodow from p_fecha) and exists (select 1 from tipo))
  select f.staff_id, f.nombre, f.inicio, f.fin from franjas f
   where f.inicio >= now() + make_interval(hours => coalesce((retuerto.ajuste('fisio.antelacion_horas', '2') #>> '{}')::int, 2))
     and not exists (select 1 from retuerto.fisio_citas c where c.staff_id = f.staff_id and c.estado not in ('cancelada', 'no_presentado')
                      and c.inicio < f.fin and c.fin > f.inicio)
     and not exists (select 1 from retuerto.fisio_bloqueos b where b.staff_id = f.staff_id and b.inicio < f.fin and b.fin > f.inicio
                      and (b.equipo_id is null or b.equipo_id is distinct from (select equipo_id from equipo)))
   order by f.inicio, f.nombre;
$$;

-- Lotería: resumen por sorteo -------------------------------------------------------
create or replace function public.retuerto_loteria_resumen()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform retuerto.exigir_rol('{loteria,tesoreria,presidencia}');
  return (select coalesce(jsonb_agg(x order by x ->> 'fecha_sorteo' desc), '[]') from (
    select jsonb_build_object(
      'id', s.id, 'nombre', s.nombre, 'numero', s.numero, 'fecha_sorteo', s.fecha_sorteo, 'formato', s.formato,
      'precio_centimos', s.precio_centimos, 'juega_centimos', s.juega_centimos, 'unidades_total', s.unidades_total,
      'venta_online', s.venta_online, 'activo', s.activo, 'premio_centimos', s.premio_centimos,
      'asignadas', coalesce(a.netas, 0), 'cobrado_talonarios_centimos', coalesce(a.cobrado, 0), 'talonarios_sin_liquidar', coalesce(a.sin_liquidar, 0),
      'vendidas_pedidos', coalesce(p.unidades, 0), 'pagadas_pedidos', coalesce(p.pagadas, 0), 'pendiente_pedidos_centimos', coalesce(p.pendiente, 0),
      'disponibles', s.unidades_total - coalesce(a.netas, 0) - coalesce(p.unidades, 0),
      'recaudacion_prevista_centimos', (coalesce(a.netas, 0) + coalesce(p.unidades, 0)) * s.precio_centimos,
      'beneficio_previsto_centimos', (coalesce(a.netas, 0) + coalesce(p.unidades, 0)) * (s.precio_centimos - s.juega_centimos)) as x
    from retuerto.loteria_sorteos s
    left join lateral (select sum(unidades - devueltas) as netas, sum(cobrado_centimos) as cobrado, count(*) filter (where not liquidado) as sin_liquidar
                         from retuerto.loteria_asignaciones where sorteo_id = s.id) a on true
    left join lateral (select sum(unidades) as unidades, sum(unidades) filter (where estado in ('pagado', 'entregado')) as pagadas,
                              sum(importe_centimos) filter (where estado = 'reservado') as pendiente
                         from retuerto.loteria_pedidos where sorteo_id = s.id and estado <> 'cancelado') p on true) q);
end;
$$;

-- Contabilidad: resumen de temporada ---------------------------------------------------
create or replace function public.retuerto_contabilidad_resumen(p_temporada text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_temporada text := coalesce(p_temporada, retuerto.temporada_de((now() at time zone 'Europe/Madrid')::date));
  v_rango record;
begin
  perform retuerto.exigir_rol('{tesoreria,presidencia}');
  if v_temporada !~ '^[0-9]{4}-[0-9]{4}$' then raise exception 'Temporada no válida' using errcode = '22023'; end if;
  select * into v_rango from retuerto.temporada_rango(v_temporada);
  return jsonb_build_object(
    'temporada', v_temporada, 'desde', v_rango.desde, 'hasta', v_rango.hasta,
    'cuentas', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre, 'tipo', c.tipo,
                  'saldo_centimos', c.saldo_inicial_centimos + coalesce((select sum(case m.tipo when 'ingreso' then m.importe_centimos else -m.importe_centimos end)
                                                                      from retuerto.movimientos m where m.cuenta_id = c.id), 0)) order by c.orden, c.nombre), '[]')
                  from retuerto.cuentas c where c.activa),
    'categorias', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'nombre', k.nombre, 'tipo', k.tipo,
                     'real_centimos', coalesce((select sum(m.importe_centimos) from retuerto.movimientos m where m.categoria_id = k.id and m.fecha between v_rango.desde and v_rango.hasta), 0),
                     'presupuesto_centimos', (select p.importe_centimos from retuerto.presupuestos p where p.categoria_id = k.id and p.temporada = v_temporada))
                     order by k.tipo desc, k.orden, k.nombre), '[]') from retuerto.categorias_contables k),
    'sin_categoria', (select jsonb_build_object(
                        'ingreso', coalesce(sum(importe_centimos) filter (where tipo = 'ingreso'), 0),
                        'gasto', coalesce(sum(importe_centimos) filter (where tipo = 'gasto'), 0))
                        from retuerto.movimientos where categoria_id is null and fecha between v_rango.desde and v_rango.hasta),
    'meses', (select coalesce(jsonb_agg(jsonb_build_object('mes', to_char(g.mes, 'YYYY-MM'),
                'ingresos', coalesce((select sum(importe_centimos) from retuerto.movimientos where tipo = 'ingreso' and date_trunc('month', fecha) = g.mes), 0),
                'gastos', coalesce((select sum(importe_centimos) from retuerto.movimientos where tipo = 'gasto' and date_trunc('month', fecha) = g.mes), 0)) order by g.mes), '[]')
                from generate_series(v_rango.desde::timestamp, v_rango.hasta::timestamp, interval '1 month') as g(mes)),
    'pendiente_cobro', (select jsonb_build_object('centimos', coalesce(sum(importe_centimos), 0), 'cargos', count(*),
                          'vencido_centimos', coalesce(sum(importe_centimos) filter (where vence < current_date), 0))
                          from retuerto.cargos where estado = 'pendiente'));
end;
$$;

-- Cobros: morosos agrupados por familia ---------------------------------------------
create or replace function public.retuerto_cobros_por_familia()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform retuerto.exigir_rol('{tesoreria,presidencia}');
  return (select coalesce(jsonb_agg(x order by (x ->> 'vencido_centimos')::bigint desc, x ->> 'familia'), '[]') from (
    select jsonb_build_object('familia_id', f.id, 'familia', f.nombre,
      'telefono', coalesce((select t.telefono from retuerto.familia_tutores t where t.familia_id = f.id and t.telefono is not null order by t.created_at limit 1), f.telefono),
      'email', (select t.email from retuerto.familia_tutores t where t.familia_id = f.id order by t.created_at limit 1),
      'pendiente_centimos', sum(c.importe_centimos), 'cargos', count(*),
      'vencido_centimos', coalesce(sum(c.importe_centimos) filter (where c.vence < current_date), 0),
      'mas_antiguo', min(c.vence)) as x
    from retuerto.cargos c join retuerto.familias f on f.id = c.familia_id
    where c.estado = 'pendiente' group by f.id) q);
end;
$$;

-- Cuotas: emitir un concepto a todos los que aplica (idempotente) -----------------------
create or replace function public.retuerto_cuotas_emitir(p_concepto_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_c retuerto.cuotas_conceptos;
  v_creados integer;
begin
  perform retuerto.exigir_rol('{tesoreria}');
  select * into v_c from retuerto.cuotas_conceptos where id = p_concepto_id and activo;
  if v_c.id is null then raise exception 'Concepto no encontrado o inactivo' using errcode = 'P0002'; end if;
  if v_c.aplica = 'jugador' then
    insert into retuerto.cargos (familia_id, jugador_id, concepto, origen, origen_id, importe_centimos, vence)
    select j.familia_id, j.id, v_c.nombre || ' · ' || j.nombre, 'cuota', v_c.id, v_c.importe_centimos, v_c.vence
      from retuerto.jugadores j
     where j.activo and j.familia_id is not null
       and (cardinality(v_c.equipo_ids) = 0 or j.equipo_id = any (v_c.equipo_ids))
    on conflict do nothing;
  else
    insert into retuerto.cargos (familia_id, concepto, origen, origen_id, importe_centimos, vence)
    select f.id, v_c.nombre, 'cuota', v_c.id, v_c.importe_centimos, v_c.vence
      from retuerto.familias f where f.activa and f.socio
    on conflict do nothing;
  end if;
  get diagnostics v_creados = row_count;
  return jsonb_build_object('creados', v_creados);
end;
$$;

-- Asistencia ---------------------------------------------------------------------------
create or replace function public.retuerto_asistencia_marcar(p_entrenamiento_id uuid, p_marcas jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  v_n integer;
begin
  if not retuerto.puede('asistencia', 'escribir') then raise exception 'No tienes permiso' using errcode = '42501'; end if;
  insert into retuerto.asistencia (entrenamiento_id, jugador_id, estado)
  select p_entrenamiento_id, (m.key)::uuid, m.value #>> '{}' from jsonb_each(p_marcas) m
  on conflict (entrenamiento_id, jugador_id) do update set estado = excluded.estado;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

create or replace function public.retuerto_asistencia_resumen(p_equipo_id uuid)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if not retuerto.puede('asistencia', 'leer') then raise exception 'No tienes permiso' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('jugador_id', j.id, 'nombre', btrim(j.nombre || ' ' || j.apellidos),
            'estado_medico', j.estado_medico, 'sesiones', coalesce(a.total, 0), 'presentes', coalesce(a.presentes, 0),
            'faltas', coalesce(a.faltas, 0)) order by j.apellidos, j.nombre), '[]')
    from retuerto.jugadores j
    left join lateral (select count(*) as total, count(*) filter (where s.estado in ('presente', 'tarde')) as presentes,
                              count(*) filter (where s.estado = 'falta') as faltas
                         from retuerto.asistencia s join retuerto.entrenamientos e on e.id = s.entrenamiento_id
                        where s.jugador_id = j.id and e.equipo_id = p_equipo_id) a on true
    where j.equipo_id = p_equipo_id and j.activo);
end;
$$;

-- Instalaciones: repetir una reserva cada semana hasta una fecha -------------------------
create or replace function public.retuerto_instalaciones_repetir(p_reserva_id uuid, p_hasta date)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_r retuerto.espacio_reservas;
  v_n integer := 1;
  v_creadas integer := 0;
  v_saltadas jsonb := '[]';
begin
  if not retuerto.puede('espacio_reservas', 'escribir') then raise exception 'No tienes permiso' using errcode = '42501'; end if;
  select * into v_r from retuerto.espacio_reservas where id = p_reserva_id;
  if v_r.id is null then raise exception 'Reserva no encontrada' using errcode = 'P0002'; end if;
  if p_hasta > (v_r.inicio at time zone 'Europe/Madrid')::date + 366 then raise exception 'Como mucho un año' using errcode = '22023'; end if;
  while ((v_r.inicio at time zone 'Europe/Madrid') + make_interval(weeks => v_n))::date <= p_hasta loop
    begin
      insert into retuerto.espacio_reservas (espacio_id, equipo_id, titulo, fraccion, inicio, fin, notas)
      values (v_r.espacio_id, v_r.equipo_id, v_r.titulo, v_r.fraccion,
              ((v_r.inicio at time zone 'Europe/Madrid') + make_interval(weeks => v_n)) at time zone 'Europe/Madrid',
              ((v_r.fin at time zone 'Europe/Madrid') + make_interval(weeks => v_n)) at time zone 'Europe/Madrid', v_r.notas);
      v_creadas := v_creadas + 1;
    exception when exclusion_violation then
      v_saltadas := v_saltadas || to_jsonb(((v_r.inicio at time zone 'Europe/Madrid') + make_interval(weeks => v_n))::date);
    end;
    v_n := v_n + 1;
  end loop;
  return jsonb_build_object('creadas', v_creadas, 'saltadas', v_saltadas);
end;
$$;

-- =============================================================================
-- Portal de familias
-- =============================================================================
create or replace function retuerto.exigir_familia()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  v uuid := retuerto.mi_familia_id();
begin
  if v is null then raise exception 'Tu cuenta no está vinculada a ninguna familia del club' using errcode = '42501'; end if;
  return v;
end;
$$;

create or replace function retuerto.jugador_de_mi_familia(p_jugador uuid)
returns retuerto.jugadores language plpgsql stable security definer set search_path = '' as $$
declare
  v retuerto.jugadores;
begin
  select * into v from retuerto.jugadores where id = p_jugador and familia_id = retuerto.exigir_familia() and activo;
  if v.id is null then raise exception 'Jugador no encontrado' using errcode = 'P0002'; end if;
  return v;
end;
$$;

create or replace function public.retuerto_portal_inicio()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
  v_hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  return jsonb_build_object(
    'familia', (select jsonb_build_object('id', f.id, 'nombre', f.nombre, 'socio', f.socio, 'numero_socio', f.numero_socio) from retuerto.familias f where f.id = v_familia),
    'jugadores', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'nombre', j.nombre, 'apellidos', j.apellidos, 'dorsal', j.dorsal,
                    'equipo', e.nombre, 'equipo_slug', e.slug, 'estado_medico', j.estado_medico,
                    'documentos', (select coalesce(jsonb_agg(jsonb_build_object('tipo', d.tipo, 'estado', d.estado, 'caduca', d.caduca) order by d.tipo), '[]')
                                     from retuerto.documentos d where d.jugador_id = j.id)) order by j.fecha_nacimiento nulls last, j.nombre), '[]')
                    from retuerto.jugadores j left join retuerto.equipos e on e.id = j.equipo_id where j.familia_id = v_familia and j.activo),
    'pendiente_centimos', (select coalesce(sum(importe_centimos), 0) from retuerto.cargos where familia_id = v_familia and estado = 'pendiente'),
    'proximas_citas', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'inicio', c.inicio, 'estado', c.estado, 'jugador', j.nombre, 'tipo', t.nombre) order by c.inicio), '[]')
                         from retuerto.fisio_citas c left join retuerto.jugadores j on j.id = c.jugador_id left join retuerto.fisio_tipos t on t.id = c.tipo_id
                        where c.familia_id = v_familia and c.inicio >= now() and c.estado in ('pendiente', 'confirmada')),
    'avisos', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'titulo', a.titulo, 'cuerpo', a.cuerpo, 'fijado', a.fijado,
                 'equipo', e.nombre, 'created_at', a.created_at) order by a.fijado desc, a.created_at desc), '[]')
                 from retuerto.avisos a left join retuerto.equipos e on e.id = a.equipo_id
                where a.publicado and (a.caduca is null or a.caduca >= v_hoy)
                  and (a.destino = 'familias' or (a.destino = 'equipo' and a.equipo_id in (select equipo_id from retuerto.jugadores where familia_id = v_familia and activo)))),
    'notificaciones', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'titulo', n.titulo, 'cuerpo', n.cuerpo, 'enlace', n.enlace, 'leida', n.leida, 'created_at', n.created_at) order by n.created_at desc), '[]')
                         from (select * from retuerto.notificaciones where familia_id = v_familia order by created_at desc limit 20) n));
end;
$$;

create or replace function public.retuerto_portal_notificaciones_leidas()
returns void language sql security definer set search_path = '' as $$
  update retuerto.notificaciones set leida = true where familia_id = retuerto.exigir_familia() and not leida;
$$;

-- Fisio desde el portal --------------------------------------------------------------
create or replace function public.retuerto_portal_fisio()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
begin
  return jsonb_build_object(
    'tipos', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'nombre', t.nombre, 'minutos', t.minutos, 'precio_centimos', t.precio_centimos) order by t.orden, t.nombre), '[]')
                from retuerto.fisio_tipos t where t.activo and t.reservable_online),
    'dias_max', coalesce((retuerto.ajuste('fisio.dias_max', '30') #>> '{}')::int, 30),
    'horas_cancelacion', coalesce((retuerto.ajuste('fisio.horas_cancelacion', '24') #>> '{}')::int, 24),
    'citas', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'inicio', c.inicio, 'fin', c.fin, 'estado', c.estado,
                'jugador', j.nombre, 'tipo', t.nombre, 'fisio', s.nombre, 'motivo', c.motivo) order by c.inicio desc), '[]')
                from retuerto.fisio_citas c left join retuerto.jugadores j on j.id = c.jugador_id
                left join retuerto.fisio_tipos t on t.id = c.tipo_id left join retuerto.staff s on s.id = c.staff_id
               where c.familia_id = v_familia and c.inicio > now() - interval '90 days'));
end;
$$;

create or replace function public.retuerto_portal_huecos(p_fecha date, p_tipo_id uuid, p_jugador_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_jugador retuerto.jugadores := retuerto.jugador_de_mi_familia(p_jugador_id);
  v_hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  if p_fecha < v_hoy or p_fecha > v_hoy + coalesce((retuerto.ajuste('fisio.dias_max', '30') #>> '{}')::int, 30) then return '[]'; end if;
  if not exists (select 1 from retuerto.fisio_tipos where id = p_tipo_id and activo and reservable_online) then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('staff_id', h.staff_id, 'fisio', h.fisio, 'inicio', h.inicio, 'fin', h.fin) order by h.inicio, h.fisio), '[]')
            from retuerto.huecos(p_fecha, p_tipo_id, v_jugador.id) h);
end;
$$;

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
    values (v_cita.familia_id, v_jugador.id, format('Fisioterapia · %s · %s', v_tipo.nombre, to_char(p_inicio at time zone 'Europe/Madrid', 'DD/MM/YYYY')),
            'fisio', v_cita.id, v_tipo.precio_centimos, (p_inicio at time zone 'Europe/Madrid')::date);
  end if;
  return jsonb_build_object('id', v_cita.id, 'estado', v_cita.estado, 'inicio', v_cita.inicio);
end;
$$;

create or replace function public.retuerto_portal_cancelar_cita(p_cita_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_cita retuerto.fisio_citas;
  v_horas integer := coalesce((retuerto.ajuste('fisio.horas_cancelacion', '24') #>> '{}')::int, 24);
begin
  select * into v_cita from retuerto.fisio_citas where id = p_cita_id and familia_id = retuerto.exigir_familia();
  if v_cita.id is null then raise exception 'Cita no encontrada' using errcode = 'P0002'; end if;
  if v_cita.estado not in ('pendiente', 'confirmada') then raise exception 'Esta cita ya no se puede cancelar' using errcode = '22023'; end if;
  if v_cita.inicio < now() + make_interval(hours => v_horas) then
    raise exception 'Solo se puede cancelar con % horas de antelación. Llama al club.', v_horas using errcode = '22023';
  end if;
  update retuerto.fisio_citas set estado = 'cancelada' where id = v_cita.id;
  update retuerto.cargos set estado = 'anulado' where origen = 'fisio' and origen_id = v_cita.id and estado = 'pendiente';
end;
$$;

-- Lotería desde el portal ---------------------------------------------------------------
create or replace function public.retuerto_portal_loteria()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
begin
  return jsonb_build_object(
    'sorteos', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre, 'numero', s.numero, 'fecha_sorteo', s.fecha_sorteo,
                  'formato', s.formato, 'precio_centimos', s.precio_centimos, 'juega_centimos', s.juega_centimos, 'max_por_compra', s.max_por_compra,
                  'disponibles', greatest(s.unidades_total - retuerto.loteria_comprometidas(s.id), 0)) order by s.fecha_sorteo), '[]')
                  from retuerto.loteria_sorteos s where s.activo and s.venta_online and s.fecha_sorteo >= current_date),
    'pedidos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'sorteo', s.nombre, 'numero', s.numero, 'fecha_sorteo', s.fecha_sorteo,
                  'unidades', p.unidades, 'importe_centimos', p.importe_centimos, 'estado', p.estado, 'created_at', p.created_at,
                  'premio_centimos', case when s.premio_centimos is not null then s.premio_centimos * p.unidades end,
                  'cargo_id', (select c.id from retuerto.cargos c where c.origen = 'loteria' and c.origen_id = p.id and c.estado = 'pendiente' limit 1))
                  order by p.created_at desc), '[]')
                  from retuerto.loteria_pedidos p join retuerto.loteria_sorteos s on s.id = p.sorteo_id where p.familia_id = v_familia));
end;
$$;

create or replace function public.retuerto_portal_comprar_loteria(p_sorteo_id uuid, p_unidades integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
  v_sorteo retuerto.loteria_sorteos;
  v_pedido retuerto.loteria_pedidos;
  v_tutor retuerto.familia_tutores;
  v_cargo uuid;
begin
  select * into v_sorteo from retuerto.loteria_sorteos where id = p_sorteo_id and activo and venta_online and fecha_sorteo >= current_date;
  if v_sorteo.id is null then raise exception 'Este sorteo no está a la venta' using errcode = 'P0002'; end if;
  if p_unidades is null or p_unidades < 1 or p_unidades > v_sorteo.max_por_compra then
    raise exception 'Puedes comprar entre 1 y % por pedido', v_sorteo.max_por_compra using errcode = '22023';
  end if;
  select * into v_tutor from retuerto.familia_tutores where user_id = auth.uid();
  insert into retuerto.loteria_pedidos (sorteo_id, familia_id, nombre, email, telefono, unidades, canal)
  values (v_sorteo.id, v_familia, coalesce(v_tutor.nombre, 'Familia'), v_tutor.email, v_tutor.telefono, p_unidades, 'online')
  returning * into v_pedido;
  insert into retuerto.cargos (familia_id, concepto, origen, origen_id, importe_centimos, vence)
  values (v_familia, format('Lotería %s · %s × nº %s', v_sorteo.nombre, p_unidades, v_sorteo.numero), 'loteria', v_pedido.id, v_pedido.importe_centimos, current_date + 7)
  returning id into v_cargo;
  return jsonb_build_object('pedido_id', v_pedido.id, 'cargo_id', v_cargo, 'importe_centimos', v_pedido.importe_centimos);
end;
$$;

-- Pagos desde el portal ----------------------------------------------------------------
create or replace function public.retuerto_portal_pagos()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
begin
  return jsonb_build_object(
    'cargos', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'concepto', c.concepto, 'origen', c.origen, 'importe_centimos', c.importe_centimos,
                 'vence', c.vence, 'estado', c.estado, 'metodo', c.metodo, 'pagado_at', c.pagado_at, 'jugador', j.nombre)
                 order by (c.estado = 'pendiente') desc, c.vence nulls last, c.created_at desc), '[]')
                 from retuerto.cargos c left join retuerto.jugadores j on j.id = c.jugador_id
                where c.familia_id = v_familia and c.estado <> 'anulado'),
    'instrucciones', retuerto.ajuste('pagos.instrucciones', '""'));
end;
$$;

-- Importes reales para crear el checkout de Stripe (solo cargos propios y pendientes).
create or replace function public.retuerto_portal_cargos_para_pago(p_ids uuid[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
  v_res jsonb;
begin
  if p_ids is null or cardinality(p_ids) = 0 or cardinality(p_ids) > 50 then raise exception 'Selección no válida' using errcode = '22023'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'concepto', c.concepto, 'importe_centimos', c.importe_centimos)), '[]') into v_res
    from retuerto.cargos c where c.id = any (p_ids) and c.familia_id = v_familia and c.estado = 'pendiente';
  if jsonb_array_length(v_res) <> cardinality(array(select distinct unnest(p_ids))) then
    raise exception 'Alguno de los pagos ya no está pendiente' using errcode = '22023';
  end if;
  return jsonb_build_object('familia_id', v_familia, 'cargos', v_res);
end;
$$;

-- Tienda desde el portal ---------------------------------------------------------------
create or replace function public.retuerto_portal_tienda()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
begin
  return jsonb_build_object(
    'productos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'descripcion', p.descripcion, 'precio_centimos', p.precio_centimos,
                    'tallas', p.tallas, 'personalizable', p.personalizable, 'agotado', p.stock is not null and p.stock = 0) order by p.orden, p.nombre), '[]')
                    from retuerto.tienda_productos p where p.activo),
    'pedidos', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'estado', o.estado, 'total_centimos', o.total_centimos, 'created_at', o.created_at,
                  'jugador', j.nombre,
                  'lineas', (select coalesce(jsonb_agg(jsonb_build_object('nombre', l.nombre, 'talla', l.talla, 'cantidad', l.cantidad, 'personalizacion', l.personalizacion)), '[]')
                               from retuerto.tienda_lineas l where l.pedido_id = o.id)) order by o.created_at desc), '[]')
                  from retuerto.tienda_pedidos o left join retuerto.jugadores j on j.id = o.jugador_id where o.familia_id = v_familia));
end;
$$;

-- p_lineas: [{producto_id, talla, cantidad, personalizacion}]. Precios y stock, de la base de datos.
create or replace function public.retuerto_portal_pedir_tienda(p_jugador_id uuid, p_lineas jsonb, p_notas text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
  v_jugador uuid;
  v_pedido uuid;
  v_total integer := 0;
  v_l jsonb;
  v_p retuerto.tienda_productos;
  v_cant integer;
  v_talla text;
  v_cargo uuid;
begin
  if p_jugador_id is not null then v_jugador := (retuerto.jugador_de_mi_familia(p_jugador_id)).id; end if;
  if jsonb_typeof(p_lineas) <> 'array' or jsonb_array_length(p_lineas) = 0 or jsonb_array_length(p_lineas) > 20 then
    raise exception 'El pedido está vacío' using errcode = '22023';
  end if;
  insert into retuerto.tienda_pedidos (familia_id, jugador_id, total_centimos, notas) values (v_familia, v_jugador, 1, nullif(btrim(left(p_notas, 500)), ''))
  returning id into v_pedido;
  for v_l in select * from jsonb_array_elements(p_lineas) loop
    select * into v_p from retuerto.tienda_productos where id = (v_l ->> 'producto_id')::uuid and activo for update;
    if v_p.id is null then raise exception 'Un producto ya no está disponible' using errcode = 'P0002'; end if;
    v_cant := (v_l ->> 'cantidad')::int;
    v_talla := nullif(v_l ->> 'talla', '');
    if cardinality(v_p.tallas) > 0 and (v_talla is null or not v_talla = any (v_p.tallas)) then
      raise exception 'Elige una talla para %', v_p.nombre using errcode = '22023';
    end if;
    if v_p.stock is not null then
      if v_p.stock < v_cant then raise exception 'No queda stock suficiente de %', v_p.nombre using errcode = '23514'; end if;
      update retuerto.tienda_productos set stock = stock - v_cant where id = v_p.id;
    end if;
    insert into retuerto.tienda_lineas (pedido_id, producto_id, nombre, talla, personalizacion, cantidad, precio_centimos)
    values (v_pedido, v_p.id, v_p.nombre, v_talla, case when v_p.personalizable then nullif(btrim(v_l ->> 'personalizacion'), '') end, v_cant, v_p.precio_centimos);
    v_total := v_total + v_cant * v_p.precio_centimos;
  end loop;
  update retuerto.tienda_pedidos set total_centimos = v_total where id = v_pedido;
  insert into retuerto.cargos (familia_id, jugador_id, concepto, origen, origen_id, importe_centimos, vence)
  values (v_familia, v_jugador, 'Tienda del club · pedido ' || left(v_pedido::text, 8), 'tienda', v_pedido, v_total, current_date + 15)
  returning id into v_cargo;
  return jsonb_build_object('pedido_id', v_pedido, 'cargo_id', v_cargo, 'total_centimos', v_total);
end;
$$;

-- Eventos desde el portal --------------------------------------------------------------
create or replace function public.retuerto_portal_eventos()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
begin
  return jsonb_build_object(
    'eventos', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'titulo', e.titulo, 'descripcion', e.descripcion, 'tipo', e.tipo,
                  'inicio', e.inicio, 'fin', e.fin, 'lugar', e.lugar, 'precio_centimos', e.precio_centimos, 'plazas', e.plazas,
                  'ocupadas', (select count(*) from retuerto.inscripciones i where i.evento_id = e.id and i.estado in ('confirmada', 'pendiente_pago')),
                  'abierta', e.inscripcion_abierta and (e.cierre_inscripcion is null or e.cierre_inscripcion >= current_date),
                  'equipo_ids', e.equipo_ids) order by e.inicio), '[]')
                  from retuerto.eventos e where e.publicado and coalesce(e.fin, e.inicio) >= now()
                   and (cardinality(e.equipo_ids) = 0 or e.equipo_ids && array(select equipo_id from retuerto.jugadores where familia_id = v_familia and activo and equipo_id is not null))),
    'inscripciones', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'evento_id', i.evento_id, 'jugador_id', i.jugador_id, 'jugador', j.nombre,
                        'estado', i.estado)), '[]')
                        from retuerto.inscripciones i join retuerto.jugadores j on j.id = i.jugador_id where i.familia_id = v_familia and i.estado <> 'cancelada'));
end;
$$;

create or replace function public.retuerto_portal_inscribir(p_evento_id uuid, p_jugador_id uuid, p_observaciones text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_jugador retuerto.jugadores := retuerto.jugador_de_mi_familia(p_jugador_id);
  v_e retuerto.eventos;
  v_ocupadas integer;
  v_estado text;
  v_ins uuid;
begin
  select * into v_e from retuerto.eventos where id = p_evento_id and publicado for update;
  if v_e.id is null or not v_e.inscripcion_abierta or (v_e.cierre_inscripcion is not null and v_e.cierre_inscripcion < current_date) then
    raise exception 'La inscripción no está abierta' using errcode = '22023';
  end if;
  if cardinality(v_e.equipo_ids) > 0 and (v_jugador.equipo_id is null or not v_jugador.equipo_id = any (v_e.equipo_ids)) then
    raise exception 'Este evento no es para el equipo de %', v_jugador.nombre using errcode = '22023';
  end if;
  v_ocupadas := (select count(*) from retuerto.inscripciones where evento_id = v_e.id and estado in ('confirmada', 'pendiente_pago'));
  v_estado := case when v_e.plazas is not null and v_ocupadas >= v_e.plazas then 'lista_espera'
                   when v_e.precio_centimos > 0 then 'pendiente_pago' else 'confirmada' end;
  insert into retuerto.inscripciones (evento_id, jugador_id, familia_id, estado, observaciones)
  values (v_e.id, v_jugador.id, v_jugador.familia_id, v_estado, nullif(btrim(p_observaciones), ''))
  on conflict (evento_id, jugador_id) do update set estado = excluded.estado, observaciones = excluded.observaciones
    where retuerto.inscripciones.estado = 'cancelada'
  returning id into v_ins;
  if v_ins is null then raise exception '% ya está inscrito', v_jugador.nombre using errcode = '23505'; end if;
  if v_estado = 'pendiente_pago' then
    insert into retuerto.cargos (familia_id, jugador_id, concepto, origen, origen_id, importe_centimos, vence)
    values (v_jugador.familia_id, v_jugador.id, v_e.titulo || ' · ' || v_jugador.nombre, 'evento', v_ins, v_e.precio_centimos,
            least(coalesce(v_e.cierre_inscripcion, (v_e.inicio at time zone 'Europe/Madrid')::date), (v_e.inicio at time zone 'Europe/Madrid')::date));
  end if;
  return jsonb_build_object('id', v_ins, 'estado', v_estado);
end;
$$;

create or replace function public.retuerto_portal_cancelar_inscripcion(p_inscripcion_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_estado text;
begin
  select estado into v_estado from retuerto.inscripciones where id = p_inscripcion_id and familia_id = retuerto.exigir_familia();
  if v_estado is null then raise exception 'Inscripción no encontrada' using errcode = 'P0002'; end if;
  if v_estado = 'confirmada' and exists (select 1 from retuerto.cargos where origen = 'evento' and origen_id = p_inscripcion_id and estado = 'pagado') then
    raise exception 'Ya está pagada: habla con el club para la devolución' using errcode = '22023';
  end if;
  update retuerto.inscripciones set estado = 'cancelada' where id = p_inscripcion_id;
end;
$$;

-- =============================================================================
-- Servicio (solo service_role): webhook de Stripe
-- =============================================================================
create or replace function public.retuerto_servicio_marcar_pagados(p_ids uuid[], p_stripe_session text, p_importe_centimos integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_esperado integer;
  v_n integer;
begin
  -- Idempotente: si Stripe reenvía el evento, no hace nada.
  if exists (select 1 from retuerto.cargos where stripe_session = p_stripe_session and estado = 'pagado') then return 0; end if;
  select coalesce(sum(importe_centimos), 0) into v_esperado from retuerto.cargos where id = any (p_ids) and estado = 'pendiente';
  if v_esperado <> p_importe_centimos then
    raise exception 'Importe cobrado (%) distinto del pendiente (%)', p_importe_centimos, v_esperado using errcode = '22023';
  end if;
  update retuerto.cargos set estado = 'pagado', metodo = 'online', pagado_at = now(), stripe_session = p_stripe_session
   where id = any (p_ids) and estado = 'pendiente';
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- Permisos de las RPC ------------------------------------------------------------------
-- Supabase concede EXECUTE a anon por defecto en public: se revoca todo y se
-- concede solo lo necesario.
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

revoke all on function retuerto.huecos(date, uuid, uuid), retuerto.exigir_familia(), retuerto.jugador_de_mi_familia(uuid),
  retuerto.recurso_valido(text), retuerto.loteria_comprometidas(uuid) from public, anon;
grant execute on function retuerto.huecos(date, uuid, uuid), retuerto.exigir_familia(), retuerto.jugador_de_mi_familia(uuid),
  retuerto.recurso_valido(text), retuerto.loteria_comprometidas(uuid) to authenticated, service_role;
