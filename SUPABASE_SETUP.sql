-- =============================================================================
-- FilmFlix — SUPABASE_SETUP.sql (GERADO por scripts/build-supabase-setup.mjs; não edite à mão)
--
-- Banco completo: tabelas, relacionamentos (FKs), índices, funções, gatilhos, RLS,
-- privilégios e dados de referência. Equivale às migrations em supabase/migrations:
--   • 20261125000001_core_schema.sql
--   • 20261125000002_functions.sql
--   • 20261125000003_rls_policies.sql
--   • 20261125000004_reference_seed.sql
--   • 20261125000005_omdb_imports.sql
--   • 20261125000006_admin_without_secret.sql
--
-- COMO USAR: Supabase → SQL Editor → New query → cole TODO este arquivo → Run.
-- Execute UMA vez em um projeto novo. Roda em uma única transação: se algo falhar,
-- nada é aplicado. Se as migrations já foram aplicadas antes (CLI "db push"), NÃO
-- execute este arquivo — aplique apenas as migrations novas.
-- Nenhuma chave ou segredo é necessário/armazenado aqui.
-- =============================================================================

begin;

-- >>>>>>>>>> 20261125000001_core_schema.sql
-- FilmFlix — esquema principal
-- Convenções: PK uuid (gen_random_uuid) ou natural; timestamps timestamptz; IDs externos
-- (TMDB) nunca são PK sozinhos: filmes e séries podem compartilhar o mesmo número na TMDB,
-- então a unicidade é (media_type, tmdb_id).

-- gen_random_uuid() é nativo no PostgreSQL 13+ (sem extensão).

-- ---------- Tipos ----------
do $$ begin
  create type public.media_type as enum ('movie', 'tv');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.monetization as enum ('subscription', 'free', 'ads', 'rent', 'buy');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.article_status as enum ('draft', 'scheduled', 'published', 'archived');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.app_role as enum ('admin', 'editor');
exception when duplicate_object then null; end $$;

-- ---------- Utilitários ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- Referência ----------
create table if not exists public.countries (
  code char(2) primary key check (code ~ '^[A-Z]{2}$'),
  name_pt text not null,
  name_en text not null
);

create table if not exists public.languages (
  code varchar(8) primary key check (code ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  name_pt text not null,
  name_en text not null
);

create table if not exists public.genres (
  id serial primary key,
  tmdb_id integer not null,
  media_type public.media_type not null,
  created_at timestamptz not null default now(),
  unique (media_type, tmdb_id)
);

create table if not exists public.genre_translations (
  genre_id integer not null references public.genres (id) on delete cascade,
  locale varchar(8) not null,
  name text not null check (length(name) between 1 and 80),
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  primary key (genre_id, locale)
);

create table if not exists public.streaming_providers (
  id serial primary key,
  tmdb_provider_id integer unique,
  name text not null check (length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  logo_path text,
  homepage_url text check (homepage_url is null or homepage_url ~ '^https://'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_providers_updated before update on public.streaming_providers for each row execute function public.set_updated_at();

-- ---------- Catálogo ----------
create table if not exists public.titles (
  id uuid primary key default gen_random_uuid(),
  media_type public.media_type not null,
  tmdb_id integer not null check (tmdb_id > 0),
  imdb_id text check (imdb_id is null or imdb_id ~ '^tt\d{5,10}$'),
  original_title text not null,
  original_language varchar(8),
  release_date date,
  poster_path text,
  backdrop_path text,
  tmdb_rating numeric(3, 1) check (tmdb_rating is null or tmdb_rating between 0 and 10),
  tmdb_vote_count integer check (tmdb_vote_count is null or tmdb_vote_count >= 0),
  popularity numeric(12, 3),
  is_published boolean not null default false,
  is_featured boolean not null default false,
  published_at timestamptz,
  last_synced_at timestamptz,
  is_stale boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (media_type, tmdb_id),
  check (not is_published or published_at is not null)
);
create index if not exists idx_titles_published on public.titles (is_published, published_at desc);
create index if not exists idx_titles_popularity on public.titles (media_type, popularity desc) where is_published;
create index if not exists idx_titles_sync on public.titles (last_synced_at nulls first);
create trigger trg_titles_updated before update on public.titles for each row execute function public.set_updated_at();

create table if not exists public.title_translations (
  title_id uuid not null references public.titles (id) on delete cascade,
  locale varchar(8) not null,
  title text not null check (length(title) between 1 and 300),
  overview text,
  tagline text,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  updated_at timestamptz not null default now(),
  primary key (title_id, locale)
);
create index if not exists idx_title_translations_slug on public.title_translations (locale, slug);
-- Busca sem acento (normalização feita pela aplicação; índice trigram opcional — ver docs)

create table if not exists public.movies (
  title_id uuid primary key references public.titles (id) on delete cascade,
  runtime integer check (runtime is null or runtime between 1 and 1500),
  status text
);

create table if not exists public.tv_shows (
  title_id uuid primary key references public.titles (id) on delete cascade,
  number_of_seasons integer check (number_of_seasons is null or number_of_seasons >= 0),
  number_of_episodes integer check (number_of_episodes is null or number_of_episodes >= 0),
  status text,
  first_air_date date,
  last_air_date date,
  in_production boolean
);

create table if not exists public.seasons (
  id uuid primary key default gen_random_uuid(),
  tv_title_id uuid not null references public.tv_shows (title_id) on delete cascade,
  season_number integer not null check (season_number >= 0),
  name text,
  overview text,
  air_date date,
  episode_count integer,
  poster_path text,
  unique (tv_title_id, season_number)
);

create table if not exists public.episodes (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons (id) on delete cascade,
  episode_number integer not null check (episode_number >= 0),
  name text,
  overview text,
  air_date date,
  runtime integer,
  still_path text,
  unique (season_id, episode_number)
);

create table if not exists public.title_genres (
  title_id uuid not null references public.titles (id) on delete cascade,
  genre_id integer not null references public.genres (id) on delete cascade,
  primary key (title_id, genre_id)
);
create index if not exists idx_title_genres_genre on public.title_genres (genre_id);

create table if not exists public.title_countries (
  title_id uuid not null references public.titles (id) on delete cascade,
  country_code char(2) not null references public.countries (code),
  primary key (title_id, country_code)
);

-- Ofertas: guardam somente o que a fonte forneceu (nulos permitidos) + fonte e data.
create table if not exists public.streaming_offers (
  id uuid primary key default gen_random_uuid(),
  title_id uuid not null references public.titles (id) on delete cascade,
  provider_id integer not null references public.streaming_providers (id) on delete cascade,
  region char(2) not null check (region ~ '^[A-Z]{2}$'),
  monetization public.monetization not null,
  price numeric(10, 2) check (price is null or price >= 0),
  currency char(3) check (currency is null or currency ~ '^[A-Z]{3}$'),
  quality text,
  audio_languages text[],
  subtitle_languages text[],
  url text check (url is null or url ~ '^https://'),
  url_kind text check (url_kind is null or url_kind in ('direct', 'aggregator')),
  source text not null check (source in ('tmdb', 'watchmode', 'justwatch')),
  fetched_at timestamptz not null default now(),
  is_stale boolean not null default false,
  unique (title_id, provider_id, region, monetization, source),
  check (price is null or currency is not null)
);
create index if not exists idx_offers_lookup on public.streaming_offers (title_id, region);
create index if not exists idx_offers_provider on public.streaming_offers (provider_id, region);

-- ---------- Usuários ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or length(display_name) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

-- Papéis só podem ser concedidos por administradores (RLS) ou pela chave secreta.
create table if not exists public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- Listas referenciam (media_type, tmdb_id) e guardam um snapshot mínimo para exibição,
-- permitindo salvar títulos ainda não importados para a tabela titles.
create table if not exists public.favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  media_type public.media_type not null,
  tmdb_id integer not null check (tmdb_id > 0),
  title text not null check (length(title) <= 300),
  poster_path text check (poster_path is null or length(poster_path) <= 200),
  year integer check (year is null or year between 1874 and 2100),
  created_at timestamptz not null default now(),
  primary key (user_id, media_type, tmdb_id)
);

create table if not exists public.watchlist (like public.favorites including all);
alter table public.watchlist drop constraint if exists watchlist_user_id_fkey;
alter table public.watchlist add constraint watchlist_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade;

create table if not exists public.watched_titles (
  user_id uuid not null references auth.users (id) on delete cascade,
  media_type public.media_type not null,
  tmdb_id integer not null check (tmdb_id > 0),
  watched_at timestamptz not null default now(),
  primary key (user_id, media_type, tmdb_id)
);

create table if not exists public.watched_episodes (
  user_id uuid not null references auth.users (id) on delete cascade,
  tmdb_id integer not null check (tmdb_id > 0),
  season_number integer not null check (season_number >= 0),
  episode_number integer not null check (episode_number >= 0),
  watched_at timestamptz not null default now(),
  primary key (user_id, tmdb_id, season_number, episode_number)
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  favorite_genres integer[] not null default '{}' check (cardinality(favorite_genres) <= 50),
  favorite_providers integer[] not null default '{}' check (cardinality(favorite_providers) <= 100),
  region varchar(2),
  locale varchar(8),
  keep_search_history boolean not null default true,
  updated_at timestamptz not null default now()
);
create trigger trg_prefs_updated before update on public.user_preferences for each row execute function public.set_updated_at();

-- ---------- Editorial ----------
create table if not exists public.article_categories (
  id serial primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_pt text not null,
  name_en text not null
);

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  category_id integer references public.article_categories (id) on delete set null,
  status public.article_status not null default 'draft',
  author_id uuid references auth.users (id) on delete set null,
  author_name text check (author_name is null or length(author_name) <= 120),
  cover_url text check (cover_url is null or cover_url ~ '^https://'),
  tags text[] not null default '{}',
  related_titles jsonb not null default '[]'::jsonb check (jsonb_typeof(related_titles) = 'array'),
  published_at timestamptz,
  scheduled_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Publicação exige revisão editorial registrada
  check (status <> 'published' or (published_at is not null and reviewed_by is not null)),
  check (status <> 'scheduled' or scheduled_at is not null)
);
create index if not exists idx_articles_published on public.articles (status, published_at desc);
create index if not exists idx_articles_related on public.articles using gin (related_titles jsonb_path_ops);
create trigger trg_articles_updated before update on public.articles for each row execute function public.set_updated_at();

create table if not exists public.article_translations (
  article_id uuid not null references public.articles (id) on delete cascade,
  locale varchar(8) not null,
  slug text not null check (slug ~ '^[a-z0-9-]+$' and length(slug) <= 120),
  title text not null check (length(title) between 1 and 200),
  excerpt text check (excerpt is null or length(excerpt) <= 400),
  body_markdown text not null default '',
  cover_alt text,
  meta_title text check (meta_title is null or length(meta_title) <= 120),
  meta_description text check (meta_description is null or length(meta_description) <= 320),
  focus_keyword text,
  canonical_url text check (canonical_url is null or canonical_url ~ '^https://'),
  noindex boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (article_id, locale),
  unique (locale, slug)
);

-- ---------- Comercial ----------
create table if not exists public.advertisements (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  network text not null check (network in ('adsense', 'ezoic', 'mediavine', 'raptive', 'adsterra', 'direct')),
  placement text not null check (placement in ('below-hero', 'between-sections', 'sidebar', 'detail', 'article')),
  ad_slot_id text check (ad_slot_id is null or ad_slot_id ~ '^[0-9A-Za-z_-]{1,64}$'),
  device text not null default 'all' check (device in ('all', 'mobile', 'desktop')),
  regions text[] not null default '{}',
  page_types text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'active', 'paused')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create trigger trg_ads_updated before update on public.advertisements for each row execute function public.set_updated_at();

create table if not exists public.affiliate_links (
  id uuid primary key default gen_random_uuid(),
  partner text not null,
  provider_name text not null,
  provider_id integer references public.streaming_providers (id) on delete set null,
  region varchar(2) not null check (region ~ '^[a-z]{2}$'),
  official_url text not null check (official_url ~ '^https://'),
  authorized_url text not null check (authorized_url ~ '^https://'),
  allowed_hosts text[] not null default '{}',
  campaign text,
  valid_from timestamptz,
  valid_until timestamptz,
  status text not null default 'draft' check (status in ('draft', 'active', 'paused', 'expired')),
  contract_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_until is null or valid_from is null or valid_until > valid_from)
);
create trigger trg_aff_updated before update on public.affiliate_links for each row execute function public.set_updated_at();

-- ---------- Operação ----------
create table if not exists public.search_analytics (
  day date not null default current_date,
  term text not null check (length(term) between 1 and 100),
  region varchar(2) not null,
  count integer not null default 0,
  last_results integer,
  primary key (day, term, region)
);

create table if not exists public.click_analytics (
  day date not null default current_date,
  provider text not null,
  title_type public.media_type not null,
  tmdb_id integer not null,
  region varchar(2) not null,
  offer_type public.monetization not null,
  sponsored boolean not null default false,
  count integer not null default 0,
  primary key (day, provider, title_type, tmdb_id, region, offer_type, sponsored)
);

create table if not exists public.sync_jobs (
  id uuid primary key default gen_random_uuid(),
  job_type text not null check (job_type in ('popular', 'trending', 'releases', 'availability', 'import', 'sitemap')),
  region varchar(2),
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'skipped')),
  idempotency_key text unique,
  attempts integer not null default 0,
  locked_until timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  stats jsonb not null default '{}'::jsonb,
  error text,
  created_at timestamptz not null default now()
);
create index if not exists idx_sync_jobs_type on public.sync_jobs (job_type, created_at desc);

create table if not exists public.sync_logs (
  id bigserial primary key,
  job_id uuid references public.sync_jobs (id) on delete cascade,
  level text not null check (level in ('info', 'warn', 'error')),
  message text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Configurações: somente valores públicos/não secretos (segredos ficam em variáveis de ambiente).
create table if not exists public.site_settings (
  key text primary key check (key ~ '^[a-z0-9_.]+$' and key !~ '(secret|token|password|private)'),
  value jsonb not null,
  is_public boolean not null default false,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.seo_metadata (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('movie', 'tv', 'genre', 'provider', 'article', 'page', 'region')),
  entity_key text not null,
  region varchar(2) not null default '*',
  meta_title text check (meta_title is null or length(meta_title) <= 120),
  meta_description text check (meta_description is null or length(meta_description) <= 320),
  focus_keyword text,
  canonical_url text check (canonical_url is null or canonical_url ~ '^https://'),
  noindex boolean,
  nofollow boolean,
  og_image text check (og_image is null or og_image ~ '^https://'),
  schema_type text,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (entity_type, entity_key, region)
);

create table if not exists public.seo_redirects (
  id uuid primary key default gen_random_uuid(),
  from_path text not null unique check (from_path ~ '^/[^\s]*$'),
  to_path text not null check (to_path ~ '^/[^\s]*$'),
  status_code integer not null default 301 check (status_code in (301, 308)),
  active boolean not null default true,
  hits integer not null default 0,
  created_at timestamptz not null default now(),
  check (from_path <> to_path)
);

create table if not exists public.admin_audit_logs (
  id bigserial primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity_type text,
  entity_id text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_created on public.admin_audit_logs (created_at desc);

-- >>>>>>>>>> 20261125000002_functions.sql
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

-- >>>>>>>>>> 20261125000003_rls_policies.sql
-- FilmFlix — Row Level Security
-- Regra geral: leitura anônima apenas do que é público/publicado; usuários acessam só os
-- próprios dados; escrita editorial/administrativa só para staff verificado via user_roles.
-- A chave secreta (service_role) ignora RLS e é usada apenas no servidor (cron/admin).

-- Habilita RLS em todas as tabelas públicas
do $$
declare t text;
begin
  foreach t in array array[
    'countries','languages','genres','genre_translations','streaming_providers','titles','title_translations',
    'movies','tv_shows','seasons','episodes','title_genres','title_countries','streaming_offers',
    'profiles','user_roles','favorites','watchlist','watched_titles','watched_episodes','user_preferences',
    'article_categories','articles','article_translations','advertisements','affiliate_links',
    'search_analytics','click_analytics','sync_jobs','sync_logs','site_settings','seo_metadata','seo_redirects','admin_audit_logs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------- Referência: leitura pública, escrita staff ----------
do $$
declare t text;
begin
  foreach t in array array['countries','languages','genres','genre_translations','streaming_providers','article_categories'] loop
    execute format('create policy %I on public.%I for select to anon, authenticated using (true)', t || '_read', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t || '_staff', t);
  end loop;
end $$;

-- ---------- Catálogo: somente publicados ----------
create policy titles_read on public.titles for select to anon, authenticated using (is_published or public.is_staff());
create policy titles_staff on public.titles for all to authenticated using (public.is_staff()) with check (public.is_staff());

do $$
declare t text;
begin
  foreach t in array array['title_translations','movies','title_genres','title_countries','streaming_offers'] loop
    execute format(
      'create policy %I on public.%I for select to anon, authenticated using (exists (select 1 from public.titles x where x.id = %I.%I and (x.is_published or public.is_staff())))',
      t || '_read', t, t, 'title_id');
    execute format('create policy %I on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())', t || '_staff', t);
  end loop;
end $$;

create policy tv_shows_read on public.tv_shows for select to anon, authenticated
  using (exists (select 1 from public.titles x where x.id = tv_shows.title_id and (x.is_published or public.is_staff())));
create policy tv_shows_staff on public.tv_shows for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy seasons_read on public.seasons for select to anon, authenticated
  using (exists (select 1 from public.titles x where x.id = seasons.tv_title_id and (x.is_published or public.is_staff())));
create policy seasons_staff on public.seasons for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy episodes_read on public.episodes for select to anon, authenticated
  using (exists (select 1 from public.seasons s join public.titles x on x.id = s.tv_title_id where s.id = episodes.season_id and (x.is_published or public.is_staff())));
create policy episodes_staff on public.episodes for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------- Usuários: isolamento por auth.uid() ----------
create policy profiles_own_read on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_own_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_admin_read on public.profiles for select to authenticated using (public.is_admin());

-- Sem autoelevação: usuário vê o próprio papel, mas só admin concede/revoga
create policy roles_own_read on public.user_roles for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy roles_admin_insert on public.user_roles for insert to authenticated with check (public.is_admin());
create policy roles_admin_update on public.user_roles for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy roles_admin_delete on public.user_roles for delete to authenticated using (public.is_admin());

do $$
declare t text;
begin
  foreach t in array array['favorites','watchlist','watched_titles','watched_episodes','user_preferences'] loop
    execute format('create policy %I on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t || '_own', t);
  end loop;
end $$;

-- ---------- Editorial ----------
create policy articles_public_read on public.articles for select to anon, authenticated
  using ((status = 'published' and published_at <= now()) or public.is_staff());
create policy articles_staff on public.articles for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy article_tr_public_read on public.article_translations for select to anon, authenticated
  using (exists (select 1 from public.articles a where a.id = article_translations.article_id and ((a.status = 'published' and a.published_at <= now()) or public.is_staff())));
create policy article_tr_staff on public.article_translations for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------- Comercial ----------
create policy ads_public_read on public.advertisements for select to anon, authenticated using (status = 'active' or public.is_staff());
create policy ads_admin on public.advertisements for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy aff_public_read on public.affiliate_links for select to anon, authenticated using (status = 'active' or public.is_staff());
create policy aff_admin on public.affiliate_links for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- Operação ----------
create policy search_staff_read on public.search_analytics for select to authenticated using (public.is_staff());
create policy click_staff_read on public.click_analytics for select to authenticated using (public.is_staff());
create policy sync_jobs_staff_read on public.sync_jobs for select to authenticated using (public.is_staff());
create policy sync_logs_staff_read on public.sync_logs for select to authenticated using (public.is_staff());

create policy settings_public_read on public.site_settings for select to anon, authenticated using (is_public or public.is_admin());
create policy settings_admin on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy seo_meta_read on public.seo_metadata for select to anon, authenticated using (true);
create policy seo_meta_staff on public.seo_metadata for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy seo_redirects_read on public.seo_redirects for select to anon, authenticated using (active or public.is_staff());
create policy seo_redirects_staff on public.seo_redirects for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy audit_admin_read on public.admin_audit_logs for select to authenticated using (public.is_admin());
create policy audit_staff_insert on public.admin_audit_logs for insert to authenticated with check (public.is_staff() and actor_id = auth.uid());

-- ---------- Privilégios ----------
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke execute on function public.increment_search(text, text, integer) from public;
revoke execute on function public.increment_click(text, public.media_type, integer, text, public.monetization, boolean) from public;
revoke execute on function public.acquire_sync_lock(text, text, integer) from public;
revoke execute on function public.publish_scheduled_articles() from public;
grant execute on function public.increment_search(text, text, integer) to service_role;
grant execute on function public.increment_click(text, public.media_type, integer, text, public.monetization, boolean) to service_role;
grant execute on function public.acquire_sync_lock(text, text, integer) to service_role;
grant execute on function public.publish_scheduled_articles() to service_role;
-- Contadores são chamados pelo servidor (service_role); bloqueados para anon/authenticated
-- para impedir inflar métricas diretamente pelo cliente.
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.has_role(public.app_role) to anon, authenticated;

-- >>>>>>>>>> 20261125000004_reference_seed.sql
-- Dados de referência (não fictícios): países, idiomas, categorias editoriais e
-- configurações padrão seguras (anúncios desligados).

insert into public.countries (code, name_pt, name_en) values
  ('BR', 'Brasil', 'Brazil'), ('US', 'Estados Unidos', 'United States'), ('PT', 'Portugal', 'Portugal'),
  ('ES', 'Espanha', 'Spain'), ('MX', 'México', 'Mexico'), ('GB', 'Reino Unido', 'United Kingdom'),
  ('FR', 'França', 'France'), ('DE', 'Alemanha', 'Germany'), ('CA', 'Canadá', 'Canada'),
  ('AU', 'Austrália', 'Australia'), ('IT', 'Itália', 'Italy'), ('AR', 'Argentina', 'Argentina'),
  ('JP', 'Japão', 'Japan'), ('KR', 'Coreia do Sul', 'South Korea'), ('IN', 'Índia', 'India')
on conflict (code) do nothing;

insert into public.languages (code, name_pt, name_en) values
  ('pt-BR', 'Português (Brasil)', 'Portuguese (Brazil)'), ('en-US', 'Inglês (EUA)', 'English (US)'),
  ('pt-PT', 'Português (Portugal)', 'Portuguese (Portugal)'), ('es', 'Espanhol', 'Spanish'),
  ('fr', 'Francês', 'French'), ('de', 'Alemão', 'German'), ('it', 'Italiano', 'Italian')
on conflict (code) do nothing;

insert into public.article_categories (slug, name_pt, name_en) values
  ('onde-assistir', 'Onde assistir', 'Where to watch'),
  ('lancamentos', 'Lançamentos', 'New releases'),
  ('recomendacoes', 'Recomendações', 'Recommendations'),
  ('curiosidades', 'Curiosidades', 'Trivia'),
  ('criticas', 'Críticas', 'Reviews'),
  ('noticias', 'Notícias', 'News')
on conflict (slug) do nothing;

insert into public.site_settings (key, value, is_public) values
  ('ads.enabled', 'false'::jsonb, true),
  ('features.recommendations', 'true'::jsonb, true),
  ('features.blog', 'true'::jsonb, true),
  ('brand.name', '"FilmFlix"'::jsonb, true),
  ('brand.contact_email', 'null'::jsonb, true),
  ('brand.company_name', 'null'::jsonb, true),
  ('brand.social', '{}'::jsonb, true),
  ('google.ga_measurement_id', 'null'::jsonb, true),
  ('google.adsense_client_id', 'null'::jsonb, true),
  ('regions.published', '["br","us"]'::jsonb, true)
on conflict (key) do nothing;

-- >>>>>>>>>> 20261125000005_omdb_imports.sql
-- FilmFlix — Importação OMDb (testes NÃO comerciais) + histórico + cota diária de APIs.
--
-- Decisão: os títulos da OMDb ficam em uma tabela própria, separada de public.titles.
-- public.titles é chaveada pelo ID TMDB (fonte de produção), que a OMDb não fornece;
-- misturar as fontes criaria registros sem tmdb_id e colisões. A chave aqui é o ID IMDb
-- (único → controle de duplicados no banco). Os dados da OMDb são licenciados para uso
-- não comercial (CC BY-NC 4.0): ao obter licença comercial/TMDB, migre ou descarte.

create table if not exists public.omdb_titles (
  imdb_id text primary key check (imdb_id ~ '^tt\d{5,10}$'),
  media_type public.media_type not null,
  title text not null check (length(title) between 1 and 300),
  year integer check (year is null or year between 1870 and 2100),
  imdb_rating numeric(3, 1) check (imdb_rating is null or imdb_rating between 0 and 10),
  -- Registro normalizado exatamente como fornecido pela OMDb (campos ausentes = null).
  data jsonb not null,
  is_published boolean not null default true,
  imported_by uuid references auth.users (id) on delete set null,
  imported_at timestamptz not null default now(),
  fetched_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create index if not exists idx_omdb_titles_list on public.omdb_titles (is_published, media_type, imported_at desc);
create index if not exists idx_omdb_titles_rating on public.omdb_titles (media_type, imdb_rating desc nulls last) where is_published;
create trigger trg_omdb_titles_updated before update on public.omdb_titles for each row execute function public.set_updated_at();

create table if not exists public.omdb_import_history (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  imdb_id text check (imdb_id is null or imdb_id ~ '^tt\d{5,10}$'),
  title text,
  action text not null check (action in ('imported', 'updated', 'duplicate', 'rejected', 'error', 'quota')),
  message text check (message is null or length(message) <= 500),
  batch_id uuid,
  actor_id uuid references auth.users (id) on delete set null
);
create index if not exists idx_omdb_import_history_created on public.omdb_import_history (created_at desc);

create table if not exists public.api_usage_daily (
  provider text not null check (provider ~ '^[a-z0-9_]{2,32}$'),
  day date not null,
  requests integer not null default 0 check (requests >= 0),
  updated_at timestamptz not null default now(),
  primary key (provider, day)
);

-- Incremento atômico do contador diário (usado antes de cada requisição à API).
create or replace function public.increment_api_usage(p_provider text, p_day date, p_n integer)
returns integer
language sql
security definer
set search_path = public
as $$
  insert into public.api_usage_daily (provider, day, requests) values (p_provider, p_day, greatest(p_n, 0))
  on conflict (provider, day) do update set requests = public.api_usage_daily.requests + greatest(p_n, 0), updated_at = now()
  returning requests;
$$;
revoke execute on function public.increment_api_usage(text, date, integer) from public, anon, authenticated;
grant execute on function public.increment_api_usage(text, date, integer) to service_role;

alter table public.omdb_titles enable row level security;
alter table public.omdb_import_history enable row level security;
alter table public.api_usage_daily enable row level security;

-- Leitura pública somente do que está publicado; escrita apenas staff (ou chave secreta no servidor).
create policy omdb_titles_read on public.omdb_titles for select to anon, authenticated using (is_published or public.is_staff());
create policy omdb_titles_staff on public.omdb_titles for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy omdb_import_history_staff_read on public.omdb_import_history for select to authenticated using (public.is_staff());
create policy api_usage_daily_staff_read on public.api_usage_daily for select to authenticated using (public.is_staff());

grant select on public.omdb_titles, public.omdb_import_history, public.api_usage_daily to anon, authenticated;
grant insert, update, delete on public.omdb_titles to authenticated;

-- >>>>>>>>>> 20261125000006_admin_without_secret.sql
-- FilmFlix — painel administrativo e catálogo funcionando SEM a chave secreta.
--
-- Decisão: o servidor usa a sessão do administrador logado (chave publicável + cookies)
-- e o Postgres decide pelas políticas RLS (public.is_staff()/is_admin()). A chave
-- secreta passa a ser opcional (cron de sincronização TMDB e métricas agregadas).
--
-- Também corrige privilégios de funções: no Supabase, funções novas recebem EXECUTE
-- diretamente para anon/authenticated (default privileges); "revoke ... from public"
-- não remove essas concessões. Contadores e locks ficam restritos ao service_role.

-- ---------- Privilégios de funções internas ----------
revoke execute on function public.increment_search(text, text, integer) from anon, authenticated;
revoke execute on function public.increment_click(text, public.media_type, integer, text, public.monetization, boolean) from anon, authenticated;
revoke execute on function public.acquire_sync_lock(text, text, integer) from anon, authenticated;
revoke execute on function public.publish_scheduled_articles() from anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------- Importação OMDb pela sessão do administrador ----------
-- Histórico: staff grava somente em seu próprio nome.
drop policy if exists omdb_import_history_staff_insert on public.omdb_import_history;
create policy omdb_import_history_staff_insert on public.omdb_import_history
  for insert to authenticated with check (public.is_staff() and actor_id = auth.uid());
grant insert on public.omdb_import_history to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Cota diária: staff incrementa via função que verifica o papel no banco.
create or replace function public.staff_increment_api_usage(p_provider text, p_day date, p_n integer)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v integer;
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_n is null or p_n < 0 or p_n > 100 then
    raise exception 'invalid increment' using errcode = '22023';
  end if;
  insert into public.api_usage_daily (provider, day, requests) values (p_provider, p_day, p_n)
  on conflict (provider, day) do update set requests = public.api_usage_daily.requests + p_n, updated_at = now()
  returning requests into v;
  return v;
end $$;
revoke execute on function public.staff_increment_api_usage(text, date, integer) from public, anon;
grant execute on function public.staff_increment_api_usage(text, date, integer) to authenticated, service_role;

-- ---------- Exclusão da própria conta (LGPD/GDPR) sem chave secreta ----------
-- Apaga somente auth.uid(); dados pessoais caem em cascata pelas FKs.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v uuid := auth.uid();
begin
  if v is null then
    raise exception 'unauthenticated' using errcode = '42501';
  end if;
  delete from auth.users where id = v;
end $$;
revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

commit;
