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
import type { LlmClient } from './llm';

import { ARTICLE_FORMATS, type ArticleFormat } from './article-formats';

export { ARTICLE_FORMATS, type ArticleFormat };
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
  },
};

export function buildPrompt(facts: ArticleFacts, opts: { focusKeyword: string; format: ArticleFormat; locale: ArticleLocale; siteName: string }) {
  const pt = opts.locale === 'pt-BR';
  const system = pt
    ? `Você é redator editorial de SEO do site ${opts.siteName}, um guia independente de filmes e séries. Escreva em português do Brasil, texto original, natural e útil para o leitor (não para robôs).
REGRAS OBRIGATÓRIAS:
1. Use SOMENTE os fatos do JSON FATOS. Não invente datas, prêmios, bilheteria, preços, curiosidades, citações, plataformas ou spoilers. Se um dado não existe nos fatos, não mencione.
2. Disponibilidade muda: cite a data da consulta ("availabilityCheckedAt") ao falar de onde assistir. Nunca cite preços.
3. Palavra-chave principal: "${opts.focusKeyword}". Use-a exatamente (mesmas palavras) no "metaTitle", na "metaDescription", na PRIMEIRA frase do corpo e mais algumas vezes ao longo do texto (densidade entre 0,5% e 2,5%, sem repetir de forma forçada).
4. "metaTitle": entre 35 e 58 caracteres, contendo a palavra-chave. "metaDescription": entre 125 e 155 caracteres, contendo a palavra-chave, convidando ao clique.
5. "body" em Markdown, com 700 a 1000 palavras, parágrafos curtos, subtítulos ## e ### (nunca # — o título já é o H1).
6. No corpo, inclua o link interno [${facts.title}](${facts.links.titlePage}) e um link externo de fonte: [TMDB](${facts.links.source}). Links internos extras só podem ser os de "similar".
7. "title": título do artigo (H1), atrativo, com a palavra-chave. "excerpt": resumo de 1–2 frases (máx. 300 caracteres). "coverAlt": texto alternativo descritivo da imagem de capa (do título). "tags": 3 a 6 tags curtas.
Responda APENAS com JSON: {"title":"","metaTitle":"","metaDescription":"","excerpt":"","coverAlt":"","tags":[],"body":""}`
    : `You are the editorial SEO writer for ${opts.siteName}, an independent movie and TV guide. Write in US English: original, natural, genuinely useful text for readers (not for robots).
MANDATORY RULES:
1. Use ONLY the facts in the FACTS JSON. Do not invent dates, awards, box office, prices, trivia, quotes, platforms or spoilers. If a fact is missing, do not mention it.
2. Availability changes: cite the check date ("availabilityCheckedAt") when discussing where to watch. Never mention prices.
3. Focus keyword: "${opts.focusKeyword}". Use it verbatim in "metaTitle", "metaDescription", the FIRST sentence of the body and a few more times (density 0.5%–2.5%, never stuffed).
4. "metaTitle": 35–58 characters with the keyword. "metaDescription": 125–155 characters with the keyword, inviting the click.
5. "body" in Markdown, 700–1000 words, short paragraphs, ## and ### headings (never # — the title is the H1).
6. In the body include the internal link [${facts.title}](${facts.links.titlePage}) and an external source link: [TMDB](${facts.links.source}). Extra internal links may only be the ones in "similar".
7. "title": article H1 with the keyword. "excerpt": 1–2 sentence summary (max 300 chars). "coverAlt": descriptive alt text for the cover image. "tags": 3–6 short tags.
Reply ONLY with JSON: {"title":"","metaTitle":"","metaDescription":"","excerpt":"","coverAlt":"","tags":[],"body":""}`;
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
  body: z.string().min(200).max(100_000),
});
export type AiArticleDraft = z.infer<typeof draftSchema> & { slug: string; focusKeyword: string; coverUrl: string | null };

/** Valida a resposta e aplica correções determinísticas (slug, links obrigatórios, H1 duplicado). */
export function finalizeDraft(raw: unknown, facts: ArticleFacts, opts: { focusKeyword: string; locale: ArticleLocale; siteName: string }): AiArticleDraft {
  const d = draftSchema.parse(raw);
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
  let metaTitle = d.metaTitle;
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
  };
}

export function evaluateDraft(draft: AiArticleDraft, siteHost: string): { score: number; failed: SeoCheck[] } {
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
  return { score: seoScore(input), failed: seoChecks(input).filter((c) => !c.ok && c.id !== 'indexable') };
}

/** Mensagem objetiva para a IA corrigir o que falhou, com os números atuais. */
export function buildRepairPrompt(draft: AiArticleDraft, failed: SeoCheck[], locale: ArticleLocale): string {
  const kw = normalizeText(draft.focusKeyword);
  const words = wordCount(draft.body);
  const hits = kw ? normalizeText(draft.body).split(kw).length - 1 : 0;
  const pt = locale === 'pt-BR';
  const stats = pt
    ? `Situação atual: metaTitle ${draft.metaTitle.length} caracteres; metaDescription ${draft.metaDescription.length} caracteres; corpo ${words} palavras; a palavra-chave aparece ${hits} vez(es).`
    : `Current state: metaTitle ${draft.metaTitle.length} chars; metaDescription ${draft.metaDescription.length} chars; body ${words} words; keyword appears ${hits} time(s).`;
  const list = failed.map((c) => `- ${c.message[locale]}`).join('\n');
  const json = { title: draft.title, metaTitle: draft.metaTitle, metaDescription: draft.metaDescription, excerpt: draft.excerpt, coverAlt: draft.coverAlt, tags: draft.tags, body: draft.body };
  return `${pt ? 'Corrija o artigo abaixo para cumprir estes itens do checklist de SEO, mantendo todas as regras e os mesmos fatos:' : 'Fix the article below to meet these SEO checklist items, keeping every rule and the same facts:'}
${list}
${stats}

${JSON.stringify(json)}`;
}

/**
 * Gera o rascunho: 1 chamada à IA + 1 correção opcional se sobrar tempo
 * (funções de hospedagem gratuita têm limite de duração).
 */
export async function writeArticleDraft(
  facts: ArticleFacts,
  opts: { focusKeyword: string; format: ArticleFormat; locale: ArticleLocale; siteName: string; siteHost: string; timeBudgetMs?: number },
  llm: LlmClient,
  now: () => number = Date.now,
): Promise<{ draft: AiArticleDraft; score: number; failed: SeoCheck[]; model: string }> {
  const started = now();
  const budget = opts.timeBudgetMs ?? 22_000;
  const prompt = buildPrompt(facts, opts);
  const first = await llm({ ...prompt, timeoutMs: budget });
  let draft = finalizeDraft(first.json, facts, opts);
  let model = first.model;
  let { score, failed } = evaluateDraft(draft, opts.siteHost);
  const remaining = budget - (now() - started);
  if (failed.length && remaining > 8_000) {
    try {
      const second = await llm({ system: prompt.system, user: buildRepairPrompt(draft, failed, opts.locale), timeoutMs: remaining });
      const fixed = finalizeDraft(second.json, facts, opts);
      const ev = evaluateDraft(fixed, opts.siteHost);
      if (ev.score >= score) ({ draft, score, failed, model } = { draft: fixed, ...ev, model: second.model });
    } catch {
      // Mantém o primeiro rascunho: a correção é um bônus, não um requisito.
    }
  }
  return { draft, score, failed, model };
}
