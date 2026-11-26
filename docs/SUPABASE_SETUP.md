# Supabase

## 1. Criar o projeto
1. https://supabase.com → New project (região próxima ao público: São Paulo `sa-east-1`).
2. Project Settings → API: copie **URL** e **Publishable key** para `.env.local`; a **Secret key** vai somente no servidor (`SUPABASE_SECRET_KEY`).

## 2. Aplicar migrations
Com a CLI:
```bash
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push        # aplica supabase/migrations em ordem
```
Ou cole os arquivos, em ordem, no SQL Editor:
1. `20261125000001_core_schema.sql` — tabelas, enums, índices, constraints
2. `20261125000002_functions.sql` — papéis, triggers, RPCs (analytics, lock de sync, publicação agendada, guarda de redirects)
3. `20261125000003_rls_policies.sql` — RLS e privilégios
4. `20261125000004_reference_seed.sql` — países, idiomas, categorias e configurações seguras (anúncios desligados)

## 3. Decisões de modelagem
- `titles` é a entidade comum; `movies` e `tv_shows` são subtipos 1:1 (sem duplicar colunas). Unicidade **(media_type, tmdb_id)** evita colisão entre filme e série com o mesmo ID TMDB.
- Traduções em `title_translations`, `genre_translations`, `article_translations` (PK `(entidade, locale)`).
- Listas do usuário (`favorites`, `watchlist`, `watched_*`) referenciam `(media_type, tmdb_id)` com snapshot mínimo, permitindo salvar títulos ainda não importados.
- Ofertas (`streaming_offers`) guardam apenas o que a fonte fornece; `price` exige `currency`; `is_stale` sinaliza dado antigo preservado após falha.
- `articles` só podem ser `published` com `reviewed_by` preenchido (revisão editorial obrigatória no banco).
- `site_settings` rejeita chaves com nomes de segredo — segredos ficam em variáveis de ambiente.
- `seo_redirects`: trigger achata cadeias e bloqueia loops.
- Retenção de dados externos (TMDB/JustWatch) deve seguir as licenças; o sync limita volume (60 títulos/execução).

## 4. RLS (resumo)
| Dados | anon | usuário | editor | admin |
|---|---|---|---|---|
| catálogo publicado, artigos publicados, referência, SEO | leitura | leitura | leitura/escrita | leitura/escrita |
| rascunhos | — | — | ✔ | ✔ |
| favoritos/listas/preferências | — | **somente os próprios** | só os próprios | só os próprios |
| papéis (`user_roles`) | — | lê o próprio | lê o próprio | concede/revoga |
| analytics, sync, auditoria | — | — | leitura | leitura |
| anúncios/afiliados ativos | leitura | leitura | leitura | escrita |

Testes reais em `tests/integration/rls.test.ts` (PGlite com papéis anon/authenticated/service_role e `auth.uid()` simulado) — 20 casos, incluindo tentativa de autopromoção.

## 5. Primeiro administrador
Não existe autoelevação. Após criar sua conta pelo site, no SQL Editor (como dono do banco):
```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'SEU_EMAIL_AQUI';
```
Depois, novos papéis são concedidos em `/admin/users` (com confirmação e auditoria).

## 6. Auth
- Authentication → URL Configuration: **Site URL** = `NEXT_PUBLIC_SITE_URL`; **Redirect URLs**: `https://SEU_DOMINIO/auth/callback`, `http://localhost:3000/auth/callback`.
- E-mail: confirmação ativada (padrão). Configure SMTP próprio antes do lançamento (o SMTP padrão tem limites baixos).
- **Google OAuth (opcional)**: Google Cloud Console → Credentials → OAuth client (Web) com redirect `https://<ref>.supabase.co/auth/v1/callback`; cole Client ID/Secret em Authentication → Providers → Google; então `NEXT_PUBLIC_AUTH_GOOGLE=true`.
- Exclusão de conta: `POST /api/account/delete` (sessão + Origin + confirmação) usa a chave secreta para `auth.admin.deleteUser`; dados pessoais caem em cascata.

## 7. Backups
Plano Pro: backups diários automáticos; considere PITR. Exporte periodicamente `pg_dump` das tabelas editoriais.
