> **Desde 13/12/2026 a Netlify só redireciona (301) para https://filmflix.sbs**, hospedado na Hostinger (Node.js, build `npm run build:hostinger`, Cron Jobs da hospedagem). O `netlify.toml` publica a pasta `netlify-redirect/`. Para voltar a rodar o app na Netlify, restaure a versão anterior do `netlify.toml`.

# Deploy na Netlify (plano Free)

> ⛔ **Nada foi publicado.** Siga este guia somente quando decidir publicar.
> Credenciais: [`CREDENTIALS_REPORT.md`](./CREDENTIALS_REPORT.md) · Alternativa Vercel: [`DEPLOYMENT.md`](./DEPLOYMENT.md)

## 1. Como o projeto roda na Netlify

| Recurso | Como funciona na Netlify | Arquivo |
|---|---|---|
| Next.js 16 (SSR, SSG, ISR, rotas dinâmicas) | Adaptador oficial OpenNext `@netlify/plugin-nextjs` (fixado ≥ 5.16.9) | `netlify.toml`, `package.json` |
| `proxy.ts` (sessão Supabase, região/idioma) | Executado pelo adaptador como Middleware/Proxy | `proxy.ts` |
| Headers de segurança (CSP, HSTS…), `X-Robots-Tag` | Lidos do `next.config.mjs` pelo adaptador | `next.config.mjs` |
| `next/image` (logo, capas do blog) | Netlify Image CDN, automático; respeita `remotePatterns` | `next.config.mjs` |
| Imagens do TMDB | Direto do CDN do TMDB (sem consumir créditos de imagem) | `lib/images.ts` |
| SEO: `robots.txt`, `sitemap.xml`, `/sitemaps/*`, canonical, hreflang, JSON-LD | Rotas do Next, sem mudanças | `app/` |
| Supabase (Auth, RLS, listas, admin) | Igual à Vercel; só mudam as URLs de callback | `lib/supabase/*` |
| TMDB (token só no servidor) | Igual; o token nunca vai ao navegador | `services/` |
| Sincronização agendada (os crons do `vercel.json`) | **Função agendada** a cada 6h → **função background** (15 min) → `/api/cron/sync` por região | `netlify/functions/*`, `netlify/sync-plan.ts` |
| `vercel.json` | Ignorado pela Netlify (pode ficar no repositório) | — |

### Sincronização na Netlify
- `sync-scheduler` roda às 00h, 06h, 12h e 18h UTC: populares a cada 6h, tendências a cada 12h, lançamentos 1x/dia (06h), disponibilidade 1x/dia (18h), as mesmas frequências da especificação.
- Funções agendadas têm limite de **30 s**, então ela só repassa o trabalho para `sync-run-background` (limite de **15 min**).
- A função background chama `/api/cron/sync?job=…&region=…` **uma região por vez**, porque cada chamada a uma rota do Next tem limite de **60 s**.
- As duas funções exigem `CRON_SECRET`. A URL da função background é pública, mas ela ignora chamadas sem o segredo.
- Funções agendadas só rodam no deploy **publicado** de produção (não em previews).
- Regiões sincronizadas: `br,us` (altere com `SYNC_REGIONS`).

---

## 2. Passo a passo

### 2.1 Pré-requisitos
- Código no GitHub (veja [`GITHUB_SETUP.md`](./GITHUB_SETUP.md)).
- Projeto Supabase criado e migrations aplicadas (`DEPLOYMENT.md` §3).
- Token TMDB (`TMDB_API_TOKEN`).

### 2.2 Criar o site
1. https://app.netlify.com/signup → **Sign up with GitHub**.
2. **Add new project → Import an existing project → GitHub** → autorize a Netlify **somente** no repositório `filmflix` (opção *Only select repositories*).
3. Configurações de build (já vêm do `netlify.toml`, confira):
   - Branch to deploy: `main`
   - Build command: `npm run build`
   - Publish directory: `.next`
4. **Antes de clicar em Deploy**, abra *Add environment variables* (ou depois em *Project configuration → Environment variables*) e cadastre:

| Variável | Valor | Escopo / observação |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://<nome>.netlify.app` (ou seu domínio) | Todas. Se vazia, usa o domínio principal da Netlify em produção |
| `NEXT_PUBLIC_SITE_NAME` | `FilmFlix` | |
| `TMDB_API_TOKEN` | token TMDB | **Secret** ✔ (marque *Contains secret values*) · escopo *Builds, Functions, Runtime* |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto | |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` | |
| `SUPABASE_SECRET_KEY` | `sb_secret_…` | **Secret** ✔ |
| `CRON_SECRET` | aleatório (≥ 16; `openssl rand -hex 32`) | **Secret** ✔ |
| `NEXT_PUBLIC_ADS_ENABLED` | `false` | |
| `NEXT_PUBLIC_OPTIMIZE_TMDB_IMAGES` | `false` | economiza créditos |
| `SYNC_REGIONS` | `br,us` | opcional |

   > Marcar “Contains secret values” oculta o valor no painel. Dependendo do plano, a Netlify também varre o build em busca de vazamentos; independentemente disso, o projeto tem sua própria checagem (`npm run test:secrets`).

5. **Deploy**. Ao terminar, anote a URL `https://<nome>.netlify.app` (renomeie em *Project configuration → Project details → Change project name*).
6. Se mudou o nome, atualize `NEXT_PUBLIC_SITE_URL` e faça **Deploys → Trigger deploy → Clear cache and deploy project**. Variáveis `NEXT_PUBLIC_*` são embutidas no build.

### 2.3 Supabase Auth
*Authentication → URL Configuration*:
- **Site URL**: `https://<nome>.netlify.app`
- **Redirect URLs**: `https://<nome>.netlify.app/auth/callback`, `http://localhost:3000/auth/callback` e, se quiser login em previews, `https://*--<nome>.netlify.app/auth/callback`

### 2.4 Primeiro administrador
Cadastre-se no site e rode no SQL Editor do Supabase:
```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'seu-email@exemplo.com';
```

### 2.5 Testar a sincronização
- *Logs → Functions → sync-scheduler* → **Run now** (dispara a função agendada manualmente).
- Veja o resultado em *Logs → Functions → sync-run-background* (uma linha JSON por job/região).
- Teste direto na rota (do seu computador; o segredo fica só no seu terminal):
  ```bash
  curl -H "Authorization: Bearer $CRON_SECRET" "https://<nome>.netlify.app/api/cron/sync?job=popular&region=br"
  ```

### 2.6 Checklist pós-deploy
- [ ] `/br` e `/us` carregam com a logo e o favicon corretos
- [ ] Páginas de filme/série, “Onde assistir”, busca e filtros
- [ ] `/robots.txt` → `Sitemap: https://<nome>.netlify.app/sitemap.xml` (nunca `localhost`)
- [ ] `/sitemap.xml` com sub-sitemaps (precisa de TMDB + títulos publicados no Supabase)
- [ ] Cadastro, confirmação por e-mail, login, favoritos, watchlist
- [ ] `/admin` com admin → dashboard; usuário comum → “Acesso restrito”
- [ ] `/api/cron/sync` sem segredo → 401
- [ ] Rotas inexistentes → 404 real

---

## 3. Limites do plano Free da Netlify

Modelo de **créditos** (verifique valores atuais em https://www.netlify.com/pricing/ antes de lançar):

| Item | Limite / custo no Free | Impacto no FilmFlix |
|---|---|---|
| Créditos | **300/mês**, limite rígido; ao acabar, o projeto **pausa** até o próximo ciclo (sem cobrança) | Monitore em *Team → Usage* |
| Deploy de produção | **15 créditos** cada (falhos e previews não consomem) | ~20 deploys/mês. Evite pushes pequenos e frequentes na `main`; agrupe mudanças |
| Banda | 20 créditos/GB | Imagens TMDB vêm do CDN do TMDB, não da Netlify |
| Funções agendadas | 30 s | Por isso o repasse para a background |
| Funções background | até 15 min (disponíveis no Free) | Executa a sincronização |
| Funções síncronas (rotas Next) | 60 s | Sync em lotes, uma região por chamada |
| Uso comercial | **Permitido** no Free (dentro dos créditos) | Diferente do Vercel Hobby. Monetização ainda depende de licença TMDB e aprovação AdSense |

Dicas para economizar créditos:
- Desative deploys automáticos de branches que não usa (*Project configuration → Build & deploy → Branches and deploy contexts*).
- Use *Deploy Previews* para revisar (não consomem créditos de deploy de produção).
- Se o tráfego crescer, considere desligar o agendador de 6h e manter só a execução diária (altere `schedule` em `netlify/functions/sync-scheduler.ts`).

## 4. Domínio próprio (opcional, pago no registrador)
*Domain management → Add a domain* → siga os registros DNS indicados (HTTPS automático via Let's Encrypt). Depois atualize `NEXT_PUBLIC_SITE_URL`, as URLs do Supabase Auth e faça um novo deploy.

## 5. Rollback
*Deploys* → escolha um deploy anterior → **Publish deploy** (instantâneo; rollback para deploy de produção anterior não consome créditos).

## 6. Problemas comuns
| Sintoma | Causa provável |
|---|---|
| Canonical/sitemap com `localhost` | `NEXT_PUBLIC_SITE_URL` vazia e build fora do contexto de produção → defina a variável e refaça o deploy |
| Banner “modo demonstração” | `TMDB_API_TOKEN` ausente ou sem escopo *Functions/Runtime* |
| Login volta com erro | Redirect URL não cadastrada no Supabase |
| `sync-run-background` registra `unauthorized` | `CRON_SECRET` ausente/curto ou diferente entre funções |
| Timeout na sync | Reduza `SYNC_REGIONS` ou o tamanho do lote nos jobs (`services/sync`) |
