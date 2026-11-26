# TMDB

Documentação: https://developer.themoviedb.org/

## Credencial
1. Crie conta em https://www.themoviedb.org/ → Settings → API → solicite a chave.
2. Copie o **API Read Access Token** (JWT longo) para `TMDB_API_TOKEN` (somente servidor; usado como `Authorization: Bearer`).
3. **Licença comercial**: o uso gratuito da API é não comercial. Antes de monetizar (anúncios/afiliados), obtenha licença comercial com a TMDB (https://www.themoviedb.org/api-terms-of-use). ⛔ Pendente.

## Atribuição obrigatória
- Texto no rodapé e em `/creditos`: "This product uses the TMDB API but is not endorsed or certified by TMDB."
- Substitua o selo textual do rodapé pelo **logo oficial** baixado de https://www.themoviedb.org/about/logos-attribution seguindo as regras de marca (logo menos proeminente que o da FilmFlix).
- Watch Providers: dados da **JustWatch** — atribuição exibida em cada seção "Onde assistir".

## Cliente (`services/tmdb/client.ts`)
- Base `https://api.themoviedb.org/3`, timeout 8s, até 2 retries com backoff exponencial (429 respeita `Retry-After`; 5xx; rede), token bucket (~35 req/s por instância), validação Zod, logs sem segredos.
- Cache via Next Data Cache (`revalidate` por endpoint: listas 6–12h, detalhes 12h, gêneros 7d) e tags (`title-movie-ID`, `offers-…`).

## Endpoints integrados
| Endpoint | Uso |
|---|---|
| `/movie/popular`, `/tv/popular` | Populares, sync |
| `/movie/top_rated`, `/tv/top_rated` | Melhores avaliados, sitemap fallback |
| `/movie/now_playing`, `/movie/upcoming` (`region`) | Lançamentos nos cinemas |
| `/movie/{id}`, `/tv/{id}` + `append_to_response=credits,videos,recommendations,similar,release_dates|content_ratings` | Página de título |
| `/tv/{id}/season/{n}` | Temporadas/episódios |
| `/{type}/{id}/watch/providers` | Onde assistir |
| `/trending/all/day|week`, `/trending/{type}/day` | Hero, Top 10, em alta |
| `/search/multi` | Busca/autocomplete |
| `/discover/movie`, `/discover/tv` | Filtros, gêneros, plataformas, gratuitos, recentes no streaming |
| `/watch/providers/movie|tv` (`watch_region`) | Lista de plataformas da região |
| `/genre/movie|tv/list` | Gêneros |

Configuração de imagens: usamos os tamanhos documentados (`w92…w1280`, `original`) em `https://image.tmdb.org/t/p/` (`lib/images.ts`), otimizados pelo `next/image`.

## Limitações honestas
- Watch Providers **não** fornecem link direto, preço, qualidade, idioma/legendas nem data de chegada. A UI mostra "Consultar disponibilidade" (link para a página da TMDB) e nunca inventa esses campos.
- "Recentes no streaming" = títulos lançados nos últimos 6 meses que **atualmente** têm oferta de assinatura na região (não é data de chegada à plataforma) — rotulado assim na UI.
- Top 10 = `trending/all/week` (popularidade na TMDB, não audiência) — metodologia exibida.

## Validação ao vivo (pendente)
Com o token configurado: `npm run dev`, abrir `/br`, `/br/filmes/interestelar-157336`, `/us/movies/interstellar-157336`, `/br/busca?q=interestelar` e conferir ofertas/atribuição.
