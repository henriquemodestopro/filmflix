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
