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
