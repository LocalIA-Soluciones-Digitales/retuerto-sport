-- =============================================================================
-- SD Retuerto Sport — Fotos y carteles en los anuncios del tablón.
--   avisos.imagenes   Ids de las imágenes, en el orden en que se ven (la primera es la portada).
--   aviso_imagenes    Las imágenes, ya reducidas por el navegador (JPEG de menos de 700 KB).
-- Están aquí y no en un enlace público porque pueden salir menores: solo las ve quien puede
-- ver el anuncio. La tabla no se lee ni se escribe directamente, solo con las RPC de abajo.
-- =============================================================================
create table retuerto.aviso_imagenes (
  id uuid primary key default gen_random_uuid(),
  -- null: subida, pero el anuncio todavía no se ha guardado.
  aviso_id uuid references retuerto.avisos(id) on delete cascade,
  datos bytea not null check (octet_length(datos) between 100 and 716800),
  autor_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index aviso_imagenes_aviso_idx on retuerto.aviso_imagenes (aviso_id);
alter table retuerto.aviso_imagenes enable row level security;
revoke all on retuerto.aviso_imagenes from public, anon, authenticated;
grant all on retuerto.aviso_imagenes to service_role;
-- Registrada sin ningún rol (y sensible: tampoco admin), por si una migración futura vuelve a aplicar las políticas.
insert into retuerto.recursos (tabla, leer, escribir, sensible) values ('aviso_imagenes', '{}', '{}', true);

alter table retuerto.avisos add column imagenes uuid[] not null default '{}' check (cardinality(imagenes) <= 6);

-- Al guardar el anuncio, sus imágenes quedan unidas a él y las que se han quitado se borran.
create or replace function retuerto.aviso_unir_imagenes()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_unidas integer;
begin
  update retuerto.aviso_imagenes set aviso_id = new.id
   where id = any (new.imagenes) and (aviso_id = new.id or (aviso_id is null and autor_id is not distinct from auth.uid()));
  get diagnostics v_unidas = row_count;
  -- También falla si hay una repetida o es de otro anuncio.
  if v_unidas <> cardinality(new.imagenes) then
    raise exception 'Alguna foto ya no está disponible. Quítala y vuelve a subirla.' using errcode = '22023';
  end if;
  delete from retuerto.aviso_imagenes where aviso_id = new.id and id <> all (new.imagenes);
  return null;
end;
$$;
revoke all on function retuerto.aviso_unir_imagenes() from public, anon, authenticated;
create trigger avisos_imagenes after insert or update of imagenes on retuerto.avisos for each row execute function retuerto.aviso_unir_imagenes();

-- Sube una imagen (base64) y devuelve su id, que luego se guarda en avisos.imagenes.
create or replace function public.retuerto_avisos_imagen_subir(p_datos text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_datos bytea;
  v_id uuid;
begin
  if not retuerto.puede('avisos', 'escribir') then
    raise exception 'No tienes permiso para añadir fotos a los anuncios' using errcode = '42501';
  end if;
  if length(coalesce(p_datos, '')) not between 100 and 960000 then
    raise exception 'La foto está vacía o pesa demasiado' using errcode = '22023';
  end if;
  v_datos := decode(p_datos, 'base64');
  if substring(v_datos from 1 for 3) <> '\xffd8ff'::bytea or octet_length(v_datos) > 716800 then
    raise exception 'La foto no es válida o pesa demasiado' using errcode = '22023';
  end if;
  -- Las que se subieron y nunca se llegaron a publicar.
  delete from retuerto.aviso_imagenes where aviso_id is null and created_at < now() - interval '1 day';
  if (select count(*) from retuerto.aviso_imagenes where aviso_id is null and autor_id = auth.uid()) >= 60 then
    raise exception 'Has subido muchas fotos sin publicar. Inténtalo mañana.' using errcode = '54000';
  end if;
  insert into retuerto.aviso_imagenes (datos) values (v_datos) returning id into v_id;
  return v_id;
end;
$$;

-- Una imagen en base64, o null si no existe o quien la pide no puede ver ese anuncio.
create or replace function public.retuerto_avisos_imagen(p_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select encode(i.datos, 'base64')
    from retuerto.aviso_imagenes i left join retuerto.avisos a on a.id = i.aviso_id
   where i.id = p_id
     and case when a.id is null then i.autor_id = auth.uid()
              else retuerto.puede('avisos', 'leer')
                or (retuerto.mi_familia_id() is not null and a.publicado
                    and (a.caduca is null or a.caduca >= (now() at time zone 'Europe/Madrid')::date)
                    and (a.destino = 'familias' or (a.destino = 'equipo' and a.equipo_id in (
                          select equipo_id from retuerto.jugadores where familia_id = retuerto.mi_familia_id() and activo)))) end;
$$;
revoke all on function public.retuerto_avisos_imagen_subir(text), public.retuerto_avisos_imagen(uuid) from public, anon;
grant execute on function public.retuerto_avisos_imagen_subir(text), public.retuerto_avisos_imagen(uuid) to authenticated, service_role;

-- El inicio de «Mi club», igual que antes y con las imágenes de cada anuncio.
create or replace function public.retuerto_portal_inicio()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
  v_hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  return jsonb_build_object(
    'familia', (select jsonb_build_object('id', f.id, 'nombre', f.nombre, 'socio', f.socio, 'numero_socio', f.numero_socio) from retuerto.familias f where f.id = v_familia),
    'jugadores', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'nombre', j.nombre, 'apellidos', j.apellidos, 'dorsal', j.dorsal,
                    'equipo', e.nombre, 'equipo_slug', e.slug, 'estado_medico', j.estado_medico,
                    'documentos', (select coalesce(jsonb_agg(jsonb_build_object('tipo', d.tipo, 'estado', d.estado, 'caduca', d.caduca) order by d.tipo), '[]')
                                     from retuerto.documentos d where d.jugador_id = j.id)) order by j.fecha_nacimiento nulls last, j.nombre), '[]')
                    from retuerto.jugadores j left join retuerto.equipos e on e.id = j.equipo_id where j.familia_id = v_familia and j.activo),
    'pendiente_centimos', (select coalesce(sum(importe_centimos), 0) from retuerto.cargos where familia_id = v_familia and estado = 'pendiente'),
    'proximas_citas', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'inicio', c.inicio, 'estado', c.estado, 'jugador', j.nombre, 'tipo', t.nombre) order by c.inicio), '[]')
                         from retuerto.fisio_citas c left join retuerto.jugadores j on j.id = c.jugador_id left join retuerto.fisio_tipos t on t.id = c.tipo_id
                        where c.familia_id = v_familia and c.inicio >= now() and c.estado in ('pendiente', 'confirmada')),
    'avisos', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'titulo', a.titulo, 'cuerpo', a.cuerpo, 'fijado', a.fijado, 'imagenes', a.imagenes,
                 'equipo', e.nombre, 'created_at', a.created_at) order by a.fijado desc, a.created_at desc), '[]')
                 from retuerto.avisos a left join retuerto.equipos e on e.id = a.equipo_id
                where a.publicado and (a.caduca is null or a.caduca >= v_hoy)
                  and (a.destino = 'familias' or (a.destino = 'equipo' and a.equipo_id in (select equipo_id from retuerto.jugadores where familia_id = v_familia and activo)))),
    'notificaciones', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'titulo', n.titulo, 'cuerpo', n.cuerpo, 'enlace', n.enlace, 'leida', n.leida, 'created_at', n.created_at) order by n.created_at desc), '[]')
                         from (select * from retuerto.notificaciones where familia_id = v_familia order by created_at desc limit 20) n));
end;
$$;
