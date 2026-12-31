-- =============================================================================
-- SD Retuerto Sport — lanzar a su hora la sincronización con la federación
-- -----------------------------------------------------------------------------
-- El horario de GitHub Actions no es fiable: se salta la mayoría de las ejecuciones. Esta tarea
-- le pide a GitHub que la lance ahora. El trabajo (y sus límites) sigue en sync-fvf.yml.
--
-- El permiso de GitHub se guarda cifrado en Vault con el nombre `retuerto_github_token`: un token
-- «fine-grained» limitado a este repositorio con Actions: Read and write. Sin él, no hace nada.
-- Para ver el resultado: select * from cron.job_run_details / net._http_response.
-- =============================================================================

create or replace function retuerto.lanzar_sincronizacion()
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_token text;
begin
  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'retuerto_github_token';
  if coalesce(btrim(v_token), '') = '' then return null; end if;
  return net.http_post(
    url := 'https://api.github.com/repos/LocalIA-Soluciones-Digitales/retuerto-sport/actions/workflows/sync-fvf.yml/dispatches',
    body := '{"ref": "main"}'::jsonb,
    headers := jsonb_build_object('Authorization', 'Bearer ' || btrim(v_token), 'Accept', 'application/vnd.github+json',
                                  'Content-Type', 'application/json', 'User-Agent', 'retuerto-sport', 'X-GitHub-Api-Version', '2022-11-28'),
    timeout_milliseconds := 15000);
end;
$$;
revoke all on function retuerto.lanzar_sincronizacion() from public, anon, authenticated, service_role;

-- Mismo horario que sync-fvf.yml, en UTC. En local (PGlite) no hay pg_cron.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('retuerto-sync-finde', '5 6-21 * * 0,6', 'select retuerto.lanzar_sincronizacion()');
    perform cron.schedule('retuerto-sync-semana', '5 6-21/3 * * 1-5', 'select retuerto.lanzar_sincronizacion()');
  end if;
end;
$$;
