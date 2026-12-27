-- =============================================================================
-- SD Retuerto Sport — servicios para familias: socios y lotería por persona.
--   · socio_solicitudes: una familia pide el alta como socia desde «Mi club»;
--     secretaría o tesorería la acepta y la familia pasa a socia con número.
--   · Lotería: cada reserva indica para quién es (jugador o persona).
-- Se revierte con supabase/rollback/20261226100000_retuerto.down.sql (todo el schema).
-- =============================================================================

-- Solicitudes de alta como socio ---------------------------------------------------
create table retuerto.socio_solicitudes (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references retuerto.familias(id) on delete cascade,
  nombre text not null check (length(btrim(nombre)) > 0),
  email text,
  telefono text,
  mensaje text check (mensaje is null or length(mensaje) <= 500),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'rechazada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index socio_solicitudes_estado_idx on retuerto.socio_solicitudes (estado, created_at desc);
-- Una sola solicitud pendiente por familia.
create unique index socio_solicitudes_pendiente_uidx on retuerto.socio_solicitudes (familia_id) where estado = 'pendiente';
create trigger socio_solicitudes_updated before update on retuerto.socio_solicitudes for each row execute function retuerto.set_updated_at();

-- Al aceptar: la familia pasa a socia y, si no tenía número, recibe el siguiente libre.
create or replace function retuerto.socio_aceptar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'aceptada' and old.estado is distinct from 'aceptada' then
    perform pg_advisory_xact_lock(hashtext('retuerto.numero_socio'));
    update retuerto.familias f
       set socio = true,
           numero_socio = coalesce(f.numero_socio, (select coalesce(max(numero_socio), 0) + 1 from retuerto.familias))
     where f.id = new.familia_id;
  end if;
  return new;
end;
$$;
revoke all on function retuerto.socio_aceptar() from public, anon, authenticated;
create trigger socio_solicitudes_aceptar after update of estado on retuerto.socio_solicitudes
  for each row execute function retuerto.socio_aceptar();

insert into retuerto.recursos (tabla, leer, escribir, orden) values
  ('socio_solicitudes', '{presidencia,tesoreria,secretaria}', '{secretaria,tesoreria}', 'estado desc, created_at desc');
select retuerto.aplicar_politicas();

-- Portal: datos de socio de la familia ----------------------------------------------
create or replace function public.retuerto_portal_socio()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
begin
  return (select jsonb_build_object(
    'familia', f.nombre,
    'socio', f.socio,
    'numero_socio', f.numero_socio,
    'tutores', (select coalesce(jsonb_agg(t.nombre order by t.nombre), '[]') from retuerto.familia_tutores t where t.familia_id = f.id),
    'solicitud', (select jsonb_build_object('estado', s.estado, 'created_at', s.created_at)
                    from retuerto.socio_solicitudes s where s.familia_id = f.id order by s.created_at desc limit 1),
    'cuotas', (select coalesce(jsonb_agg(jsonb_build_object('concepto', c.concepto, 'importe_centimos', c.importe_centimos,
                 'estado', c.estado, 'vence', c.vence) order by c.created_at desc), '[]')
                 from retuerto.cargos c where c.familia_id = f.id and c.origen = 'cuota' and c.jugador_id is null and c.estado <> 'anulado'))
    from retuerto.familias f where f.id = v_familia);
end;
$$;

create or replace function public.retuerto_portal_solicitar_socio(p_mensaje text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
  v_tutor retuerto.familia_tutores;
  v_id uuid;
begin
  if (select socio from retuerto.familias where id = v_familia) then
    raise exception 'Tu familia ya es socia del club' using errcode = '22023';
  end if;
  if exists (select 1 from retuerto.socio_solicitudes where familia_id = v_familia and estado = 'pendiente') then
    raise exception 'Ya tienes una solicitud pendiente. El club te avisará.' using errcode = '22023';
  end if;
  select * into v_tutor from retuerto.familia_tutores where user_id = auth.uid();
  insert into retuerto.socio_solicitudes (familia_id, nombre, email, telefono, mensaje)
  values (v_familia, coalesce(v_tutor.nombre, 'Familia'), v_tutor.email, v_tutor.telefono, nullif(btrim(left(p_mensaje, 500)), ''))
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end;
$$;

-- Lotería: reserva para una persona concreta -----------------------------------------
drop function public.retuerto_portal_comprar_loteria(uuid, integer);
create or replace function public.retuerto_portal_comprar_loteria(p_sorteo_id uuid, p_unidades integer, p_para text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
  v_sorteo retuerto.loteria_sorteos;
  v_pedido retuerto.loteria_pedidos;
  v_tutor retuerto.familia_tutores;
  v_para text := nullif(btrim(left(p_para, 80)), '');
  v_cargo uuid;
begin
  select * into v_sorteo from retuerto.loteria_sorteos where id = p_sorteo_id and activo and venta_online and fecha_sorteo >= current_date;
  if v_sorteo.id is null then raise exception 'Este sorteo no está a la venta' using errcode = 'P0002'; end if;
  if p_unidades is null or p_unidades < 1 or p_unidades > v_sorteo.max_por_compra then
    raise exception 'Puedes reservar entre 1 y % por pedido', v_sorteo.max_por_compra using errcode = '22023';
  end if;
  select * into v_tutor from retuerto.familia_tutores where user_id = auth.uid();
  insert into retuerto.loteria_pedidos (sorteo_id, familia_id, nombre, email, telefono, unidades, canal)
  values (v_sorteo.id, v_familia, coalesce(v_para, v_tutor.nombre, 'Familia'), v_tutor.email, v_tutor.telefono, p_unidades, 'online')
  returning * into v_pedido;
  insert into retuerto.cargos (familia_id, concepto, origen, origen_id, importe_centimos, vence)
  values (v_familia, format('Lotería %s · %s × nº %s · %s', v_sorteo.nombre, p_unidades, v_sorteo.numero, v_pedido.nombre),
          'loteria', v_pedido.id, v_pedido.importe_centimos, current_date + 7)
  returning id into v_cargo;
  return jsonb_build_object('pedido_id', v_pedido.id, 'cargo_id', v_cargo, 'importe_centimos', v_pedido.importe_centimos, 'para', v_pedido.nombre);
end;
$$;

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
                  'para', p.nombre, 'unidades', p.unidades, 'importe_centimos', p.importe_centimos, 'estado', p.estado, 'created_at', p.created_at,
                  'premio_centimos', case when s.premio_centimos is not null then s.premio_centimos * p.unidades end,
                  'cargo_id', (select c.id from retuerto.cargos c where c.origen = 'loteria' and c.origen_id = p.id and c.estado = 'pendiente' limit 1))
                  order by p.created_at desc), '[]')
                  from retuerto.loteria_pedidos p join retuerto.loteria_sorteos s on s.id = p.sorteo_id where p.familia_id = v_familia),
    'personas', (select coalesce(jsonb_agg(x.nombre order by x.orden, x.nombre), '[]') from (
                  select distinct on (nombre) nombre, orden from (
                    select btrim(j.nombre || ' ' || coalesce(j.apellidos, '')) as nombre, 1 as orden from retuerto.jugadores j where j.familia_id = v_familia and j.activo
                    union all
                    select t.nombre, 2 from retuerto.familia_tutores t where t.familia_id = v_familia) y
                  order by nombre, orden) x));
end;
$$;

-- Permisos de las RPC nuevas (mismo criterio que 20261226100500) -------------------------
do $$
declare
  f record;
begin
  for f in select p.oid::regprocedure as firma from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('retuerto_portal_socio', 'retuerto_portal_solicitar_socio',
                                                         'retuerto_portal_comprar_loteria', 'retuerto_portal_loteria') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
    execute format('grant execute on function %s to authenticated, service_role', f.firma);
  end loop;
end;
$$;
