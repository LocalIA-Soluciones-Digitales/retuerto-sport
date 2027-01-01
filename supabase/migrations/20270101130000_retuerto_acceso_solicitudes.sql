-- =============================================================================
-- SD Retuerto Sport — solicitudes de acceso a la web.
--   · Quien no está dado de alta la pide en /acceso. La escribe el servidor con
--     service_role: anon sigue sin acceso a nada.
--   · La junta o secretaría la acepta en /gestion/accesos: se crea la ficha de tutor
--     (en una familia nueva o en la que se elija) o la de staff con su rol.
-- El email de la solicitud NO está verificado: la cuenta solo se vincula cuando esa
-- persona entra con un enlace enviado a ese email (retuerto.vincular_usuario).
-- Se revierte con supabase/rollback/20261226100000_retuerto.down.sql (todo el schema).
-- =============================================================================

create table retuerto.acceso_solicitudes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(btrim(nombre)) between 2 and 120),
  email text not null check (email = lower(btrim(email)) and email like '%_@_%._%' and length(email) <= 200),
  telefono text check (telefono is null or length(telefono) <= 30),
  tipo text not null check (tipo in ('familia', 'jugador', 'socio', 'personal')),
  detalle text check (detalle is null or length(detalle) <= 300),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'rechazada')),
  resuelta_por text,
  resuelta_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index acceso_solicitudes_estado_idx on retuerto.acceso_solicitudes (estado, created_at desc);
-- Una sola solicitud pendiente por email.
create unique index acceso_solicitudes_pendiente_uidx on retuerto.acceso_solicitudes (email) where estado = 'pendiente';
create trigger acceso_solicitudes_updated before update on retuerto.acceso_solicitudes for each row execute function retuerto.set_updated_at();

-- Solo lectura: se resuelven únicamente con retuerto_acceso_resolver.
insert into retuerto.recursos (tabla, leer, escribir, orden, solo_lectura) values
  ('acceso_solicitudes', '{presidencia,secretaria}', '{}', 'created_at desc', true);
select retuerto.aplicar_politicas();

-- Servidor: ¿conoce el club este email? 'cuenta' (ya ha entrado), 'alta' (con ficha, sin estrenar) o null.
create or replace function public.retuerto_servicio_acceso_email(p_email text)
returns text language sql stable security definer set search_path = '' as $$
  select case when bool_or(x.user_id is not null) then 'cuenta' when count(*) > 0 then 'alta' end
    from (select user_id from retuerto.staff where email = lower(btrim(p_email)) and activo
          union all select user_id from retuerto.familia_tutores where email = lower(btrim(p_email))) x;
$$;

-- Servidor: registra la solicitud. Devuelve 'registrado' si el club ya tiene ese email (no se guarda nada).
create or replace function public.retuerto_servicio_acceso_solicitar(p_datos jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_datos ->> 'email', '')));
begin
  if public.retuerto_servicio_acceso_email(v_email) is not null then return 'registrado'; end if;
  -- Freno a envíos masivos: el formulario es público.
  if (select count(*) from retuerto.acceso_solicitudes where created_at > now() - interval '1 hour') >= 40 then
    raise exception 'Ahora mismo hay muchas solicitudes. Inténtalo más tarde o llama al club.' using errcode = '22023';
  end if;
  -- Si ya hay una pendiente con ese email se conserva la primera: nadie puede cambiar la de otro.
  insert into retuerto.acceso_solicitudes (nombre, email, telefono, tipo, detalle)
  values (btrim(p_datos ->> 'nombre'), v_email, nullif(btrim(p_datos ->> 'telefono'), ''), p_datos ->> 'tipo', nullif(btrim(p_datos ->> 'detalle'), ''))
  on conflict (email) where estado = 'pendiente' do nothing;
  return 'recibida';
end;
$$;

-- Panel: cuántas esperan (para el inicio).
create or replace function public.retuerto_acceso_pendientes()
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  perform retuerto.exigir_rol('{presidencia,secretaria}');
  return (select count(*)::int from retuerto.acceso_solicitudes where estado = 'pendiente');
end;
$$;

-- Panel: pendientes, últimas resueltas y familias a las que se puede añadir un tutor.
create or replace function public.retuerto_acceso_listar()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform retuerto.exigir_rol('{presidencia,secretaria}');
  return jsonb_build_object(
    'pendientes', (select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at), '[]') from retuerto.acceso_solicitudes s where s.estado = 'pendiente'),
    'resueltas', (select coalesce(jsonb_agg(to_jsonb(s) order by s.resuelta_at desc), '[]')
                    from (select * from retuerto.acceso_solicitudes where estado <> 'pendiente' order by resuelta_at desc limit 20) s),
    'familias', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'nombre', f.nombre,
                   'jugadores', (select string_agg(btrim(j.nombre || ' ' || coalesce(j.apellidos, '')), ', ' order by j.nombre) from retuerto.jugadores j where j.familia_id = f.id and j.activo))
                   order by f.nombre), '[]') from retuerto.familias f where f.activa));
end;
$$;

-- Panel: acepta o rechaza.
--   familia/jugador/socio → tutor de p_datos.familia_id o de una familia nueva (p_datos.familia_nombre).
--   personal              → staff con p_datos.rol. Solo la junta; los roles admin y fisio, solo administración.
create or replace function public.retuerto_acceso_resolver(p_id uuid, p_aceptar boolean, p_datos jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v retuerto.acceso_solicitudes;
  v_familia uuid := nullif(p_datos ->> 'familia_id', '')::uuid;
  v_rol text := p_datos ->> 'rol';
begin
  perform retuerto.exigir_rol('{presidencia,secretaria}');
  select * into v from retuerto.acceso_solicitudes where id = p_id for update;
  if v.id is null then raise exception 'Solicitud no encontrada' using errcode = 'P0002'; end if;
  if v.estado <> 'pendiente' then raise exception 'Esta solicitud ya está resuelta' using errcode = '22023'; end if;

  if p_aceptar then
    if v.tipo = 'personal' then
      perform retuerto.exigir_rol('{presidencia}');
      if v_rol is null or not retuerto.roles_validos(array[v_rol]) then
        raise exception 'Elige qué función tendrá en el club' using errcode = '22023';
      end if;
      if v_rol in ('admin', 'fisio') and not retuerto.tiene_rol('{admin}') then
        raise exception 'Ese rol solo lo puede dar administración' using errcode = '42501';
      end if;
      if exists (select 1 from retuerto.staff where email = v.email) then
        raise exception 'Ese email ya tiene ficha de personal' using errcode = '22023';
      end if;
      insert into retuerto.staff (email, nombre, telefono, roles) values (v.email, btrim(v.nombre), v.telefono, array[v_rol]);
    else
      if exists (select 1 from retuerto.familia_tutores where email = v.email) then
        raise exception 'Ese email ya está en una familia' using errcode = '22023';
      end if;
      if v_familia is null then
        insert into retuerto.familias (nombre, telefono)
        values (coalesce(nullif(btrim(p_datos ->> 'familia_nombre'), ''), btrim(v.nombre)), v.telefono) returning id into v_familia;
      elsif not exists (select 1 from retuerto.familias where id = v_familia and activa) then
        raise exception 'Familia no encontrada' using errcode = 'P0002';
      end if;
      insert into retuerto.familia_tutores (familia_id, nombre, email, telefono) values (v_familia, btrim(v.nombre), v.email, v.telefono);
    end if;
  end if;

  update retuerto.acceso_solicitudes
     set estado = case when p_aceptar then 'aceptada' else 'rechazada' end, resuelta_at = now(),
         resuelta_por = coalesce((select nombre from retuerto.staff where user_id = auth.uid()), auth.jwt() ->> 'email')
   where id = p_id;
  return jsonb_build_object('email', v.email, 'nombre', v.nombre, 'telefono', v.telefono);
end;
$$;

do $$
declare
  f record;
begin
  for f in select p.oid::regprocedure as firma, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and (p.proname like 'retuerto\_acceso\_%' or p.proname like 'retuerto\_servicio\_acceso\_%') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
    execute format('grant execute on function %s to service_role', f.firma);
    if f.proname like 'retuerto\_acceso\_%' then execute format('grant execute on function %s to authenticated', f.firma); end if;
  end loop;
end;
$$;
