# FilmFlix — PROGRESS

> Especificação oficial: `CLAUDE.md` (cópia de `filmflix.md.md`, preservado).
> Legenda: ✅ concluído e verificado · 🟡 implementado, validação ao vivo pendente (credenciais/contrato) · ⏳ pendente · ⛔ bloqueado por decisão externa

Este arquivo é atualizado ao final de cada fase. Resultados de testes abaixo são **reais** (comandos executados nesta máquina); nada foi validado contra serviços externos sem credenciais.

---

## Fase 1 — Fundação

**Critérios de aceite:** ambiente inspecionado; Next.js + TS + Tailwind funcionando; design system; rotas regionais; `.env.example`; documentação inicial.

| Tarefa | Status |
|---|---|
| Inspeção do ambiente (Windows 11, Node 24.19, npm 11.17, git 2.56; pasta só com `filmflix.md.md`) | ✅ |
| `git init` local (sem commits/push) e `.gitignore` com `.env.local` | ✅ |
| Next.js 16.4.6 (App Router, Turbopack), React 19.3, TypeScript 5.9.3, Tailwind 4.3, Zod 4, Lucide, Supabase SSR | ✅ |
| TypeScript 5.9 em vez do 7.0 (`latest`): o TS 7 nativo ainda não expõe a API JS usada pelo Next — decisão registrada | ✅ |
| Design system (tokens `#09090B`…`#FACC15`, Plus Jakarta Sans + Bebas Neue, foco visível, movimento reduzido) | ✅ |
| Marca original: símbolo F/play, wordmark Film/Flix, SVG claro/escuro, favicon.ico, ícones PWA 192/512/maskable, apple-touch, OG 1200×630 (`scripts/generate-icons.mjs`) | ✅ |
| Rotas regionais `/br`, `/us` (+10 regiões preparadas e desabilitadas), mapeamento UK→GB | ✅ |
| Slugs localizados via `proxy.ts` (`/br/filmes` ↔ interno `movies`), 301 de slugs não canônicos | ✅ |
| Idioma de interface independente do país (cookie `ff_locale`), sem redirecionamento por IP | ✅ |
| `.env.example` sem segredos; segredos isolados em `lib/env.server.ts` com `server-only` | ✅ |

## Fase 2 — Interface

**Critérios:** header, home, hero, cards, catálogo, busca visual, estados loading/vazio/erro, responsivo.

| Tarefa | Status |
|---|---|
| Header sticky (nav completa, busca expansível, favoritos, minha lista, login, país/idioma), menu mobile | ✅ |
| Navegação inferior mobile (Início/Explorar/Buscar/Minha lista/Perfil) | ✅ |
| Home na ordem da especificação (hero → busca → plataformas → seções → gêneros → recomendações → recentes → artigos) | ✅ |
| HeroCarousel com controles, indicadores, pausa, respeito a `prefers-reduced-motion`, trailer sob demanda | ✅ |
| MovieCard/TVShowCard (pôster 2:3, ano, nota+fonte, tipo, selo "Novo" só com data real ≤30 dias, favorito) | ✅ |
| Skeletons, EmptyState, ErrorState, `loading.tsx`, `error.tsx`, `not-found.tsx`, `global-not-found.tsx` | ✅ |
| Capturas desktop (1440) e mobile (390) revisadas manualmente | ✅ |

## Fase 3 — MVP real (catálogo, busca, filtros, detalhes, ofertas, SEO básico)

| Tarefa | Status |
|---|---|
| Cliente TMDB centralizado: Bearer só no servidor, timeout, retry c/ backoff (429/5xx), rate limit, Zod, logs sem segredos, cache Next | ✅ (testado com mocks) / 🟡 ao vivo |
| Endpoints: popular, upcoming, now_playing, top_rated, details (+credits, videos, recommendations, similar, release_dates/content_ratings), season, watch/providers, trending day/week, search/multi, discover movie/tv, watch/providers lists, genres | 🟡 (sem token TMDB nesta máquina) |
| Modo demonstração identificado (dados 100% fictícios, banner, rótulo DEMO, noindex global) | ✅ |
| Busca com debounce, autocomplete ARIA, normalização de acentos, título original, resultados agrupados, histórico local opcional, paginação, sem resultados | ✅ |
| Filtros combináveis (tipo, plataformas, gêneros, anos, nota, duração, país, idioma, classificação, modalidade) + 6 ordenações, sincronizados com URL | ✅ |
| Política de indexação: listagem sem filtros indexável; combinações de filtros `noindex,follow` | ✅ |
| Páginas de filme/série/temporada com slug canônico localizado + 308/301, 404 real, JSON-LD | ✅ |
| "Onde assistir": abas, distinção vazio × falha da fonte, fonte + data, link agregador rotulado "Consultar disponibilidade", nada inventado | ✅ |
| `StreamingProviderService` + adaptadores TMDB (ativo), Watchmode (implementado, não validado), JustWatch Partner (stub até contrato) | 🟡 |
| Séries: temporadas, episódios, status, último/próximo episódio, marcação de assistidos | ✅ |

## Fase 4 — Supabase

| Tarefa | Status |
|---|---|
| Migrations versionadas (`supabase/migrations/2026112500000{1..4}_*.sql`) — 34 tabelas, PK/FK/checks/índices, (media_type, tmdb_id) sem colisão | ✅ |
| RLS em todas as tabelas, funções `is_admin/is_staff` security definer com `search_path` fixo, sem autoelevação | ✅ |
| Testes de RLS em PostgreSQL real (PGlite) com papéis anon/authenticated/admin/editor/service_role — **20/20** | ✅ |
| Auth: cadastro, login, confirmação de e-mail, recuperação de senha, OAuth Google (flag), callback PKCE, exclusão de conta | 🟡 (sem projeto Supabase) |
| Favoritos, watchlist, assistidos, episódios, preferências: localStorage sem login + sincronização Supabase com login | ✅ local / 🟡 sync |

## Fase 5 — Administração

| Tarefa | Status |
|---|---|
| `/admin` protegido no servidor (layout + cada server action), papel via `user_roles`, auditoria de todas as ações, confirmação em operações destrutivas | ✅ |
| Dashboard: filmes, séries, publicados, usuários, artigos, buscas, cliques por plataforma/país, sincronizações, erros, status das integrações (sem exibir segredos); receita não exibida (nenhuma fonte autorizada) | ✅ |
| Catálogo: importação por ID TMDB, busca TMDB, publicar/despublicar, destaque, status de sincronização/desatualizado | 🟡 (sem Supabase/TMDB) |
| CMS de artigos: Markdown sanitizado com pré-visualização no servidor, PT/EN, categorias, tags, capa+alt, rascunho/agendamento/publicação com revisão obrigatória | 🟡 |
| SEO: SEOEditor, GoogleSearchPreview (ilustrativa), pontuação interna 0–100, overrides por entidade/região, redirects 301 com anti-loop | ✅ UI/lógica / 🟡 persistência |
| Anúncios (multi-rede, desligados), afiliados (contrato obrigatório), sincronização manual, usuários/papéis, relatórios, configurações, dados de referência, auditoria | 🟡 |
| Admin em produção sem Supabase → "Acesso restrito" (testado E2E); em dev sem Supabase → somente leitura | ✅ |

## Fase 6 — SEO internacional

| Tarefa | Status |
|---|---|
| Traduções PT/EN completas (paridade de chaves testada); es/fr/de/it/pt-PT preparados com fallback | ✅ |
| Metadata API, canonical autorreferente, hreflang recíproco (só regiões publicadas) + x-default, OG/Twitter | ✅ |
| JSON-LD Movie, TVSeries, BreadcrumbList, Article, Organization, WebSite (sem dados inventados) | ✅ |
| Sitemaps segmentados (`/sitemap.xml` → `/sitemaps/{br,us}/{pages,movies-N,tv-N,articles-1}.xml`), 5.000 URLs/arquivo, vazio no modo demo | ✅ (lógica) / 🟡 conteúdo real |
| robots.txt sem bloquear páginas noindex; 404 reais; redirects permanentes; controle de filtros/busca/soft 404 | ✅ |
| Search Console | ⏳ requer domínio (docs/SEARCH_CONSOLE_SETUP.md) |

## Fase 7 — Monetização, analytics, consentimento, institucionais

| Tarefa | Status |
|---|---|
| `AdSlot` responsivo (5 posições, CLS reservado, consentimento, controle página/região/dispositivo, rotulado) — **desligado por padrão** | ✅ |
| `ads.txt` somente com registro real derivado do publisher ID; 404 sem anúncios | ✅ |
| GA4 com 8 eventos especificados, sem PII, só com ID + consentimento | ✅ código / 🟡 validação DebugView |
| Banner de consentimento opt-in com revogação; CMP TCF certificada documentada como requisito para EEE/UK | ✅ / ⏳ CMP |
| Afiliados com `rel="sponsored"`, validação de URL/host, sem open redirect, cliques agregados | ✅ |
| 11 páginas institucionais PT/EN (sem CNPJ/endereço inventados; campos "a definir") | ✅ |
| PWA: manifest, ícones, service worker (sem cache de API/auth/conta), página offline | ✅ |

## Fase 8 — Validação (resultados reais, 2026-11-25)

| Verificação | Comando | Resultado |
|---|---|---|
| Lint | `npm run lint` | ✅ 0 erros, 0 avisos |
| Tipos | `npm run typecheck` | ✅ sem erros |
| Unitários + integração (RLS) | `npm test` | ✅ **83/83** (6 arquivos; 20 de RLS em PostgreSQL/PGlite) |
| Build de produção | `npm run build` | ✅ Next 16.4.6 (rotas SSG/ISR/dinâmicas conforme planejado) |
| Segredos no bundle | `npm run test:secrets` (build com segredos-sentinela) | ✅ nenhum valor secreto nem chamada direta à TMDB; 1 aviso esperado (nome `TMDB_API_TOKEN` no texto do banner demo) |
| E2E desktop + mobile | `npm run test:e2e` | ✅ **24/24** (home, região/idioma, consentimento, autocomplete, filtros/URL, título/ofertas/JSON-LD/hreflang, vazio×erro, 301/308/404, séries/episódios, listas, login indisponível, robots/sitemap/manifest/ads.txt, headers, cron 401, validação de APIs, admin bloqueado, institucionais, a11y básica, mobile sem overflow) |
| Capturas visuais | Playwright (1440 e 390 px) | ✅ revisadas |
| Lighthouse / Web Vitals | — | ⏳ **não executado** (bloqueado pelo modo de permissões ao baixar/rodar o Lighthouse). Rode: `npm run build && npm start` e `npx lighthouse http://localhost:3000/br --view` |
| Integração TMDB/Supabase/Watchmode/GA4/AdSense ao vivo | — | ⏳ sem credenciais; testado apenas com mocks e modo demo |

### Correções feitas durante a validação
- JSON-LD com caracteres U+2028/2029 literais quebrava o parser → escape via `String.fromCharCode`.
- `pgcrypto` indisponível no PGlite → removido (gen_random_uuid é nativo no PG13+).
- `FORCE ROW LEVEL SECURITY` causaria recursão nas funções de papel → removido (dono das funções security definer ignora RLS, como no Supabase).
- Regras React 19 (`react-hooks/refs`, `purity`) → ref atualizada em efeito; datas fora do render.
- Admin bloqueado ainda executava a página em paralelo e lançava `forbidden` no log → retorna vazio.
- Testes E2E: projeto mobile isolado; nome acessível do botão de favorito.

---

## Preparação para hospedagem gratuita (25/11/2026) ✅
- Verificação local: `npm run verify` verde (lint, typecheck, 90 testes em 7 arquivos, build de produção, checagem de segredos no bundle).
- Rotas testadas em produção local (`next start`): home BR/US, catálogos, gêneros, plataformas, gratuitos, blog, top 10, busca, detalhes de filme/série/temporada, redirecionamento de slugs localizados, 404 reais, regiões não publicadas → 404, `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/admin` (em produção sem Supabase: “Acesso restrito”), cron sem segredo → 401.
- `vercel.json`: crons passaram a ser diários (limite do plano Hobby; antes 6h/12h fariam o deploy falhar).
- Imagens TMDB servidas direto do CDN do TMDB (`skipOptimization`, `NEXT_PUBLIC_OPTIMIZE_TMDB_IMAGES`) para não consumir a cota de otimização de imagens da Vercel.
- URL do site: `NEXT_PUBLIC_SITE_URL` → fallback para `NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL` → localhost (`resolveSiteUrl`).
- `.env.example` reorganizado (comentário quebrado corrigido); `.gitignore` reforçado (`.env.*`, chaves, configs locais).
- Varredura dos arquivos versionáveis: nenhum segredo encontrado.
- Docs: `docs/DEPLOYMENT.md` reescrito (GitHub + Vercel Hobby + Supabase Free, limitações) e `docs/CREDENTIALS_REPORT.md` novo.
- Não verificado ao vivo: integrações TMDB e Supabase (não há credenciais locais). Cobertas por testes com mocks e PGlite (RLS).

## GitHub + Netlify (25/11/2026) ✅ preparado · ⏳ aguardando autorização para publicar
- Git: branch `main`, `.gitattributes` (LF), `.gitignore` inclui `.netlify`. Simulação de `git add`: 269 arquivos, nenhum `.env` real, `node_modules`, `.next` ou chave privada.
- Netlify: `netlify.toml` + `@netlify/plugin-nextjs` ^5.16.9 (OpenNext; Next 16, ISR, Proxy, next/image via Netlify Image CDN).
- Sincronização na Netlify: `netlify/functions/sync-scheduler.ts` (agendada, 6h) → `sync-run-background.ts` (15 min) → `/api/cron/sync` por região. Protegidas por `CRON_SECRET`. Empacotadas com esbuild e testadas (sem segredo → não chama a rota; jobs inválidos descartados).
- URL do site: fallback para o domínio de produção da Netlify (`URL` no contexto production, via `next.config.ts`).
- `npm run verify`: lint, typecheck, 95 testes, build e checagem de segredos OK.
- ⚠️ `netlify build --offline` no Windows: o build do Next concluiu, mas o adaptador falhou ao criar symlinks (`EPERM`, restrição do Windows sem modo desenvolvedor/admin). Não se aplica ao build da Netlify (Linux), mas o empacotamento completo só será confirmado no primeiro deploy.
- Docs: `docs/NETLIFY_DEPLOYMENT.md`, `docs/GITHUB_SETUP.md`; `CREDENTIALS_REPORT.md` e `.env.example` atualizados (`SYNC_REGIONS`).

## Integração OMDb para testes locais (25/11/2026) ✅
Objetivo: testar o site localmente com dados reais sem token TMDB. **Não comercial; não publicar.**
- [x] `OMDB_API_KEY` (servidor) em `.env.local`/`.env.example`; prioridade de fonte: TMDB → OMDb → demonstração (`catalogSource()`).
- [x] Cliente `services/omdb/client.ts` (timeout, retry em 5xx/rede, Zod, erros mapeados, logs sem a chave, cache de 24h/6h para poupar a cota).
- [x] `OmdbCatalogService`: busca (filmes/séries, acentos normalizados, paginação de 10), detalhes, pôster, sinopse, nota IMDb, Rotten Tomatoes/Metacritic, elenco principal, direção, gêneros traduzidos, temporadas e episódios.
- [x] Recursos que a OMDb não tem retornam `not_configured` (nada inventado): listas/rankings, descoberta/filtros, gêneros e plataformas, trailers, fundos, disponibilidade em streaming.
- [x] UI: aviso neutro "depende do TMDB" em vez de erro; homepage oculta seções sem fonte e mostra uma seleção fixa identificada (`config/omdb-showcase.ts`), que não é ranking; banner de modo de teste; noindex mantido.
- [x] Testes: `tests/unit/omdb.test.ts` (15 casos, mock). Ao vivo: busca, autocomplete, filme, série, temporada, redirecionamento 301 de slug, 404 de tipo errado, pôsteres no navegador (CSP), console sem erros. Build de produção e `test:secrets` (agora inclui `OMDB_API_KEY`) OK.
- Limitações: OMDb busca pelo título em inglês/original (ex.: "interestelar" não encontra *Interstellar*); sinopses só em inglês; elenco sem fotos/personagens; IDs são do IMDb, então itens de "Minha lista" salvos neste modo não correspondem aos IDs TMDB depois.

## Importação OMDb pelo painel (25–26/11/2026) ✅ local · 🟡 Supabase
Objetivo: importar filmes e séries pela OMDb no admin e exibi-los no site. **Somente testes não comerciais.**
- [x] `/admin/import` ("Importar filmes e séries"): pesquisa por título (filtro filme/série, ano), por ID IMDb, prévia (pôster/título/ano), importar individual, seleção múltipla, importação em lote sequencial com barra de progresso e cancelamento, histórico, publicar/ocultar.
- [x] Duplicados: chave única = ID IMDb (PK no banco; checagem antes da requisição → não gasta cota).
- [x] Cota diária: `OMDB_DAILY_LIMIT` (1000) − `OMDB_IMPORT_RESERVE` (100); contador por dia UTC; lote para ao esgotar ou se a OMDb recusar.
- [x] Chave só no servidor (server actions); `test:secrets` confirmou que o valor real não está no bundle do cliente.
- [x] Lista inicial `config/omdb-seed.ts`: 100 filmes + 50 séries, com validação por tipo/título/ano e fallback por pesquisa rígido.
- [x] Armazenamento: Supabase (migration `20261125000005_omdb_imports.sql`, RLS) quando conectado; **sem Supabase → `.data/omdb-imports.json`** (fora do Git). ⏳ Pendência: conectar Supabase e aplicar a migration.
- [x] Site no modo OMDb: homepage com categorias automáticas (recentes, top IMDb filmes/séries, gêneros), Filmes/Séries/Gêneros com filtros suportados, página do título lida do armazenamento (sem gastar cota).
- Testes (reais, nesta máquina):
  - Unitários `tests/unit/omdb-import.test.ts`: 20/20. RLS: 24/24 (4 novos). Suíte completa: lint 0, typecheck OK, 134 testes OK.
  - **Ao vivo, 5 títulos primeiro** (`npm run test:live`): Shawshank, Godfather, Godfather II, Breaking Bad, Game of Thrones — 5 importados, 5 requisições.
  - **Lote da lista inicial** (`LIVE_SEED=1 npm run test:live`): 1ª execução 141 importados + 5 duplicados + 4 recusados; revelou 2 importações erradas pelo fallback (*Se7en*/*Seven Samurai* casaram com entradas avulsas da OMDb) e 4 recusas indevidas por ano (OMDb usa ano de lançamento nos EUA). Corrigido: similaridade de título + ano ±3 no ID; fallback exige título idêntico, ano ±1 e ≥ 1.000 votos. As 2 entradas erradas foram removidas. 2ª execução: 144 duplicados + 6 importados → **150/150** (100 filmes, 50 séries; todos com pôster, sinopse e nota). Cota usada no dia: 162/1000.
  - `npm run build` OK; `next start`: `/br`, `/us`, `/br/filmes`, `/br/series`, `/br/generos`, gênero, título → 200 com os títulos importados; sem erros no console; "Onde assistir" sem links inventados; `/admin/import` em produção sem Supabase → "Acesso restrito".
- ⚠️ Não verificado: o fluxo de cliques do painel no navegador. O servidor `next dev` que já estava rodando (porta 3123) entrou em loop de recarregamento ("HMR hash mismatch") em todas as rotas `/admin` e erros de worker de static paths; não foi encerrado. Reinicie o `npm run dev` e teste em http://localhost:3000/admin/import.
- Docs: `docs/OMDB_IMPORT.md` (novo), `docs/OMDB_SETUP.md`, `.env.example`.

## Pendências e decisões externas (⛔/⏳)
1. **Marca e domínio** FilmFlix/filmflix.com: confirmar titularidade/registro antes de publicar.
2. **Licenças comerciais**: TMDB (obrigatória para monetizar), JustWatch Partner ou Watchmode (opcional), aprovação AdSense, CMP TCF para Europa.
3. **Credenciais** a configurar localmente/na Vercel: `TMDB_API_TOKEN`, Supabase (URL, publishable, secret), `CRON_SECRET`, GA4. Supabase também é necessário para persistir as importações OMDb fora desta máquina (migration `20261125000005`).
4. Validar ao vivo: endpoints TMDB, sincronização/cron, Auth (e-mail, Google), sync de listas, admin/CMS, sitemaps com conteúdo real, eventos GA4.
5. Lighthouse/CWV de laboratório e de campo (Speed Insights/CrUX) após deploy.
6. Logo oficial TMDB no rodapé (hoje selo textual) conforme diretrizes de marca.
7. Revisão jurídica dos textos institucionais e preenchimento de controlador/contato.
8. CSP sem `'unsafe-inline'` (avaliar hashes/strict-dynamic sem perder ISR).
9. Rate limiting distribuído (Vercel Firewall/Upstash) para múltiplas instâncias.
10. Publicar regiões adicionais (pt, es, mx, uk…) somente após traduções e revisão.

## Próximos passos sugeridos
1. Preencher `.env.local` com TMDB e rodar `npm run dev` para revisar o catálogo real.
2. Criar o projeto Supabase, preencher URL/Publishable/Secret em `.env.local`, validar com `npm run check:supabase` (2026-11-25: verificador criado; conexão real ainda não testada — campos vazios), aplicar migrations, criar o primeiro admin, importar e publicar 100–300 títulos.
3. Rodar Lighthouse, ajustar o que for necessário, e então seguir `docs/DEPLOYMENT.md` (com autorização).

## Manutenção
- Antes de cada release: `npm run verify && npm run test:e2e`.
- Mensal: atualizar dependências, `npm audit`, revisar logs de sync e relatórios de buscas sem resultado.
- Toda migration nova: estender `tests/integration/rls.test.ts`.

## 2026-11-25 — Integração Supabase finalizada (sem chave secreta obrigatória)
- Migration `20261125000006_admin_without_secret.sql`: admin pela sessão + RLS (histórico OMDb, cota via `staff_increment_api_usage`), `delete_own_account()`, e correção de privilégios — no Supabase `revoke ... from public` não removia EXECUTE de anon/authenticated em `increment_search`, `increment_click`, `acquire_sync_lock`, `publish_scheduled_articles`.
- `SUPABASE_SETUP.sql` (gerado de `supabase/migrations` por `npm run db:setup-sql`, transação única) e `SUPABASE_FIRST_ADMIN.sql`.
- Código: `getAdminSupabase()` (secreta → sessão); painel admin, ações e importação OMDb funcionam só com URL + Publishable key; catálogo público lê `omdb_titles` publicados pela chave publicável (RLS); exclusão de conta com fallback RPC; anúncios e `ads.txt` bloqueados fora do catálogo TMDB (OMDb = testes não comerciais).
- Testes: lint ✅, typecheck ✅, vitest **143/143** ✅ (inclui 6 novos de RLS da migration 6 e 3 do SUPABASE_SETUP.sql aplicado do zero), build de produção ✅ (modo OMDb, .env.local atual), `test:secrets` ✅.
- E2E: 15/24 no modo OMDb — os 9 que falham dependem do catálogo de demonstração (o `.env.local` tem `OMDB_API_KEY`). Reexecução em modo demo bloqueada: servidores Next que não foram iniciados pelo Claude (portas 3123, 3201, 3300) travam `.next` (EPERM). Pendente: parar esses servidores, `OMDB_API_KEY= npm run build` e `OMDB_API_KEY= npm run test:e2e`.
- Pendente ao vivo: executar SQL no Supabase, preencher URL/Publishable no `.env.local`, `npm run check:supabase`, testar login/admin/importação reais.
- Atenção: `OMDB_API_KEY` foi cadastrada na Netlify; o site publicado roda em modo OMDb (noindex, sem sitemap, anúncios bloqueados). Manter apenas como teste não comercial.
