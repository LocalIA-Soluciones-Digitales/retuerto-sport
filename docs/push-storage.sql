-- Install only in a dedicated LAB database. No access for anon or authenticated.
begin;
create table public.retuerto_push_config(id boolean primary key check(id), secret_hash text not null);
alter table public.retuerto_push_config enable row level security;
revoke all on public.retuerto_push_config from public,anon,authenticated;
grant select on public.retuerto_push_config to service_role;
create table public.retuerto_push_installations (
 id text primary key, endpoint text not null unique, subscription jsonb not null,
 favorite text, updated_at timestamptz not null default now()
);
create table public.retuerto_push_limits (
 bucket text primary key, window_start timestamptz not null, requests integer not null
);
alter table public.retuerto_push_limits enable row level security;
revoke all on public.retuerto_push_limits from public,anon,authenticated;
grant select,insert,update,delete on public.retuerto_push_limits to service_role;
create function public.retuerto_push_rate(bucket_id text, max_requests integer) returns boolean language plpgsql security invoker set search_path = '' as $$
declare used integer;
begin
 insert into public.retuerto_push_limits(bucket,window_start,requests) values(bucket_id,now(),1)
 on conflict(bucket) do update set
 requests=case when retuerto_push_limits.window_start <= now()-interval '1 minute' then 1 else retuerto_push_limits.requests+1 end,
 window_start=case when retuerto_push_limits.window_start <= now()-interval '1 minute' then now() else retuerto_push_limits.window_start end
 returning requests into used;
 return used <= max_requests;
end $$;
revoke all on function public.retuerto_push_rate(text,integer) from public,anon,authenticated;
grant execute on function public.retuerto_push_rate(text,integer) to service_role;
create table public.retuerto_push_seen (
 key text primary key, version text not null
);
create table public.retuerto_push_state (id boolean primary key check(id), initialized boolean not null);
create table public.retuerto_push_deliveries (
 id uuid primary key default gen_random_uuid(), installation_id text not null references public.retuerto_push_installations(id) on delete cascade,
 event_key text not null, team_id text, title text not null, body text not null, url text not null,
 state text not null default 'queued' check(state in ('queued','sending','sent','failed')),
 attempts integer not null default 0, next_try timestamptz not null default now(), created_at timestamptz not null default now()
);
create index retuerto_push_delivery_queue on public.retuerto_push_deliveries(state,next_try);
create index retuerto_push_favorite on public.retuerto_push_installations(favorite);
alter table public.retuerto_push_installations enable row level security;
alter table public.retuerto_push_seen enable row level security;
alter table public.retuerto_push_state enable row level security;
alter table public.retuerto_push_deliveries enable row level security;
revoke all on public.retuerto_push_installations,public.retuerto_push_seen,public.retuerto_push_state,public.retuerto_push_deliveries from public,anon,authenticated;
grant select,insert,update,delete on public.retuerto_push_installations,public.retuerto_push_seen,public.retuerto_push_state,public.retuerto_push_deliveries to service_role;
create function public.retuerto_push_ingest(events jsonb) returns void language plpgsql security invoker set search_path = '' as $$
declare e record; first_run boolean; changed boolean;
begin
 perform pg_advisory_xact_lock(946031);
 first_run := not exists(select 1 from public.retuerto_push_state);
 for e in select * from jsonb_to_recordset(events) as x(key text,version text,team_id text,title text,body text,url text) loop
   changed := not exists(select 1 from public.retuerto_push_seen s where s.key=e.key and s.version=e.version);
   if changed then
     insert into public.retuerto_push_seen values(e.key,e.version) on conflict(key) do update set version=excluded.version;
     if not first_run then
       -- Drop superseded queued messages; no historical blast on first run.
       delete from public.retuerto_push_deliveries where event_key=e.key and state='queued';
       insert into public.retuerto_push_deliveries(installation_id,event_key,team_id,title,body,url)
       select i.id,e.key,e.team_id,e.title,e.body,left(e.url,200) from public.retuerto_push_installations i where e.team_id is null or i.favorite=e.team_id;
     end if;
   end if;
 end loop;
 insert into public.retuerto_push_state values(true,true) on conflict do nothing;
 delete from public.retuerto_push_deliveries where created_at < now() - interval '7 days';
 delete from public.retuerto_push_limits where window_start < now()-interval '1 day';
 delete from public.retuerto_push_installations where updated_at < now()-interval '180 days';
end $$;
create function public.retuerto_push_claim() returns table(delivery_id uuid,installation_id text,subscription jsonb,title text,body text,url text,event_key text,attempts integer)
language sql security invoker set search_path = '' as $$
 with ready as (
  select d.id from public.retuerto_push_deliveries d join public.retuerto_push_installations i on i.id=d.installation_id
  where d.state in ('queued','sending') and d.next_try <= now() and d.attempts < 3 and d.created_at > now()-interval '1 day'
   and (d.team_id is null or i.favorite=d.team_id)
  order by d.created_at limit 20 for update of d skip locked
 ), claimed as (
  update public.retuerto_push_deliveries d set state='sending',attempts=d.attempts+1,next_try=now()+interval '5 minutes'
  from ready where d.id=ready.id returning d.*
 )
 select c.id,c.installation_id,i.subscription,c.title,c.body,c.url,c.event_key,c.attempts from claimed c join public.retuerto_push_installations i on i.id=c.installation_id;
$$;
revoke all on function public.retuerto_push_ingest(jsonb),public.retuerto_push_claim() from public,anon,authenticated;
grant execute on function public.retuerto_push_ingest(jsonb),public.retuerto_push_claim() to service_role;
commit;
