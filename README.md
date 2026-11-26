# FilmFlix — Find what to watch · Descubra onde assistir

Guia internacional e independente de descoberta de filmes e séries e de **onde assistir legalmente**. A FilmFlix não hospeda, transmite ou vende conteúdo: direciona para serviços oficiais.

> ⚠️ A marca/domínio **FilmFlix / filmflix.com** e as **licenças comerciais** (TMDB, JustWatch/Watchmode, AdSense) ainda precisam de confirmação antes de qualquer publicação. Veja `PROGRESS.md`.

## Stack
Next.js 16 (App Router, Turbopack) · React 19 · TypeScript 5.9 · Tailwind CSS 4 · Zod 4 · Supabase (Postgres, Auth, RLS) · TMDB API · adaptadores Watchmode/JustWatch · Lucide · Vitest · Playwright · PGlite (testes de RLS).

## Início rápido
```bash
npm install
cp .env.example .env.local      # preencha localmente; nunca commite
npm run dev                     # http://localhost:3000 → /br
```
Sem `TMDB_API_TOKEN` o site roda em **modo demonstração**: dados 100% fictícios, banner visível, rótulo "DEMO" e `noindex` em todas as páginas.

## Scripts
| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build e servidor de produção |
| `npm run lint` | ESLint (config Next core-web-vitals + TS) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest: unitários + RLS em PostgreSQL embarcado (PGlite) |
| `npm run test:e2e` | Playwright (desktop + mobile) contra o build de produção |
| `npm run test:secrets` | Verifica que nenhum segredo chegou ao bundle do cliente (rodar após o build) |
| `npm run icons` | Regenera logotipos, favicon, ícones PWA, OG e imagens de demonstração |
| `npm run verify` | lint → typecheck → test → build → test:secrets |

Primeira execução do E2E: `npx playwright install chromium`.

## Estrutura
```
app/                 rotas (App Router)
  [region]/[lang]/   site público (lang = idioma interno da UI; URL pública não o expõe)
  admin/             painel protegido no servidor
  api/               search, recommendations, track/click, account/delete, cron/sync
  sitemap.xml/, sitemaps/[region]/[file]/, robots.ts, manifest.ts, ads.txt/
components/          UI (Header, HeroCarousel, MovieCard, WhereToWatch, AdSlot, SEOEditor…)
features/            domínio (catálogo/filtros, título, admin, SEO, listas, recomendações)
services/            integrações externas (tmdb, catalog, streaming, sync)
repositories/        acesso a dados Supabase (artigos, SEO, anúncios, afiliados, títulos)
lib/ utils/ config/ types/ messages/ content/ hooks/
supabase/migrations/ SQL versionado (schema, funções, RLS, seed de referência)
tests/               unit, integration (RLS), e2e
docs/                guias de instalação, integrações, SEO, deploy e segurança
proxy.ts             roteamento regional/slugs localizados (Next 16 "proxy", antigo middleware)
```

## Rotas públicas (exemplos)
`/br`, `/br/filmes`, `/br/filmes/interestelar-157336`, `/br/series/breaking-bad-1396/temporada-1`, `/br/generos/acao-28`, `/br/plataformas/netflix-8`, `/br/gratuitos`, `/br/lancamentos`, `/br/top-10`, `/br/busca?q=…`, `/us/movies/interstellar-157336`, `/us/tv-shows/…`.

## Documentação
`docs/INSTALLATION.md` · `SUPABASE_SETUP.md` · `TMDB_SETUP.md` · `STREAMING_API_SETUP.md` · `INTERNATIONALIZATION.md` · `SEO_SETUP.md` · `SEARCH_CONSOLE_SETUP.md` · `ANALYTICS_SETUP.md` · `ADSENSE_SETUP.md` · `DEPLOYMENT.md` (Vercel) · `NETLIFY_DEPLOYMENT.md` · `GITHUB_SETUP.md` · `CREDENTIALS_REPORT.md` · `SECURITY.md` · `OMDB_SETUP.md` · `OMDB_IMPORT.md` (importação de filmes e séries pelo painel, testes não comerciais)

Especificação oficial: `CLAUDE.md` (cópia de `filmflix.md.md`). Progresso, testes e pendências: `PROGRESS.md`.

## Atribuições
This product uses the TMDB API but is not endorsed or certified by TMDB. Dados de disponibilidade: JustWatch (via TMDB).
