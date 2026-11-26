# Internacionalização

## Regiões (`config/regions.ts`)
`br, us, pt, es, mx, uk, fr, de, ca, au, it, ar` — cada uma com `apiRegion` (ISO, ex.: **uk → GB**), idioma de conteúdo, moeda e `enabled`.
**Publicadas: br e us.** As demais retornam 404 e ficam fora de sitemap/hreflang até estarem completas ("não publique regiões incompletas").

Para publicar uma região: traduzir mensagens (se idioma novo), definir slugs em `config/routes.ts`, revisar textos institucionais, `enabled: true`, testar e enviar sitemap.

## Idiomas de interface
- Completos: `pt-BR`, `en-US` (`messages/*.json`, mesmas chaves — verificado em teste).
- Preparados (incompletos, com fallback declarado em `_meta.fallback`): `pt-PT` → pt-BR, `es`, `fr`, `de`, `it` → en-US.
- O idioma da interface é **independente do país**: cookie `ff_locale` (seletor no header). Catálogo, ofertas e moeda seguem a região da URL.
- Sem redirecionamento forçado por IP. `/` usa o cookie `ff_region` ou `br`.

## Como funciona o roteamento
URL pública `/{region}/{slug-localizado}/…` → `proxy.ts` reescreve para a rota interna `app/[region]/[lang]/{seção}/…`.
- `lang` vem do cookie (ou padrão da região) e **não aparece na URL**; o cache/ISR é por variante interna e o proxy envia `Vary: Cookie`.
- Slug interno usado numa região de outro idioma (ex.: `/br/movies`) → **301** para `/br/filmes`.
- Segmento interno exposto (`/br/pt-BR/...`) → **301** para a URL pública.
- Títulos: `/br/filmes/{slug-pt}-{id}` e `/us/movies/{slug-en}-{id}`; o slug canônico é calculado no idioma padrão da região (independe do idioma do visitante) e slugs divergentes recebem redirecionamento permanente.

## SEO internacional
Canonical autorreferente por região; `hreflang` recíproco apenas entre regiões publicadas com equivalente existente; `x-default` → versão US. Rotas sem equivalente (busca, filtros, conta) não recebem hreflang.

## Adicionar um idioma
1. Copie `messages/en-US.json` para o novo arquivo e traduza (ou mantenha `_meta.fallback` enquanto incompleto).
2. Adicione-o a `LOCALES` e, quando completo, a `COMPLETE_LOCALES`.
3. Rode `npm test` (o teste de paridade de chaves cobre pt-BR/en-US; estenda-o ao novo idioma).
