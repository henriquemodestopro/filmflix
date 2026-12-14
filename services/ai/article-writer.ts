/**
 * Rascunhos de artigos gerados por IA, ancorados em dados reais do catálogo (TMDB).
 *
 * Regras (CLAUDE.md §12–13): a IA só usa os FATOS fornecidos (nada inventado),
 * o resultado é sempre RASCUNHO e só é publicado após revisão editorial humana.
 * O checklist de SEO é verificado no servidor; se algo falhar e houver tempo,
 * a IA recebe a lista de pendências e corrige uma vez.
 */
import { z } from 'zod';
import { countLinks, seoChecks, seoScore, wordCount, type SeoCheck } from '@/lib/seo/score';
import { tmdbImage } from '@/lib/images';
import { titlePath } from '@/lib/paths';
import type { RegionKey } from '@/config/regions';
import type { MediaType, Monetization, TitleDetails } from '@/types/catalog';
import type { OffersResult } from '@/types/streaming';
import { normalizeText, slugify, truncate } from '@/utils/text';
import type { LlmClient, LlmResult } from './llm';

import { ARTICLE_FORMATS, DEFAULT_TARGET_WORDS, type ArticleFormat } from './article-formats';

export { ARTICLE_FORMATS, DEFAULT_TARGET_WORDS, type ArticleFormat };
export type ArticleLocale = 'pt-BR' | 'en-US';

const MONETIZATION_LABEL: Record<ArticleLocale, Record<Monetization, string>> = {
  'pt-BR': { subscription: 'assinatura', free: 'grátis', ads: 'grátis com anúncios', rent: 'aluguel', buy: 'compra' },
  'en-US': { subscription: 'subscription', free: 'free', ads: 'free with ads', rent: 'rent', buy: 'buy' },
};

export interface ArticleFacts {
  type: MediaType;
  tmdbId: number;
  title: string;
  originalTitle: string;
  year: number | null;
  overview: string;
  tagline: string | null;
  genres: string[];
  runtimeMinutes: number | null;
  directors: string[];
  creators: string[];
  cast: string[];
  certification: string | null;
  tmdbRating: number | null;
  tmdbVotes: number | null;
  countries: string[];
  seasons: number | null;
  episodes: number | null;
  status: string | null;
  /** null = disponibilidade desconhecida (fonte falhou/não configurada); [] = nenhuma oferta na região. */
  availability: { provider: string; type: string }[] | null;
  availabilityCheckedAt: string | null;
  regionName: string;
  similar: { title: string; year: number | null; url: string }[];
  links: { titlePage: string; source: string };
  cover: { url: string | null; alt: string };
}

/** Converte detalhes + ofertas em fatos compactos e verificáveis para o prompt. */
export function buildArticleFacts(input: {
  details: TitleDetails;
  offers: OffersResult | null;
  region: RegionKey;
  regionName: string;
  locale: ArticleLocale;
}): ArticleFacts {
  const d = input.details;
  const labels = MONETIZATION_LABEL[input.locale];
  const okOffers = input.offers && (input.offers.status === 'ok' || input.offers.status === 'empty') ? input.offers : null;
  const seen = new Set<string>();
  const availability = okOffers
    ? okOffers.offers
        .map((o) => ({ provider: o.providerName, type: labels[o.monetization] }))
        .filter((o) => (seen.has(`${o.provider}|${o.type}`) ? false : (seen.add(`${o.provider}|${o.type}`), true)))
        .slice(0, 20)
    : null;
  const related = [...d.recommendations, ...d.similar];
  const relatedSeen = new Set<string>();
  const similar = related
    .filter((t) => (relatedSeen.has(`${t.mediaType}-${t.id}`) ? false : (relatedSeen.add(`${t.mediaType}-${t.id}`), true)))
    .slice(0, 8)
    .map((t) => ({ title: t.title, year: t.year, url: titlePath(input.region, t.mediaType, t.title, t.id) }));
  const cover = tmdbImage(d.backdropPath, 'w1280') ?? tmdbImage(d.posterPath, 'w780');
  return {
    type: d.mediaType,
    tmdbId: d.id,
    title: d.title,
    originalTitle: d.originalTitle,
    year: d.year,
    overview: d.overview,
    tagline: d.tagline,
    genres: d.genres.map((g) => g.name),
    runtimeMinutes: d.runtime,
    directors: d.directors.slice(0, 3),
    creators: d.creators.slice(0, 3),
    cast: d.cast.slice(0, 8).map((c) => (c.character ? `${c.name} (${c.character})` : c.name)),
    certification: d.certification,
    tmdbRating: d.rating,
    tmdbVotes: d.voteCount,
    countries: d.countries.map((c) => c.name),
    seasons: d.numberOfSeasons,
    episodes: d.numberOfEpisodes,
    status: d.status,
    availability,
    availabilityCheckedAt: okOffers?.fetchedAt.slice(0, 10) ?? null,
    regionName: input.regionName,
    similar,
    links: {
      titlePage: titlePath(input.region, d.mediaType, d.title, d.id),
      source: `https://www.themoviedb.org/${d.mediaType}/${d.id}`,
    },
    cover: { url: cover, alt: d.year ? `${d.title} (${d.year})` : d.title },
  };
}

const FORMAT_BRIEF: Record<ArticleLocale, Record<ArticleFormat, string>> = {
  'pt-BR': {
    review:
      'Resenha editorial SEM spoilers + onde assistir. Você NÃO assistiu ao título: nunca escreva "assisti", "vi" ou impressões pessoais de cenas; a análise se baseia apenas nos fatos (premissa, gêneros, direção, elenco, duração, classificação, nota TMDB). Seções sugeridas (H2): resumo sem spoilers; análise (o que a premissa, o gênero e a equipe prometem, para quem é indicado e para quem não é); recepção (somente a nota TMDB fornecida, citando a fonte e o número de votos); onde assistir (somente "availability", com a data da consulta); veredito; perguntas frequentes (H3).',
    'where-to-watch':
      'Guia "onde assistir". Seções sugeridas (H2): onde assistir hoje (somente o que está em "availability"; se estiver vazio, diga que não há oferta de streaming registrada na região na data da consulta; se for null, diga que a disponibilidade deve ser conferida na página do título); sobre o que é (sem spoilers); elenco e ficha técnica; vale a pena?; perguntas frequentes (H3 por pergunta).',
    guide:
      'Guia "vale a pena assistir?" sem spoilers. Seções sugeridas (H2): do que se trata; para quem é indicado (com base em gêneros, classificação e duração); destaques do elenco e da direção; recepção (somente a nota TMDB fornecida, citando a fonte); onde assistir (somente o que está em "availability"); perguntas frequentes (H3).',
    similar:
      'Lista de títulos parecidos. Abra explicando o que caracteriza o título base (gêneros, tom geral sem spoilers). Depois um H2 com a lista: um H3 por item de "similar", cada um com link interno para sua URL. Sobre cada item, fale apenas do que é seguro (nome e ano) e conecte ao título base de forma genérica — NÃO invente sinopse, elenco ou dados dos itens da lista. Termine com uma seção sobre onde assistir o título base.',
    free:
      'Guia "assistir de graça" SOMENTE com opções LEGAIS. Seções sugeridas (H2): dá para assistir de graça? (resposta direta: cite apenas ofertas de "availability" do tipo grátis ou com anúncios; se não houver, diga claramente que na data da consulta não há opção gratuita registrada na região); opções pagas mais baratas (assinatura, aluguel ou compra, só o que está em "availability"); testes grátis e cuidados (fale de forma genérica que algumas plataformas oferecem período de teste, sem inventar prazos ou preços); por que evitar sites piratas (riscos de vírus, golpes e baixa qualidade; NUNCA cite nem dê link para sites ou apps piratas); sobre o que é (sem spoilers); perguntas frequentes (H3).',
    dubbed:
      'Guia "assistir dublado". Você NÃO tem dados sobre idiomas de áudio: NUNCA afirme que uma plataforma tem ou não tem a versão dublada. Seções sugeridas (H2): onde assistir (só o que está em "availability", com a data da consulta); como escolher o áudio dublado ou a legenda (passo a passo genérico: menu de áudio e legendas no player, no app de celular e na TV); dublado ou legendado: qual escolher (prós e contras gerais); título original e país de origem (originalTitle e countries); sobre o que é (sem spoilers); perguntas frequentes (H3), sempre recomendando conferir os idiomas na página do título na plataforma.',
    cast:
      'Guia do elenco. Seções sugeridas (H2): elenco principal (um H3 por pessoa de "cast", com o personagem quando houver; NÃO invente outros trabalhos, idade, prêmios ou curiosidades dos atores); direção e criação (directors/creators); sobre o que é (sem spoilers, só a premissa); onde assistir (só "availability"); perguntas frequentes (H3).',
    'how-long':
      'Guia de duração. Filme: responda logo no início quanto tempo dura (runtimeMinutes, também em horas e minutos) e dê dicas genéricas de como encaixar a sessão. Série: responda quantas temporadas e episódios tem (seasons, episodes) e qual é a situação (status), e estime o tempo para maratonar SÓ se houver dados suficientes, deixando claro que é uma estimativa. Se o dado não existir, diga que não está disponível. Seções sugeridas (H2): resposta direta; sobre o que é (sem spoilers); para quem é indicado; onde assistir (só "availability"); perguntas frequentes (H3).',
    'parents-guide':
      'Guia para pais "classificação indicativa". Responda logo no início qual é a classificação (certification); se for null, diga que a classificação não está disponível e oriente a conferir no app ou no site oficial. Seções sugeridas (H2): classificação e o que ela significa de forma geral; é para crianças? (com base apenas na classificação, gêneros e premissa; NÃO invente cenas, violência, linguagem ou conteúdo específico); duração (runtimeMinutes) ou temporadas; dicas para assistir em família (controle dos pais nas plataformas, de forma genérica); onde assistir (só "availability"); perguntas frequentes (H3).',
  },
  'en-US': {
    review:
      'Spoiler-free editorial review + where to watch. You have NOT watched the title: never write "I watched", "I saw" or personal impressions of scenes; the analysis relies only on the facts (premise, genres, director, cast, runtime, rating, TMDB score). Suggested H2 sections: spoiler-free summary; analysis (what the premise, genre and crew promise, who it is and is not for); reception (only the provided TMDB score, citing the source and vote count); where to watch (only "availability", with the check date); verdict; FAQ (H3).',
    'where-to-watch':
      '"Where to watch" guide. Suggested H2 sections: where to watch now (only what is in "availability"; if empty, say no streaming offer is listed in the region as of the check date; if null, say availability should be checked on the title page); what it is about (no spoilers); cast and credits; is it worth watching?; FAQ (one H3 per question).',
    guide:
      '"Is it worth watching?" spoiler-free guide. Suggested H2 sections: what it is about; who will enjoy it (based on genres, rating and runtime); cast and director highlights; reception (only the provided TMDB score, citing the source); where to watch (only "availability"); FAQ (H3).',
    similar:
      'List of similar titles. Open by explaining what defines the base title (genres, overall tone, no spoilers). Then an H2 with the list: one H3 per item in "similar", each with an internal link to its URL. For each item only state safe facts (name and year) and connect it to the base title in general terms — do NOT invent plots, cast or data for list items. End with a section on where to watch the base title.',
    free:
      '"Watch for free" guide with LEGAL options ONLY. Suggested H2 sections: can you watch it for free? (direct answer: cite only free or ad-supported offers from "availability"; if none, clearly say no free option is listed in the region as of the check date); cheapest paid options (subscription, rent or buy, only from "availability"); free trials and caveats (say generically that some services offer trials, without inventing durations or prices); why to avoid pirate sites (malware, scams, poor quality; NEVER name or link pirate sites or apps); what it is about (no spoilers); FAQ (H3).',
    dubbed:
      '"Watch dubbed" guide. You have NO audio language data: NEVER claim a service does or does not offer a dub. Suggested H2 sections: where to watch (only "availability", with the check date); how to pick dubbed audio or subtitles (generic steps: audio and subtitle menu on web, phone and TV apps); dubbed vs subtitled (general pros and cons); original title and country (originalTitle and countries); what it is about (no spoilers); FAQ (H3), always advising to check languages on the title page of the service.',
    cast:
      'Cast guide. Suggested H2 sections: main cast (one H3 per person in "cast", with the character when given; do NOT invent other roles, ages, awards or trivia); director and creators (directors/creators); what it is about (no spoilers, premise only); where to watch (only "availability"); FAQ (H3).',
    'how-long':
      'Runtime guide. Movie: answer up front how long it is (runtimeMinutes, also in hours and minutes) and give generic tips to fit the viewing in. Show: answer how many seasons and episodes it has (seasons, episodes) and its status, and estimate binge time ONLY if the data allows, clearly labelled as an estimate. If data is missing, say it is not available. Suggested H2 sections: direct answer; what it is about (no spoilers); who it is for; where to watch (only "availability"); FAQ (H3).',
    'parents-guide':
      'Parents guide "age rating". Answer up front what the rating is (certification); if null, say the rating is not available and advise checking the app or official site. Suggested H2 sections: the rating and what it generally means; is it for kids? (based only on rating, genres and premise; do NOT invent scenes, violence, language or specific content); runtime (runtimeMinutes) or seasons; tips for family viewing (generic parental controls on streaming services); where to watch (only "availability"); FAQ (H3).',
  },
};

export interface CategoryOption {
  slug: string;
  name: string;
}

/** Categoria padrão por formato, quando a IA não escolhe uma válida. */
const FORMAT_CATEGORY: Record<ArticleFormat, string> = {
  review: 'criticas',
  'where-to-watch': 'onde-assistir',
  guide: 'criticas',
  similar: 'recomendacoes',
  free: 'onde-assistir',
  dubbed: 'onde-assistir',
  cast: 'criticas',
  'how-long': 'onde-assistir',
  'parents-guide': 'criticas',
};

export function pickCategory(suggested: string | undefined, format: ArticleFormat, categories: CategoryOption[]): string | null {
  const slugs = new Set(categories.map((c) => c.slug));
  const s = (suggested ?? '').trim().toLowerCase();
  if (slugs.has(s)) return s;
  const fallback = FORMAT_CATEGORY[format];
  return slugs.has(fallback) ? fallback : null;
}

/** Densidade = ocorrências exatas da palavra-chave ÷ palavras do corpo (mesma conta do checklist). */
export function keywordStats(body: string, keyword: string): { hits: number; words: number; density: number } {
  const kw = normalizeText(keyword);
  const words = wordCount(body);
  const hits = kw ? normalizeText(body).split(kw).length - 1 : 0;
  return { hits, words, density: words ? hits / words : 0 };
}

/** Faixa aceita pelo checklist (0,3%–3%); a IA mira o meio (≈0,8%–1,5%) para ter folga. */
export const DENSITY_MIN = 0.003;
export const DENSITY_MAX = 0.03;
export function isDensityOk(body: string, keyword: string): boolean {
  const { density } = keywordStats(body, keyword);
  return density > DENSITY_MIN && density < DENSITY_MAX;
}

/**
 * Plano de tamanho a partir da meta de palavras escolhida no painel:
 * faixa aceita (−10% / +15%) e quantas vezes usar a palavra-chave (~0,8%–1,4%, longe do limite de 3%).
 */
export function wordPlan(targetWords = DEFAULT_TARGET_WORDS) {
  const target = Math.min(4000, Math.max(300, Math.round(targetWords)));
  const kwMin = Math.max(4, Math.ceil(target * 0.008));
  // Os modelos costumam escrever MENOS que o pedido: pedimos de 100% a 125% da meta e aceitamos a partir de 90%.
  const sections = Math.min(16, Math.max(3, Math.round(target / 220)));
  return {
    target, min: Math.round(target * 0.9), max: Math.round(target * 1.15), askMin: target, askMax: Math.round(target * 1.25),
    sections, perSection: Math.round((target * 0.8) / sections), kwMin, kwMax: Math.max(kwMin + 3, Math.floor(target * 0.014)),
  };
}

export function buildPrompt(facts: ArticleFacts, opts: { focusKeyword: string; format: ArticleFormat; locale: ArticleLocale; siteName: string; categories?: CategoryOption[]; targetWords?: number }) {
  const pt = opts.locale === 'pt-BR';
  const w = wordPlan(opts.targetWords);
  const cats = (opts.categories ?? []).map((c) => `${c.slug} (${c.name})`).join(', ');
  const catRule = cats
    ? pt
      ? `\n8. "category": escolha UM slug, o que melhor descreve o artigo escrito, entre: ${cats}.`
      : `\n8. "category": pick ONE slug that best describes the article you wrote, from: ${cats}.`
    : '';
  const system = pt
    ? `Você é redator editorial de SEO do site ${opts.siteName}, um guia independente de filmes e séries. Escreva em português do Brasil, texto original, natural e útil para o leitor (não para robôs).
REGRAS OBRIGATÓRIAS:
1. Use SOMENTE os fatos do JSON FATOS. Não invente datas, prêmios, bilheteria, preços, curiosidades, citações, plataformas ou spoilers. Se um dado não existe nos fatos, não mencione.
2. Disponibilidade muda: cite a data da consulta ("availabilityCheckedAt") ao falar de onde assistir. Nunca cite preços.
3. Palavra-chave principal: "${opts.focusKeyword}". Use-a EXATAMENTE (mesmas palavras, na mesma ordem) no "metaTitle", na "metaDescription", na PRIMEIRA frase do corpo e no total entre ${w.kwMin} e ${w.kwMax} vezes no corpo (densidade de ~0,8% a 1,4%), distribuída de forma natural (subtítulos, introdução, conclusão e perguntas frequentes). Nunca repita de forma forçada: excesso de palavra-chave viola as políticas do Google e do AdSense.
4. Escreva nomes de filmes, séries, pessoas e plataformas com as iniciais maiúsculas corretas (ex.: "Interestelar", "Netflix"), mesmo que a palavra-chave esteja em minúsculas. "metaTitle": entre 35 e 58 caracteres, contendo a palavra-chave. "metaDescription": entre 125 e 155 caracteres, contendo a palavra-chave, convidando ao clique.
5. "body" em Markdown, com ${w.askMin} a ${w.askMax} palavras (OBRIGATÓRIO: no mínimo ${w.askMin}), organizado em ${w.sections} seções ## de cerca de ${w.perSection} palavras cada, mais introdução e perguntas frequentes, parágrafos curtos, subtítulos ## e ### (nunca # — o título já é o H1). Alcance o tamanho com conteúdo útil tirado dos fatos (contexto do gênero, para quem é indicado, análise do elenco e da proposta, perguntas frequentes), nunca com enrolação, repetição ou dados inventados.
6. No corpo, inclua o link interno [${facts.title}](${facts.links.titlePage}) e um link externo de fonte: [TMDB](${facts.links.source}). Links internos extras só podem ser os de "similar".
7. "title": título do artigo (H1), atrativo, com a palavra-chave. "excerpt": resumo de 1–2 frases (máx. 300 caracteres). "coverAlt": texto alternativo descritivo da imagem de capa (do título). "tags": 3 a 6 tags curtas.${catRule}
Responda APENAS com JSON: {"title":"","metaTitle":"","metaDescription":"","excerpt":"","coverAlt":"","tags":[],"category":"","body":""}`
    : `You are the editorial SEO writer for ${opts.siteName}, an independent movie and TV guide. Write in US English: original, natural, genuinely useful text for readers (not for robots).
MANDATORY RULES:
1. Use ONLY the facts in the FACTS JSON. Do not invent dates, awards, box office, prices, trivia, quotes, platforms or spoilers. If a fact is missing, do not mention it.
2. Availability changes: cite the check date ("availabilityCheckedAt") when discussing where to watch. Never mention prices.
3. Focus keyword: "${opts.focusKeyword}". Use it VERBATIM (same words, same order) in "metaTitle", "metaDescription", the FIRST sentence of the body and ${w.kwMin}–${w.kwMax} times in total in the body (density ~0.8%–1.4%), spread naturally (headings, intro, conclusion, FAQ). Never stuff it: keyword stuffing violates Google and AdSense policies.
4. Capitalize titles, people and services properly (e.g. "Interstellar", "Netflix") even if the keyword is lowercase. "metaTitle": 35–58 characters with the keyword. "metaDescription": 125–155 characters with the keyword, inviting the click.
5. "body" in Markdown, ${w.askMin}–${w.askMax} words (REQUIRED: at least ${w.askMin}), organized in ${w.sections} ## sections of about ${w.perSection} words each, plus an intro and an FAQ, short paragraphs, ## and ### headings (never # — the title is the H1). Reach the length with useful content drawn from the facts (genre context, who it is for, cast and premise analysis, FAQ), never with filler, repetition or invented data.
6. In the body include the internal link [${facts.title}](${facts.links.titlePage}) and an external source link: [TMDB](${facts.links.source}). Extra internal links may only be the ones in "similar".
7. "title": article H1 with the keyword. "excerpt": 1–2 sentence summary (max 300 chars). "coverAlt": descriptive alt text for the cover image. "tags": 3–6 short tags.${catRule}
Reply ONLY with JSON: {"title":"","metaTitle":"","metaDescription":"","excerpt":"","coverAlt":"","tags":[],"category":"","body":""}`;
  const user = `${pt ? 'FORMATO' : 'FORMAT'}: ${FORMAT_BRIEF[opts.locale][opts.format]}

${pt ? 'FATOS' : 'FACTS'}:
${JSON.stringify(facts, null, 1)}`;
  return { system, user };
}

const draftSchema = z.object({
  title: z.string().trim().min(3).max(200),
  metaTitle: z.string().trim().max(120).catch(''),
  metaDescription: z.string().trim().max(320).catch(''),
  excerpt: z.string().trim().catch('').transform((s) => s.slice(0, 400)),
  coverAlt: z.string().trim().catch('').transform((s) => s.slice(0, 200)),
  tags: z.array(z.string().trim().min(1).max(40)).catch([]).transform((t) => t.slice(0, 6)),
  category: z.string().trim().max(60).optional().catch(undefined),
  body: z.string().min(200).max(100_000),
});
export type AiArticleDraft = Omit<z.infer<typeof draftSchema>, 'category'> & {
  slug: string;
  focusKeyword: string;
  coverUrl: string | null;
  /** Slug da categoria escolhida (validada contra a lista do banco). */
  categorySlug: string | null;
};

/** Valida a resposta e aplica correções determinísticas (slug, links obrigatórios, H1 duplicado, categoria). */
export function finalizeDraft(
  raw: unknown,
  facts: ArticleFacts,
  opts: { focusKeyword: string; locale: ArticleLocale; siteName: string; format?: ArticleFormat; categories?: CategoryOption[] },
): AiArticleDraft {
  const { category, ...d } = draftSchema.parse(raw);
  let body = d.body.replace(/\r\n/g, '\n').replace(/^#\s+.*\n+/, '').trim();
  const pt = opts.locale === 'pt-BR';
  if (!body.includes(`](${facts.links.titlePage})`)) {
    body += pt
      ? `\n\nVeja a ficha completa e onde assistir em [${facts.title}](${facts.links.titlePage}).`
      : `\n\nSee full details and where to watch on [${facts.title}](${facts.links.titlePage}).`;
  }
  if (!body.includes(facts.links.source)) {
    body += pt
      ? `\n\n*Fonte dos dados: [TMDB](${facts.links.source}). Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.*`
      : `\n\n*Data source: [TMDB](${facts.links.source}). This product uses the TMDB API but is not endorsed or certified by TMDB.*`;
  }
  let metaTitle = fixTitleCase(d.metaTitle, facts.title);
  d.title = fixTitleCase(d.title, facts.title);
  const suffix = ` | ${opts.siteName}`;
  if (metaTitle.length > 60 && metaTitle.endsWith(suffix)) metaTitle = metaTitle.slice(0, -suffix.length).trim();
  // Descrição longa demais: corta na última palavra inteira (a palavra-chave costuma estar no início).
  const metaDescription = d.metaDescription.length > 160 ? truncate(d.metaDescription, 158) : d.metaDescription;
  return {
    ...d,
    body,
    metaTitle,
    metaDescription,
    coverAlt: d.coverAlt || facts.cover.alt,
    slug: slugify(opts.focusKeyword, 75),
    focusKeyword: opts.focusKeyword,
    coverUrl: facts.cover.url,
    categorySlug: opts.categories?.length ? pickCategory(category, opts.format ?? 'review', opts.categories) : null,
  };
}

/**
 * Escreve o nome do filme/série como na TMDB ("onde assistir jogos vorazes" → "Onde assistir Jogos Vorazes"),
 * trocando SÓ maiúsculas/minúsculas (a pontuação fica igual, para não quebrar a palavra-chave exata).
 */
export function fixTitleCase(s: string, titleName: string): string {
  const words = titleName.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  let out = s;
  if (words.length) {
    const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${words.map((w) => `(${esc(w)})`).join('([^\\p{L}\\p{N}]+)')}(?![\\p{L}\\p{N}])`, 'giu');
    out = s.replace(re, (...m: unknown[]) => {
      const groups = (m.slice(1, 1 + words.length * 2 - 1) as string[]);
      return groups.map((g, i) => (i % 2 === 0 ? words[i / 2]! : g)).join('');
    });
  }
  return capitalizeTitle(out);
}

/** Título começando com letra maiúscula ("onde assistir…" → "Onde assistir…"). */
export function capitalizeTitle(s: string): string {
  return s.replace(/^(\s*["'“«(]?\s*)(\p{Ll})/u, (_, pre: string, ch: string) => pre + ch.toLocaleUpperCase('pt-BR'));
}

export function evaluateDraft(draft: AiArticleDraft, siteHost: string, targetWords?: number): { score: number; failed: SeoCheck[] } {
  const links = countLinks(draft.body, siteHost);
  const input = {
    metaTitle: draft.metaTitle,
    metaDescription: draft.metaDescription,
    focusKeyword: draft.focusKeyword,
    slug: draft.slug,
    content: draft.body,
    hasImage: Boolean(draft.coverUrl),
    imageAlt: draft.coverAlt,
    internalLinks: links.internal,
    externalLinks: links.external,
    noindex: false,
  };
  const failed = seoChecks(input).filter((c) => !c.ok && c.id !== 'indexable');
  // Tamanho escolhido no painel: aceita a partir de 90% da meta (sem peso na nota de SEO).
  if (targetWords) {
    const plan = wordPlan(targetWords);
    const words = wordCount(draft.body);
    if (words < plan.min) {
      failed.push({
        id: 'word-target', ok: false, weight: 0,
        message: { 'pt-BR': `Corpo com pelo menos ${plan.min} palavras (meta ${plan.target}; hoje ${words})`, 'en-US': `Body with at least ${plan.min} words (target ${plan.target}; now ${words})` },
      });
    }
  }
  return { score: seoScore(input), failed };
}

/** Mensagem objetiva para a IA corrigir o que falhou, com os números atuais. */
export function buildRepairPrompt(draft: AiArticleDraft, failed: SeoCheck[], locale: ArticleLocale): string {
  const { hits, words, density } = keywordStats(draft.body, draft.focusKeyword);
  const target = `${Math.max(3, Math.ceil(words * 0.008))}–${Math.max(4, Math.floor(words * 0.014))}`;
  const pt = locale === 'pt-BR';
  const pct = (density * 100).toFixed(2);
  const stats = pt
    ? `Situação atual: metaTitle ${draft.metaTitle.length} caracteres; metaDescription ${draft.metaDescription.length} caracteres; corpo ${words} palavras; a palavra-chave exata "${draft.focusKeyword}" aparece ${hits} vez(es) (densidade ${pct}%). Para ${words} palavras, use-a ${target} vezes.`
    : `Current state: metaTitle ${draft.metaTitle.length} chars; metaDescription ${draft.metaDescription.length} chars; body ${words} words; the exact keyword "${draft.focusKeyword}" appears ${hits} time(s) (density ${pct}%). For ${words} words, use it ${target} times.`;
  const list = failed.map((c) => `- ${c.message[locale]}`).join('\n');
  const grow = failed.find((c) => c.id === 'word-target')
    ? pt
      ? '\nO corpo está CURTO: mantenha todo o texto atual e ACRESCENTE conteúdo útil baseado nos fatos (aprofunde cada seção, inclua mais perguntas frequentes) até passar do mínimo de palavras indicado. Não repita frases.'
      : '\nThe body is TOO SHORT: keep all current text and ADD useful content based on the facts (expand each section, add more FAQ entries) until it exceeds the minimum word count shown. Do not repeat sentences.'
    : '';
  const json = { title: draft.title, metaTitle: draft.metaTitle, metaDescription: draft.metaDescription, excerpt: draft.excerpt, coverAlt: draft.coverAlt, tags: draft.tags, body: draft.body };
  return `${pt ? 'Corrija o artigo abaixo para cumprir estes itens do checklist de SEO, mantendo todas as regras e os mesmos fatos:' : 'Fix the article below to meet these SEO checklist items, keeping every rule and the same facts:'}
${list}
${stats}${grow}

${JSON.stringify(json)}`;
}

/**
 * Gera o rascunho: 1 chamada à IA + 1 correção opcional se sobrar tempo
 * (funções de hospedagem gratuita têm limite de duração).
 */
type WriterOpts = {
  focusKeyword: string;
  format: ArticleFormat;
  locale: ArticleLocale;
  siteName: string;
  siteHost: string;
  categories?: CategoryOption[];
  /** Palavras desejadas no corpo (padrão 1.000). */
  targetWords?: number;
  timeBudgetMs?: number;
};

/** Artigos maiores levam mais tempo para a IA escrever: 45 s até 1.000 palavras, +5 s a cada 100 acima (3.500 → 170 s). */
export function timeBudgetFor(targetWords = DEFAULT_TARGET_WORDS): number {
  return 45_000 + Math.max(0, wordPlan(targetWords).target - 1000) * 50;
}

/**
 * A primeira resposta da IA tem limite de tamanho: textos longos são escritos em partes
 * (até 1.800 palavras de uma vez e o resto em blocos de seções novas).
 */
export const FIRST_PASS_MAX_WORDS = 1800;
const EXPAND_CHUNK_WORDS = 1300;

/** Quantas rodadas de ampliação cabem para chegar à meta (800–1.800 → 2; 3.500 → 4). */
export function expansionRounds(targetWords = DEFAULT_TARGET_WORDS): number {
  const extra = wordPlan(targetWords).target - FIRST_PASS_MAX_WORDS;
  return extra <= 0 ? 2 : Math.ceil(extra / EXPAND_CHUNK_WORDS) + 2;
}

/**
 * Insere seções novas antes das perguntas frequentes (ou da linha de fonte), para o texto
 * continuar com introdução → conteúdo → FAQ → fonte.
 */
export function insertSections(body: string, sections: string): string {
  const extra = sections.replace(/^#\s+.*\n+/, '').trim();
  if (!extra) return body;
  const lines = body.split('\n');
  // Entra antes do veredito/conclusão; se não houver, antes do FAQ; senão, antes da fonte.
  const at = (re: RegExp) => lines.findIndex((l) => re.test(l.trim()));
  const candidates = [
    at(/^##\s+.*(veredito|conclus|verdict|conclusion|vale a pena\?|worth it)/i),
    at(/^##\s+(perguntas frequentes|faq|frequently asked)/i),
    at(/^\*?(fonte dos dados|data source)/i),
  ];
  const idx = candidates.find((i) => i >= 0) ?? -1;
  if (idx < 0) return `${body.trim()}\n\n${extra}`;
  return [...lines.slice(0, idx), extra, '', ...lines.slice(idx)].join('\n');
}

/**
 * Amplia um texto curto pedindo SÓ seções novas (sem reenviar o artigo inteiro): gasta bem
 * menos do limite por minuto do plano gratuito da IA do que uma reescrita completa.
 */
export async function expandArticleDraft(
  draft: AiArticleDraft,
  facts: ArticleFacts,
  opts: WriterOpts,
  llm: LlmClient,
  timeoutMs: number,
): Promise<{ draft: AiArticleDraft; model: string } | null> {
  const plan = wordPlan(opts.targetWords);
  const words = wordCount(draft.body);
  const gap = plan.target - words;
  if (gap < 80) return null;
  // Um bloco por vez, para a resposta não ser cortada pelo limite de tamanho da IA.
  const missing = Math.min(gap, EXPAND_CHUNK_WORDS);
  const pt = opts.locale === 'pt-BR';
  const headings = draft.body.split('\n').filter((l) => /^#{2,3}\s/.test(l)).join('\n');
  const kwTimes = Math.max(1, Math.round(missing * 0.01));
  const system = pt
    ? `Você amplia artigos do site ${opts.siteName} (guia de filmes e séries) em português do Brasil. Use SOMENTE os fatos do JSON FATOS: não invente datas, prêmios, bilheteria, preços, curiosidades, citações nem spoilers. Escreva seções NOVAS (## ou ###) que não repitam os subtítulos existentes: por exemplo contexto do gênero, para quem é indicado, análise da proposta e do elenco, comparações com o tom de outros títulos do gênero, dicas para assistir. NÃO escreva conclusão, veredito nem perguntas frequentes, e não use palavras como "adicional", "ampliada" ou "mais" nos subtítulos (as seções entram no meio do artigo). Use a palavra-chave exata "${opts.focusKeyword}" ${kwTimes} vez(es), de forma natural. Responda APENAS com JSON: {"sections":"<markdown>"}`
    : `You expand articles for ${opts.siteName} (a movie and TV guide) in US English. Use ONLY the facts in the FACTS JSON: do not invent dates, awards, box office, prices, trivia, quotes or spoilers. Write NEW sections (## or ###) that do not repeat the existing headings: e.g. genre context, who it is for, premise and cast analysis, tone compared with the genre, viewing tips. Do NOT write a conclusion, verdict or FAQ section, and do not use words like "additional", "extended" or "more" in headings (the sections go into the middle of the article). Use the exact keyword "${opts.focusKeyword}" ${kwTimes} time(s), naturally. Reply ONLY with JSON: {"sections":"<markdown>"}`;
  const user = `${pt ? `Escreva ${missing + 100} a ${missing + 250} palavras de seções novas.` : `Write ${missing + 100}–${missing + 250} words of new sections.`}
${pt ? 'SUBTÍTULOS EXISTENTES' : 'EXISTING HEADINGS'}:
${headings || '-'}

${pt ? 'FATOS' : 'FACTS'}:
${JSON.stringify({ ...facts, similar: facts.similar.slice(0, 4), cover: undefined })}`;
  const r = await llm({ system, user, timeoutMs });
  const sections = z.object({ sections: z.string().min(50).max(60_000) }).safeParse(r.json);
  if (!sections.success) return null;
  return { draft: { ...draft, body: insertSections(draft.body, sections.data.sections) }, model: r.model };
}

/** Uma rodada de correção pela IA; devolve a versão melhor (nunca piora a pontuação). */
export async function repairArticleDraft(
  draft: AiArticleDraft,
  facts: ArticleFacts,
  opts: WriterOpts,
  llm: LlmClient,
): Promise<{ draft: AiArticleDraft; score: number; failed: SeoCheck[]; model: string | null }> {
  let before = evaluateDraft(draft, opts.siteHost, opts.targetWords);
  if (!before.failed.length) return { draft, ...before, model: null };
  // Curto demais: primeiro amplia com seções novas (barato); só depois a reescrita completa.
  let grownModel: string | null = null;
  // Até 2 blocos por clique (textos de 3.500 podem pedir um segundo clique).
  for (let round = 0; round < 2 && before.failed.some((c) => c.id === 'word-target'); round++) {
    const grown = await expandArticleDraft(draft, facts, opts, llm, opts.timeBudgetMs ?? timeBudgetFor(opts.targetWords)).catch(() => null);
    if (!grown) break;
    draft = grown.draft;
    grownModel = grown.model;
    before = evaluateDraft(draft, opts.siteHost, opts.targetWords);
  }
  if (grownModel && !before.failed.some((c) => c.id !== 'word-target')) return { draft, ...before, model: grownModel };
  const prompt = buildPrompt(facts, opts);
  let r: LlmResult;
  try {
    r = await llm({ system: prompt.system, user: buildRepairPrompt(draft, before.failed, opts.locale), timeoutMs: opts.timeBudgetMs ?? timeBudgetFor(opts.targetWords) });
  } catch (e) {
    if (grownModel) return { draft, ...before, model: grownModel }; // fica com o texto ampliado
    throw e;
  }
  const fixed = finalizeDraft(r.json, facts, opts);
  // A categoria já escolhida é mantida se a correção não devolver uma.
  if (!fixed.categorySlug) fixed.categorySlug = draft.categorySlug;
  const after = evaluateDraft(fixed, opts.siteHost, opts.targetWords);
  // Não aceita uma reescrita que encurte o texto abaixo do tamanho escolhido.
  const lostLength = !before.failed.some((c) => c.id === 'word-target') && after.failed.some((c) => c.id === 'word-target');
  return after.score >= before.score && !lostLength ? { draft: fixed, ...after, model: r.model } : { draft, ...before, model: grownModel };
}

/**
 * Gera o rascunho: 1 chamada à IA + 1 correção opcional se sobrar tempo
 * (funções de hospedagem gratuita têm limite de duração). Se a correção não couber,
 * o painel pode pedir outra depois ("Corrigir SEO com IA").
 */
export async function writeArticleDraft(
  facts: ArticleFacts,
  opts: WriterOpts,
  llm: LlmClient,
  now: () => number = Date.now,
): Promise<{ draft: AiArticleDraft; score: number; failed: SeoCheck[]; model: string }> {
  const started = now();
  const budget = opts.timeBudgetMs ?? timeBudgetFor(opts.targetWords);
  const target = wordPlan(opts.targetWords).target;
  // Textos longos: a primeira parte tem no máximo 1.800 palavras; o resto vem nas ampliações.
  const prompt = buildPrompt(facts, { ...opts, targetWords: Math.min(target, FIRST_PASS_MAX_WORDS) });
  const first = await llm({ ...prompt, timeoutMs: budget });
  let draft = finalizeDraft(first.json, facts, opts);
  let model = first.model;
  let { score, failed } = evaluateDraft(draft, opts.siteHost, opts.targetWords);
  // Texto curto para o tamanho escolhido: amplia com seções novas, um bloco por rodada.
  const rounds = expansionRounds(opts.targetWords);
  for (let round = 0; round < rounds && failed.some((c) => c.id === 'word-target'); round++) {
    const left = budget - (now() - started);
    if (left < 15_000) break;
    try {
      const grown = await expandArticleDraft(draft, facts, opts, llm, left - 5_000);
      if (!grown) break;
      draft = grown.draft;
      model = grown.model;
      ({ score, failed } = evaluateDraft(draft, opts.siteHost, opts.targetWords));
    } catch {
      break; // mantém o que já foi escrito; "Corrigir SEO com IA" pode tentar de novo depois
    }
  }
  const remaining = budget - (now() - started);
  // Correção completa só para itens de SEO que não sejam o tamanho (a ampliação cuida dele).
  if (failed.some((c) => c.id !== 'word-target') && remaining > 8_000) {
    try {
      const r = await repairArticleDraft(draft, facts, { ...opts, timeBudgetMs: remaining }, llm);
      ({ draft, score, failed } = r);
      if (r.model) model = r.model;
    } catch {
      // Mantém o primeiro rascunho: a correção é um bônus, não um requisito.
    }
  }
  return { draft, score, failed, model };
}
