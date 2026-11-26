# SEO

## Renderização
| Rota | Estratégia |
|---|---|
| Home, lançamentos, populares, top 10, gêneros/plataformas (índices), institucionais | SSG + ISR (1h–24h) |
| Filme, série, temporada, artigo | ISR sob demanda (gerado no 1º acesso; 6–12h / 5min) |
| Listagens com filtros, busca, gênero/plataforma individuais | SSR dinâmico (`searchParams`) |
| Conta, listas, login | noindex |

HTML principal é renderizado no servidor (conteúdo, links e JSON-LD acessíveis a robôs).

## Metadados (`lib/seo/metadata.ts`)
Título, descrição (≤160), canonical absoluto autorreferente, hreflang recíproco + x-default, robots, Open Graph e Twitter Cards. Templates:
- PT: **Onde assistir [TÍTULO] ([ANO]) online? | FilmFlix**
- EN: **Where to watch [TITLE] ([YEAR]) online | FilmFlix**

Overrides por entidade/região (`seo_metadata`) via `/admin/seo` têm prioridade.

## Indexação
- Listagens: só a versão **sem filtros** (e suas páginas `?page=N`, com canonical próprio) é indexável. Qualquer filtro/ordenação → `noindex,follow`.
- Busca interna, conta, listas: `noindex`.
- Blog sem artigos publicados: `noindex` (evita soft 404).
- **Modo demonstração: tudo noindex** e sitemap vazio.
- `robots.txt` bloqueia apenas `/admin`, `/api/`, `/auth/` — páginas noindex permanecem rastreáveis para que a diretiva seja lida.
- 404 reais (`notFound()` / `global-not-found`), redirecionamentos 301/308 para slugs (308 é o código de `permanentRedirect` do Next; equivalente a 301 para buscadores).

## Dados estruturados
`Movie`/`TVSeries` (sem `aggregateRating` de terceiros), `BreadcrumbList`, `Article`, `Organization`, `WebSite` + `SearchAction`. Somente campos existentes. Não há promessa de rich results. Valide em https://search.google.com/test/rich-results após o lançamento.

## Sitemaps
- Índice: `/sitemap.xml` → `/sitemaps/{br|us}/pages.xml`, `movies-N.xml`, `tv-N.xml`, `articles-1.xml`.
- Até 5.000 URLs por arquivo (limite oficial 50.000/50 MB).
- Fonte: títulos **publicados** no Supabase; sem banco, fallback de ~300 títulos populares/mais bem avaliados por tipo da TMDB (prioridade a 100–300 títulos relevantes; nada de milhares de páginas vazias).
- `lastmod` só quando há data real (banco).
- Revalidação a cada 6h; o sync revalida a tag `titles`.

## Módulo SEO (admin)
`SEOEditor` + `GoogleSearchPreview` (prévia **ilustrativa**) + pontuação interna 0–100 (`lib/seo/score.ts`, não oficial do Google): palavra-chave em título/descrição/slug/introdução, densidade, comprimentos, extensão do conteúdo, alt de imagem, links internos/externos, indexabilidade. Redirecionamentos com bloqueio de loop/achatamento de cadeia no banco.

## Checklist pós-lançamento
Search Console (ver SEARCH_CONSOLE_SETUP.md), enviar sitemap, inspecionar URLs-chave, verificar cobertura de hreflang, Core Web Vitals (relatório de campo), links quebrados (relatórios + redirects).

## Auditoria de SEO de 26/11/2026: o que foi aplicado
| # | Item | Status |
|---|---|---|
| 1 | Conteúdo no HTML (sem "Loading…" oculto) | Feito: removido `loading.tsx` das rotas públicas |
| 2 | Conteúdo original nas páginas de título | Feito em parte: description própria com plataformas reais, FAQ com dados reais, links para artigos (`related_titles`). Falta: resumo editorial humano nos 50–100 títulos mais buscados |
| 3 | HTML da home | Feito: 10 títulos por carrossel, 2 seções viraram links, ícones leves (≈ 270 KB estimados, antes ≈ 820 KB) |
| 4 | Sitemaps | Feito: `lastmod` real (banco/artigos; hoje só em listas dinâmicas), cobertura ampliada (populares + avaliados + em alta, 25 páginas), páginas de autor |
| 5–6 | Títulos e descriptions das listagens, "no Brasil" | Feito: `pages.*.seoTitle/seoDescription`, `RegionConfig.nameIn` |
| 7 | H1 visível na home | Feito |
| 8 | Redirect da raiz | Feito: 308 fixo para /br (307 só com preferência salva em cookie); nunca por IP |
| 9 | Blog/E-E-A-T | Feito: página de autor (`/br/autores/{slug}`), `author.url`/`sameAs` no JSON-LD. Preencha a bio real em `config/authors.ts` |
| 10 | JSON-LD | Feito: `contentRating` e `WatchAction` (só com link direto oficial) |
| 11 | Alt nos logos | Feito |
| 12 | rel dos links | Feito: atribuição `noopener noreferrer`; afiliados `sponsored noopener noreferrer` |
| 13 | x-default | Feito: aponta para /br |
| 14 | /br/ → /br | Feito: 308 no proxy |
| 15 | Monitoramento | Manual: Search Console, Bing Webmaster Tools e PageSpeed Insights |
