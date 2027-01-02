-- Revierte 20270102160000_retuerto_avisos_imagenes.sql. Se pierden las fotos de los anuncios.
drop trigger if exists avisos_imagenes on retuerto.avisos;
drop function if exists retuerto.aviso_unir_imagenes();
drop function if exists public.retuerto_avisos_imagen_subir(text);
drop function if exists public.retuerto_avisos_imagen(uuid);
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
    'avisos', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'titulo', a.titulo, 'cuerpo', a.cuerpo, 'fijado', a.fijado,
                 'equipo', e.nombre, 'created_at', a.created_at) order by a.fijado desc, a.created_at desc), '[]')
                 from retuerto.avisos a left join retuerto.equipos e on e.id = a.equipo_id
                where a.publicado and (a.caduca is null or a.caduca >= v_hoy)
                  and (a.destino = 'familias' or (a.destino = 'equipo' and a.equipo_id in (select equipo_id from retuerto.jugadores where familia_id = v_familia and activo)))),
    'notificaciones', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'titulo', n.titulo, 'cuerpo', n.cuerpo, 'enlace', n.enlace, 'leida', n.leida, 'created_at', n.created_at) order by n.created_at desc), '[]')
                         from (select * from retuerto.notificaciones where familia_id = v_familia order by created_at desc limit 20) n));
end;
$$;
alter table retuerto.avisos drop column if exists imagenes;
delete from retuerto.recursos where tabla = 'aviso_imagenes';
drop table if exists retuerto.aviso_imagenes;
