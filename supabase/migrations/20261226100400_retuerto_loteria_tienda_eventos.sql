-- =============================================================================
-- SD Retuerto Sport — lotería, tienda (equipaciones) y eventos (campus, torneos…)
-- =============================================================================

-- Lotería -------------------------------------------------------------------------
create table retuerto.loteria_sorteos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  fecha_sorteo date not null,
  numero text not null check (numero ~ '^[0-9]{5}$'),
  -- decimo: se venden décimos · participacion: papeletas que juegan parte del décimo.
  formato text not null default 'participacion' check (formato in ('decimo', 'participacion')),
  precio_centimos integer not null check (precio_centimos > 0),
  juega_centimos integer not null check (juega_centimos > 0),
  unidades_total integer not null check (unidades_total > 0),
  venta_online boolean not null default false,
  max_por_compra smallint not null default 10 check (max_por_compra between 1 and 100),
  activo boolean not null default true,
  -- Tras el sorteo: premio por unidad (0 = sin premio).
  premio_centimos integer check (premio_centimos is null or premio_centimos >= 0),
  notas text,
  created_at timestamptz not null default now(),
  check (precio_centimos >= juega_centimos)
);

-- Talonarios entregados a jugadores/familias para que los vendan.
create table retuerto.loteria_asignaciones (
  id uuid primary key default gen_random_uuid(),
  sorteo_id uuid not null references retuerto.loteria_sorteos(id) on delete cascade,
  familia_id uuid references retuerto.familias(id) on delete set null,
  jugador_id uuid references retuerto.jugadores(id) on delete set null,
  responsable text not null,
  unidades integer not null check (unidades > 0),
  devueltas integer not null default 0 check (devueltas >= 0),
  cobrado_centimos integer not null default 0 check (cobrado_centimos >= 0),
  entregado date not null default current_date,
  liquidado boolean not null default false,
  notas text,
  created_at timestamptz not null default now(),
  check (devueltas <= unidades)
);
create index loteria_asignaciones_sorteo_idx on retuerto.loteria_asignaciones (sorteo_id);

create table retuerto.loteria_pedidos (
  id uuid primary key default gen_random_uuid(),
  sorteo_id uuid not null references retuerto.loteria_sorteos(id) on delete restrict,
  familia_id uuid references retuerto.familias(id) on delete set null,
  nombre text not null,
  email text,
  telefono text,
  unidades integer not null check (unidades > 0),
  -- Lo calcula la base de datos (unidades × precio), nunca el navegador.
  importe_centimos integer not null default 0,
  estado text not null default 'reservado' check (estado in ('reservado', 'pagado', 'entregado', 'cancelado')),
  canal text not null default 'club' check (canal in ('online', 'club')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index loteria_pedidos_sorteo_idx on retuerto.loteria_pedidos (sorteo_id, estado);
create index loteria_pedidos_familia_idx on retuerto.loteria_pedidos (familia_id);
create trigger loteria_pedidos_updated before update on retuerto.loteria_pedidos for each row execute function retuerto.set_updated_at();

-- Unidades comprometidas: talonarios (menos devueltas) + pedidos no cancelados.
create or replace function retuerto.loteria_comprometidas(p_sorteo uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(unidades - devueltas) from retuerto.loteria_asignaciones where sorteo_id = p_sorteo), 0)::int
       + coalesce((select sum(unidades) from retuerto.loteria_pedidos where sorteo_id = p_sorteo and estado <> 'cancelado'), 0)::int;
$$;

create or replace function retuerto.loteria_validar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_sorteo retuerto.loteria_sorteos;
begin
  select * into v_sorteo from retuerto.loteria_sorteos where id = new.sorteo_id for update;
  if tg_table_name = 'loteria_pedidos' then
    new.importe_centimos := new.unidades * v_sorteo.precio_centimos;
  end if;
  return new;
end;
$$;

create or replace function retuerto.loteria_stock()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_total integer := (select unidades_total from retuerto.loteria_sorteos where id = new.sorteo_id);
  v_usadas integer := retuerto.loteria_comprometidas(new.sorteo_id);
begin
  if v_usadas > v_total then
    raise exception 'No quedan suficientes: disponibles % de %', greatest(v_total - (v_usadas - case when tg_table_name = 'loteria_pedidos' then new.unidades else new.unidades - new.devueltas end), 0), v_total
      using errcode = '23514';
  end if;
  return null;
end;
$$;
create trigger loteria_pedidos_validar before insert or update on retuerto.loteria_pedidos for each row execute function retuerto.loteria_validar();
create trigger loteria_asignaciones_validar before insert or update on retuerto.loteria_asignaciones for each row execute function retuerto.loteria_validar();
create trigger loteria_pedidos_stock after insert or update on retuerto.loteria_pedidos for each row execute function retuerto.loteria_stock();
create trigger loteria_asignaciones_stock after insert or update on retuerto.loteria_asignaciones for each row execute function retuerto.loteria_stock();

-- Al cancelar un pedido, su cargo pendiente se anula.
create or replace function retuerto.pedido_cancelado_anula_cargo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'cancelado' and old.estado <> 'cancelado' then
    update retuerto.cargos set estado = 'anulado'
     where origen = case tg_table_name when 'loteria_pedidos' then 'loteria' when 'tienda_pedidos' then 'tienda' else 'evento' end
       and origen_id = new.id and estado = 'pendiente';
  end if;
  return null;
end;
$$;
create trigger loteria_pedidos_cancelado after update of estado on retuerto.loteria_pedidos for each row execute function retuerto.pedido_cancelado_anula_cargo();

-- Tienda --------------------------------------------------------------------------
create table retuerto.tienda_productos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text,
  precio_centimos integer not null check (precio_centimos > 0),
  tallas text[] not null default '{}',
  -- Admite nombre y dorsal estampados.
  personalizable boolean not null default false,
  -- null = sin control de stock (bajo pedido).
  stock integer check (stock is null or stock >= 0),
  activo boolean not null default true,
  orden smallint not null default 0,
  created_at timestamptz not null default now()
);

create table retuerto.tienda_pedidos (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references retuerto.familias(id) on delete restrict,
  jugador_id uuid references retuerto.jugadores(id) on delete set null,
  estado text not null default 'pendiente_pago' check (estado in ('pendiente_pago', 'pagado', 'preparado', 'entregado', 'cancelado')),
  total_centimos integer not null check (total_centimos > 0),
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tienda_pedidos_familia_idx on retuerto.tienda_pedidos (familia_id);
create trigger tienda_pedidos_updated before update on retuerto.tienda_pedidos for each row execute function retuerto.set_updated_at();
create trigger tienda_pedidos_cancelado after update of estado on retuerto.tienda_pedidos for each row execute function retuerto.pedido_cancelado_anula_cargo();

create table retuerto.tienda_lineas (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references retuerto.tienda_pedidos(id) on delete cascade,
  producto_id uuid references retuerto.tienda_productos(id) on delete set null,
  nombre text not null,
  talla text,
  personalizacion text check (personalizacion is null or length(personalizacion) <= 40),
  cantidad smallint not null check (cantidad between 1 and 20),
  precio_centimos integer not null check (precio_centimos > 0)
);
create index tienda_lineas_pedido_idx on retuerto.tienda_lineas (pedido_id);

-- Eventos ---------------------------------------------------------------------------
create table retuerto.eventos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descripcion text,
  tipo text not null default 'otro' check (tipo in ('campus', 'torneo', 'viaje', 'social', 'formacion', 'otro')),
  inicio timestamptz not null,
  fin timestamptz,
  lugar text,
  precio_centimos integer not null default 0 check (precio_centimos >= 0),
  plazas integer check (plazas is null or plazas > 0),
  inscripcion_abierta boolean not null default false,
  cierre_inscripcion date,
  -- Vacío = abierto a todos los equipos.
  equipo_ids uuid[] not null default '{}',
  publicado boolean not null default true,
  created_at timestamptz not null default now(),
  check (fin is null or fin >= inicio)
);

create table retuerto.inscripciones (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid not null references retuerto.eventos(id) on delete cascade,
  jugador_id uuid not null references retuerto.jugadores(id) on delete cascade,
  familia_id uuid references retuerto.familias(id) on delete set null,
  estado text not null default 'pendiente_pago' check (estado in ('pendiente_pago', 'confirmada', 'lista_espera', 'cancelada')),
  observaciones text check (observaciones is null or length(observaciones) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (evento_id, jugador_id)
);
create trigger inscripciones_updated before update on retuerto.inscripciones for each row execute function retuerto.set_updated_at();
create trigger inscripciones_cancelado after update of estado on retuerto.inscripciones for each row execute function retuerto.pedido_cancelado_anula_cargo();

insert into retuerto.recursos (tabla, leer, escribir, orden) values
  ('loteria_sorteos', '{presidencia,tesoreria,loteria}', '{loteria,tesoreria}', 'fecha_sorteo desc'),
  ('loteria_asignaciones', '{presidencia,tesoreria,loteria}', '{loteria,tesoreria}', 'entregado desc, responsable'),
  ('loteria_pedidos', '{presidencia,tesoreria,loteria}', '{loteria,tesoreria}', 'created_at desc'),
  ('tienda_productos', '{presidencia,tesoreria,tienda}', '{tienda}', 'orden, nombre'),
  ('tienda_pedidos', '{presidencia,tesoreria,tienda}', '{tienda}', 'created_at desc'),
  ('tienda_lineas', '{presidencia,tesoreria,tienda}', '{tienda}', 'id'),
  ('eventos', '{presidencia,tesoreria,secretaria,coordinacion,eventos,comunicacion}', '{eventos,coordinacion}', 'inicio desc'),
  ('inscripciones', '{presidencia,tesoreria,secretaria,coordinacion,eventos}', '{eventos,coordinacion}', 'created_at');

select retuerto.aplicar_politicas();

create trigger loteria_sorteos_auditoria after insert or update or delete on retuerto.loteria_sorteos for each row execute function retuerto.auditar();
create trigger loteria_asignaciones_auditoria after insert or update or delete on retuerto.loteria_asignaciones for each row execute function retuerto.auditar();
create trigger loteria_pedidos_auditoria after insert or update or delete on retuerto.loteria_pedidos for each row execute function retuerto.auditar();
