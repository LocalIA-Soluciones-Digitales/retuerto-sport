-- =============================================================================
-- SD Retuerto Sport — familias, jugadores, equipos, instalaciones, asistencia,
-- comunicación, patrocinio, voluntariado y material.
-- =============================================================================

-- Familias y tutores -------------------------------------------------------------
-- Una familia agrupa a uno o varios jugadores y a sus tutores (padre, madre…).
-- Cada tutor entra al portal con su email; se vincula solo al primer acceso.
create table retuerto.familias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(btrim(nombre)) > 0),
  telefono text,
  direccion text,
  socio boolean not null default false,
  numero_socio integer unique,
  notas text,
  activa boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger familias_updated before update on retuerto.familias for each row execute function retuerto.set_updated_at();

create table retuerto.familia_tutores (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references retuerto.familias(id) on delete cascade,
  nombre text not null check (length(btrim(nombre)) > 0),
  email text not null unique check (email = lower(btrim(email)) and email like '%_@_%'),
  telefono text,
  user_id uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index familia_tutores_familia_idx on retuerto.familia_tutores (familia_id);
create trigger familia_tutores_updated before update on retuerto.familia_tutores for each row execute function retuerto.set_updated_at();

-- Domiciliación SEPA: separada para que solo tesorería vea el IBAN.
create table retuerto.mandatos_sepa (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null unique references retuerto.familias(id) on delete cascade,
  titular text not null,
  iban text not null check (replace(iban, ' ', '') ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$'),
  referencia text not null unique,
  firmado date not null default current_date,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger mandatos_sepa_updated before update on retuerto.mandatos_sepa for each row execute function retuerto.set_updated_at();

create or replace function retuerto.mi_familia_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select familia_id from retuerto.familia_tutores where user_id = auth.uid();
$$;

-- Primer acceso: enlaza la cuenta (email verificado por Supabase Auth) con su
-- ficha de staff y/o de tutor, si el club la dio de alta con ese email.
create or replace function retuerto.vincular_usuario()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(auth.jwt() ->> 'email'));
begin
  if auth.uid() is null or v_email is null or v_email = '' then return; end if;
  update retuerto.staff set user_id = auth.uid() where email = v_email and user_id is null
    and not exists (select 1 from retuerto.staff where user_id = auth.uid());
  update retuerto.familia_tutores set user_id = auth.uid() where email = v_email and user_id is null
    and not exists (select 1 from retuerto.familia_tutores where user_id = auth.uid());
end;
$$;

-- Equipos ----------------------------------------------------------------------
-- slug = el de la web pública (datos de la federación), para enlazar ambas partes.
create table retuerto.equipos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre text not null,
  categoria text not null,
  temporada text not null check (temporada ~ '^[0-9]{4}-[0-9]{4}$'),
  activo boolean not null default true,
  orden smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger equipos_updated before update on retuerto.equipos for each row execute function retuerto.set_updated_at();

create table retuerto.equipo_staff (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references retuerto.equipos(id) on delete cascade,
  staff_id uuid not null references retuerto.staff(id) on delete cascade,
  funcion text not null default 'entrenador' check (funcion in ('entrenador', 'segundo', 'delegado', 'preparador')),
  created_at timestamptz not null default now(),
  unique (equipo_id, staff_id)
);
create index equipo_staff_staff_idx on retuerto.equipo_staff (staff_id);

create or replace function retuerto.mis_equipos()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select es.equipo_id from retuerto.equipo_staff es where es.staff_id = retuerto.mi_staff_id();
$$;

-- Jugadores ----------------------------------------------------------------------
create table retuerto.jugadores (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid references retuerto.familias(id) on delete set null,
  equipo_id uuid references retuerto.equipos(id) on delete set null,
  nombre text not null check (length(btrim(nombre)) > 0),
  apellidos text not null default '',
  fecha_nacimiento date,
  dorsal smallint check (dorsal between 0 and 99),
  -- Lo mantiene la fisio con las lesiones (trigger); el entrenador solo ve esto.
  estado_medico text not null default 'apto' check (estado_medico in ('apto', 'recuperacion', 'lesionado')),
  autoriza_imagen boolean not null default false,
  activo boolean not null default true,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index jugadores_familia_idx on retuerto.jugadores (familia_id);
create index jugadores_equipo_idx on retuerto.jugadores (equipo_id);
create trigger jugadores_updated before update on retuerto.jugadores for each row execute function retuerto.set_updated_at();

-- Documentación del jugador con caducidad (licencia, reconocimiento médico…).
create table retuerto.documentos (
  id uuid primary key default gen_random_uuid(),
  jugador_id uuid not null references retuerto.jugadores(id) on delete cascade,
  tipo text not null check (tipo in ('licencia', 'reconocimiento_medico', 'autorizacion_imagen', 'rgpd', 'dni', 'seguro', 'otro')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'entregado', 'validado', 'rechazado')),
  caduca date,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (jugador_id, tipo)
);
create trigger documentos_updated before update on retuerto.documentos for each row execute function retuerto.set_updated_at();

-- Instalaciones -----------------------------------------------------------------
create table retuerto.espacios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  tipo text not null default 'campo' check (tipo in ('campo', 'vestuario', 'sala', 'gimnasio', 'otro')),
  -- Un campo se puede reservar entero o por mitades.
  divisible boolean not null default false,
  activo boolean not null default true,
  orden smallint not null default 0,
  created_at timestamptz not null default now()
);

create table retuerto.espacio_reservas (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references retuerto.espacios(id) on delete cascade,
  equipo_id uuid references retuerto.equipos(id) on delete set null,
  titulo text not null,
  fraccion text not null default 'completo' check (fraccion in ('completo', 'mitad_1', 'mitad_2')),
  inicio timestamptz not null,
  fin timestamptz not null,
  notas text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (fin > inicio)
);
create index espacio_reservas_idx on retuerto.espacio_reservas (espacio_id, inicio);

-- Sin solapes: el campo entero choca con todo; una mitad, con el entero y consigo misma.
create or replace function retuerto.espacio_sin_solape()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_choque text;
begin
  perform pg_advisory_xact_lock(hashtext('espacio:' || new.espacio_id::text));
  select r.titulo into v_choque from retuerto.espacio_reservas r
   where r.espacio_id = new.espacio_id and r.id <> new.id
     and r.inicio < new.fin and r.fin > new.inicio
     and (new.fraccion = 'completo' or r.fraccion = 'completo' or r.fraccion = new.fraccion)
   limit 1;
  if v_choque is not null then
    raise exception 'El espacio ya está reservado en ese horario (%)', v_choque using errcode = '23P01';
  end if;
  return new;
end;
$$;
create trigger espacio_reservas_solape before insert or update on retuerto.espacio_reservas for each row execute function retuerto.espacio_sin_solape();

-- Entrenamientos y asistencia ------------------------------------------------------
create table retuerto.entrenamientos (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references retuerto.equipos(id) on delete cascade,
  inicio timestamptz not null,
  minutos smallint not null default 90 check (minutos between 15 and 300),
  espacio_id uuid references retuerto.espacios(id) on delete set null,
  notas text,
  created_at timestamptz not null default now()
);
create index entrenamientos_equipo_idx on retuerto.entrenamientos (equipo_id, inicio desc);

create table retuerto.asistencia (
  id uuid primary key default gen_random_uuid(),
  entrenamiento_id uuid not null references retuerto.entrenamientos(id) on delete cascade,
  jugador_id uuid not null references retuerto.jugadores(id) on delete cascade,
  estado text not null check (estado in ('presente', 'falta', 'justificada', 'lesion', 'tarde')),
  nota text,
  unique (entrenamiento_id, jugador_id)
);
create index asistencia_jugador_idx on retuerto.asistencia (jugador_id);

-- Comunicación ------------------------------------------------------------------
create table retuerto.avisos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (length(btrim(titulo)) > 0),
  cuerpo text not null default '',
  -- familias: todas · equipo: familias de ese equipo · staff: solo el panel.
  destino text not null default 'familias' check (destino in ('familias', 'equipo', 'staff')),
  equipo_id uuid references retuerto.equipos(id) on delete cascade,
  fijado boolean not null default false,
  publicado boolean not null default true,
  caduca date,
  autor_id uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check ((destino = 'equipo') = (equipo_id is not null))
);

-- Notificaciones personales a una familia (cita movida, pago recibido…).
create table retuerto.notificaciones (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references retuerto.familias(id) on delete cascade,
  titulo text not null,
  cuerpo text not null default '',
  enlace text check (enlace is null or enlace ~ '^/mi-club(/|$)'),
  leida boolean not null default false,
  created_at timestamptz not null default now()
);
create index notificaciones_familia_idx on retuerto.notificaciones (familia_id, created_at desc);

create or replace function retuerto.notificar(p_familia uuid, p_titulo text, p_cuerpo text, p_enlace text default null)
returns void language sql security definer set search_path = '' as $$
  insert into retuerto.notificaciones (familia_id, titulo, cuerpo, enlace)
  select p_familia, p_titulo, p_cuerpo, p_enlace where p_familia is not null;
$$;
revoke all on function retuerto.notificar(uuid, text, text, text) from public, anon, authenticated;

-- Patrocinio ---------------------------------------------------------------------
create table retuerto.patrocinadores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  contacto text,
  email text,
  telefono text,
  importe_centimos integer not null default 0 check (importe_centimos >= 0),
  inicio date,
  fin date,
  contraprestaciones text,
  estado text not null default 'negociando' check (estado in ('negociando', 'activo', 'vencido', 'baja')),
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger patrocinadores_updated before update on retuerto.patrocinadores for each row execute function retuerto.set_updated_at();

-- Voluntariado -------------------------------------------------------------------
create table retuerto.voluntarios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  email text,
  telefono text,
  familia_id uuid references retuerto.familias(id) on delete set null,
  puestos text[] not null default '{}',
  certificado_caduca date,
  activo boolean not null default true,
  notas text,
  created_at timestamptz not null default now()
);

create table retuerto.turnos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  puesto text not null default 'otro' check (puesto in ('cantina', 'mesa', 'taquilla', 'arbitro', 'montaje', 'otro')),
  inicio timestamptz not null,
  fin timestamptz not null,
  voluntario_id uuid references retuerto.voluntarios(id) on delete set null,
  notas text,
  created_at timestamptz not null default now(),
  check (fin > inicio)
);

-- Material -----------------------------------------------------------------------
create table retuerto.material (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  categoria text not null default 'entrenamiento' check (categoria in ('entrenamiento', 'partido', 'botiquin', 'equipacion', 'instalacion', 'otro')),
  cantidad integer not null default 0 check (cantidad >= 0),
  minimo integer not null default 0 check (minimo >= 0),
  ubicacion text,
  estado text not null default 'bueno' check (estado in ('bueno', 'regular', 'reponer')),
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger material_updated before update on retuerto.material for each row execute function retuerto.set_updated_at();

create table retuerto.material_prestamos (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references retuerto.material(id) on delete cascade,
  cantidad integer not null default 1 check (cantidad > 0),
  equipo_id uuid references retuerto.equipos(id) on delete set null,
  responsable text not null,
  salida date not null default current_date,
  devolucion_prevista date,
  devuelto date,
  notas text,
  created_at timestamptz not null default now()
);

-- Permisos -----------------------------------------------------------------------
insert into retuerto.recursos (tabla, leer, escribir, orden) values
  ('familias', '{presidencia,tesoreria,secretaria,loteria,tienda,eventos}', '{secretaria,tesoreria}', 'nombre'),
  ('familia_tutores', '{presidencia,tesoreria,secretaria}', '{secretaria}', 'nombre'),
  ('mandatos_sepa', '{tesoreria}', '{tesoreria}', 'created_at desc'),
  ('equipos', '{presidencia,tesoreria,secretaria,coordinacion,entrenador,fisio,loteria,tienda,eventos,comunicacion}', '{coordinacion,secretaria}', 'orden, nombre'),
  ('equipo_staff', '{presidencia,secretaria,coordinacion,entrenador}', '{coordinacion}', 'created_at'),
  ('jugadores', '{presidencia,tesoreria,secretaria,coordinacion,fisio,loteria,tienda,eventos}', '{secretaria,coordinacion}', 'apellidos, nombre'),
  ('documentos', '{presidencia,secretaria,coordinacion}', '{secretaria}', 'caduca nulls last'),
  ('espacios', '{presidencia,secretaria,coordinacion,entrenador,eventos}', '{coordinacion}', 'orden, nombre'),
  ('espacio_reservas', '{presidencia,secretaria,coordinacion,entrenador,eventos}', '{coordinacion}', 'inicio'),
  ('entrenamientos', '{coordinacion,entrenador}', '{coordinacion,entrenador}', 'inicio desc'),
  ('asistencia', '{coordinacion,entrenador}', '{coordinacion,entrenador}', 'id'),
  ('avisos', '{presidencia,tesoreria,secretaria,coordinacion,entrenador,fisio,loteria,tienda,eventos,comunicacion}', '{comunicacion,secretaria,coordinacion,entrenador}', 'fijado desc, created_at desc'),
  ('notificaciones', '{secretaria}', '{}', 'created_at desc'),
  ('patrocinadores', '{presidencia,tesoreria}', '{presidencia,tesoreria}', 'nombre'),
  ('voluntarios', '{presidencia,secretaria,coordinacion,eventos}', '{secretaria,eventos}', 'nombre'),
  ('turnos', '{presidencia,secretaria,coordinacion,eventos}', '{secretaria,eventos}', 'inicio'),
  ('material', '{coordinacion,entrenador,fisio}', '{coordinacion}', 'categoria, nombre'),
  ('material_prestamos', '{coordinacion,entrenador}', '{coordinacion}', 'salida desc');

select retuerto.aplicar_politicas();

-- El entrenador ve los jugadores de SUS equipos.
update retuerto.recursos set leer_filtrado = '{entrenador}' where tabla = 'jugadores';
create policy entrenador_leer on retuerto.jugadores for select to authenticated
  using (retuerto.tiene_rol_estricto('{entrenador}') and equipo_id in (select retuerto.mis_equipos()));

-- Los avisos de un entrenador solo pueden ir a sus equipos (o al staff).
create or replace function retuerto.aviso_de_entrenador()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not retuerto.tiene_rol_estricto('{entrenador}') or retuerto.tiene_rol('{comunicacion,secretaria,coordinacion}') then return new; end if;
  if new.destino = 'familias' or (new.destino = 'equipo' and new.equipo_id not in (select retuerto.mis_equipos())) then
    raise exception 'Solo puedes enviar avisos a tus equipos' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger avisos_entrenador before insert or update on retuerto.avisos for each row execute function retuerto.aviso_de_entrenador();

create trigger familias_auditoria after insert or update or delete on retuerto.familias for each row execute function retuerto.auditar();
create trigger mandatos_auditoria after insert or update or delete on retuerto.mandatos_sepa for each row execute function retuerto.auditar();
create trigger jugadores_auditoria after insert or update or delete on retuerto.jugadores for each row execute function retuerto.auditar();
create trigger patrocinadores_auditoria after insert or update or delete on retuerto.patrocinadores for each row execute function retuerto.auditar();

revoke all on function retuerto.mi_familia_id(), retuerto.vincular_usuario(), retuerto.mis_equipos() from public, anon;
grant execute on function retuerto.mi_familia_id(), retuerto.vincular_usuario(), retuerto.mis_equipos() to authenticated, service_role;
