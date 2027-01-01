-- =============================================================================
-- SD Retuerto Sport — preguntas que el asistente de la web no ha entendido.
--   · Las escribe el servidor con service_role. Sin cuenta, IP ni dispositivo: solo el texto
--     (ya sin emails, teléfonos ni DNI: lib/asistente-registro.ts) y cuántas veces se repite.
--   · La junta, secretaría y comunicación las ven en /gestion/preguntas y las quitan al resolverlas.
--   · Se borran solas a los 90 días de la última vez.
-- Se revierte con supabase/rollback/20261226100000_retuerto.down.sql (todo el schema).
-- =============================================================================

create table retuerto.asistente_preguntas (
  id uuid primary key default gen_random_uuid(),
  -- Pregunta normalizada: agrupa las repetidas.
  clave text not null unique check (length(clave) between 3 and 200),
  pregunta text not null check (length(pregunta) between 3 and 200),
  veces integer not null default 1,
  ultima_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index asistente_preguntas_ultima_idx on retuerto.asistente_preguntas (ultima_at);

-- Solo lectura: se quitan únicamente con retuerto_asistente_quitar.
insert into retuerto.recursos (tabla, leer, escribir, orden, solo_lectura) values
  ('asistente_preguntas', '{presidencia,secretaria,comunicacion}', '{}', 'veces desc, ultima_at desc', true);
select retuerto.aplicar_politicas();

-- Servidor: apunta una pregunta. El chat es público, así que la tabla tiene tope.
create or replace function public.retuerto_servicio_asistente_registrar(p_clave text, p_pregunta text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from retuerto.asistente_preguntas where ultima_at < now() - interval '90 days';
  update retuerto.asistente_preguntas set veces = veces + 1, ultima_at = now() where clave = p_clave;
  if found or (select count(*) from retuerto.asistente_preguntas) >= 1000 then return; end if;
  insert into retuerto.asistente_preguntas (clave, pregunta) values (p_clave, p_pregunta)
  on conflict (clave) do update set veces = retuerto.asistente_preguntas.veces + 1, ultima_at = now();
end;
$$;

-- Panel: las más repetidas primero.
create or replace function public.retuerto_asistente_listar()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform retuerto.exigir_rol('{presidencia,secretaria,comunicacion}');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'pregunta', p.pregunta, 'veces', p.veces, 'ultima_at', p.ultima_at)
                                    order by p.veces desc, p.ultima_at desc), '[]')
            from (select * from retuerto.asistente_preguntas where ultima_at >= now() - interval '90 days'
                   order by veces desc, ultima_at desc limit 300) p);
end;
$$;

create or replace function public.retuerto_asistente_quitar(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform retuerto.exigir_rol('{presidencia,secretaria,comunicacion}');
  delete from retuerto.asistente_preguntas where id = p_id;
end;
$$;

revoke all on function public.retuerto_servicio_asistente_registrar(text, text), public.retuerto_asistente_listar(), public.retuerto_asistente_quitar(uuid) from public, anon, authenticated;
grant execute on function public.retuerto_servicio_asistente_registrar(text, text), public.retuerto_asistente_listar(), public.retuerto_asistente_quitar(uuid) to service_role;
grant execute on function public.retuerto_asistente_listar(), public.retuerto_asistente_quitar(uuid) to authenticated;
