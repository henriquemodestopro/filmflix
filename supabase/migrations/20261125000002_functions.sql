-- FilmFlix — funções, gatilhos e RPCs

-- Papéis (security definer + search_path fixo para evitar sequestro de função)
create or replace function public.has_role(p_role public.app_role) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = p_role);
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.has_role('admin');
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role in ('admin', 'editor'));
$$;

-- Perfil criado automaticamente no cadastro (sem papel administrativo)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Analytics agregados: sem IP/usuário; chamados pela API do servidor
create or replace function public.increment_search(p_term text, p_region text, p_results integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_term is null or length(p_term) < 2 or length(p_term) > 100 or p_region !~ '^[a-z]{2}$' then return; end if;
  insert into public.search_analytics (day, term, region, count, last_results)
  values (current_date, lower(p_term), p_region, 1, p_results)
  on conflict (day, term, region) do update set count = search_analytics.count + 1, last_results = excluded.last_results;
end $$;

create or replace function public.increment_click(p_provider text, p_title_type public.media_type, p_tmdb_id integer, p_region text, p_offer_type public.monetization, p_sponsored boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_provider is null or length(p_provider) > 80 or p_region !~ '^[a-z]{2}$' or p_tmdb_id <= 0 then return; end if;
  insert into public.click_analytics (day, provider, title_type, tmdb_id, region, offer_type, sponsored, count)
  values (current_date, p_provider, p_title_type, p_tmdb_id, p_region, p_offer_type, coalesce(p_sponsored, false), 1)
  on conflict (day, provider, title_type, tmdb_id, region, offer_type, sponsored) do update set count = click_analytics.count + 1;
end $$;

-- Redirecionamentos: achata cadeias (A→B, B→C ⇒ A→C) e bloqueia loops
create or replace function public.seo_redirects_guard() returns trigger
language plpgsql as $$
declare
  hop text := new.to_path;
  steps integer := 0;
begin
  loop
    if hop = new.from_path then
      raise exception 'redirect loop detected: % -> %', new.from_path, new.to_path using errcode = 'check_violation';
    end if;
    select to_path into hop from public.seo_redirects where from_path = hop and active and id <> new.id;
    exit when not found;
    new.to_path := hop;
    steps := steps + 1;
    if steps > 20 then raise exception 'redirect chain too long' using errcode = 'check_violation'; end if;
  end loop;
  -- Redirecionamentos existentes que apontavam para o antigo destino passam a apontar para o final
  update public.seo_redirects set to_path = new.to_path where to_path = new.from_path and id <> new.id;
  return new;
end $$;

drop trigger if exists trg_seo_redirects_guard on public.seo_redirects;
create trigger trg_seo_redirects_guard before insert or update of from_path, to_path, active on public.seo_redirects
for each row execute function public.seo_redirects_guard();

-- Lock de jobs de sincronização (idempotência + concorrência limitada)
create or replace function public.acquire_sync_lock(p_job_type text, p_region text, p_ttl_seconds integer default 900)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
begin
  if exists (
    select 1 from public.sync_jobs
    where job_type = p_job_type and coalesce(region, '') = coalesce(p_region, '')
      and status = 'running' and locked_until > now()
  ) then
    return null;
  end if;
  insert into public.sync_jobs (job_type, region, status, attempts, locked_until, started_at, idempotency_key)
  values (p_job_type, p_region, 'running', 1, now() + make_interval(secs => p_ttl_seconds), now(),
          p_job_type || ':' || coalesce(p_region, '*') || ':' || to_char(now(), 'YYYYMMDDHH24MI'))
  on conflict (idempotency_key) do nothing
  returning id into v_id;
  return v_id;
end $$;

-- Publicação agendada de artigos (chamada pelo cron)
create or replace function public.publish_scheduled_articles() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  update public.articles
     set status = 'published', published_at = coalesce(published_at, scheduled_at)
   where status = 'scheduled' and scheduled_at <= now() and reviewed_by is not null;
  get diagnostics n = row_count;
  return n;
end $$;
