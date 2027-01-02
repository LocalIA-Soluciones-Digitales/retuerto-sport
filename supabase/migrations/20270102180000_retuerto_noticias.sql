-- =============================================================================
-- SD Retuerto Sport — Noticias de la web pública, editables desde el panel.
--   noticias        Lo que sale en la portada y en /anuncios (antes, ficheros de content/anuncios).
--   noticia_fotos   Sus fotos, reducidas por el navegador (JPEG de menos de 700 KB). Son públicas
--                   cuando la noticia está publicada; las de un borrador solo las ve quien escribe.
-- De momento escribe Presidencia / Junta. Para dárselo también a quien lleve las redes:
--   update retuerto.recursos set leer = leer || '{comunicacion}', escribir = escribir || '{comunicacion}' where tabla = 'noticias';
--   y añadir 'comunicacion' a la sección en lib/gestion/roles.ts y a `escribir` en lib/gestion/recursos.ts.
-- =============================================================================
create table retuerto.noticias (
  id uuid primary key default gen_random_uuid(),
  -- Dirección de la noticia (/anuncios/<slug>). Sale del título al crearla y ya no cambia: los enlaces compartidos siguen valiendo.
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  titulo text not null check (length(btrim(titulo)) between 1 and 160),
  resumen text not null default '' check (length(resumen) <= 400),
  cuerpo text not null default '' check (length(cuerpo) <= 30000),
  categoria text not null default 'Club' check (length(btrim(categoria)) between 1 and 40),
  -- Con fecha futura no sale hasta ese día.
  fecha date not null default (now() at time zone 'Europe/Madrid')::date,
  equipo_ids uuid[] not null default '{}',
  fotos uuid[] not null default '{}' check (cardinality(fotos) <= 6),
  fotos_autorizadas boolean not null default false,
  -- Foto de la web que se usa si no se sube ninguna.
  foto_web text check (foto_web ~ '^/fotos/[a-z0-9-]+\.webp$'),
  pie_foto text not null default '' check (length(pie_foto) <= 300),
  firma text not null default 'Redacción SD Retuerto Sport',
  destacada boolean not null default false,
  portada_hasta date,
  publicada boolean not null default true,
  autor_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table retuerto.noticia_fotos (
  id uuid primary key default gen_random_uuid(),
  noticia_id uuid references retuerto.noticias(id) on delete cascade,
  datos bytea not null check (octet_length(datos) between 100 and 716800),
  autor_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index noticia_fotos_noticia_idx on retuerto.noticia_fotos (noticia_id);

insert into retuerto.recursos (tabla, leer, escribir, orden, sensible) values
  ('noticias', '{presidencia}', '{presidencia}', 'fecha desc, created_at desc', false),
  ('noticia_fotos', '{}', '{}', 'created_at desc', true);

alter table retuerto.noticia_fotos enable row level security;
revoke all on retuerto.noticia_fotos from public, anon, authenticated;
grant all on retuerto.noticia_fotos to service_role;
alter table retuerto.noticias enable row level security;
create policy recurso_leer on retuerto.noticias for select to authenticated using (retuerto.puede('noticias', 'leer'));
create policy recurso_insertar on retuerto.noticias for insert to authenticated with check (retuerto.puede('noticias', 'escribir'));
create policy recurso_actualizar on retuerto.noticias for update to authenticated using (retuerto.puede('noticias', 'escribir')) with check (retuerto.puede('noticias', 'escribir'));
create policy recurso_borrar on retuerto.noticias for delete to authenticated using (retuerto.puede('noticias', 'escribir'));
revoke all on retuerto.noticias from public, anon;
grant select, insert, update, delete on retuerto.noticias to authenticated;
grant all on retuerto.noticias to service_role;
create trigger noticias_auditoria after insert or update or delete on retuerto.noticias for each row execute function retuerto.auditar();

create or replace function retuerto.noticia_preparar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_base text;
  v_n integer := 1;
begin
  if tg_op = 'UPDATE' then
    new.slug := old.slug;
  elsif new.slug is null then
    v_base := regexp_replace(translate(lower(new.titulo), 'áàâäéèêëíìîïóòôöúùûüñç', 'aaaaeeeeiiiioooouuuunc'), '[^a-z0-9]+', '-', 'g');
    v_base := coalesce(nullif(btrim(left(btrim(v_base, '-'), 70), '-'), ''), 'noticia');
    new.slug := v_base;
    while exists (select 1 from retuerto.noticias where slug = new.slug) loop
      v_n := v_n + 1;
      new.slug := v_base || '-' || v_n;
    end loop;
  end if;
  if new.publicada and cardinality(new.fotos) > 0 and not new.fotos_autorizadas then
    raise exception 'Antes de publicar, confirma que quienes salen en las fotos tienen la autorización de imagen.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger noticias_preparar before insert or update on retuerto.noticias for each row execute function retuerto.noticia_preparar();

-- Al guardar, las fotos quedan unidas a la noticia y las que se han quitado se borran.
create or replace function retuerto.noticia_unir_fotos()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_unidas integer;
begin
  update retuerto.noticia_fotos set noticia_id = new.id
   where id = any (new.fotos) and (noticia_id = new.id or (noticia_id is null and autor_id is not distinct from auth.uid()));
  get diagnostics v_unidas = row_count;
  if v_unidas <> cardinality(new.fotos) then
    raise exception 'Alguna foto ya no está disponible. Quítala y vuelve a subirla.' using errcode = '22023';
  end if;
  delete from retuerto.noticia_fotos where noticia_id = new.id and id <> all (new.fotos);
  return null;
end;
$$;
create trigger noticias_fotos after insert or update of fotos on retuerto.noticias for each row execute function retuerto.noticia_unir_fotos();
revoke all on function retuerto.noticia_preparar(), retuerto.noticia_unir_fotos() from public, anon, authenticated;

create or replace function public.retuerto_noticias_foto_subir(p_datos text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_datos bytea;
  v_id uuid;
begin
  if not retuerto.puede('noticias', 'escribir') then
    raise exception 'No tienes permiso para añadir fotos a las noticias' using errcode = '42501';
  end if;
  if length(coalesce(p_datos, '')) not between 100 and 960000 then
    raise exception 'La foto está vacía o pesa demasiado' using errcode = '22023';
  end if;
  v_datos := decode(p_datos, 'base64');
  if substring(v_datos from 1 for 3) <> '\xffd8ff'::bytea or octet_length(v_datos) > 716800 then
    raise exception 'La foto no es válida o pesa demasiado' using errcode = '22023';
  end if;
  delete from retuerto.noticia_fotos where noticia_id is null and created_at < now() - interval '1 day';
  if (select count(*) from retuerto.noticia_fotos where noticia_id is null and autor_id = auth.uid()) >= 60 then
    raise exception 'Has subido muchas fotos sin publicar. Inténtalo mañana.' using errcode = '54000';
  end if;
  insert into retuerto.noticia_fotos (datos) values (v_datos) returning id into v_id;
  return v_id;
end;
$$;

-- Foto en base64 para el panel (también las de borradores).
create or replace function public.retuerto_noticias_foto(p_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select encode(datos, 'base64') from retuerto.noticia_fotos
   where id = p_id and retuerto.puede('noticias', 'leer') and (noticia_id is not null or autor_id = auth.uid());
$$;

-- Lo público. Solo las llama el servidor web: nunca salen borradores ni noticias de otro día.
create or replace function public.retuerto_servicio_noticias()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', n.slug, 'titulo', n.titulo, 'resumen', n.resumen, 'cuerpo', n.cuerpo, 'categoria', n.categoria,
           'fecha', n.fecha, 'fotos', n.fotos, 'foto_web', n.foto_web, 'pie_foto', n.pie_foto, 'firma', n.firma, 'destacada', n.destacada, 'portada_hasta', n.portada_hasta,
           'equipos', (select coalesce(jsonb_agg(e.slug order by e.orden), '[]') from retuerto.equipos e where e.id = any (n.equipo_ids)))
           order by n.fecha desc, n.created_at desc), '[]')
    from retuerto.noticias n where n.publicada and n.fecha <= (now() at time zone 'Europe/Madrid')::date;
$$;
create or replace function public.retuerto_servicio_noticia_foto(p_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select encode(f.datos, 'base64') from retuerto.noticia_fotos f join retuerto.noticias n on n.id = f.noticia_id
   where f.id = p_id and n.publicada and n.fecha <= (now() at time zone 'Europe/Madrid')::date;
$$;

revoke all on function public.retuerto_noticias_foto_subir(text), public.retuerto_noticias_foto(uuid), public.retuerto_servicio_noticias(), public.retuerto_servicio_noticia_foto(uuid) from public, anon, authenticated;
grant execute on function public.retuerto_noticias_foto_subir(text), public.retuerto_noticias_foto(uuid) to authenticated, service_role;
grant execute on function public.retuerto_servicio_noticias(), public.retuerto_servicio_noticia_foto(uuid) to service_role;

-- La noticia que ya había (content/anuncios/bienvenida.md), con su misma dirección.
insert into retuerto.noticias (slug, titulo, fecha, categoria, destacada, resumen, foto_web, pie_foto, cuerpo) values
  ('bienvenida', 'Bienvenidos a la nueva web del Retuerto Sport', '2026-12-26', 'Club', true, 'Partidos, resultados, clasificaciones y estadísticas de todos nuestros equipos, actualizados a diario desde la federación.', '/fotos/celebracion.webp', 'El Retuerto celebra un gol en Ibarreta. La web reúne a todos los equipos del club, del primer equipo a los benjamines.',
'Estrenamos web. Aquí encontraréis la **agenda de partidos** de todos los equipos del club, desde el primer equipo hasta los benjamines, con sus **resultados**, **clasificaciones** y **estadísticas**.

Los datos deportivos se actualizan automáticamente cada día a partir de la [Federación Vizcaína de Fútbol](https://www.fvf-bff.eus/), así que no hace falta esperar a que nadie los cuelgue a mano.

## Todos los equipos en un mismo sitio

En **Equipos** eliges un equipo y lo tienes todo: el próximo partido con la cuenta atrás, cómo va en la liga, la clasificación, los resultados jornada a jornada, la plantilla y las estadísticas de la temporada.

## Cada partido, con su ficha

Cada partido tiene su propia ficha, como en las páginas de fútbol profesional: alineaciones sobre el campo, cambios, tarjetas y goles minuto a minuto, sacados del acta oficial.

> Del primer equipo a los benjamines: toda la cantera del Retuerto, en el bolsillo.

## Hecha para el móvil

- Marca tus equipos con la estrella para verlos primero en la portada.
- Añade los partidos a tu calendario con un toque.
- Puedes instalar la web en el móvil como una aplicación desde el menú del navegador.');
