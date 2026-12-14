/**
 * Textos institucionais PT/EN — modelos personalizáveis. Revise com assessoria
 * jurídica antes do lançamento. Não contém CNPJ, endereço ou dados inventados:
 * os campos marcados com {{...}} são preenchidos a partir de site_settings/config.
 */
export const INFO_PAGES = ['about', 'contact', 'privacy', 'terms', 'cookies', 'editorial', 'advertising', 'affiliates', 'copyright', 'credits', 'corrections'] as const;
export type InfoPage = (typeof INFO_PAGES)[number];

type Doc = { title: string; description: string; body: string };

const pt: Record<InfoPage, Doc> = {
  about: {
    title: 'Sobre a FilmFlix',
    description: 'A FilmFlix é um guia independente e gratuito para descobrir filmes e séries e saber onde assistir legalmente no streaming, para alugar ou comprar.',
    body: `A **FilmFlix** é um guia independente de descoberta de filmes e séries. Nosso objetivo é ajudar você a encontrar **onde assistir legalmente** — em serviços de assinatura, gratuitos, com anúncios, para alugar ou comprar.

## O que fazemos
- Reunimos informações de catálogo (sinopses, elenco, gêneros, trailers oficiais) a partir de fontes licenciadas, como a API da TMDB.
- Mostramos a disponibilidade por país com base em provedores de dados identificados em cada página.
- Publicamos guias e artigos originais, revisados pela equipe editorial.

## O que não fazemos
- **Não hospedamos, transmitimos, vendemos nem distribuímos** filmes ou séries.
- Não oferecemos downloads, torrents ou links não autorizados.
- Não garantimos disponibilidade ou preços: eles são definidos pelas plataformas e podem mudar.

## Independência
A FilmFlix não é afiliada a nenhum serviço de streaming, estúdio ou distribuidora, salvo quando indicado expressamente como parceria ou conteúdo patrocinado.

Responsável pelo site: {{company}}.`,
  },
  contact: {
    title: 'Contato',
    description: 'Fale com a equipe da FilmFlix: dúvidas, sugestões, correções de informações sobre filmes e séries e propostas de parceria.',
    body: `Para dúvidas, sugestões, correções, imprensa ou parcerias, utilize o canal abaixo.

- E-mail: {{email}}

Para solicitações sobre dados pessoais (acesso, correção, exclusão), indique "Privacidade" no assunto. Para pedidos de remoção por direitos autorais, consulte a página [Direitos autorais]({{copyrightPath}}).`,
  },
  privacy: {
    title: 'Política de Privacidade',
    description: 'Como a FilmFlix coleta, usa e protege seus dados pessoais, quais são seus direitos pela LGPD e GDPR e como pedir acesso, correção ou exclusão.',
    body: `Esta política explica como tratamos dados pessoais, em conformidade com a Lei Geral de Proteção de Dados (LGPD — Lei 13.709/2018) e, quando aplicável, o Regulamento Geral de Proteção de Dados da União Europeia (GDPR).

**Controlador:** {{company}}. **Contato do encarregado (DPO):** {{email}}.

## Dados que tratamos
- **Sem conta:** preferências, listas e histórico de busca ficam **apenas no seu dispositivo** (armazenamento local), e você pode apagá-los a qualquer momento.
- **Com conta:** e-mail, nome de exibição (opcional), listas (favoritos, minha lista, assistidos), gêneros e plataformas preferidos, país e idioma.
- **Métricas agregadas:** contagem de buscas e cliques em ofertas, **sem** IP, identificadores ou dados pessoais.
- **Análise (opcional):** Google Analytics 4, somente com seu consentimento, com IP anonimizado.
- **Publicidade (opcional):** quando ativada, somente com seu consentimento.

## Bases legais
Execução de contrato (conta e listas), consentimento (análise e publicidade) e legítimo interesse (segurança e prevenção de abuso).

## Compartilhamento
Usamos operadores para hospedagem (Vercel), banco de dados e autenticação (Supabase) e, se consentido, Google. Não vendemos dados pessoais.

## Seus direitos
Acesso, correção, portabilidade, eliminação, revogação do consentimento e informação sobre compartilhamento. Você pode **excluir sua conta** na página Minha conta, e **mudar o consentimento** em "Preferências de cookies" no rodapé.

## Retenção
Dados da conta são mantidos enquanto ela existir e removidos após a exclusão, salvo obrigação legal.

## Segurança
Criptografia em trânsito (HTTPS), controle de acesso por linha (RLS) e chaves secretas apenas no servidor.

Última atualização: {{updated}}.`,
  },
  terms: {
    title: 'Termos de Uso',
    description: 'Condições para usar a FilmFlix: o que o site oferece, responsabilidades, limites das informações de disponibilidade e regras das contas de usuário.',
    body: `Ao usar a FilmFlix você concorda com estes termos.

1. **Natureza do serviço.** A FilmFlix é um guia informativo. Não hospedamos nem transmitimos conteúdo audiovisual.
2. **Informações de terceiros.** Catálogo, notas e disponibilidade vêm de fontes identificadas e podem conter erros ou mudar sem aviso. Confirme sempre na plataforma oficial.
3. **Links externos.** Ao clicar em uma oferta você é direcionado ao site do serviço, regido pelos termos dele.
4. **Conta.** Você é responsável pela segurança das suas credenciais. Podemos suspender contas usadas para abuso.
5. **Uso proibido.** Raspagem automatizada, tentativas de acesso indevido, sobrecarga do serviço e uso para fins ilícitos.
6. **Propriedade intelectual.** Marcas, pôsteres e imagens pertencem aos respectivos titulares e são exibidos para fins de identificação sob licença das fontes.
7. **Limitação de responsabilidade.** Na medida permitida em lei, não respondemos por decisões de assinatura, aluguel ou compra tomadas com base nas informações exibidas.
8. **Alterações.** Podemos atualizar estes termos; a data abaixo indica a versão vigente.

Responsável: {{company}}. Última atualização: {{updated}}.`,
  },
  cookies: {
    title: 'Política de Cookies',
    description: 'Quais cookies e armazenamentos locais a FilmFlix usa, para que servem e como aceitar, recusar ou mudar suas preferências a qualquer momento.',
    body: `## Essenciais (sempre ativos)
- \`ff_region\` e \`ff_locale\`: país e idioma escolhidos (1 ano).
- Cookies de sessão do Supabase: somente se você entrar na sua conta.
- Armazenamento local \`ff_lists_v1\` e \`ff_consent_v1\`: listas, preferências e sua escolha de consentimento.

## Análise (opcional)
Google Analytics 4 (\`_ga\`, \`_ga_*\`), carregado **somente após consentimento**.

## Publicidade (opcional)
Cookies de parceiros de anúncios (ex.: Google AdSense), carregados **somente após consentimento** e apenas quando a publicidade estiver ativa.

Você pode alterar sua escolha a qualquer momento em **Preferências de cookies**, no rodapé.`,
  },
  editorial: {
    title: 'Política Editorial',
    description: 'Princípios editoriais da FilmFlix: independência, precisão, revisão do conteúdo antes da publicação, uso de fontes verificadas e correção de erros.',
    body: `- **Originalidade:** todos os artigos são escritos ou revisados pela equipe; não copiamos conteúdo de terceiros.
- **Revisão humana:** nenhum conteúdo é publicado automaticamente sem revisão editorial.
- **Verificação:** notícias são publicadas apenas com fontes verificáveis, citadas no texto.
- **Transparência comercial:** conteúdo patrocinado e links de afiliado são identificados como tal.
- **Dados:** notas e disponibilidade exibem sempre a fonte e a data de atualização.
- **Correções:** veja nossa [política de correções]({{correctionsPath}}).`,
  },
  advertising: {
    title: 'Publicidade',
    description: 'Como a publicidade funciona na FilmFlix: anúncios identificados, separação entre conteúdo editorial e comercial e respeito ao seu consentimento.',
    body: `A FilmFlix pode exibir anúncios para manter o serviço gratuito.

- Anúncios são **sempre identificados** como "Publicidade".
- Não usamos botões falsos, pop-ups agressivos ou redirecionamentos forçados.
- Anúncios personalizados dependem do seu consentimento.
- Anunciantes não influenciam avaliações, rankings ou conteúdo editorial.

Interessado em anunciar? Escreva para {{email}}.`,
  },
  affiliates: {
    title: 'Afiliados',
    description: 'Transparência sobre links de afiliado na FilmFlix: o que são, como são identificados no site e como funciona a remuneração por indicação.',
    body: `Alguns links para serviços podem ser **links de afiliado**: se você assinar ou comprar, a FilmFlix pode receber uma comissão, **sem custo adicional para você**.

- Links de afiliado só existem quando há contrato vigente com o parceiro.
- São marcados como "Patrocinado" e usam \`rel="sponsored"\`.
- Não alteram a ordem ou a disponibilidade exibida das ofertas.`,
  },
  copyright: {
    title: 'Direitos Autorais',
    description: 'Política de direitos autorais da FilmFlix: uso de imagens e dados licenciados e como pedir a remoção de conteúdo que viole seus direitos.',
    body: `A FilmFlix respeita os direitos autorais. Não hospedamos filmes, séries ou arquivos para download.

Imagens de catálogo (pôsteres, fundos, fotos) são fornecidas pela API da TMDB e exibidas para identificação das obras; trailers são incorporados a partir de canais oficiais.

Se você é titular de direitos e acredita que algum conteúdo infringe seus direitos, envie para {{email}}: identificação da obra, URL na FilmFlix, comprovação de titularidade e contato. Analisaremos e, se procedente, removeremos o conteúdo.`,
  },
  credits: {
    title: 'Créditos e Atribuições',
    description: 'Fontes de dados e atribuições da FilmFlix: TMDB, JustWatch e demais provedores de informações sobre filmes, séries e disponibilidade no streaming.',
    body: `- **TMDB** — Este produto usa a API da TMDB, mas não é endossado nem certificado pela TMDB. Metadados, imagens e notas marcadas "TMDB" vêm de [themoviedb.org](https://www.themoviedb.org/).
- **JustWatch** — Dados de disponibilidade por plataforma fornecidos pela [JustWatch](https://www.justwatch.com/) por meio da TMDB.
- **YouTube** — Trailers incorporados a partir de canais oficiais.
- **Lucide** — Ícones (licença ISC).
- **Google Fonts** — Plus Jakarta Sans e Bebas Neue (SIL Open Font License).

Logotipos de serviços de streaming pertencem aos respectivos titulares.`,
  },
  corrections: {
    title: 'Correções',
    description: 'Como reportar um erro na FilmFlix e como corrigimos informações sobre filmes, séries, disponibilidade nas plataformas e artigos do blog.',
    body: `Encontrou um erro em uma página, artigo ou oferta? Escreva para {{email}} com a URL e a correção sugerida.

- Erros factuais em artigos são corrigidos com nota de atualização e data.
- Dados de catálogo e disponibilidade vêm de fontes externas; quando o erro estiver na fonte, reportamos a ela e, se necessário, ajustamos editorialmente.`,
  },
};

const en: Record<InfoPage, Doc> = {
  about: {
    title: 'About FilmFlix',
    description: 'FilmFlix is a free, independent guide to discover movies and TV shows and find where to watch them legally: on streaming, to rent or to buy.',
    body: `**FilmFlix** is an independent movie and TV discovery guide. We help you find **where to watch legally** — on subscription, free, ad-supported, rental or purchase services.

## What we do
- We gather catalog information (overviews, cast, genres, official trailers) from licensed sources such as the TMDB API.
- We show availability by country based on the data providers credited on each page.
- We publish original guides and articles reviewed by our editorial team.

## What we don't do
- We **don't host, stream, sell or distribute** movies or shows.
- We don't offer downloads, torrents or unauthorized links.
- We don't guarantee availability or prices: services set them and they may change.

## Independence
FilmFlix isn't affiliated with any streaming service, studio or distributor unless expressly disclosed as a partnership or sponsored content.

Site operator: {{company}}.`,
  },
  contact: {
    title: 'Contact',
    description: 'Get in touch with the FilmFlix team: questions, suggestions, corrections to movie and TV show information, and partnership proposals.',
    body: `For questions, suggestions, corrections, press or partnerships, use the channel below.

- Email: {{email}}

For personal data requests (access, correction, deletion), include "Privacy" in the subject. For copyright removal requests, see [Copyright]({{copyrightPath}}).`,
  },
  privacy: {
    title: 'Privacy Policy',
    description: 'How FilmFlix collects, uses and protects your personal data, your rights under GDPR and LGPD, and how to request access, correction or deletion.',
    body: `This policy explains how we process personal data under Brazil's LGPD and, where applicable, the EU GDPR and other regional laws.

**Controller:** {{company}}. **Privacy contact:** {{email}}.

## Data we process
- **Without an account:** preferences, lists and search history stay **only on your device** (local storage) and you can clear them at any time.
- **With an account:** email, optional display name, lists (favorites, my list, watched), favorite genres and services, country and language.
- **Aggregated metrics:** counts of searches and offer clicks, **without** IP, identifiers or personal data.
- **Analytics (optional):** Google Analytics 4, only with your consent, with IP anonymization.
- **Advertising (optional):** when enabled, only with your consent.

## Legal bases
Contract performance (account and lists), consent (analytics and ads) and legitimate interest (security and abuse prevention).

## Sharing
We use processors for hosting (Vercel), database and authentication (Supabase) and, if you consent, Google. We don't sell personal data.

## Your rights
Access, correction, portability, deletion, consent withdrawal and information about sharing. You can **delete your account** on the My account page and **change consent** under "Cookie preferences" in the footer.

## Retention
Account data is kept while the account exists and deleted afterwards, unless required by law.

## Security
Encryption in transit (HTTPS), row-level access control (RLS) and server-only secret keys.

Last updated: {{updated}}.`,
  },
  terms: {
    title: 'Terms of Use',
    description: 'Conditions for using FilmFlix: what the site offers, responsibilities, limits of availability information and the rules for user accounts.',
    body: `By using FilmFlix you agree to these terms.

1. **Nature of the service.** FilmFlix is an informational guide. We don't host or stream audiovisual content.
2. **Third-party information.** Catalog data, ratings and availability come from credited sources and may contain errors or change without notice. Always confirm on the official service.
3. **External links.** Clicking an offer takes you to the service's website, governed by its own terms.
4. **Account.** You're responsible for keeping your credentials secure. We may suspend accounts used for abuse.
5. **Prohibited use.** Automated scraping, unauthorized access attempts, overloading the service and unlawful use.
6. **Intellectual property.** Trademarks, posters and images belong to their owners and are shown for identification under the sources' licenses.
7. **Limitation of liability.** To the extent permitted by law, we're not liable for subscription, rental or purchase decisions made based on displayed information.
8. **Changes.** We may update these terms; the date below shows the current version.

Operator: {{company}}. Last updated: {{updated}}.`,
  },
  cookies: {
    title: 'Cookie Policy',
    description: 'Which cookies and local storage FilmFlix uses, what they are for, and how to accept, refuse or change your preferences at any time.',
    body: `## Essential (always on)
- \`ff_region\` and \`ff_locale\`: chosen country and language (1 year).
- Supabase session cookies: only if you sign in.
- Local storage \`ff_lists_v1\` and \`ff_consent_v1\`: lists, preferences and your consent choice.

## Analytics (optional)
Google Analytics 4 (\`_ga\`, \`_ga_*\`), loaded **only after consent**.

## Advertising (optional)
Ad partner cookies (e.g. Google AdSense), loaded **only after consent** and only when advertising is active.

You can change your choice at any time under **Cookie preferences** in the footer.`,
  },
  editorial: {
    title: 'Editorial Policy',
    description: 'FilmFlix editorial principles: independence, accuracy, review of content before publishing, verified sources and transparent corrections.',
    body: `- **Originality:** every article is written or reviewed by our team; we don't copy third-party content.
- **Human review:** nothing is published automatically without editorial review.
- **Verification:** news is published only with verifiable sources cited in the text.
- **Commercial transparency:** sponsored content and affiliate links are labeled.
- **Data:** ratings and availability always show their source and update date.
- **Corrections:** see our [corrections policy]({{correctionsPath}}).`,
  },
  advertising: {
    title: 'Advertising',
    description: 'How advertising works on FilmFlix: labeled ads, separation between editorial and commercial content, and respect for your consent choices.',
    body: `FilmFlix may show ads to keep the service free.

- Ads are **always labeled** "Advertisement".
- We don't use fake buttons, aggressive pop-ups or forced redirects.
- Personalized ads depend on your consent.
- Advertisers don't influence ratings, rankings or editorial content.

Interested in advertising? Email {{email}}.`,
  },
  affiliates: {
    title: 'Affiliates',
    description: 'Transparency about affiliate links on FilmFlix: what they are, how they are labeled on the site and how referral compensation works.',
    body: `Some links to services may be **affiliate links**: if you subscribe or buy, FilmFlix may earn a commission **at no extra cost to you**.

- Affiliate links exist only under an active agreement with the partner.
- They're labeled "Sponsored" and use \`rel="sponsored"\`.
- They don't change the order or displayed availability of offers.`,
  },
  copyright: {
    title: 'Copyright',
    description: 'FilmFlix copyright policy: use of licensed images and data, and how to request the removal of content that infringes your rights.',
    body: `FilmFlix respects copyright. We don't host movies, shows or downloadable files.

Catalog images (posters, backdrops, photos) are provided by the TMDB API and shown to identify works; trailers are embedded from official channels.

If you own rights and believe content infringes them, email {{email}} with: the work, the FilmFlix URL, proof of ownership and contact details. We'll review and, if valid, remove the content.`,
  },
  credits: {
    title: 'Credits & Attributions',
    description: 'FilmFlix data sources and attributions: TMDB, JustWatch and other providers of movie, TV show and streaming availability information.',
    body: `- **TMDB** — This product uses the TMDB API but is not endorsed or certified by TMDB. Metadata, images and ratings labeled "TMDB" come from [themoviedb.org](https://www.themoviedb.org/).
- **JustWatch** — Streaming availability data provided by [JustWatch](https://www.justwatch.com/) via TMDB.
- **YouTube** — Trailers embedded from official channels.
- **Lucide** — Icons (ISC license).
- **Google Fonts** — Plus Jakarta Sans and Bebas Neue (SIL Open Font License).

Streaming service logos belong to their respective owners.`,
  },
  corrections: {
    title: 'Corrections',
    description: 'How to report an error on FilmFlix and how we correct information about movies, TV shows, streaming availability and blog articles.',
    body: `Found an error on a page, article or offer? Email {{email}} with the URL and the suggested fix.

- Factual errors in articles are corrected with an update note and date.
- Catalog and availability data come from external sources; when the error is at the source, we report it there and adjust editorially if needed.`,
  },
};

export function getInfoDoc(page: InfoPage, locale: string): Doc {
  return (locale.startsWith('pt') ? pt : en)[page];
}
