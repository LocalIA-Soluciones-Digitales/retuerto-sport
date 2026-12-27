-- Réplica MÍNIMA del núcleo de la plataforma LocalIA en Supabase, solo para
-- probar las migraciones del club en local (PGlite) sin tocar el proyecto real.
-- Mismo enfoque que Restaurante La Ofi: roles de Supabase, auth.uid()/auth.jwt()
-- simulados con variables de sesión y el registro de tenants public.clientes.

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('test.uid', true), '')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
  select jsonb_build_object('email', nullif(current_setting('test.email', true), ''))
$$;
grant usage on schema auth to anon, authenticated, service_role;

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre_negocio text not null,
  slug text not null unique,
  tipo_proyecto text not null default 'web' check (tipo_proyecto in ('web', 'ecommerce', 'saas')),
  estado text not null default 'activo' check (estado in ('activo', 'pausado', 'baja')),
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  site_key uuid not null unique default gen_random_uuid()
);

-- En producción la lista incluye las cuentas de LocalIA; aquí, solo la de pruebas.
create function public.is_developer() returns boolean
language sql stable set search_path to 'public' as $$
  select (auth.jwt() ->> 'email') = any (array['admin@developers.local']);
$$;

-- Igual que en Supabase: toda función nueva de public es ejecutable por anon y
-- authenticated salvo que se revoque explícitamente. Así los tests de seguridad
-- detectan cualquier REVOKE olvidado.
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
