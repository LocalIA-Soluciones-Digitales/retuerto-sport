-- =============================================================================
-- SD Retuerto Sport — fisioterapia
-- -----------------------------------------------------------------------------
-- Agenda: tipos de cita, disponibilidad semanal de cada fisio, bloqueos
-- (vacaciones, o huecos reservados para un equipo) y citas sin solapes.
-- Datos de salud (lesiones y notas clínicas): tablas «sensibles», solo fisio;
-- ni admin ni presidencia las ven. El entrenador solo ve jugadores.estado_medico.
-- =============================================================================

create table retuerto.fisio_tipos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  minutos smallint not null check (minutos between 10 and 240),
  color text not null default '#7a1f3d' check (color ~ '^#[0-9a-fA-F]{6}$'),
  precio_centimos integer check (precio_centimos is null or precio_centimos >= 0),
  reservable_online boolean not null default true,
  activo boolean not null default true,
  orden smallint not null default 0,
  created_at timestamptz not null default now()
);

-- Disponibilidad semanal (dia_semana ISO: 1 = lunes … 7 = domingo).
create table retuerto.fisio_horario (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references retuerto.staff(id) on delete cascade,
  dia_semana smallint not null check (dia_semana between 1 and 7),
  desde time not null,
  hasta time not null,
  created_at timestamptz not null default now(),
  check (hasta > desde)
);
create index fisio_horario_staff_idx on retuerto.fisio_horario (staff_id, dia_semana);

-- Bloqueos: sin equipo = no se puede reservar (vacaciones, partido…);
-- con equipo = hueco reservado solo para jugadores de ese equipo.
create table retuerto.fisio_bloqueos (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references retuerto.staff(id) on delete cascade,
  inicio timestamptz not null,
  fin timestamptz not null,
  motivo text,
  equipo_id uuid references retuerto.equipos(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (fin > inicio)
);
create index fisio_bloqueos_idx on retuerto.fisio_bloqueos (staff_id, inicio);

create table retuerto.fisio_citas (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references retuerto.staff(id) on delete restrict,
  jugador_id uuid references retuerto.jugadores(id) on delete set null,
  familia_id uuid references retuerto.familias(id) on delete set null,
  tipo_id uuid references retuerto.fisio_tipos(id) on delete set null,
  -- Para citas creadas a mano sin jugador (p. ej. «Revisión primer equipo»).
  titulo text,
  inicio timestamptz not null,
  fin timestamptz not null,
  estado text not null default 'confirmada' check (estado in ('pendiente', 'confirmada', 'realizada', 'cancelada', 'no_presentado')),
  motivo text,
  origen text not null default 'panel' check (origen in ('portal', 'panel')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (fin > inicio),
  check (jugador_id is not null or titulo is not null)
);
create index fisio_citas_agenda_idx on retuerto.fisio_citas (staff_id, inicio);
create index fisio_citas_jugador_idx on retuerto.fisio_citas (jugador_id);
create index fisio_citas_familia_idx on retuerto.fisio_citas (familia_id);
create trigger fisio_citas_updated before update on retuerto.fisio_citas for each row execute function retuerto.set_updated_at();

-- Sin solapes entre citas activas del mismo fisio; la familia sale del jugador.
create or replace function retuerto.fisio_cita_validar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_choque timestamptz;
begin
  if new.jugador_id is not null and (tg_op = 'INSERT' or new.jugador_id is distinct from old.jugador_id) then
    new.familia_id := (select familia_id from retuerto.jugadores where id = new.jugador_id);
  end if;
  if new.estado in ('cancelada', 'no_presentado') then return new; end if;
  perform pg_advisory_xact_lock(hashtext('fisio:' || new.staff_id::text));
  select c.inicio into v_choque from retuerto.fisio_citas c
   where c.staff_id = new.staff_id and c.id <> new.id
     and c.estado not in ('cancelada', 'no_presentado')
     and c.inicio < new.fin and c.fin > new.inicio
   limit 1;
  if v_choque is not null then
    raise exception 'Ese hueco ya está ocupado por otra cita (%)',
      to_char(v_choque at time zone 'Europe/Madrid', 'HH24:MI') using errcode = '23P01';
  end if;
  return new;
end;
$$;
create trigger fisio_citas_validar before insert or update on retuerto.fisio_citas for each row execute function retuerto.fisio_cita_validar();

-- Avisa a la familia cuando el club mueve o cancela su cita.
create or replace function retuerto.fisio_cita_avisar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_quien text := (select nombre from retuerto.jugadores where id = new.jugador_id);
  v_cuando text := to_char(new.inicio at time zone 'Europe/Madrid', 'DD/MM "a las" HH24:MI');
begin
  -- Si el cambio lo hace la propia familia (portal), no se le avisa a sí misma.
  if new.familia_id is null or new.familia_id = retuerto.mi_familia_id() then return null; end if;
  if new.estado = 'cancelada' and old.estado <> 'cancelada' then
    perform retuerto.notificar(new.familia_id, 'Cita de fisioterapia cancelada',
      format('El club ha cancelado la cita de %s del %s. Puedes pedir otra cuando quieras.', coalesce(v_quien, 'tu jugador'), v_cuando), '/mi-club/fisio');
  elsif new.inicio <> old.inicio and new.estado not in ('cancelada', 'no_presentado') then
    perform retuerto.notificar(new.familia_id, 'Cita de fisioterapia cambiada',
      format('La cita de %s es ahora el %s.', coalesce(v_quien, 'tu jugador'), v_cuando), '/mi-club/fisio');
  elsif new.estado = 'confirmada' and old.estado = 'pendiente' then
    perform retuerto.notificar(new.familia_id, 'Cita de fisioterapia confirmada',
      format('Cita de %s confirmada para el %s.', coalesce(v_quien, 'tu jugador'), v_cuando), '/mi-club/fisio');
  end if;
  return null;
end;
$$;
create trigger fisio_citas_avisar after update on retuerto.fisio_citas for each row execute function retuerto.fisio_cita_avisar();

-- Lesiones y notas clínicas (SENSIBLES) ----------------------------------------------
create table retuerto.lesiones (
  id uuid primary key default gen_random_uuid(),
  jugador_id uuid not null references retuerto.jugadores(id) on delete cascade,
  descripcion text not null,
  zona text,
  inicio date not null default current_date,
  alta_prevista date,
  alta date,
  estado text not null default 'activa' check (estado in ('activa', 'recuperacion', 'alta')),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lesiones_jugador_idx on retuerto.lesiones (jugador_id);
create trigger lesiones_updated before update on retuerto.lesiones for each row execute function retuerto.set_updated_at();

create table retuerto.fisio_notas (
  id uuid primary key default gen_random_uuid(),
  jugador_id uuid not null references retuerto.jugadores(id) on delete cascade,
  cita_id uuid references retuerto.fisio_citas(id) on delete set null,
  lesion_id uuid references retuerto.lesiones(id) on delete set null,
  texto text not null check (length(btrim(texto)) > 0),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index fisio_notas_jugador_idx on retuerto.fisio_notas (jugador_id, created_at desc);

-- Estado médico visible para el cuerpo técnico, derivado de las lesiones abiertas.
create or replace function retuerto.lesion_estado_medico()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_jugador uuid := coalesce(new.jugador_id, old.jugador_id);
begin
  update retuerto.jugadores set estado_medico = (
    select case when count(*) = 0 then 'apto' when bool_or(l.estado = 'activa') then 'lesionado' else 'recuperacion' end
      from retuerto.lesiones l where l.jugador_id = v_jugador and l.estado <> 'alta')
   where id = v_jugador;
  return null;
end;
$$;
create trigger lesiones_estado after insert or update or delete on retuerto.lesiones for each row execute function retuerto.lesion_estado_medico();

insert into retuerto.recursos (tabla, leer, escribir, sensible, orden) values
  ('fisio_tipos', '{fisio}', '{fisio}', false, 'orden, nombre'),
  ('fisio_horario', '{fisio}', '{fisio}', false, 'dia_semana, desde'),
  ('fisio_bloqueos', '{fisio}', '{fisio}', false, 'inicio'),
  -- El motivo que escribe la familia puede ser de salud: solo fisio.
  ('fisio_citas', '{fisio}', '{fisio}', true, 'inicio'),
  ('lesiones', '{fisio}', '{fisio}', true, 'inicio desc'),
  ('fisio_notas', '{fisio}', '{fisio}', true, 'created_at desc');

select retuerto.aplicar_politicas();

create trigger fisio_citas_auditoria after insert or update or delete on retuerto.fisio_citas for each row execute function retuerto.auditar();
create trigger lesiones_auditoria after insert or update or delete on retuerto.lesiones for each row execute function retuerto.auditar();
create trigger fisio_notas_auditoria after insert or update or delete on retuerto.fisio_notas for each row execute function retuerto.auditar();
