# Google Analytics 4

Status: ⏳ não configurado (sem Measurement ID). Integração desativada por padrão.

## Criar propriedade e fluxo
1. https://analytics.google.com/ → Admin → Criar propriedade "FilmFlix" (fuso/moeda do Brasil).
2. Fluxo de dados → Web → URL do site → copie o **Measurement ID** (`G-XXXX`).
3. `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXX` (público; não é segredo).
4. Recomendado: Admin → Data settings → retenção 2–14 meses conforme a política; desative Google Signals (o código já envia `allow_google_signals:false`).

## Comportamento
- `components/AnalyticsLoader.tsx` só carrega o gtag com **ID válido + consentimento de Análise** (banner `CookieConsent`). Revogação atualiza o Consent Mode.
- `anonymize_ip: true`. Parâmetros passam por `sanitizeParams` (descarta e-mails/CPF, trunca textos).

## Eventos implementados
| Evento | Onde | Parâmetros |
|---|---|---|
| `search` | envio da busca | `search_term` |
| `view_item` | página de título | `item_id` (`movie:ID`), `item_name`, `content_type` |
| `select_streaming_provider` | seletor de plataformas da home | `provider`, `region` |
| `outbound_streaming_click` | botão "Assistir na plataforma" | `provider`, `item_id`, `region`, `offer_type` |
| `add_to_watchlist` / `add_to_favorites` | botões de lista | `item_id`, `content_type` |
| `sign_up` | cadastro por e-mail | `method` |
| `share` | botão compartilhar | `method`, `content_type` |

## Validação (pendente ao vivo)
GA4 → Admin → DebugView com a extensão Google Analytics Debugger, ou Realtime. Aceite o consentimento e execute cada ação acima. Registre os eventos como conversões conforme o plano de negócios.

## Google Tag Manager (GTM)
- Variável pública `NEXT_PUBLIC_GTM_ID` (ex.: `GTM-XXXXXXX`). Na Netlify, cadastre **sem** marcar "Secret" e faça um novo deploy.
- O GTM carrega **somente após** o visitante aceitar "análise" no banner de cookies (LGPD/GDPR), com o Consent Mode definido antes.
- Os eventos do site (search, view_item, outbound_streaming_click…) também chegam ao dataLayer como `ff_<evento>`, para gatilhos de "Evento personalizado".
- Se o GA4 for configurado dentro do GTM, deixe `NEXT_PUBLIC_GA_MEASUREMENT_ID` vazio para não contar visitas em dobro.
- A CSP (`next.config.mjs`) libera o Google Tag Manager, o GA4 e o Tag Assistant. Tags de terceiros (ex.: Meta Pixel, Hotjar) exigem acrescentar o domínio delas à CSP.
