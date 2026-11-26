# FilmFlix — Especificação master para Claude Code

## 1. Missão e regras permanentes
Atue como engenheiro Full Stack sênior, arquiteto de software e especialista em UX/UI, SEO, segurança, internacionalização e monetização. Desenvolva efetivamente a FilmFlix, um guia internacional de descoberta de filmes e séries e de onde assistir legalmente. Não entregue apenas um plano ou protótipo. Implemente em fases, execute testes e registre pendências em `PROGRESS.md`. Preserve arquivos existentes; não execute operações destrutivas, contrate serviços ou publique sem autorização. Não invente dados, preços, links, avaliações ou resultados de testes. Use demonstração identificada quando faltarem credenciais, nunca dados fictícios em produção.

- Marca: **FilmFlix**.
- Slogan EN: Find what to watch.
- Slogan PT-BR: Descubra onde assistir.
- Domínio pretendido: filmflix.com (não confirmado; mantenha configurável).
- Referência visual: https://starckfilmes-v32.com/ — organização do catálogo, banners, carrosséis, estética cinematográfica.
- Referência funcional: https://www.justwatch.com/br — busca, filtros, ofertas regionais, rankings e listas.
- Não copie código, logotipos, textos ou identidade proprietária. Não hospede filmes, torrents ou downloads não autorizados; direcione a serviços oficiais. Incorpore somente trailers autorizados.
- Mercado inicial: Brasil; prepare Estados Unidos desde o início. Receita: publicidade, afiliados e patrocínios, condicionados a aprovação e licenças comerciais.

## 2. Stack
Next.js App Router, TypeScript, Tailwind CSS, Supabase (PostgreSQL, Auth, Storage quando necessário), TMDB API, adaptadores opcionais Watchmode e JustWatch Partner API, Lucide Icons, Zod, next-intl ou equivalente, Git/GitHub, Vercel em plano comercial, Cloudflare, GA4, Search Console, AdSense. Use versões estáveis compatíveis e consulte documentação oficial antes de instalar. Não utilize WordPress.

## 3. Design system
| Token | Valor |
|---|---|
| Fundo principal | #09090B |
| Fundo secundário | #101014 |
| Cards | #18181B |
| Destaque | #E50914 |
| Hover | #FF2530 |
| Texto | #FFFFFF |
| Texto secundário | #A1A1AA |
| Bordas | #27272A |
| Avaliações | #FACC15 |

Plus Jakarta Sans ou Inter; Oswald ou Bebas Neue para destaques opcionais. Logo tipográfico Film em branco e Flix em vermelho, símbolo original F/play, versões clara/escura, SVG, favicon e ícones PWA. Tema escuro, mobile-first, posters 2:3, imagens cinematográficas licenciadas, gradientes discretos, hierarquia clara, skeletons, microinterações e movimento reduzido. Evite aparência genérica e decoração excessiva. Garanta acessibilidade por teclado, foco, labels, contraste e textos alternativos.

## 4. Interface e navegação
Header sticky com logo, Início, Filmes, Séries, Lançamentos, Populares, Gêneros, Plataformas, Gratuitos, Blog, pesquisa, favoritos, minha lista, login e seletor de país/idioma. Menu compacto e busca expansível no celular; navegação inferior opcional Início/Explorar/Buscar/Minha lista/Perfil.

Homepage, na ordem:
1. Hero cinematográfico com título, ano, avaliação, duração, gênero, classificação quando disponível, sinopse, plataformas, Onde assistir, Ver trailer e Minha lista. Carrossel com controles, indicadores e pausa se automático.
2. Pesquisa: “Qual filme ou série você quer assistir hoje?” com autocomplete.
3. Seletor múltiplo de plataformas disponíveis na região, com logos licenciados e atualização real do catálogo.
4. Filmes em alta, lançamentos no streaming, lançamentos nos cinemas (distintos), séries em alta, Top 10 semanal com fonte/metodologia, gratuitos legais, melhores avaliações, gêneros, recomendações, adicionados recentemente, notícias e artigos. Botão Ver todos em cada seção.
5. Rodapé com navegação, páginas institucionais, créditos, redes sociais e aviso de independência.

Cards: poster, título, ano, avaliação com fonte, tipo, plataformas, favoritos, indicador de lançamento quando real; hover discreto; clique abre página individual. Lazy loading e imagens otimizadas. Estados loading, vazio e erro em todas as telas.

## 5. Catálogo, pesquisa e filtros
Filmes e séries em páginas próprias, pesquisa com debounce, autocomplete, normalização de acentos, títulos originais/traduzidos, resultados agrupados, elenco e gênero quando suportados, histórico local opcional, paginação e tratamento de ausência de resultados. Use TMDB e PostgreSQL quando apropriado.

Filtros combináveis: tipo, plataformas, gênero, intervalo de anos, nota mínima, duração, país de produção, idioma, classificação indicativa, modalidade (assinatura, gratuito, gratuito com anúncios, aluguel, compra). Ordenação por popularidade, recentes, avaliação, antigos, alfabética e tendências. Sincronize filtros com URL, paginação rastreável e limite indexação de combinações sem valor editorial.

## 6. Páginas individuais
Rotas: `/br/filmes/interestelar-157336`, `/br/series/breaking-bad-1396`, `/us/movies/interstellar-157336`. Exemplos ilustrativos; use IDs reais e slugs localizados.

Filme: banner, poster, título local/original, ano, duração, classificação, gêneros, sinopse, avaliação/fonte, diretor, elenco, país, trailer oficial, disponibilidade, última atualização, relacionados, recomendações editoriais, favoritos, compartilhamento e artigos.

Seção Onde assistir: abas Todas, Assinatura, Gratuito, Gratuito com anúncios, Aluguel, Compra. Oferta com logo, nome, modalidade, preço/moeda, qualidade, idioma/legendas e link somente quando fornecidos e autorizados. Botão Assistir na plataforma para links diretos oficiais; quando houver apenas página agregadora, rotule corretamente como consultar disponibilidade. Diferencie ausência de oferta de falha da API. Nunca invente dados. Valide destinos externos.

Séries: acrescente temporadas, episódios, status, estreia, último/próximo episódio quando disponível, sinopses, disponibilidade por temporada se suportada, marcação de episódios assistidos. Não ofereça reprodução de episódios.

## 7. Integrações de dados
TMDB: https://developer.themoviedb.org/ . Base `https://api.themoviedb.org/3`. Token Bearer somente no servidor. Idioma inicial pt-BR e região BR, parametrizáveis.

Endpoints a integrar (verifique parâmetros na documentação):
- `/movie/popular`, `/movie/upcoming`, `/movie/now_playing`, `/movie/top_rated`, `/movie/{id}`, `/movie/{id}/credits`, `/movie/{id}/videos`, `/movie/{id}/watch/providers`.
- `/tv/popular`, `/tv/top_rated`, `/tv/{id}`, `/tv/{id}/season/{season_number}`, `/tv/{id}/watch/providers`, créditos e vídeos de séries.
- `/trending/all/day`, `/trending/all/week`, `/search/multi`, `/discover/movie`, `/discover/tv`, `/watch/providers/movie`, `/watch/providers/tv`, listas de gêneros e configuração de imagens.

Implemente cliente centralizado, timeout, retry limitado com backoff, paginação, rate limiting, validação Zod, logs sem segredos e cache conforme licença. Atribua TMDB e JustWatch conforme requisitos. Obtenha licença comercial antes de monetizar. Não faça scraping não autorizado. Dados TMDB Watch Providers não garantem links diretos, preços, qualidade, legendas ou datas de chegada ao streaming: somente apresente o que a fonte efetivamente oferece.

Crie interface `StreamingProviderService` e adaptadores TMDB (inicial), Watchmode (https://api.watchmode.com/) e JustWatch Partner (https://apis.justwatch.com/docs/api/) opcionais, condicionados a credenciais e contratos. Normalize ID do título/tipo, provedor, região, modalidade, preço/moeda, qualidade, idiomas, URL, fonte e data de atualização. Campos ausentes devem ser nulos. Não misture rankings de fontes sem rotular.

## 8. Internacionalização
Uma aplicação e banco, regiões `/br`, `/us`, `/pt`, `/es`, `/mx`, `/uk`, `/fr`, `/de`, `/ca`, `/au`, `/it`, `/ar`. Mapeie rotas a códigos reais da API (por exemplo UK → GB). Inicialmente pt-BR e en-US; prepare pt-PT, es, fr, de, it e outras localidades. Arquivos de mensagens independentes, slugs traduzidos, seleção manual de país e idioma, preferências persistentes, sugestão regional opcional e sem redirecionamento forçado por IP. Catálogo, ofertas e moeda devem seguir país escolhido; idioma da interface é independente. Não publique regiões incompletas.

## 9. Banco Supabase
Crie migrations SQL versionadas com PK, FK, constraints, timestamps, índices e RLS. Modele de forma normalizada, evitando duplicidade entre filmes e séries e colisões de IDs externos. Tabelas sugeridas:

- Catálogo: `titles`, `title_translations`, `movies`, `tv_shows`, `seasons`, `episodes`, `genres`, `title_genres`, `countries`, `languages`, `streaming_providers`, `streaming_offers`.
- Usuários: `profiles`, `user_roles`, `favorites`, `watchlist`, `watched_titles`, `watched_episodes`, `user_preferences`.
- Editorial: `articles`, `article_translations`, `article_categories`.
- Comercial: `advertisements`, `affiliate_links`.
- Operação: `search_analytics`, `click_analytics`, `sync_jobs`, `sync_logs`, `site_settings`, `seo_metadata`, `seo_redirects`, `admin_audit_logs`.

Ajuste o esquema quando tecnicamente necessário e documente decisões. Leitura anônima apenas de registros públicos/publicados; usuários só acessam seus dados; administração verificada no servidor, sem autoelevação de privilégios. Chaves secretas somente server-side. A retenção e persistência de dados externos dependem das licenças. Teste políticas RLS com diferentes papéis.

## 10. Usuários e recomendações
Supabase Auth: cadastro, login, confirmação de e-mail, recuperação de senha, OAuth Google opcional, perfil e exclusão de conta. Favoritos, watchlist, títulos e episódios assistidos, progresso, gêneros e plataformas preferidas, país/idioma e histórico opcional com controle de privacidade. Catálogo público sem login. Recomendações baseadas em gênero, similaridade, plataformas, lista, histórico e popularidade; não dependa de IA paga. Sessões seguras e isolamento por usuário.

## 11. Painel administrativo
`/admin` protegido no servidor. Dashboard com filmes, séries, usuários, publicações, acessos, pesquisas, cliques externos, países agregados, plataformas, status de APIs/sincronização, erros e receita somente se integrada a fonte autorizada. Menu de catálogo, gêneros, plataformas, países, idiomas, usuários, artigos, SEO, anúncios, afiliados, sincronização, relatórios e configurações.

Importação por ID ou busca TMDB; edição editorial, publicação/despublicação, destaques, banners, traduções, rankings, sincronização manual, gerenciamento de publicidade e parceiros. Configure marca, logo, favicon, contatos, redes sociais, país/idioma, metadados, IDs públicos GA/AdSense e feature flags. Nunca exiba segredos. Audite ações e confirme operações destrutivas.

## 12. SEO nativo e internacional
Implemente SSR/SSG/ISR conforme a rota, HTML principal acessível aos robôs, Metadata API, títulos e descrições, URLs amigáveis, canonical autorreferente regional, hreflang recíproco somente para equivalentes publicados, x-default quando apropriado, Open Graph, Twitter Cards, breadcrumbs, links internos, paginação rastreável, 404 reais, redirecionamentos 301 e JSON-LD Movie, TVSeries, BreadcrumbList, Article, Organization, WebSite quando válido. Não prometa rich results.

Sitemaps segmentados (`/sitemap.xml`, `/sitemaps/br/movies-1.xml`, `/sitemaps/br/tv-1.xml`, equivalentes US e artigos), apenas URLs públicas canônicas indexáveis. Respeite limites de sitemap. Robots.txt não substitui noindex; evite bloquear rastreamento de páginas cujo noindex precisa ser lido. Controle filtros, buscas internas, duplicidades, soft 404 e páginas sem conteúdo útil. Não publique milhares de páginas vazias ou conteúdo gerado para manipular ranking.

Módulo SEO inspirado no Rank Math: meta title, description, palavra-chave principal, slug, prévia ilustrativa Google, pontuação interna 0–100 (não oficial Google), comprimento e qualidade editorial, canonical, index/noindex, follow/nofollow, OG, schema, redirecionamentos, links quebrados, robots e sitemap. Configurações globais e por filme/série/gênero/provedor/artigo/região. Templates automáticos com override manual: “Onde assistir [TÍTULO] ([ANO]) online? | FilmFlix” e “Where to watch [TITLE] ([YEAR]) online | FilmFlix”. Mantenha slugs antigos redirecionados sem loops.

## 13. Blog e CMS
Editor sanitizado, título, slug, imagem licenciada, autor, categorias, tags, rascunho, publicação, agendamento, tradução, metadados, artigos relacionados, links internos, datas. Guias originais de onde assistir, lançamentos, recomendações, curiosidades, críticas e notícias verificadas. Não copie artigos. Não publique automaticamente conteúdo sem revisão editorial.

## 14. Sincronização automática
Supabase Cron, Vercel Cron ou agendador compatível. Sugestão: populares a cada 6h, tendências 12h, lançamentos diariamente, disponibilidade diariamente priorizando títulos acessados, antigos conforme necessidade, sitemap após mudanças relevantes. Ajuste a licença, limites e orçamento. Jobs em lotes com filas, idempotência, concorrência limitada, retry, locks, logs, métricas, sincronização regional e revalidação. Proteja endpoint cron com segredo. Não importe milhões de registros indiscriminadamente. Preserve o último dado válido com sinalização de desatualização em caso de falhas.

## 15. Monetização
AdSense como principal; prepare interfaces opcionais para Ezoic, Mediavine, Raptive, Adsterra e patrocínios, sem ativar redes sem aprovação. Componente `AdSlot` responsivo embaixo do hero, entre seções, sidebar desktop, detalhes e artigos. Reserve dimensões para CLS, carregamento assíncrono, controle por página/região/dispositivo, identificação publicidade, consentimento. Não use botões falsos, pop-ups agressivos ou redirecionamentos forçados. Anúncios desligados por padrão até licenciamento e aprovação. `ads.txt` deve usar os registros reais fornecidos pela rede.

Afiliados: parceiro, plataforma, país, URL oficial, URL autorizada, campanha, validade, status. Registro agregado de cliques, indicação comercial e `rel="sponsored"` quando aplicável. Não invente parcerias ou comissões. Valide URLs e evite open redirects.

## 16. Analytics e Search Console
GA4: eventos `search`, `view_item`, `select_streaming_provider`, `outbound_streaming_click`, `add_to_watchlist`, `add_to_favorites`, `sign_up`, `share`. Sem dados pessoais identificáveis. Consentimento conforme região, integração desativada sem ID/consentimento quando exigido. Documente criação da propriedade/fluxo, Measurement ID e validação dos eventos.
Search Console: propriedade de domínio, TXT DNS, verificação, sitemap, inspeção, indexação, cliques, impressões e países. Não afirme que integração ou aprovação ocorreu sem verificação.

## 17. Institucional, privacidade e PWA
Páginas PT/EN: Sobre, Contato, Privacidade, Termos, Cookies, Editorial, Publicidade, Afiliados, Direitos Autorais, Créditos/Atribuições, Correções. Textos personalizáveis sem inventar CNPJ/endereço. Declare que FilmFlix é guia independente e não hospeda filmes. Considere LGPD, GDPR e demais regras regionais; CMP certificada quando exigida, revogação de consentimento e exclusão de conta.
PWA: manifest, ícones, tema, instalação, service worker e página offline quando apropriado. Não armazene tokens ou dados privados em cache público. Notificações futuras mediante opt-in.

## 18. Performance e segurança
Metas de campo: LCP <2,5s, INP <200ms, CLS <0,1 (percentil 75, não garantias). Next Image, fontes otimizadas, Server Components, lazy loading, code splitting, paginação, índices, cache permitido, scripts assíncronos. Evite carregar catálogo inteiro; teste Lighthouse e dispositivos móveis.
Segurança: Zod, sanitização, XSS/CSRF conforme aplicável, rate limiting, CSP e headers, RLS, autorização server-side, proteção de tokens/cron, URLs externas validadas, logs sem dados sensíveis, backups e rollback. Não permita que usuários definam o próprio papel administrativo.

## 19. Variáveis de ambiente
Crie `.env.example` sem valores secretos e inclua `.env.local` no `.gitignore`:

```dotenv
NEXT_PUBLIC_SITE_NAME=FilmFlix
NEXT_PUBLIC_SITE_URL=http://localhost:3000
TMDB_API_TOKEN=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
WATCHMODE_API_KEY=
JUSTWATCH_PARTNER_TOKEN=
NEXT_PUBLIC_GA_MEASUREMENT_ID=
NEXT_PUBLIC_ADSENSE_CLIENT_ID=
CRON_SECRET=
```

Documente onde obter cada credencial. Integrações opcionais devem falhar de forma graciosa. Nunca exponha chaves secretas ao cliente ou ao GitHub. Não solicite que segredos sejam colados no chat; oriente configuração local.

## 20. Organização do projeto
Diretórios: `app`, `components`, `features`, `hooks`, `lib`, `services`, `repositories`, `types`, `utils`, `config`, `messages`, `public`, `supabase/migrations`, `tests`, `docs`.
Componentes: FilmFlixLogo, Header, Footer, HeroCarousel, MovieCard, TVShowCard, MovieGrid, MovieCarousel, ProviderFilter, StreamingOfferCard, SearchBar, FilterSidebar, CountrySelector, LanguageSelector, TrailerModal, RatingBadge, WatchlistButton, AdSlot, Breadcrumbs, LoadingSkeleton, EmptyState, ErrorState, CookieConsent, SEOEditor, GoogleSearchPreview, MobileNavigation. Separe UI, domínio, acesso a dados e serviços externos.

## 21. Deploy e integrações externas
Documente GitHub (https://github.com/), Vercel (https://vercel.com/), Supabase (https://supabase.com/), Cloudflare (https://www.cloudflare.com/), domínio e DNS, HTTPS, variáveis de ambiente, build, deploy, backups, observabilidade e rollback. Vercel deve ser plano adequado a uso comercial. Não assuma disponibilidade do domínio. Documente Search Console (https://search.google.com/search-console/), Analytics (https://analytics.google.com/) e AdSense (https://adsense.google.com/). Não publique sem autorização.

## 22. Plano de execução e critérios de aceite
1. Fundação: inspecione ambiente, crie plano, inicialize Next.js, dependências, design system, rotas regionais, env e documentação.
2. Interface: header, home, hero, cards, catálogo, busca visual, estados de interface e responsividade.
3. MVP real: TMDB, pesquisa, filtros, detalhes de filmes/séries, ofertas regionais, SEO básico. Priorize 100–300 títulos relevantes após licenciamento; permita protótipo local sem monetização.
4. Supabase: migrations, RLS, autenticação, favoritos, watchlist, preferências.
5. Administração: dashboard, catálogo, CMS, SEO, sincronizações, anúncios e afiliados.
6. SEO internacional: traduções PT/EN, metadados, sitemap, robots, hreflang, canonical, conteúdo editorial e Search Console.
7. Monetização: AdSlot, Analytics, AdSense, afiliados, consentimento, institucionais.
8. Validação: lint, typecheck, testes unitários, integração e E2E, build, segurança, acessibilidade, desempenho e documentação.

Teste homepage, busca, filtros, plataformas, detalhes, APIs, erros/ausência de dados, login, favoritos, watchlist, regiões, traduções, administração, RLS, SEO, sitemap, redirecionamentos, sincronização, mobile e links externos. Teste que chaves secretas não aparecem no bundle do cliente. Não declare testes executados sem evidência. Quando faltarem credenciais, teste com mocks isolados e registre o que falta validar ao vivo.

## 23. Documentação obrigatória
Crie ou atualize `README.md`, `PROGRESS.md`, `.env.example`, migrations e documentos em `docs/`: `INSTALLATION.md`, `SUPABASE_SETUP.md`, `TMDB_SETUP.md`, `STREAMING_API_SETUP.md`, `INTERNATIONALIZATION.md`, `SEO_SETUP.md`, `SEARCH_CONSOLE_SETUP.md`, `ANALYTICS_SETUP.md`, `ADSENSE_SETUP.md`, `DEPLOYMENT.md`, `SECURITY.md`. Preserve este `CLAUDE.md` como especificação. Inclua comandos de instalação, execução, testes e build, passos para obter credenciais, configurar OAuth, aplicar migrations, verificar DNS e ativar integrações. Registre decisões, custos/licenças pendentes e procedimentos de manutenção.

## 24. Instrução para iniciar agora
Inspecione a pasta atual e o ambiente antes de alterar arquivos. Crie `PROGRESS.md` com fases, tarefas e critérios de aceite. Execute a Fase 1 e avance em ordem, priorizando o MVP funcional de catálogo, busca, disponibilidade e SEO. Não pare apenas por falta de credenciais opcionais; implemente adaptadores e modo de demonstração isolado. Ao final de cada fase, execute verificações possíveis, corrija erros e registre concluídos, pendências, testes e próximos passos. Ao concluir, execute build de produção e apresente relatório técnico com instruções de execução local e lançamento. A marca/domínio FilmFlix e as licenças comerciais ainda precisam de confirmação antes da publicação.
