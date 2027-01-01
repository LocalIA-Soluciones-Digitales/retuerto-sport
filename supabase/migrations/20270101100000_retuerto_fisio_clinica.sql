-- =============================================================================
-- SD Retuerto Sport — seguimiento clínico de fisio
-- -----------------------------------------------------------------------------
-- · Lesiones por fases: por valorar → no entrena → entrena aparte → con el grupo
--   con límites → alta. El entrenador ve la fase, qué puede hacer y la vuelta
--   prevista; nunca la lesión ni las notas.
-- · El entrenador avisa de una lesión y fisio la valora.
-- · Notas con dolor de 0 a 10, unidas a la cita y a la lesión.
-- · Pautas para casa que la familia lee en Mi club.
-- · Pantalla «Hoy», citas semanales en serie y registro de quién abre cada ficha.
-- Solo añade: no cambia ni borra datos que ya existan.
-- =============================================================================

alter table retuerto.lesiones drop constraint if exists lesiones_estado_check;
alter table retuerto.lesiones add constraint lesiones_estado_check check (estado in ('valorar', 'activa', 'recuperacion', 'grupo', 'alta'));
alter table retuerto.lesiones
  add column indicaciones text check (length(indicaciones) <= 300),
  add column pautas text check (length(pautas) <= 3000);
comment on column retuerto.lesiones.indicaciones is 'Qué puede hacer en el entrenamiento. Lo ve el entrenador: sin diagnóstico.';
comment on column retuerto.lesiones.pautas is 'Ejercicios y cuidados para casa. Lo ve la familia en Mi club.';

alter table retuerto.fisio_notas add column dolor smallint check (dolor between 0 and 10);

-- Lo que hay que tener en cuenta siempre de un jugador (alergias, operaciones, medicación…).
create table retuerto.fisio_fichas (
  id uuid primary key default gen_random_uuid(),
  jugador_id uuid not null unique references retuerto.jugadores(id) on delete cascade,
  importante text check (length(importante) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger fisio_fichas_updated before update on retuerto.fisio_fichas for each row execute function retuerto.set_updated_at();
insert into retuerto.recursos (tabla, leer, escribir, sensible, orden) values ('fisio_fichas', '{fisio}', '{fisio}', true, 'created_at');
select retuerto.aplicar_politicas();
create trigger fisio_fichas_auditoria after insert or update or delete on retuerto.fisio_fichas for each row execute function retuerto.auditar();

-- Estado médico: una lesión sin valorar cuenta como lesionado, por prudencia.
create or replace function retuerto.lesion_estado_medico()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_jugador uuid := coalesce(new.jugador_id, old.jugador_id);
begin
  update retuerto.jugadores set estado_medico = (
    select case when count(*) = 0 then 'apto' when bool_or(l.estado in ('valorar', 'activa')) then 'lesionado' else 'recuperacion' end
      from retuerto.lesiones l where l.jugador_id = v_jugador and l.estado <> 'alta')
   where id = v_jugador;
  return null;
end;
$$;

-- La fecha de alta se pone sola y se quita si la lesión se reabre.
create or replace function retuerto.lesion_fecha_alta()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.estado = 'alta' then new.alta := coalesce(new.alta, (now() at time zone 'Europe/Madrid')::date);
  else new.alta := null; end if;
  return new;
end;
$$;
create trigger lesiones_fecha_alta before insert or update on retuerto.lesiones for each row execute function retuerto.lesion_fecha_alta();

-- La familia se entera cuando hay pautas nuevas (no en cada retoque). Sin datos de salud.
create or replace function retuerto.lesion_pautas_avisar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_jugador retuerto.jugadores;
begin
  if nullif(btrim(new.pautas), '') is null or new.estado = 'alta' then return null; end if;
  if tg_op = 'UPDATE' and nullif(btrim(old.pautas), '') is not null then return null; end if;
  select * into v_jugador from retuerto.jugadores where id = new.jugador_id;
  if v_jugador.familia_id is not null then
    perform retuerto.notificar(v_jugador.familia_id, 'Pautas de fisioterapia', format('Fisioterapia ha dejado pautas para casa a %s.', v_jugador.nombre), '/mi-club/fisio');
  end if;
  return null;
end;
$$;
create trigger lesiones_pautas after insert or update of pautas on retuerto.lesiones for each row execute function retuerto.lesion_pautas_avisar();

-- Fisio: la jornada de hoy ---------------------------------------------------------------
create or replace function retuerto.fisio_cita_detalle(c retuerto.fisio_citas)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'inicio', c.inicio, 'fin', c.fin, 'estado', c.estado, 'motivo', c.motivo, 'jugador_id', c.jugador_id,
    'titulo', coalesce((select btrim(j.nombre || ' ' || coalesce(j.apellidos, '')) from retuerto.jugadores j where j.id = c.jugador_id), c.titulo),
    'equipo', (select e.nombre from retuerto.jugadores j join retuerto.equipos e on e.id = j.equipo_id where j.id = c.jugador_id),
    'tipo', (select t.nombre from retuerto.fisio_tipos t where t.id = c.tipo_id),
    'telefono', coalesce((select ft.telefono from retuerto.familia_tutores ft where ft.familia_id = c.familia_id and ft.telefono is not null order by ft.created_at limit 1),
                         (select f.telefono from retuerto.familias f where f.id = c.familia_id)),
    'importante', (select nullif(btrim(x.importante), '') from retuerto.fisio_fichas x where x.jugador_id = c.jugador_id),
    'lesiones', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'descripcion', l.descripcion, 'zona', l.zona, 'estado', l.estado) order by l.inicio desc), '[]')
                   from retuerto.lesiones l where l.jugador_id = c.jugador_id and l.estado <> 'alta'),
    'ultima_nota', (select jsonb_build_object('texto', n.texto, 'dolor', n.dolor, 'created_at', n.created_at)
                      from retuerto.fisio_notas n where n.jugador_id = c.jugador_id order by n.created_at desc limit 1));
$$;

create or replace function public.retuerto_fisio_hoy()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_yo uuid := retuerto.mi_staff_id();
  v_hoy timestamptz := ((now() at time zone 'Europe/Madrid')::date)::timestamp at time zone 'Europe/Madrid';
  v_manana timestamptz := ((now() at time zone 'Europe/Madrid')::date + 1)::timestamp at time zone 'Europe/Madrid';
begin
  if not retuerto.tiene_rol_estricto('{fisio}') then raise exception 'Solo fisioterapia' using errcode = '42501'; end if;
  return jsonb_build_object(
    'citas', (select coalesce(jsonb_agg(retuerto.fisio_cita_detalle(c) order by c.inicio), '[]') from retuerto.fisio_citas c
               where c.staff_id = v_yo and c.inicio >= v_hoy and c.inicio < v_manana and c.estado <> 'cancelada'),
    -- Citas de días anteriores sin marcar: si no, las faltas no cuentan.
    'sin_cerrar', (select coalesce(jsonb_agg(retuerto.fisio_cita_detalle(c) order by c.inicio desc), '[]') from retuerto.fisio_citas c
               where c.staff_id = v_yo and c.inicio < v_hoy and c.inicio > now() - interval '14 days' and c.estado in ('pendiente', 'confirmada')),
    'por_valorar', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'jugador_id', j.id, 'jugador', btrim(j.nombre || ' ' || coalesce(j.apellidos, '')),
                 'equipo', e.nombre, 'descripcion', l.descripcion, 'created_at', l.created_at,
                 'avisa', (select s.nombre from retuerto.staff s where s.user_id = l.created_by limit 1)) order by l.created_at desc), '[]')
               from retuerto.lesiones l join retuerto.jugadores j on j.id = l.jugador_id left join retuerto.equipos e on e.id = j.equipo_id
              where l.estado = 'valorar'));
end;
$$;

-- Cierra una cita como realizada y, si hay algo que apuntar, guarda la nota. Todo o nada.
create or replace function public.retuerto_fisio_cerrar_cita(p_cita_id uuid, p_texto text default null, p_dolor integer default null, p_lesion_id uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_cita retuerto.fisio_citas;
  v_texto text := nullif(btrim(p_texto), '');
begin
  if not retuerto.tiene_rol_estricto('{fisio}') then raise exception 'Solo fisioterapia' using errcode = '42501'; end if;
  select * into v_cita from retuerto.fisio_citas where id = p_cita_id for update;
  if v_cita.id is null then raise exception 'Cita no encontrada' using errcode = 'P0002'; end if;
  if v_cita.estado not in ('pendiente', 'confirmada') then raise exception 'Esta cita ya está cerrada' using errcode = '22023'; end if;
  if p_lesion_id is not null and not exists (select 1 from retuerto.lesiones where id = p_lesion_id and jugador_id = v_cita.jugador_id) then
    raise exception 'Esa lesión no es de este jugador' using errcode = '22023';
  end if;
  update retuerto.fisio_citas set estado = 'realizada' where id = v_cita.id;
  if v_cita.jugador_id is not null and (v_texto is not null or p_dolor is not null) then
    insert into retuerto.fisio_notas (jugador_id, cita_id, lesion_id, texto, dolor)
    values (v_cita.jugador_id, v_cita.id, p_lesion_id, coalesce(v_texto, 'Sesión realizada.'), p_dolor);
  end if;
end;
$$;

-- Repite una cita las semanas siguientes, a la misma hora de Madrid. Se salta lo ocupado o bloqueado.
create or replace function public.retuerto_fisio_repetir_cita(p_cita_id uuid, p_semanas integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_cita retuerto.fisio_citas;
  v_equipo uuid;
  v_ini timestamptz;
  v_fin timestamptz;
  v_creadas integer := 0;
  v_saltadas jsonb := '[]';
begin
  if not retuerto.tiene_rol_estricto('{fisio}') then raise exception 'Solo fisioterapia' using errcode = '42501'; end if;
  if p_semanas is null or p_semanas not between 1 and 11 then raise exception 'Número de semanas no válido' using errcode = '22023'; end if;
  select * into v_cita from retuerto.fisio_citas where id = p_cita_id;
  if v_cita.id is null then raise exception 'Cita no encontrada' using errcode = 'P0002'; end if;
  v_equipo := (select equipo_id from retuerto.jugadores where id = v_cita.jugador_id);
  for i in 1..p_semanas loop
    v_ini := ((v_cita.inicio at time zone 'Europe/Madrid') + make_interval(weeks => i)) at time zone 'Europe/Madrid';
    v_fin := v_ini + (v_cita.fin - v_cita.inicio);
    if exists (select 1 from retuerto.fisio_bloqueos b where b.staff_id = v_cita.staff_id and b.inicio < v_fin and b.fin > v_ini
                 and (b.equipo_id is null or b.equipo_id is distinct from v_equipo)) then
      v_saltadas := v_saltadas || to_jsonb(v_ini);
      continue;
    end if;
    begin
      insert into retuerto.fisio_citas (staff_id, jugador_id, tipo_id, titulo, inicio, fin, estado, motivo, origen)
      values (v_cita.staff_id, v_cita.jugador_id, v_cita.tipo_id, v_cita.titulo, v_ini, v_fin, 'confirmada', v_cita.motivo, 'panel');
      v_creadas := v_creadas + 1;
    exception when exclusion_violation then
      v_saltadas := v_saltadas || to_jsonb(v_ini);
    end;
  end loop;
  return jsonb_build_object('creadas', v_creadas, 'saltadas', v_saltadas);
end;
$$;

-- Ficha clínica: añade lo importante y los contactos, y deja constancia de quién la abre
-- (una vez por hora y persona; en el registro no aparece el nombre del jugador).
create or replace function public.retuerto_fisio_ficha(p_jugador_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  if not retuerto.tiene_rol_estricto('{fisio}') then raise exception 'Solo fisioterapia' using errcode = '42501'; end if;
  if exists (select 1 from retuerto.jugadores where id = p_jugador_id)
     and not exists (select 1 from retuerto.auditoria a where a.at > now() - interval '1 hour' and a.tabla = 'fisio_fichas' and a.accion = 'ver'
                        and a.registro_id = p_jugador_id and a.user_id = auth.uid()) then
    insert into retuerto.auditoria (user_id, email, tabla, accion, registro_id) values (auth.uid(), auth.jwt() ->> 'email', 'fisio_fichas', 'ver', p_jugador_id);
  end if;
  return (select jsonb_build_object(
    'jugador', jsonb_build_object('id', j.id, 'nombre', btrim(j.nombre || ' ' || coalesce(j.apellidos, '')), 'equipo', e.nombre,
                                  'fecha_nacimiento', j.fecha_nacimiento, 'estado_medico', j.estado_medico),
    'ficha', (select jsonb_build_object('id', x.id, 'importante', x.importante) from retuerto.fisio_fichas x where x.jugador_id = j.id),
    'contactos', (select coalesce(jsonb_agg(jsonb_build_object('nombre', ft.nombre, 'telefono', ft.telefono) order by ft.created_at), '[]')
                    from retuerto.familia_tutores ft where ft.familia_id = j.familia_id and ft.telefono is not null),
    'lesiones', (select coalesce(jsonb_agg(to_jsonb(l) order by l.inicio desc, l.created_at desc), '[]') from retuerto.lesiones l where l.jugador_id = j.id),
    'notas', (select coalesce(jsonb_agg(to_jsonb(n) order by n.created_at desc), '[]') from retuerto.fisio_notas n where n.jugador_id = j.id),
    'citas', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'inicio', c.inicio, 'estado', c.estado, 'tipo', t.nombre, 'motivo', c.motivo) order by c.inicio desc), '[]')
                from retuerto.fisio_citas c left join retuerto.fisio_tipos t on t.id = c.tipo_id where c.jugador_id = j.id))
    from retuerto.jugadores j left join retuerto.equipos e on e.id = j.equipo_id where j.id = p_jugador_id);
end;
$$;

-- Entrenador -----------------------------------------------------------------------------
-- Quién no está al cien por cien: fase, qué puede hacer y vuelta prevista. Nunca la lesión.
create or replace function public.retuerto_entrenador_bajas()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform retuerto.exigir_rol('{entrenador,coordinacion}');
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.equipo, x.jugador), '[]') from (
    select j.id as jugador_id, btrim(j.nombre || ' ' || coalesce(j.apellidos, '')) as jugador, e.nombre as equipo,
           (array_agg(l.estado order by array_position(array['activa', 'valorar', 'recuperacion', 'grupo'], l.estado)))[1] as estado,
           string_agg(nullif(btrim(l.indicaciones), ''), ' · ' order by l.inicio desc) as indicaciones,
           max(l.alta_prevista) as vuelta
      from retuerto.lesiones l join retuerto.jugadores j on j.id = l.jugador_id left join retuerto.equipos e on e.id = j.equipo_id
     where l.estado <> 'alta' and j.activo and (retuerto.fisio_ve_todos() or j.equipo_id in (select retuerto.mis_equipos()))
     group by j.id, e.nombre) x);
end;
$$;

create or replace function public.retuerto_entrenador_avisar_lesion(p_jugador_id uuid, p_descripcion text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_jugador retuerto.jugadores := retuerto.jugador_de_mis_equipos(p_jugador_id);
  v_texto text := btrim(coalesce(p_descripcion, ''));
  v_lesion uuid;
  s record;
  c retuerto.push_cola;
begin
  if length(v_texto) not between 3 and 300 then raise exception 'Cuenta en una frase qué ha pasado' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('fisio-jugador:' || v_jugador.id::text));
  if exists (select 1 from retuerto.lesiones where jugador_id = v_jugador.id and estado = 'valorar') then
    raise exception 'Fisioterapia ya tiene un aviso de este jugador pendiente de valorar' using errcode = '23505';
  end if;
  insert into retuerto.lesiones (jugador_id, descripcion, estado) values (v_jugador.id, v_texto, 'valorar') returning id into v_lesion;
  -- Aviso al móvil de cada fisio, sin nombre ni datos de salud.
  for s in select id from retuerto.staff where activo and 'fisio' = any (roles) loop
    c := null;
    c.tipo := 'fisio_citas'; c.staff_id := s.id; c.titulo := 'Jugador por valorar'; c.cuerpo := 'Un entrenador ha avisado de una lesión.';
    c.url := '/gestion/fisio/hoy'; c.etiqueta := 'lesion-' || v_lesion;
    perform retuerto.push_encolar(c);
  end loop;
end;
$$;

-- Familia ----------------------------------------------------------------------------------
create or replace function public.retuerto_portal_pautas()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'jugador', j.nombre, 'texto', btrim(l.pautas)) order by j.nombre, l.inicio desc), '[]')
            from retuerto.lesiones l join retuerto.jugadores j on j.id = l.jugador_id
           where j.familia_id = v_familia and j.activo and l.estado <> 'alta' and nullif(btrim(l.pautas), '') is not null);
end;
$$;

-- Permisos -----------------------------------------------------------------------------------
revoke all on function retuerto.fisio_cita_detalle(retuerto.fisio_citas), retuerto.lesion_fecha_alta(), retuerto.lesion_pautas_avisar() from public, anon, authenticated;

do $$
declare
  f record;
begin
  for f in select p.oid::regprocedure as firma from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('retuerto_fisio_hoy', 'retuerto_fisio_cerrar_cita', 'retuerto_fisio_repetir_cita', 'retuerto_fisio_ficha',
                                                         'retuerto_entrenador_bajas', 'retuerto_entrenador_avisar_lesion', 'retuerto_portal_pautas') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
    execute format('grant execute on function %s to authenticated, service_role', f.firma);
  end loop;
end;
$$;
