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
