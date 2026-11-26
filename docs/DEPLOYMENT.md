# Deploy — publicação gratuita (GitHub + Vercel Hobby + Supabase Free)

> ⛔ **Nada foi publicado.** Siga este guia somente quando decidir publicar. Nenhum passo aqui contrata serviço pago.
> Credenciais a configurar: veja [`CREDENTIALS_REPORT.md`](./CREDENTIALS_REPORT.md).

## 0. Visão geral

| Peça | Serviço gratuito | Observação |
|---|---|---|
| Código | GitHub (repositório privado grátis) | `.env.local` nunca é enviado (`.gitignore`) |
| Hospedagem Next.js | Vercel **Hobby** | Uso **não comercial** (ver §8) |
| Banco/Auth | Supabase **Free** | Pausa após ~7 dias sem atividade (ver §8) |
| Catálogo | TMDB API | Gratuita para uso não comercial; exige atribuição |
| Domínio | `*.vercel.app` | Domínio próprio é opcional (pago no registrador) |

Stack: Next.js 16 (App Router, Turbopack) · React 19 · TypeScript 5.9 · Tailwind CSS 4 · Supabase (`@supabase/ssr`) · Zod 4 · Vitest · Playwright · Node ≥ 20.9.

O site funciona **sem nenhuma credencial**, em *modo demonstração*: dados fictícios identificados, `noindex` e sitemap vazio. Com `TMDB_API_TOKEN` ele passa a usar o catálogo real.

---

## 1. Verificação local (antes de qualquer publicação)

```bash
npm ci                 # instala exatamente o package-lock.json
cp .env.example .env.local   # preencha localmente (opcional para testar o modo demo)
npm run verify         # lint + typecheck + testes + build + checagem de segredos no bundle
npm run start          # serve o build em http://localhost:3000
```

Rotas para conferir: `/br`, `/us`, `/br/filmes`, `/us/movies`, uma página de filme/série, `/br/busca?q=...`, `/robots.txt`, `/sitemap.xml`, `/admin` (em produção sem Supabase mostra “Acesso restrito”).

> **OneDrive:** rodar o projeto dentro de uma pasta sincronizada pelo OneDrive pode travar o servidor de desenvolvimento (o OneDrive mexe nos arquivos de `node_modules` e `.next`). Prefira uma pasta fora do OneDrive, como `C:\dev\FilmFlix`.

---

## 2. GitHub

1. Crie um repositório **privado** em https://github.com/new (sem README, para não conflitar).
2. No terminal, dentro da pasta do projeto:
   ```bash
   git status                       # confira: NÃO deve aparecer .env.local
   git add .
   git commit -m "FilmFlix: versão inicial"
   git branch -M main
   git remote add origin https://github.com/<seu-usuario>/filmflix.git
   git push -u origin main
   ```
3. Em *Settings → Code security*, ative **Secret scanning** e **Dependabot alerts** (grátis).

Antes do primeiro push, confira que nenhum segredo vai junto:
```bash
git ls-files | grep -E "\.env($|\.)" # deve listar somente .env.example
```

---

## 3. Supabase (grátis)

1. https://supabase.com → **New project** → região `South America (São Paulo)`. Guarde a senha do banco num gerenciador de senhas.
2. **Aplicar o banco** (ordem obrigatória). Escolha uma opção:
   - CLI: `npx supabase login` → `npx supabase link --project-ref <ref>` → `npx supabase db push`
   - Ou cole no **SQL Editor**, em ordem, os arquivos de `supabase/migrations/` (`…0001` → `…0004`).
3. **Project Settings → API Keys**: copie *Project URL*, *Publishable key* e *Secret key* (veja o relatório de credenciais).
4. **Authentication → URL Configuration** (preencha depois de ter a URL da Vercel, §4):
   - *Site URL*: `https://<seu-projeto>.vercel.app`
   - *Redirect URLs*: `https://<seu-projeto>.vercel.app/auth/callback` e `http://localhost:3000/auth/callback`
5. **Primeiro administrador**: cadastre-se no site, depois rode no SQL Editor (troque o e-mail):
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'seu-email@exemplo.com';
   ```
   O papel só pode ser concedido assim (ou por outro admin no painel). Usuários não conseguem se autopromover.
6. E-mail: o SMTP embutido do Supabase Free envia **poucos e-mails por hora** (confirmação/recuperação de senha). Para volume real, configure SMTP próprio em *Authentication → SMTP Settings* (há provedores com cota gratuita).

Detalhes: [`SUPABASE_SETUP.md`](./SUPABASE_SETUP.md).

---

## 4. Vercel (Hobby, grátis)

1. https://vercel.com/signup → entre com o GitHub → **Add New… → Project** → importe o repositório.
2. Framework: **Next.js** (detectado). Build: `next build`. Output: padrão. Não altere *Root Directory*.
3. Em **Environment Variables**, cadastre as variáveis do [`CREDENTIALS_REPORT.md`](./CREDENTIALS_REPORT.md):
   - Marque **Production** (e *Preview*, se quiser testar branches).
   - Segredos (`TMDB_API_TOKEN`, `SUPABASE_SECRET_KEY`, `CRON_SECRET`…) **nunca** com prefixo `NEXT_PUBLIC_`. Você pode marcá-los como *Sensitive*.
4. **Deploy**. Ao terminar, anote a URL (`https://<projeto>.vercel.app`).
5. Defina `NEXT_PUBLIC_SITE_URL=https://<projeto>.vercel.app` e faça **Redeploy**. Variáveis `NEXT_PUBLIC_*` são embutidas no build, então toda mudança nelas exige novo deploy.
   *(Se esquecer, o código usa automaticamente o domínio de produção que a Vercel informa; mesmo assim, defina explicitamente.)*
6. Volte ao Supabase e preencha *Site URL* e *Redirect URLs* (§3.4).

### Crons (sincronização TMDB → Supabase)
`vercel.json` agenda 4 jobs **diários** (popular 03h, trending 04h, releases 05h, availability 06h, horário UTC). No plano Hobby:
- cada cron roda **no máximo 1x por dia**, e o horário pode variar dentro da hora;
- a Vercel envia `Authorization: Bearer $CRON_SECRET` automaticamente, por isso `CRON_SECRET` precisa estar cadastrado;
- sem TMDB ou Supabase configurados, o endpoint responde `status: "skipped"` com o motivo, sem erro.

Para frequência maior (ex.: populares a cada 6h) sem pagar, use um agendador externo gratuito que chame
`GET https://<site>/api/cron/sync?job=popular` com o cabeçalho `Authorization: Bearer <CRON_SECRET>`
(GitHub Actions `schedule`, cron-job.org etc.), guardando o segredo no cofre do próprio serviço.

Teste manual após o deploy:
```bash
curl -H "Authorization: Bearer $CRON_SECRET" "https://<site>/api/cron/sync?job=popular"
```

---

## 5. Verificação pós-deploy

- [ ] `/br` e `/us` carregam; logo e favicon corretos
- [ ] Página de filme e série abre; seção “Onde assistir” mostra ofertas ou “sem ofertas”
- [ ] Busca e filtros funcionam; URL reflete os filtros
- [ ] `/robots.txt` aponta `Sitemap: https://<seu-site>/sitemap.xml` (e **não** `localhost`)
- [ ] `/sitemap.xml` lista `/sitemaps/br/movies-1.xml` etc. (com TMDB + títulos publicados no banco)
- [ ] Sem `TMDB_API_TOKEN`: banner de demonstração + `noindex` (esperado)
- [ ] Cadastro, e-mail de confirmação, login, favoritos e watchlist
- [ ] `/admin` com o usuário admin → dashboard; com usuário comum → “Acesso restrito”
- [ ] `curl` do cron com o segredo → 200; sem o segredo → 401
- [ ] DevTools → Network: nenhuma chamada a `api.themoviedb.org` pelo navegador

---

## 6. Domínio próprio (opcional)

1. Compre o domínio num registrador (custo anual; **não** é feito por este projeto). `filmflix.com` não foi confirmado.
2. Vercel → Project → **Settings → Domains** → adicione o domínio e siga os registros DNS exibidos (normalmente `A @ 76.76.21.21` e `CNAME www cname.vercel-dns.com`). HTTPS é automático.
3. Cloudflare (opcional, plano Free): use “DNS only” (nuvem cinza) para os registros da Vercel.
4. Atualize `NEXT_PUBLIC_SITE_URL`, as URLs no Supabase Auth → **Redeploy**.
5. Search Console: [`SEARCH_CONSOLE_SETUP.md`](./SEARCH_CONSOLE_SETUP.md).

---

## 7. Rollback e manutenção

- **Rollback**: Vercel → Deployments → deploy anterior → **Promote to Production** (instantâneo).
- **Migrations**: nunca edite uma migration já aplicada; crie uma nova. Exporte o banco (*Database → Backups* ou `pg_dump`) antes de mudanças grandes. O Supabase Free não tem PITR.
- **Dependências**: `npm outdated` → atualize → `npm run verify` antes do push.
- **Ícones**: `npm run favicons` regenera favicon/ícones PWA a partir de `Favicon.png`.

---

## 8. Limitações das hospedagens gratuitas

| Recurso do projeto | Limitação no plano grátis | O que foi feito / recomendação |
|---|---|---|
| **Monetização** (AdSense, afiliados, patrocínios) | Vercel Hobby é **somente uso pessoal/não comercial** | Anúncios desligados por padrão (`NEXT_PUBLIC_ADS_ENABLED=false`). Para monetizar: Vercel Pro **ou** outra hospedagem que permita uso comercial |
| Crons a cada 6h/12h | Hobby: crons no máximo **diários** | `vercel.json` ajustado para 1x/dia; agendador externo opcional (§4) |
| Otimização de imagens (`next/image`) | Hobby tem cota mensal pequena de transformações | Imagens do TMDB servidas direto do CDN do TMDB (`NEXT_PUBLIC_OPTIMIZE_TMDB_IMAGES=false`). Somente logo e capas do blog passam pelo otimizador |
| Funções serverless | Duração máxima limitada (o cron usa `maxDuration = 300`, aceito com *Fluid compute*, padrão em projetos novos) | Jobs processam em lotes; se aparecer timeout, reduza o lote ou rode o job por região (`&region=br`) |
| Rate limiting | Em memória, por instância (aproximado em serverless) | Suficiente no início; para limite global use o Firewall da Vercel ou Cloudflare (planos gratuitos têm regras básicas) |
| Supabase Free | Projeto **pausa após ~7 dias sem atividade**; 500 MB de banco; 1 GB de storage; SMTP limitado; sem PITR | Os crons diários geram atividade; acompanhe o uso no painel; importe só 100–300 títulos relevantes |
| TMDB | Uso **comercial** exige licença | O rodapé já exibe o texto de atribuição; troque o selo provisório pelo logo oficial do TMDB (docs/TMDB_SETUP.md) e obtenha licença antes de monetizar |
| JustWatch Partner / Watchmode | Exigem contrato/planos próprios | Adaptadores desligados sem credenciais (falham de forma graciosa) |
| PWA / Service Worker | Funciona normalmente | Cache apenas de assets públicos e página offline |

Nenhum recurso do projeto **impede** o deploy no plano gratuito. As limitações acima afetam frequência de sincronização, escala e monetização.
