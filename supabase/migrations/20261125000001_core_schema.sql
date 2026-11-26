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
