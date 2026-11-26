# Supabase

## 1. Criar o projeto
1. https://supabase.com → New project (região próxima ao público: São Paulo `sa-east-1`).
2. Project Settings → API: copie **URL** e **Publishable key** para `.env.local`; a **Secret key** vai somente no servidor (`SUPABASE_SECRET_KEY`).

### Onde colar as credenciais (somente em `.env.local`, nunca no chat ou no Git)
| Variável | Painel Supabase | Exposição |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → Data API → Project URL | pública |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings → API Keys → Publishable key (`sb_publishable_...`) | pública (protegida por RLS) |
| `SUPABASE_SECRET_KEY` | Project Settings → API Keys → Secret key (`sb_secret_...`) | **somente servidor** |

A Secret key é **opcional**. Painel `/admin`, importações OMDb, catálogo público, login, favoritos, watchlist e exclusão de conta funcionam só com URL + Publishable key: o servidor usa a sessão do administrador e o banco autoriza pelas políticas RLS (migration 6). A Secret key só é exigida pelo cron de sincronização TMDB e pelas métricas agregadas de buscas/cliques. Valide com `npm run check:supabase` (não imprime chaves; confere formato, prefixos indevidos, conexão e migrations). Na hospedagem, cadastre as mesmas variáveis no painel de Environment Variables.

## 2. Criar o banco (ordem exata)

**Opção A — SQL Editor (recomendada para o primeiro setup):**
1. Supabase → SQL Editor → New query → cole **todo** o `SUPABASE_SETUP.sql` (raiz do projeto) → Run. Roda numa única transação; se falhar, nada é aplicado. Execute uma única vez em projeto novo.
2. Crie sua conta no site (`/br/entrar`) e confirme o e-mail.
3. SQL Editor → cole `SUPABASE_FIRST_ADMIN.sql`, troque `SEU_EMAIL_AQUI` pelo seu e-mail → Run.
4. Local: `npm run check:supabase`.

`SUPABASE_SETUP.sql` é gerado a partir de `supabase/migrations` (`npm run db:setup-sql`); um teste falha se estiver desatualizado e outro o aplica do zero num Postgres de teste.

**Opção B — CLI (aplica as migrations individualmente):**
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
5. `20261125000005_omdb_imports.sql` — importações OMDb (testes não comerciais), histórico e cota diária
6. `20261125000006_admin_without_secret.sql` — admin pela sessão + RLS, `delete_own_account()`, correção de privilégios de funções

Já aplicou 1–5 antes? Execute apenas a migration 6.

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
Não existe autoelevação. Após criar sua conta pelo site e confirmar o e-mail, execute `SUPABASE_FIRST_ADMIN.sql` no SQL Editor (como dono do banco), trocando `SEU_EMAIL_AQUI`. Ele falha com mensagem clara se a conta não existir e lista os papéis ao final. Depois faça logout/login e acesse `/admin`.
Depois, novos papéis são concedidos em `/admin/users` (com confirmação e auditoria).

## 6. Auth
- Authentication → URL Configuration: **Site URL** = `NEXT_PUBLIC_SITE_URL`; **Redirect URLs**: `https://SEU_DOMINIO/auth/callback`, `http://localhost:3000/auth/callback`.
- E-mail: confirmação ativada (padrão). Configure SMTP próprio antes do lançamento (o SMTP padrão tem limites baixos).
- **Google OAuth (opcional)**: Google Cloud Console → Credentials → OAuth client (Web) com redirect `https://<ref>.supabase.co/auth/v1/callback`; cole Client ID/Secret em Authentication → Providers → Google; então `NEXT_PUBLIC_AUTH_GOOGLE=true`.
- Exclusão de conta: `POST /api/account/delete` (sessão + Origin + confirmação). Com chave secreta usa `auth.admin.deleteUser`; sem ela, a RPC `delete_own_account()` (apaga somente `auth.uid()`). Dados pessoais caem em cascata.

## 7. Backups
Plano Pro: backups diários automáticos; considere PITR. Exporte periodicamente `pg_dump` das tabelas editoriais.
