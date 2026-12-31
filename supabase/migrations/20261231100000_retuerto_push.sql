-- =============================================================================
-- SD Retuerto Sport — avisos al móvil (notificaciones push)
-- -----------------------------------------------------------------------------
--   push_dispositivos  Cada móvil o navegador que ha activado los avisos y lo que quiere recibir.
--                      Sin cuenta: solo partidos. Con cuenta: también lo suyo (citas, pagos…).
--   push_cola          Avisos por enviar. Los llenan los triggers de aquí abajo y la sincronización
--                      con la federación; los envía el servidor web (lib/avisos/enviar.ts).
--   push_partidos      Última versión conocida de cada partido, para avisar solo de los cambios.
--
-- Ningún aviso lleva el nombre del jugador, el motivo de la cita ni datos de salud: se ven
-- con la pantalla bloqueada. Nada de esto es accesible con la sesión de un usuario: solo service_role.
-- Un fallo al encolar nunca impide guardar la cita, el pago o el anuncio.
-- =============================================================================

create table retuerto.push_dispositivos (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique check (endpoint like 'https://%' and length(endpoint) <= 1000),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  user_id uuid,
  -- Partidos
  horarios boolean not null default true,
  previa boolean not null default true,
  resultados boolean not null default true,
  -- mios: el favorito y, con cuenta, los equipos de sus hijos o los que entrena.
  ambito text not null default 'mios' check (ambito in ('mios', 'elegidos', 'todos')),
  equipos text[] not null default '{}' check (cardinality(equipos) <= 60),
  -- Con cuenta
  citas boolean not null default true,
  recordatorio boolean not null default true,
  pagos boolean not null default true,
  anuncios boolean not null default true,
  fisio_citas boolean not null default true,
  fisio_resumen boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_dispositivos_user_idx on retuerto.push_dispositivos (user_id) where user_id is not null;
create trigger push_dispositivos_updated before update on retuerto.push_dispositivos for each row execute function retuerto.set_updated_at();

create table retuerto.push_cola (
  id bigint generated always as identity primary key,
  -- Coincide con la columna de preferencias que lo activa.
  tipo text not null check (tipo in ('horarios', 'previa', 'resultados', 'citas', 'recordatorio', 'pagos', 'anuncios', 'fisio_citas', 'fisio_resumen')),
  -- Destinatario: una familia, una persona del club, un equipo (slug), o un grupo.
  familia_id uuid references retuerto.familias(id) on delete cascade,
  staff_id uuid references retuerto.staff(id) on delete cascade,
  equipo text,
  grupo text check (grupo in ('familias', 'staff')),
  titulo text not null,
  cuerpo text not null default '',
  url text not null check (url ~ '^/([^/\\]|$)'),
  -- El móvil sustituye el aviso anterior con la misma etiqueta.
  etiqueta text not null,
  -- Evita repetir recordatorios.
  clave text unique,
  enviar_desde timestamptz not null default now(),
  caduca timestamptz not null default now() + interval '12 hours',
  reclamado_at timestamptz,
  intentos smallint not null default 0,
  enviado_at timestamptz,
  created_at timestamptz not null default now(),
  check (num_nonnulls(familia_id, staff_id, equipo, grupo) = 1)
);
create index push_cola_pendiente_idx on retuerto.push_cola (enviar_desde) where enviado_at is null;

create table retuerto.push_partidos (
  -- equipo:competición:jornada. El id del partido cambia cuando la federación publica el acta.
  clave text primary key,
  partido_id text not null,
  equipo text not null,
  equipo_nombre text not null,
  local text not null,
  visitante text not null,
  campo text not null default '',
  fecha timestamptz,
  sin_hora boolean not null default false,
  estado text not null,
  goles_local smallint,
  goles_visitante smallint,
  updated_at timestamptz not null default now()
);

insert into retuerto.recursos (tabla, leer, escribir, sensible, solo_lectura, orden) values
  ('push_dispositivos', '{}', '{}', true, true, 'created_at desc'),
  ('push_cola', '{}', '{}', true, true, 'created_at desc'),
  ('push_partidos', '{}', '{}', true, true, 'clave');
select retuerto.aplicar_politicas();

-- Textos -----------------------------------------------------------------------------
create or replace function retuerto.push_cuando(p timestamptz)
returns text language sql stable set search_path = '' as $$
  select format('%s %s de %s, %s',
    (array['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'])[extract(isodow from l)::int],
    extract(day from l)::int,
    (array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'])[extract(month from l)::int],
    to_char(l, 'HH24:MI'))
  from (select p at time zone 'Europe/Madrid' as l) t;
$$;

-- De noche (22:30 a 8:30) lo que no corre prisa espera a la mañana.
create or replace function retuerto.push_sin_molestar(p timestamptz default now())
returns timestamptz language sql stable set search_path = '' as $$
  select case when l::time < time '08:30' then (l::date + time '08:30') at time zone 'Europe/Madrid'
              when l::time >= time '22:30' then (l::date + 1 + time '08:30') at time zone 'Europe/Madrid'
              else p end
  from (select p at time zone 'Europe/Madrid' as l) t;
$$;

-- Destinatarios ------------------------------------------------------------------------
-- Equipos que un dispositivo sigue con «Mi equipo».
create or replace function retuerto.push_equipos_mios(p_user uuid, p_equipos text[])
returns text[] language sql stable security definer set search_path = '' as $$
  select array(
    select unnest(p_equipos)
    union
    select e.slug from retuerto.familia_tutores ft
      join retuerto.jugadores j on j.familia_id = ft.familia_id and j.activo
      join retuerto.equipos e on e.id = j.equipo_id
     where ft.user_id = p_user
    union
    select e.slug from retuerto.staff s
      join retuerto.equipo_staff es on es.staff_id = s.id
      join retuerto.equipos e on e.id = es.equipo_id
     where s.user_id = p_user and s.activo);
$$;

create or replace function retuerto.push_destinatarios(c retuerto.push_cola)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select d.id from retuerto.push_dispositivos d
   where case c.tipo
           when 'horarios' then d.horarios when 'previa' then d.previa when 'resultados' then d.resultados
           when 'citas' then d.citas when 'recordatorio' then d.recordatorio when 'pagos' then d.pagos
           when 'anuncios' then d.anuncios when 'fisio_citas' then d.fisio_citas when 'fisio_resumen' then d.fisio_resumen end
     and case
       when c.familia_id is not null then exists (select 1 from retuerto.familia_tutores ft where ft.user_id = d.user_id and ft.familia_id = c.familia_id)
       when c.staff_id is not null then exists (select 1 from retuerto.staff s where s.user_id = d.user_id and s.id = c.staff_id and s.activo)
       when c.grupo = 'staff' then exists (select 1 from retuerto.staff s where s.user_id = d.user_id and s.activo)
       when c.grupo = 'familias' then exists (select 1 from retuerto.familia_tutores ft where ft.user_id = d.user_id)
       -- Anuncio para un equipo: solo sus familias, siga lo que siga el dispositivo.
       when c.tipo = 'anuncios' then exists (
         select 1 from retuerto.familia_tutores ft join retuerto.jugadores j on j.familia_id = ft.familia_id and j.activo
           join retuerto.equipos e on e.id = j.equipo_id where ft.user_id = d.user_id and e.slug = c.equipo)
       when d.ambito = 'todos' then true
       when d.ambito = 'elegidos' then c.equipo = any (d.equipos)
       else c.equipo = any (retuerto.push_equipos_mios(d.user_id, d.equipos)) end;
$$;

-- Encola un aviso si alguien lo va a recibir.
create or replace function retuerto.push_encolar(p retuerto.push_cola)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from retuerto.push_destinatarios(p)) then return; end if;
  insert into retuerto.push_cola (tipo, familia_id, staff_id, equipo, grupo, titulo, cuerpo, url, etiqueta, clave, enviar_desde, caduca)
  values (p.tipo, p.familia_id, p.staff_id, p.equipo, p.grupo, left(p.titulo, 120), left(coalesce(p.cuerpo, ''), 240), p.url, p.etiqueta, p.clave,
          coalesce(p.enviar_desde, now()), coalesce(p.caduca, coalesce(p.enviar_desde, now()) + interval '12 hours'))
  on conflict (clave) do nothing;
end;
$$;

-- Citas de fisio -------------------------------------------------------------------------
create or replace function retuerto.push_fisio_citas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  c retuerto.push_cola;
  v_es_familia boolean;
  v_es_fisio boolean;
  v_activa boolean := new.estado in ('pendiente', 'confirmada');
  v_antes boolean := false;
  v_familia text;
  v_fisio text;
begin
  v_es_familia := coalesce(new.familia_id = retuerto.mi_familia_id(), false);
  v_es_fisio := coalesce(new.staff_id = retuerto.mi_staff_id(), false);
  if tg_op = 'UPDATE' then
    v_antes := old.estado in ('pendiente', 'confirmada');
    if old.inicio <= now() and new.inicio <= now() then return null; end if;
    if v_antes and new.estado = 'cancelada' then
      v_familia := 'Cita de fisio cancelada';
      v_fisio := 'Cita cancelada';
      new.inicio := old.inicio;
    elsif v_activa and v_antes and new.staff_id is distinct from old.staff_id then
      -- Pasa a otro fisio: al anterior se le avisa de que ya no la tiene.
      if old.staff_id is distinct from retuerto.mi_staff_id() then
        c.tipo := 'fisio_citas'; c.staff_id := old.staff_id; c.titulo := 'Cita cancelada'; c.cuerpo := retuerto.push_cuando(old.inicio);
        c.url := '/gestion/fisio'; c.etiqueta := 'cita-' || new.id;
        perform retuerto.push_encolar(c);
        c := null;
      end if;
      v_familia := 'Cita de fisio cambiada';
      v_fisio := 'Nueva cita';
    elsif v_activa and v_antes and new.inicio <> old.inicio then
      v_familia := 'Cita de fisio cambiada';
      v_fisio := 'Cita cambiada';
    elsif new.estado = 'confirmada' and old.estado = 'pendiente' then
      v_familia := 'Cita de fisio aceptada';
    end if;
  elsif v_activa and new.inicio > now() then
    v_fisio := case when new.estado = 'pendiente' then 'Nueva cita por confirmar' else 'Nueva cita' end;
    if new.estado = 'confirmada' then v_familia := 'Cita de fisio confirmada'; end if;
  end if;

  -- A quien hace el cambio no se le avisa, salvo la confirmación de la cita que pide la familia.
  if v_familia is not null and new.familia_id is not null and (not v_es_familia or tg_op = 'INSERT') then
    c.tipo := 'citas'; c.familia_id := new.familia_id; c.titulo := v_familia; c.cuerpo := retuerto.push_cuando(new.inicio);
    c.url := '/mi-club/fisio'; c.etiqueta := 'cita-' || new.id;
    perform retuerto.push_encolar(c);
    c := null;
  end if;
  if v_fisio is not null and not v_es_fisio then
    c.tipo := 'fisio_citas'; c.staff_id := new.staff_id; c.titulo := v_fisio; c.cuerpo := retuerto.push_cuando(new.inicio);
    c.url := '/gestion/fisio'; c.etiqueta := 'cita-' || new.id;
    perform retuerto.push_encolar(c);
  end if;
  return null;
exception when others then
  raise warning 'push_fisio_citas: %', sqlerrm;
  return null;
end;
$$;
create trigger fisio_citas_push after insert or update on retuerto.fisio_citas for each row execute function retuerto.push_fisio_citas();

-- Pagos y otros avisos personales de la campana (los de fisio ya salen de la cita) -----------
create or replace function retuerto.push_notificaciones()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  c retuerto.push_cola;
begin
  if new.enlace like '/mi-club/fisio%' then return null; end if;
  c.tipo := case when new.enlace like '/mi-club/pagos%' then 'pagos' else 'anuncios' end;
  c.familia_id := new.familia_id; c.titulo := new.titulo; c.cuerpo := 'Ábrelo para ver los detalles.';
  c.url := coalesce(new.enlace, '/mi-club/notificaciones'); c.etiqueta := 'notificacion-' || new.id;
  perform retuerto.push_encolar(c);
  return null;
exception when others then
  raise warning 'push_notificaciones: %', sqlerrm;
  return null;
end;
$$;
create trigger notificaciones_push after insert on retuerto.notificaciones for each row execute function retuerto.push_notificaciones();

-- Tablón de anuncios ---------------------------------------------------------------------
create or replace function retuerto.push_avisos()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  c retuerto.push_cola;
begin
  if not new.publicado or (new.caduca is not null and new.caduca < (now() at time zone 'Europe/Madrid')::date) then return null; end if;
  if tg_op = 'UPDATE' and old.publicado then return null; end if;
  c.tipo := 'anuncios'; c.titulo := new.titulo; c.cuerpo := left(regexp_replace(new.cuerpo, '\s+', ' ', 'g'), 160);
  c.etiqueta := 'anuncio-' || new.id;
  c.url := case when new.destino = 'staff' then '/gestion' else '/mi-club' end;
  if new.destino = 'equipo' then c.equipo := (select slug from retuerto.equipos where id = new.equipo_id);
  else c.grupo := new.destino; end if;
  -- Una sola vez por anuncio aunque se despublique y se vuelva a publicar.
  c.clave := 'anuncio:' || new.id;
  perform retuerto.push_encolar(c);
  return null;
exception when others then
  raise warning 'push_avisos: %', sqlerrm;
  return null;
end;
$$;
create trigger avisos_push after insert or update of publicado on retuerto.avisos for each row execute function retuerto.push_avisos();

-- Dispositivos (solo el servidor web) ------------------------------------------------------
-- p_user es el usuario verificado por el servidor, o null si no hay sesión: entonces solo se
-- tocan las preferencias de partidos y no se cambia a quién pertenece el dispositivo.
create or replace function public.retuerto_servicio_push_guardar(p_endpoint text, p_clave text, p_auth text, p_user uuid, p_preferencias jsonb, p_anterior text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d retuerto.push_dispositivos;
  v jsonb := coalesce(p_preferencias, '{}');
  v_equipos text[];
begin
  -- El navegador ha renovado la suscripción: se conserva la ficha.
  if p_anterior is not null and p_anterior <> p_endpoint and not exists (select 1 from retuerto.push_dispositivos where endpoint = p_endpoint) then
    update retuerto.push_dispositivos set endpoint = p_endpoint, p256dh = p_clave, auth = p_auth where endpoint = p_anterior;
  end if;
  -- Tope para que nadie llene la tabla con suscripciones inventadas.
  if not exists (select 1 from retuerto.push_dispositivos where endpoint = p_endpoint)
     and (select count(*) from retuerto.push_dispositivos where user_id is null) >= 5000 and p_user is null then
    raise exception 'Ahora mismo no se pueden activar más avisos. Inténtalo más tarde.' using errcode = '54000';
  end if;
  insert into retuerto.push_dispositivos (endpoint, p256dh, auth, user_id) values (p_endpoint, p_clave, p_auth, p_user)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, user_id = coalesce(excluded.user_id, retuerto.push_dispositivos.user_id)
  returning * into d;

  if v ? 'equipos' then
    v_equipos := array(select distinct left(x, 60) from jsonb_array_elements_text(v -> 'equipos') x where x ~ '^[a-z0-9]+(-[a-z0-9]+)*$' limit 60);
  end if;
  update retuerto.push_dispositivos set
    horarios = coalesce((v ->> 'horarios')::boolean, horarios),
    previa = coalesce((v ->> 'previa')::boolean, previa),
    resultados = coalesce((v ->> 'resultados')::boolean, resultados),
    ambito = coalesce(v ->> 'ambito', ambito),
    equipos = coalesce(v_equipos, equipos),
    citas = case when p_user is null then citas else coalesce((v ->> 'citas')::boolean, citas) end,
    recordatorio = case when p_user is null then recordatorio else coalesce((v ->> 'recordatorio')::boolean, recordatorio) end,
    pagos = case when p_user is null then pagos else coalesce((v ->> 'pagos')::boolean, pagos) end,
    anuncios = case when p_user is null then anuncios else coalesce((v ->> 'anuncios')::boolean, anuncios) end,
    fisio_citas = case when p_user is null then fisio_citas else coalesce((v ->> 'fisio_citas')::boolean, fisio_citas) end,
    fisio_resumen = case when p_user is null then fisio_resumen else coalesce((v ->> 'fisio_resumen')::boolean, fisio_resumen) end
   where id = d.id returning * into d;
  return to_jsonb(d) - '{id,endpoint,p256dh,auth,user_id,created_at,updated_at}'::text[];
end;
$$;

create or replace function public.retuerto_servicio_push_leer(p_endpoint text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(d) - '{id,endpoint,p256dh,auth,user_id,created_at,updated_at}'::text[] from retuerto.push_dispositivos d where endpoint = p_endpoint;
$$;

create or replace function public.retuerto_servicio_push_quitar(p_endpoint text)
returns void language sql security definer set search_path = '' as $$
  delete from retuerto.push_dispositivos where endpoint = p_endpoint;
$$;

-- Al cerrar sesión, el dispositivo deja de recibir lo privado y conserva los partidos.
create or replace function public.retuerto_servicio_push_desvincular(p_endpoint text)
returns void language sql security definer set search_path = '' as $$
  update retuerto.push_dispositivos set user_id = null where endpoint = p_endpoint;
$$;

-- Partidos ---------------------------------------------------------------------------------
-- Compara con lo último conocido y encola los cambios. Un partido que se ve por primera vez
-- solo se apunta: así la primera carga (o una temporada nueva) no manda cientos de avisos.
create or replace function public.retuerto_servicio_push_partidos(p_partidos jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  n record;
  v retuerto.push_partidos;
  c retuerto.push_cola;
  v_total integer := 0;
begin
  for n in select * from jsonb_to_recordset(p_partidos) as x(clave text, partido_id text, equipo text, equipo_nombre text, local text, visitante text,
             campo text, fecha timestamptz, sin_hora boolean, estado text, goles_local smallint, goles_visitante smallint) loop
    v := null;
    select * into v from retuerto.push_partidos where clave = n.clave for update;
    c := null;
    if v.clave is not null then
      c.equipo := n.equipo;
      c.url := '/partidos/' || n.partido_id;
      c.enviar_desde := retuerto.push_sin_molestar();
      if n.goles_local is not null and n.goles_visitante is not null then
        if (v.goles_local, v.goles_visitante) is distinct from (n.goles_local, n.goles_visitante) and n.fecha > now() - interval '4 days' then
          c.tipo := 'resultados';
          c.titulo := case when v.goles_local is null then 'Resultado · ' else 'Resultado corregido · ' end || n.equipo_nombre;
          c.cuerpo := format('%s %s – %s %s', n.local, n.goles_local, n.goles_visitante, n.visitante);
          c.etiqueta := 'resultado-' || n.clave;
        end if;
      elsif n.estado = 'postponed' and v.estado <> 'postponed' then
        c.tipo := 'horarios';
        c.titulo := 'Partido aplazado · ' || n.equipo_nombre;
        c.cuerpo := format('%s – %s', n.local, n.visitante);
        c.etiqueta := 'horario-' || n.clave;
      elsif n.estado <> 'postponed' and n.fecha between now() and now() + interval '30 days' and not coalesce(n.sin_hora, false)
            and (v.fecha is distinct from n.fecha or v.sin_hora or v.campo <> coalesce(n.campo, '')) then
        c.tipo := 'horarios';
        c.titulo := case when v.fecha is null or v.sin_hora then 'Horario confirmado · ' else 'Cambio en el partido · ' end || n.equipo_nombre;
        c.cuerpo := format('%s – %s. %s%s', n.local, n.visitante, retuerto.push_cuando(n.fecha), coalesce(' · ' || nullif(n.campo, ''), ''));
        c.etiqueta := 'horario-' || n.clave;
        c.caduca := n.fecha;
        -- Si se juega antes de que acabe la noche, no se espera.
        if n.fecha <= c.enviar_desde + interval '1 hour' then c.enviar_desde := now(); end if;
      end if;
      if c.tipo is not null then
        perform retuerto.push_encolar(c);
        v_total := v_total + 1;
      end if;
    end if;
    insert into retuerto.push_partidos (clave, partido_id, equipo, equipo_nombre, local, visitante, campo, fecha, sin_hora, estado, goles_local, goles_visitante)
    values (n.clave, n.partido_id, n.equipo, n.equipo_nombre, n.local, n.visitante, coalesce(n.campo, ''), n.fecha, coalesce(n.sin_hora, false), n.estado, n.goles_local, n.goles_visitante)
    on conflict (clave) do update set partido_id = excluded.partido_id, equipo = excluded.equipo, equipo_nombre = excluded.equipo_nombre, local = excluded.local,
      visitante = excluded.visitante, campo = excluded.campo, fecha = excluded.fecha, sin_hora = excluded.sin_hora, estado = excluded.estado,
      goles_local = excluded.goles_local, goles_visitante = excluded.goles_visitante, updated_at = now();
  end loop;
  return v_total;
end;
$$;

-- Recordatorios de mañana. Se puede llamar cuantas veces se quiera: solo actúa por la tarde
-- (17:00 a 22:30, hora de Madrid) y la clave impide repetirlos.
create or replace function public.retuerto_servicio_push_diario(p_ahora timestamptz default now())
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_local timestamp := p_ahora at time zone 'Europe/Madrid';
  v_manana date := v_local::date + 1;
  c retuerto.push_cola;
  r record;
begin
  -- Limpieza: lo enviado o caducado hace más de un mes.
  delete from retuerto.push_cola where caduca < p_ahora - interval '30 days';
  if v_local::time < time '17:00' or v_local::time >= time '22:30' then return; end if;

  for r in select * from retuerto.push_partidos p
            where (p.fecha at time zone 'Europe/Madrid')::date = v_manana and not p.sin_hora and p.goles_local is null and p.estado <> 'postponed' loop
    c := null;
    c.tipo := 'previa'; c.equipo := r.equipo; c.titulo := 'Mañana juega · ' || r.equipo_nombre;
    c.cuerpo := format('%s – %s. %s%s', r.local, r.visitante, to_char(r.fecha at time zone 'Europe/Madrid', 'HH24:MI'), coalesce(' · ' || nullif(r.campo, ''), ''));
    c.url := '/partidos/' || r.partido_id; c.etiqueta := 'horario-' || r.clave; c.clave := format('previa:%s:%s', r.clave, v_manana); c.caduca := r.fecha;
    perform retuerto.push_encolar(c);
  end loop;

  for r in select f.id, f.familia_id, f.inicio from retuerto.fisio_citas f
            where (f.inicio at time zone 'Europe/Madrid')::date = v_manana and f.estado = 'confirmada' and f.familia_id is not null
              -- Si la acaba de pedir, ya tiene la confirmación.
              and f.created_at < p_ahora - interval '3 hours' loop
    c := null;
    c.tipo := 'recordatorio'; c.familia_id := r.familia_id; c.titulo := 'Mañana tienes cita de fisio';
    c.cuerpo := retuerto.push_cuando(r.inicio); c.url := '/mi-club/fisio'; c.etiqueta := 'cita-' || r.id;
    c.clave := format('cita:%s:%s', r.id, v_manana); c.caduca := r.inicio;
    perform retuerto.push_encolar(c);
  end loop;

  for r in select f.staff_id, count(*) as n, count(*) filter (where f.estado = 'pendiente') as pendientes, min(f.inicio) as desde, max(f.fin) as hasta
             from retuerto.fisio_citas f
            where (f.inicio at time zone 'Europe/Madrid')::date = v_manana and f.estado in ('pendiente', 'confirmada') group by f.staff_id loop
    c := null;
    c.tipo := 'fisio_resumen'; c.staff_id := r.staff_id;
    c.titulo := format('Mañana tienes %s %s', r.n, case when r.n = 1 then 'cita' else 'citas' end);
    c.cuerpo := format('De %s a %s%s', to_char(r.desde at time zone 'Europe/Madrid', 'HH24:MI'), to_char(r.hasta at time zone 'Europe/Madrid', 'HH24:MI'),
                       case when r.pendientes > 0 then format(' · %s por confirmar', r.pendientes) else '' end);
    c.url := '/gestion/fisio'; c.etiqueta := 'resumen-fisio'; c.clave := format('resumen:%s:%s', r.staff_id, v_manana);
    perform retuerto.push_encolar(c);
  end loop;
end;
$$;

-- Envío ------------------------------------------------------------------------------------
-- Reserva lo pendiente y lo devuelve por dispositivo. Dos envíos a la vez no cogen lo mismo;
-- si uno se corta a medias, a los 10 minutos se reintenta (hasta 3 veces).
create or replace function public.retuerto_servicio_push_reclamar()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_ids bigint[];
begin
  with elegidos as (
    select id from retuerto.push_cola
     where enviado_at is null and enviar_desde <= now() and caduca > now() and intentos < 3
       and (reclamado_at is null or reclamado_at < now() - interval '10 minutes')
     order by id limit 200 for update skip locked
  ), marcados as (
    update retuerto.push_cola q set reclamado_at = now(), intentos = q.intentos + 1 from elegidos e where q.id = e.id returning q.id
  ) select array_agg(id) into v_ids from marcados;
  if v_ids is null then return jsonb_build_object('ids', '[]'::jsonb, 'dispositivos', '[]'::jsonb); end if;
  return jsonb_build_object('ids', to_jsonb(v_ids), 'dispositivos', (
    select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth, 'avisos', a.avisos)), '[]')
      from (select x.dispositivo, jsonb_agg(jsonb_build_object('tipo', q.tipo, 'titulo', q.titulo, 'cuerpo', q.cuerpo, 'url', q.url, 'etiqueta', q.etiqueta, 'caduca', q.caduca) order by q.id) as avisos
              from retuerto.push_cola q cross join lateral retuerto.push_destinatarios(q) as x(dispositivo)
             where q.id = any (v_ids) group by x.dispositivo) a
      join retuerto.push_dispositivos d on d.id = a.dispositivo));
end;
$$;

create or replace function public.retuerto_servicio_push_cerrar(p_ids bigint[], p_bajas uuid[] default '{}')
returns void language plpgsql security definer set search_path = '' as $$
begin
  update retuerto.push_cola set enviado_at = now() where id = any (p_ids);
  -- El navegador ha dado de baja la suscripción (app desinstalada, permiso retirado).
  delete from retuerto.push_dispositivos where id = any (p_bajas);
end;
$$;

-- Permisos: solo service_role ----------------------------------------------------------------
do $$
declare
  f record;
begin
  for f in select p.oid::regprocedure as firma, n.nspname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where (n.nspname = 'public' and p.proname like 'retuerto\_servicio\_push\_%') or (n.nspname = 'retuerto' and p.proname like 'push\_%') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
    if f.nspname = 'public' then execute format('grant execute on function %s to service_role', f.firma); end if;
  end loop;
end;
$$;
