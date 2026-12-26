-- =============================================================================
-- SD Retuerto Sport — contabilidad, cuotas y cobros
-- -----------------------------------------------------------------------------
-- Todo lo que una familia debe al club es un CARGO (cuota, lotería, tienda,
-- evento, fisio). Al marcarlo pagado (webhook de Stripe o tesorería a mano) se
-- crea solo el ingreso en contabilidad y se confirma lo que se pagó. Si se
-- deshace el cobro, el apunte automático desaparece.
-- =============================================================================

create table retuerto.cuentas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  tipo text not null default 'banco' check (tipo in ('caja', 'banco', 'pasarela', 'otro')),
  saldo_inicial_centimos bigint not null default 0,
  activa boolean not null default true,
  orden smallint not null default 0,
  created_at timestamptz not null default now()
);

create table retuerto.categorias_contables (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  tipo text not null check (tipo in ('ingreso', 'gasto')),
  -- Para los apuntes automáticos: cuotas, loteria, tienda, eventos, fisio, otros.
  clave text unique check (clave ~ '^[a-z_]+$'),
  activa boolean not null default true,
  orden smallint not null default 0,
  created_at timestamptz not null default now(),
  unique (nombre, tipo)
);

create table retuerto.presupuestos (
  id uuid primary key default gen_random_uuid(),
  temporada text not null check (temporada ~ '^[0-9]{4}-[0-9]{4}$'),
  categoria_id uuid not null references retuerto.categorias_contables(id) on delete cascade,
  importe_centimos bigint not null check (importe_centimos >= 0),
  notas text,
  created_at timestamptz not null default now(),
  unique (temporada, categoria_id)
);

create table retuerto.cuotas_conceptos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  temporada text not null check (temporada ~ '^[0-9]{4}-[0-9]{4}$'),
  importe_centimos integer not null check (importe_centimos > 0),
  -- jugador: un cargo por jugador activo · familia: uno por familia (socios).
  aplica text not null default 'jugador' check (aplica in ('jugador', 'familia_socia')),
  -- Vacío = todos los equipos.
  equipo_ids uuid[] not null default '{}',
  vence date,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table retuerto.cargos (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references retuerto.familias(id) on delete restrict,
  jugador_id uuid references retuerto.jugadores(id) on delete set null,
  concepto text not null,
  origen text not null default 'otro' check (origen in ('cuota', 'loteria', 'tienda', 'evento', 'fisio', 'otro')),
  origen_id uuid,
  importe_centimos integer not null check (importe_centimos > 0),
  vence date,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'pagado', 'anulado')),
  metodo text check (metodo in ('online', 'efectivo', 'transferencia', 'remesa', 'bizum', 'tarjeta')),
  pagado_at timestamptz,
  stripe_session text,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((estado = 'pagado') = (pagado_at is not null and metodo is not null))
);
create index cargos_familia_idx on retuerto.cargos (familia_id, estado);
create index cargos_origen_idx on retuerto.cargos (origen, origen_id);
-- Emitir dos veces la misma cuota no duplica cargos.
create unique index cargos_cuota_unica on retuerto.cargos (origen_id, familia_id, coalesce(jugador_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where origen = 'cuota';
create trigger cargos_updated before update on retuerto.cargos for each row execute function retuerto.set_updated_at();

create table retuerto.movimientos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default current_date,
  tipo text not null check (tipo in ('ingreso', 'gasto')),
  categoria_id uuid references retuerto.categorias_contables(id) on delete set null,
  cuenta_id uuid references retuerto.cuentas(id) on delete set null,
  importe_centimos bigint not null check (importe_centimos > 0),
  concepto text not null check (length(btrim(concepto)) > 0),
  tercero text,
  documento text,
  -- Apunte automático de un cobro (no se edita a mano: se deshace con el cargo).
  cargo_id uuid unique references retuerto.cargos(id) on delete cascade,
  conciliado boolean not null default false,
  notas text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index movimientos_fecha_idx on retuerto.movimientos (fecha desc);
create trigger movimientos_updated before update on retuerto.movimientos for each row execute function retuerto.set_updated_at();

-- Temporada deportiva: del 1 de julio al 30 de junio.
create or replace function retuerto.temporada_de(p date)
returns text language sql immutable set search_path = '' as $$
  select case when extract(month from p) >= 7
              then extract(year from p)::int || '-' || (extract(year from p)::int + 1)
              else (extract(year from p)::int - 1) || '-' || extract(year from p)::int end;
$$;

create or replace function retuerto.temporada_rango(p text, out desde date, out hasta date)
language sql immutable set search_path = '' as $$
  select make_date(split_part(p, '-', 1)::int, 7, 1), make_date(split_part(p, '-', 2)::int, 6, 30);
$$;

-- Al cobrar un cargo: ingreso en contabilidad + confirmar lo pagado. Y al revés.
create or replace function retuerto.cargo_cobrado()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_categoria uuid;
  v_cuenta uuid;
  v_familia text;
begin
  if new.estado = 'pagado' and (tg_op = 'INSERT' or old.estado <> 'pagado') then
    v_categoria := (select id from retuerto.categorias_contables
                     where clave = case new.origen when 'cuota' then 'cuotas' when 'evento' then 'eventos' when 'otro' then 'otros' else new.origen end);
    v_cuenta := (select id from retuerto.cuentas where activa
                  and tipo = case new.metodo when 'efectivo' then 'caja' when 'online' then 'pasarela' else 'banco' end
                  order by orden limit 1);
    v_cuenta := coalesce(v_cuenta, (select id from retuerto.cuentas where activa and tipo = 'banco' order by orden limit 1));
    v_familia := (select nombre from retuerto.familias where id = new.familia_id);
    insert into retuerto.movimientos (fecha, tipo, categoria_id, cuenta_id, importe_centimos, concepto, tercero, cargo_id, created_by)
    values ((new.pagado_at at time zone 'Europe/Madrid')::date, 'ingreso', v_categoria, v_cuenta, new.importe_centimos,
            new.concepto, v_familia, new.id, auth.uid())
    on conflict (cargo_id) do nothing;

    if new.origen = 'loteria' then
      update retuerto.loteria_pedidos set estado = 'pagado' where id = new.origen_id and estado = 'reservado';
    elsif new.origen = 'tienda' then
      update retuerto.tienda_pedidos set estado = 'pagado' where id = new.origen_id and estado = 'pendiente_pago';
    elsif new.origen = 'evento' then
      update retuerto.inscripciones set estado = 'confirmada' where id = new.origen_id and estado = 'pendiente_pago';
    end if;
    perform retuerto.notificar(new.familia_id, 'Pago recibido',
      format('Hemos recibido %s € por «%s». ¡Gracias!', to_char(new.importe_centimos / 100.0, 'FM999G990D00'), new.concepto), '/mi-club/pagos');
  elsif tg_op = 'UPDATE' and old.estado = 'pagado' and new.estado <> 'pagado' then
    delete from retuerto.movimientos where cargo_id = new.id;
  end if;
  return null;
end;
$$;
create trigger cargos_cobrado after insert or update of estado on retuerto.cargos for each row execute function retuerto.cargo_cobrado();

-- Los apuntes automáticos no se tocan a mano (se corrigen desde el cargo).
create or replace function retuerto.movimiento_automatico_protegido()
returns trigger language plpgsql set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 then return coalesce(new, old); end if;
  if (tg_op = 'INSERT' and new.cargo_id is not null)
     or (tg_op <> 'INSERT' and old.cargo_id is not null and (tg_op = 'DELETE' or new.importe_centimos <> old.importe_centimos
         or new.tipo <> old.tipo or new.cargo_id is distinct from old.cargo_id)) then
    raise exception 'Este apunte viene de un cobro: corrígelo desde Cobros' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger movimientos_protegidos before insert or update or delete on retuerto.movimientos for each row execute function retuerto.movimiento_automatico_protegido();

insert into retuerto.recursos (tabla, leer, escribir, orden) values
  ('cuentas', '{presidencia,tesoreria}', '{tesoreria}', 'orden, nombre'),
  ('categorias_contables', '{presidencia,tesoreria}', '{tesoreria}', 'tipo, orden, nombre'),
  ('presupuestos', '{presidencia,tesoreria}', '{presidencia,tesoreria}', 'temporada desc'),
  ('cuotas_conceptos', '{presidencia,tesoreria,secretaria}', '{tesoreria}', 'temporada desc, nombre'),
  ('cargos', '{presidencia,tesoreria}', '{tesoreria}', 'created_at desc'),
  ('movimientos', '{presidencia,tesoreria}', '{tesoreria}', 'fecha desc, created_at desc');

select retuerto.aplicar_politicas();

create trigger cuentas_auditoria after insert or update or delete on retuerto.cuentas for each row execute function retuerto.auditar();
create trigger presupuestos_auditoria after insert or update or delete on retuerto.presupuestos for each row execute function retuerto.auditar();
create trigger cargos_auditoria after insert or update or delete on retuerto.cargos for each row execute function retuerto.auditar();
create trigger movimientos_auditoria after insert or update or delete on retuerto.movimientos for each row execute function retuerto.auditar();

revoke all on function retuerto.temporada_de(date), retuerto.temporada_rango(text) from public, anon;
grant execute on function retuerto.temporada_de(date), retuerto.temporada_rango(text) to authenticated, service_role;
