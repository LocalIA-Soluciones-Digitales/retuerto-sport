-- =============================================================================
-- SD Retuerto Sport — schema propio `retuerto` (base)
-- -----------------------------------------------------------------------------
-- Todos los datos de gestión del club viven en su propio schema del Supabase
-- compartido de LocalIA: nada se mezcla con otros proyectos.
--
-- Acceso:
--   · anon: SIN acceso al schema ni a ninguna RPC.
--   · authenticated: dos tipos de usuario, ambos con Supabase Auth (email):
--       - staff del club (retuerto.staff), con uno o varios roles. La RLS de
--         cada tabla la decide retuerto.recursos (qué roles leen y escriben).
--       - familias (retuerto.familia_tutores): no leen ninguna tabla; usan solo
--         las RPC public.retuerto_portal_*, que filtran por su familia.
--   · service_role: completo (solo el webhook de Stripe).
--
-- Roles: admin pasa todas las comprobaciones SALVO en tablas «sensibles» (datos
-- de salud): esas solo las ve el rol indicado (fisio), por RGPD.
-- Aditiva: no modifica ningún objeto existente. Reversión: supabase/rollback/.
-- =============================================================================

create schema if not exists retuerto;
comment on schema retuerto is 'SD Retuerto Sport (Barakaldo). Gestión del club: datos exclusivos de este tenant.';

revoke all on schema retuerto from public, anon;
grant usage on schema retuerto to authenticated, service_role;

-- Roles del panel ---------------------------------------------------------------
create or replace function retuerto.roles_validos(p text[])
returns boolean language sql immutable set search_path = '' as $$
  select p <@ array['admin', 'presidencia', 'tesoreria', 'secretaria', 'coordinacion', 'entrenador',
                    'fisio', 'loteria', 'tienda', 'eventos', 'comunicacion']::text[];
$$;

create or replace function retuerto.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Ajustes del club (temporada, fisio, pagos…) -------------------------------------
create table retuerto.ajustes (
  clave text primary key check (clave ~ '^[a-z0-9_.]+$'),
  valor jsonb not null,
  descripcion text,
  updated_at timestamptz not null default now()
);
create trigger ajustes_updated before update on retuerto.ajustes for each row execute function retuerto.set_updated_at();

create or replace function retuerto.ajuste(p_clave text, p_defecto jsonb default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select valor from retuerto.ajustes where clave = p_clave), p_defecto);
$$;

-- Staff ----------------------------------------------------------------------------
-- Se da de alta por email desde /gestion/usuarios; user_id se rellena solo la
-- primera vez que esa persona entra (retuerto.vincular_usuario).
create table retuerto.staff (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique,
  email text not null unique check (email = lower(btrim(email)) and email like '%_@_%'),
  nombre text not null check (length(btrim(nombre)) > 0),
  telefono text,
  roles text[] not null default '{}' check (retuerto.roles_validos(roles)),
  -- Certificado negativo de delitos de naturaleza sexual (obligatorio con menores).
  certificado_caduca date,
  activo boolean not null default true,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger staff_updated before update on retuerto.staff for each row execute function retuerto.set_updated_at();

create or replace function retuerto.mi_staff_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select id from retuerto.staff where user_id = auth.uid() and activo;
$$;

-- Roles del usuario actual. LocalIA (is_developer) entra como admin.
create or replace function retuerto.mis_roles()
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce((select s.roles from retuerto.staff s where s.user_id = auth.uid() and s.activo), '{}'::text[])
      || case when coalesce(public.is_developer(), false) then array['admin']::text[] else '{}'::text[] end;
$$;

-- ¿Tiene alguno de estos roles? admin cuenta siempre.
create or replace function retuerto.tiene_rol(p text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select retuerto.mis_roles() && (p || array['admin']::text[]);
$$;

-- Igual, pero admin NO cuenta (datos de salud).
create or replace function retuerto.tiene_rol_estricto(p text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select retuerto.mis_roles() && p;
$$;

create or replace function retuerto.es_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select cardinality(retuerto.mis_roles()) > 0;
$$;

create or replace function retuerto.exigir_rol(p text[])
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not retuerto.tiene_rol(p) then
    raise exception 'No tienes permiso para esta acción' using errcode = '42501';
  end if;
end;
$$;

-- Permisos por tabla: la RLS de TODAS las tablas sale de aquí -----------------------
create table retuerto.recursos (
  tabla text primary key,
  leer text[] not null check (retuerto.roles_validos(leer)),
  escribir text[] not null check (retuerto.roles_validos(escribir)),
  -- true = admin no pasa por defecto (datos de salud).
  sensible boolean not null default false,
  -- Roles que leen SOLO algunas filas, con una política propia (p. ej. el
  -- entrenador ve los jugadores de sus equipos). El listado del panel los deja
  -- pasar y la RLS filtra.
  leer_filtrado text[] not null default '{}' check (retuerto.roles_validos(leer_filtrado)),
  -- Orden por defecto en los listados del panel (SQL fijo, nunca del navegador).
  orden text not null default 'created_at desc',
  check (escribir <@ leer)
);

create or replace function retuerto.puede(p_tabla text, p_accion text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when r.sensible
                then retuerto.tiene_rol_estricto(case p_accion when 'leer' then r.leer else r.escribir end)
                else retuerto.tiene_rol(case p_accion when 'leer' then r.leer else r.escribir end) end
    from retuerto.recursos r where r.tabla = p_tabla), false);
$$;

-- Crea/renueva las políticas de cada tabla registrada en retuerto.recursos.
-- Cada migración que añade tablas las registra y vuelve a llamarla.
create or replace function retuerto.aplicar_politicas()
returns void language plpgsql set search_path = '' as $$
declare
  v_tabla text;
begin
  -- Se lee la lista antes: recursos también es una de las tablas que se modifican.
  foreach v_tabla in array (select array_agg(tabla order by tabla) from retuerto.recursos) loop
    execute format('alter table retuerto.%I enable row level security', v_tabla);
    execute format('drop policy if exists recurso_leer on retuerto.%I', v_tabla);
    execute format('drop policy if exists recurso_insertar on retuerto.%I', v_tabla);
    execute format('drop policy if exists recurso_actualizar on retuerto.%I', v_tabla);
    execute format('drop policy if exists recurso_borrar on retuerto.%I', v_tabla);
    execute format('create policy recurso_leer on retuerto.%I for select to authenticated using (retuerto.puede(%L, ''leer''))', v_tabla, v_tabla);
    execute format('create policy recurso_insertar on retuerto.%I for insert to authenticated with check (retuerto.puede(%L, ''escribir''))', v_tabla, v_tabla);
    execute format('create policy recurso_actualizar on retuerto.%I for update to authenticated using (retuerto.puede(%L, ''escribir'')) with check (retuerto.puede(%L, ''escribir''))', v_tabla, v_tabla, v_tabla);
    execute format('create policy recurso_borrar on retuerto.%I for delete to authenticated using (retuerto.puede(%L, ''escribir''))', v_tabla, v_tabla);
    execute format('revoke all on retuerto.%I from public, anon', v_tabla);
    execute format('grant select, insert, update, delete on retuerto.%I to authenticated', v_tabla);
    execute format('grant all on retuerto.%I to service_role', v_tabla);
  end loop;
end;
$$;
revoke all on function retuerto.aplicar_politicas() from public, anon, authenticated;

-- Auditoría ------------------------------------------------------------------------
create table retuerto.auditoria (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid,
  email text,
  tabla text not null,
  accion text not null,
  registro_id uuid,
  -- Antes/después. En tablas sensibles solo se guarda el id (sin datos de salud).
  antes jsonb,
  despues jsonb
);
create index auditoria_at_idx on retuerto.auditoria (at desc);

create or replace function retuerto.auditar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_sensible boolean := coalesce((select sensible from retuerto.recursos where tabla = tg_table_name), false);
  v_fila jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into retuerto.auditoria (user_id, email, tabla, accion, registro_id, antes, despues)
  values (auth.uid(), auth.jwt() ->> 'email', tg_table_name, lower(tg_op), (v_fila ->> 'id')::uuid,
          case when tg_op <> 'INSERT' and not v_sensible then to_jsonb(old) end,
          case when tg_op <> 'DELETE' and not v_sensible then to_jsonb(new) end);
  return null;
end;
$$;

create trigger staff_auditoria after insert or update or delete on retuerto.staff for each row execute function retuerto.auditar();
create trigger ajustes_auditoria after insert or update or delete on retuerto.ajustes for each row execute function retuerto.auditar();

insert into retuerto.recursos (tabla, leer, escribir, orden) values
  ('ajustes', '{presidencia,tesoreria,secretaria,coordinacion,fisio,loteria,tienda,eventos,comunicacion,entrenador}', '{}', 'clave'),
  ('staff', '{presidencia,secretaria,coordinacion}', '{}', 'nombre'),
  ('recursos', '{}', '{}', 'tabla'),
  ('auditoria', '{presidencia}', '{}', 'at desc');

-- La auditoría no se toca desde la web, ni siquiera admin: solo se lee.
select retuerto.aplicar_politicas();
drop policy recurso_insertar on retuerto.auditoria;
drop policy recurso_actualizar on retuerto.auditoria;
drop policy recurso_borrar on retuerto.auditoria;
revoke insert, update, delete on retuerto.auditoria from authenticated;

revoke all on function retuerto.roles_validos(text[]), retuerto.ajuste(text, jsonb), retuerto.mi_staff_id(), retuerto.mis_roles(),
  retuerto.tiene_rol(text[]), retuerto.tiene_rol_estricto(text[]), retuerto.es_staff(), retuerto.exigir_rol(text[]),
  retuerto.puede(text, text) from public, anon;
grant execute on function retuerto.roles_validos(text[]), retuerto.ajuste(text, jsonb), retuerto.mi_staff_id(), retuerto.mis_roles(),
  retuerto.tiene_rol(text[]), retuerto.tiene_rol_estricto(text[]), retuerto.es_staff(), retuerto.exigir_rol(text[]),
  retuerto.puede(text, text) to authenticated, service_role;
