# Disponibilidade de streaming

## Interface
`types/streaming.ts → StreamingProviderService` com `getOffers({ mediaType, tmdbId, apiRegion, currency })` retornando `OffersResult`:
- `status`: `ok` | `empty` (fonte respondeu sem ofertas) | `error` (falha da fonte) | `not_configured`
- `offers[]` normalizadas: título/tipo, provedor, região, modalidade (`subscription|free|ads|rent|buy`), preço/moeda, qualidade, idiomas de áudio/legenda, URL + `urlKind` (`direct`/`aggregator`), fonte e data. **Campos ausentes = null.**
- `aggregatorUrl`, `attribution`, `fetchedAt`.

`CompositeStreamingService` tenta, na ordem, **JustWatch Partner → Watchmode → TMDB**, usando o primeiro configurado que responder; fontes não são misturadas e a UI rotula sempre a fonte.

## Adaptadores
| Adaptador | Estado | Observações |
|---|---|---|
| TMDB Watch Providers (`tmdb-providers.ts`) | ✅ ativo com `TMDB_API_TOKEN` | Dados JustWatch via TMDB; sem link direto/preço; link agregador validado (allowlist `themoviedb.org`) |
| Watchmode (`watchmode.ts`) | 🟡 implementado, **não validado ao vivo** | `GET https://api.watchmode.com/v1/title/{movie|tv}-{tmdbId}/sources/?regions=BR` com header `X-API-Key`. Ignora `tve`; URLs validadas (https público); `currency` = null (a resposta não declara moeda) ⇒ preço não exibido. Confirme formato e plano comercial antes de ativar |
| JustWatch Partner (`justwatch.ts`) | ⛔ aguardando contrato | Endpoints/campos dependem do contrato. O adaptador retorna `not_configured` até que `JUSTWATCH_CONTRACT_IMPLEMENTED` seja ativado com o mapeamento oficial |

## Como ativar Watchmode
1. Contrate plano adequado em https://api.watchmode.com/ e confirme termos de exibição/atribuição.
2. `WATCHMODE_API_KEY=...` no servidor.
3. Teste: `/br/filmes/interestelar-157336` deve exibir "Dados de disponibilidade: Watchmode" e botões "Assistir na plataforma" apenas para URLs https válidas.

## Links e afiliados
- "Assistir na plataforma": só para `urlKind = direct` (URL oficial validada) ou link de afiliado **ativo, vigente e autorizado** (`affiliate_links`), marcado "Patrocinado" + `rel="sponsored"`.
- Página agregadora → botão "Consultar disponibilidade" (nunca rotulado como link direto).
- Não há endpoint de redirecionamento: cliques são registrados via `sendBeacon` em `/api/track/click` (agregado, sem PII) e o link aponta diretamente ao destino validado (sem open redirect).

## Persistência
O job `availability` grava ofertas em `streaming_offers` (apenas títulos publicados, priorizando os sincronizados há mais tempo). Em falha da fonte, mantém o último dado e marca `is_stale = true`.
