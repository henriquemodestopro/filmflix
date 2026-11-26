-- =============================================================================
-- FilmFlix — primeiro administrador (executar DEPOIS do SUPABASE_SETUP.sql)
--
-- 1. Crie sua conta pelo próprio site (/br/entrar → Criar conta) e confirme o e-mail.
-- 2. Supabase → SQL Editor → New query → cole este arquivo.
-- 3. Troque SEU_EMAIL_AQUI pelo e-mail da conta (somente no editor; não salve aqui) → Run.
--
-- Não existe autoelevação pelo site: o primeiro papel "admin" só pode ser concedido
-- pelo dono do banco (este SQL Editor). Depois, novos papéis são dados em /admin/users.
-- =============================================================================

do $$
declare
  v_email text := lower(trim('SEU_EMAIL_AQUI'));
  v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = v_email;
  if v_id is null then
    raise exception 'Nenhuma conta com o e-mail %. Crie a conta no site e confirme o e-mail antes.', v_email;
  end if;
  insert into public.user_roles (user_id, role) values (v_id, 'admin')
  on conflict do nothing;
  raise notice 'Administrador concedido ao usuário %', v_id;
end $$;

-- Conferência (deve listar a sua conta com o papel admin):
select u.email, r.role, r.created_at
from public.user_roles r
join auth.users u on u.id = r.user_id
order by r.created_at;
