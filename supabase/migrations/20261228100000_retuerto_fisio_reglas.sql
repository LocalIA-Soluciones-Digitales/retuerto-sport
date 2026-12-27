-- =============================================================================
-- SD Retuerto Sport — reglas de reserva de fisio y citas pedidas por el entrenador
-- -----------------------------------------------------------------------------
-- · Una cita activa por jugador (ajuste fisio.max_citas_activas, por defecto 1).
-- · Quien falta sin avisar fisio.faltas_max veces (por defecto 2) en los últimos
--   fisio.faltas_dias días (por defecto 60) ya no reserva desde Mi club: la pide
--   su entrenador. 0 desactiva la regla.
-- · El entrenador ve las citas de los jugadores de sus equipos (sin motivo ni
--   tipo de tratamiento: dato de salud), reserva por ellos y las cancela.
-- Las comprobaciones viven en el servidor: no dependen de la pantalla.
-- =============================================================================

alter table retuerto.fisio_citas drop constraint if exists fisio_citas_origen_check;
alter table retuerto.fisio_citas add constraint fisio_citas_origen_check check (origen in ('portal', 'panel', 'entrenador'));

-- Ajuste entero con valor por defecto (los ajustes fisio.* los leen staff y familias).
create or replace function retuerto.ajuste_entero(p_clave text, p_defecto integer)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((retuerto.ajuste(p_clave, to_jsonb(p_defecto)) #>> '{}')::int, p_defecto);
$$;

-- Estado de un jugador frente a las reglas: su próxima cita activa y sus faltas recientes.
create or replace function retuerto.fisio_estado_jugador(p_jugador uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'activas', (select count(*) from retuerto.fisio_citas c where c.jugador_id = p_jugador and c.estado in ('pendiente', 'confirmada') and c.fin > now()),
    'proxima', (select c.inicio from retuerto.fisio_citas c where c.jugador_id = p_jugador and c.estado in ('pendiente', 'confirmada') and c.fin > now() order by c.inicio limit 1),
    'faltas', (select count(*) from retuerto.fisio_citas c where c.jugador_id = p_jugador and c.estado = 'no_presentado'
                and c.inicio > now() - make_interval(days => retuerto.ajuste_entero('fisio.faltas_dias', 60))));
$$;

-- Lanza el error que toque si el jugador no puede reservar otra cita.
-- p_desde_portal: la regla de faltas solo frena a la familia, no al entrenador.
create or replace function retuerto.fisio_comprobar_reglas(p_jugador uuid, p_desde_portal boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_estado jsonb;
  v_max integer := retuerto.ajuste_entero('fisio.max_citas_activas', 1);
  v_faltas integer := retuerto.ajuste_entero('fisio.faltas_max', 2);
begin
  -- Dos reservas a la vez del mismo jugador no se cuelan entre sí.
  perform pg_advisory_xact_lock(hashtext('fisio-jugador:' || p_jugador::text));
  v_estado := retuerto.fisio_estado_jugador(p_jugador);
  if v_max > 0 and (v_estado ->> 'activas')::int >= v_max then
    raise exception 'Ya tiene una cita pendiente el %. Cuando pase podrá pedir otra.',
      to_char((v_estado ->> 'proxima')::timestamptz at time zone 'Europe/Madrid', 'DD/MM "a las" HH24:MI') using errcode = '23P01';
  end if;
  if p_desde_portal and v_faltas > 0 and (v_estado ->> 'faltas')::int >= v_faltas then
    raise exception 'Ha faltado a % citas sin avisar. La próxima tiene que pedirla su entrenador.', (v_estado ->> 'faltas')::int using errcode = '42501';
  end if;
end;
$$;

-- Portal: reservar con las reglas ------------------------------------------------------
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
  perform retuerto.fisio_comprobar_reglas(v_jugador.id, true);
  if (p_inicio at time zone 'Europe/Madrid')::date > (now() at time zone 'Europe/Madrid')::date + retuerto.ajuste_entero('fisio.dias_max', 30)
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

-- Portal: lo de antes y, por jugador, si puede reservar y por qué no.
create or replace function public.retuerto_portal_fisio()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
begin
  return jsonb_build_object(
    'tipos', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'nombre', t.nombre, 'minutos', t.minutos, 'precio_centimos', t.precio_centimos) order by t.orden, t.nombre), '[]')
                from retuerto.fisio_tipos t where t.activo and t.reservable_online),
    'dias_max', retuerto.ajuste_entero('fisio.dias_max', 30),
    'horas_cancelacion', retuerto.ajuste_entero('fisio.horas_cancelacion', 24),
    'max_activas', retuerto.ajuste_entero('fisio.max_citas_activas', 1),
    'faltas_max', retuerto.ajuste_entero('fisio.faltas_max', 2),
    'jugadores', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id) || retuerto.fisio_estado_jugador(j.id) order by j.nombre), '[]')
                    from retuerto.jugadores j where j.familia_id = v_familia and j.activo),
    'citas', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'inicio', c.inicio, 'fin', c.fin, 'estado', c.estado,
                'jugador', j.nombre, 'tipo', t.nombre, 'fisio', s.nombre, 'motivo', c.motivo, 'origen', c.origen) order by c.inicio desc), '[]')
                from retuerto.fisio_citas c left join retuerto.jugadores j on j.id = c.jugador_id
                left join retuerto.fisio_tipos t on t.id = c.tipo_id left join retuerto.staff s on s.id = c.staff_id
               where c.familia_id = v_familia and c.inicio > now() - interval '90 days'));
end;
$$;

-- Entrenador ---------------------------------------------------------------------------
-- ¿Ve a todos los jugadores? Coordinación y admin sí; el entrenador, los de sus equipos.
create or replace function retuerto.fisio_ve_todos()
returns boolean language sql stable security definer set search_path = '' as $$
  select retuerto.mis_roles() && array['admin', 'coordinacion']::text[];
$$;

create or replace function retuerto.jugador_de_mis_equipos(p_jugador uuid)
returns retuerto.jugadores language plpgsql stable security definer set search_path = '' as $$
declare
  v retuerto.jugadores;
begin
  perform retuerto.exigir_rol('{entrenador,coordinacion}');
  select * into v from retuerto.jugadores j where j.id = p_jugador and j.activo
     and (retuerto.fisio_ve_todos() or j.equipo_id in (select retuerto.mis_equipos()));
  if v.id is null then raise exception 'Ese jugador no es de tus equipos' using errcode = '42501'; end if;
  return v;
end;
$$;

create or replace function public.retuerto_entrenador_fisio()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_todos boolean;
begin
  perform retuerto.exigir_rol('{entrenador,coordinacion}');
  v_todos := retuerto.fisio_ve_todos();
  return jsonb_build_object(
    'tipos', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'nombre', t.nombre, 'minutos', t.minutos, 'precio_centimos', t.precio_centimos) order by t.orden, t.nombre), '[]')
                from retuerto.fisio_tipos t where t.activo and t.reservable_online),
    'dias_max', retuerto.ajuste_entero('fisio.dias_max', 30),
    'max_activas', retuerto.ajuste_entero('fisio.max_citas_activas', 1),
    'faltas_max', retuerto.ajuste_entero('fisio.faltas_max', 2),
    'equipos', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'nombre', e.nombre) order by e.orden, e.nombre), '[]')
                  from retuerto.equipos e where v_todos or e.id in (select retuerto.mis_equipos())),
    'jugadores', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'nombre', btrim(j.nombre || ' ' || coalesce(j.apellidos, '')),
                    'equipo_id', j.equipo_id, 'equipo', e.nombre) || retuerto.fisio_estado_jugador(j.id) order by e.orden, j.nombre), '[]')
                    from retuerto.jugadores j left join retuerto.equipos e on e.id = j.equipo_id
                   where j.activo and (v_todos or j.equipo_id in (select retuerto.mis_equipos()))),
    -- Sin motivo ni tipo de tratamiento: son datos de salud.
    'citas', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'inicio', c.inicio, 'fin', c.fin, 'estado', c.estado, 'origen', c.origen,
                'jugador_id', j.id, 'jugador', btrim(j.nombre || ' ' || coalesce(j.apellidos, '')), 'equipo', e.nombre, 'fisio', s.nombre) order by c.inicio), '[]')
                from retuerto.fisio_citas c join retuerto.jugadores j on j.id = c.jugador_id
                left join retuerto.equipos e on e.id = j.equipo_id left join retuerto.staff s on s.id = c.staff_id
               where c.inicio > now() - interval '14 days' and c.estado <> 'cancelada'
                 and (v_todos or j.equipo_id in (select retuerto.mis_equipos()))));
end;
$$;

create or replace function public.retuerto_entrenador_huecos(p_fecha date, p_tipo_id uuid, p_jugador_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_jugador retuerto.jugadores := retuerto.jugador_de_mis_equipos(p_jugador_id);
  v_hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  if p_fecha < v_hoy or p_fecha > v_hoy + retuerto.ajuste_entero('fisio.dias_max', 30) then return '[]'; end if;
  if not exists (select 1 from retuerto.fisio_tipos where id = p_tipo_id and activo and reservable_online) then return '[]'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('staff_id', h.staff_id, 'fisio', h.fisio, 'inicio', h.inicio, 'fin', h.fin) order by h.inicio, h.fisio), '[]')
            from retuerto.huecos(p_fecha, p_tipo_id, v_jugador.id) h);
end;
$$;

create or replace function public.retuerto_entrenador_reservar_cita(p_jugador_id uuid, p_tipo_id uuid, p_staff_id uuid, p_inicio timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_jugador retuerto.jugadores := retuerto.jugador_de_mis_equipos(p_jugador_id);
  v_tipo retuerto.fisio_tipos;
  v_cita retuerto.fisio_citas;
  v_auto boolean := coalesce((retuerto.ajuste('fisio.confirmacion_automatica', 'true') #>> '{}')::boolean, true);
  v_quien text := coalesce((select nombre from retuerto.staff where id = retuerto.mi_staff_id()), 'El club');
begin
  select * into v_tipo from retuerto.fisio_tipos where id = p_tipo_id and activo and reservable_online;
  if v_tipo.id is null then raise exception 'Tipo de cita no disponible' using errcode = 'P0002'; end if;
  perform retuerto.fisio_comprobar_reglas(v_jugador.id, false);
  if (p_inicio at time zone 'Europe/Madrid')::date > (now() at time zone 'Europe/Madrid')::date + retuerto.ajuste_entero('fisio.dias_max', 30)
     or not exists (select 1 from retuerto.huecos((p_inicio at time zone 'Europe/Madrid')::date, p_tipo_id, v_jugador.id) h
                     where h.staff_id = p_staff_id and h.inicio = p_inicio) then
    raise exception 'Ese hueco ya no está libre. Elige otro.' using errcode = '23P01';
  end if;
  insert into retuerto.fisio_citas (staff_id, jugador_id, tipo_id, inicio, fin, estado, origen)
  values (p_staff_id, v_jugador.id, v_tipo.id, p_inicio, p_inicio + make_interval(mins => v_tipo.minutos),
          case when v_auto then 'confirmada' else 'pendiente' end, 'entrenador')
  returning * into v_cita;
  if coalesce(v_tipo.precio_centimos, 0) > 0 and v_cita.familia_id is not null then
    insert into retuerto.cargos (familia_id, jugador_id, concepto, origen, origen_id, importe_centimos, vence)
    values (v_cita.familia_id, v_jugador.id, format('Fisioterapia · %s', to_char(p_inicio at time zone 'Europe/Madrid', 'DD/MM/YYYY')),
            'fisio', v_cita.id, v_tipo.precio_centimos, (p_inicio at time zone 'Europe/Madrid')::date);
  end if;
  if v_cita.familia_id is not null then
    perform retuerto.notificar(v_cita.familia_id, 'Cita de fisioterapia',
      format('%s ha pedido cita de fisio para %s el %s.', v_quien, v_jugador.nombre,
             to_char(p_inicio at time zone 'Europe/Madrid', 'DD/MM "a las" HH24:MI')), '/mi-club/fisio');
  end if;
  return jsonb_build_object('id', v_cita.id, 'estado', v_cita.estado, 'inicio', v_cita.inicio);
end;
$$;

create or replace function public.retuerto_entrenador_cancelar_cita(p_cita_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_cita retuerto.fisio_citas;
begin
  select * into v_cita from retuerto.fisio_citas where id = p_cita_id;
  if v_cita.id is null or v_cita.jugador_id is null then raise exception 'Cita no encontrada' using errcode = 'P0002'; end if;
  perform retuerto.jugador_de_mis_equipos(v_cita.jugador_id);
  if v_cita.estado not in ('pendiente', 'confirmada') or v_cita.inicio <= now() then
    raise exception 'Esta cita ya no se puede cancelar' using errcode = '22023';
  end if;
  -- El aviso a la familia sale del trigger fisio_citas_avisar.
  update retuerto.fisio_citas set estado = 'cancelada' where id = v_cita.id;
  update retuerto.cargos set estado = 'anulado' where origen = 'fisio' and origen_id = v_cita.id and estado = 'pendiente';
end;
$$;

-- Permisos -----------------------------------------------------------------------------
revoke all on function retuerto.ajuste_entero(text, integer), retuerto.fisio_estado_jugador(uuid), retuerto.fisio_comprobar_reglas(uuid, boolean),
                       retuerto.fisio_ve_todos(), retuerto.jugador_de_mis_equipos(uuid) from public, anon;
grant execute on function retuerto.ajuste_entero(text, integer), retuerto.fisio_estado_jugador(uuid), retuerto.fisio_comprobar_reglas(uuid, boolean),
                       retuerto.fisio_ve_todos(), retuerto.jugador_de_mis_equipos(uuid) to authenticated, service_role;

do $$
declare
  f record;
begin
  for f in select p.oid::regprocedure as firma from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('retuerto_portal_reservar_cita', 'retuerto_portal_fisio', 'retuerto_entrenador_fisio',
                                                         'retuerto_entrenador_huecos', 'retuerto_entrenador_reservar_cita', 'retuerto_entrenador_cancelar_cita') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
    execute format('grant execute on function %s to authenticated, service_role', f.firma);
  end loop;
end;
$$;
