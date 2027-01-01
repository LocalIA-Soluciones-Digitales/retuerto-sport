-- =============================================================================
-- SD Retuerto Sport — las preguntas del chat las ve y las quita solo administración.
--   Lista de roles vacía = solo admin. Las políticas leen retuerto.recursos: no hay que regenerarlas.
-- =============================================================================

update retuerto.recursos set leer = '{}' where tabla = 'asistente_preguntas';

create or replace function public.retuerto_asistente_listar()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform retuerto.exigir_rol('{}');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'pregunta', p.pregunta, 'veces', p.veces, 'ultima_at', p.ultima_at)
                                    order by p.veces desc, p.ultima_at desc), '[]')
            from (select * from retuerto.asistente_preguntas where ultima_at >= now() - interval '90 days'
                   order by veces desc, ultima_at desc limit 300) p);
end;
$$;

create or replace function public.retuerto_asistente_quitar(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform retuerto.exigir_rol('{}');
  delete from retuerto.asistente_preguntas where id = p_id;
end;
$$;
