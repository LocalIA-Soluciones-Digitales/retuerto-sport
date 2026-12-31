-- =============================================================================
-- Reversión COMPLETA de la gestión del club (todas las migraciones 20261226*):
-- borra el schema `retuerto` con todos sus datos y las RPC public.retuerto_*.
-- No toca nada de otros proyectos. IRREVERSIBLE: exporta antes los datos.
-- =============================================================================

do $$
declare
  f record;
begin
  for f in select p.oid::regprocedure as firma from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'retuerto\_%' loop
    execute format('drop function %s', f.firma);
  end loop;
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobname) from cron.job where jobname like 'retuerto-%';
  end if;
end;
$$;

drop schema if exists retuerto cascade;
