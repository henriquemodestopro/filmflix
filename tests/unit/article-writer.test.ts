import { describe, expect, it } from 'vitest';
import {
  buildArticleFacts, buildPrompt, capitalizeTitle, fixTitleCase, buildRepairPrompt, evaluateDraft, finalizeDraft, insertSections, expansionRounds, isDensityOk, keywordStats, pickCategory, timeBudgetFor, wordPlan, writeArticleDraft,
} from '@/services/ai/article-writer';
import { parseJsonLoose } from '@/services/ai/llm';
import type { TitleDetails } from '@/types/catalog';
import type { OffersResult } from '@/types/streaming';

const details: TitleDetails = {
  id: 157336, mediaType: 'movie', title: 'Interestelar', originalTitle: 'Interstellar', year: 2014, releaseDate: '2014-11-06',
  overview: 'Uma equipe de exploradores viaja por um buraco de minhoca.', posterPath: '/poster.jpg', backdropPath: '/backdrop.jpg',
  rating: 8.4, voteCount: 30000, ratingSource: 'tmdb', genreIds: [878], popularity: 100, tagline: null, runtime: 169,
  genres: [{ id: 878, name: 'Ficção científica' }], status: 'Released', certification: '10', directors: ['Christopher Nolan'], creators: [],
  cast: [{ id: 1, name: 'Matthew McConaughey', character: 'Cooper', profilePath: null }], countries: [{ code: 'US', name: 'Estados Unidos' }],
  originalLanguage: 'en', trailer: null,
  recommendations: [{ id: 27205, mediaType: 'movie', title: 'A Origem', originalTitle: 'Inception', year: 2010, releaseDate: null, overview: '', posterPath: null, backdropPath: null, rating: null, voteCount: null, ratingSource: 'tmdb', genreIds: [], popularity: null }],
  similar: [], numberOfSeasons: null, numberOfEpisodes: null, firstAirDate: null, lastAirDate: null, lastEpisode: null, nextEpisode: null, seasons: [],
  fetchedAt: '2026-11-26T00:00:00Z',
} as unknown as TitleDetails;

const offers: OffersResult = {
  status: 'ok', source: 'tmdb', aggregatorUrl: null, attribution: null, fetchedAt: '2026-11-26T10:00:00Z',
  offers: [
    { titleId: 157336, titleType: 'movie', providerId: 'tmdb:8', providerName: 'Netflix', providerLogo: null, region: 'BR', monetization: 'subscription', price: null, currency: null, quality: null, audioLanguages: null, subtitleLanguages: null, url: null, urlKind: null, source: 'tmdb', updatedAt: '' },
    { titleId: 157336, titleType: 'movie', providerId: 'tmdb:8', providerName: 'Netflix', providerLogo: null, region: 'BR', monetization: 'subscription', price: null, currency: null, quality: null, audioLanguages: null, subtitleLanguages: null, url: null, urlKind: null, source: 'tmdb', updatedAt: '' },
  ],
};

const facts = buildArticleFacts({ details, offers, region: 'br', regionName: 'Brasil', locale: 'pt-BR' });
const opts = { focusKeyword: 'onde assistir interestelar', format: 'where-to-watch' as const, locale: 'pt-BR' as const, siteName: 'FilmFlix', siteHost: 'filmflix.test' };

function goodBody() {
  const filler = 'O filme acompanha uma jornada pelo espaço com muita emoção e ciência. '.repeat(60);
  return `Quer saber onde assistir interestelar hoje? Este guia responde.\n\n## Onde assistir interestelar\n\n${filler}\n\nVeja [Interestelar](${facts.links.titlePage}) e a fonte [TMDB](${facts.links.source}). Ainda sobre onde assistir interestelar: confira.`;
}

describe('rascunhos de artigos com IA', () => {
  it('monta fatos reais, sem duplicar ofertas e com links internos', () => {
    expect(facts.availability).toEqual([{ provider: 'Netflix', type: 'assinatura' }]);
    expect(facts.availabilityCheckedAt).toBe('2026-11-26');
    expect(facts.links.titlePage).toMatch(/^\/br\/.+-157336$/);
    expect(facts.links.source).toBe('https://www.themoviedb.org/movie/157336');
    expect(facts.similar[0]?.url).toMatch(/-27205$/);
    expect(facts.cover.url).toContain('/w1280/backdrop.jpg');
  });

  it('disponibilidade desconhecida vira null (não "sem ofertas")', () => {
    const f = buildArticleFacts({ details, offers: { ...offers, status: 'error', offers: [] }, region: 'br', regionName: 'Brasil', locale: 'pt-BR' });
    expect(f.availability).toBeNull();
  });

  it('prompt exige usar só os fatos e inclui a palavra-chave', () => {
    const p = buildPrompt(facts, opts);
    expect(p.system).toContain('SOMENTE os fatos');
    expect(p.system).toContain('onde assistir interestelar');
    expect(p.user).toContain('"tmdbId": 157336');
  });

  it('finaliza: slug da palavra-chave, remove H1 e garante links obrigatórios', () => {
    const d = finalizeDraft({ title: 'Onde assistir Interestelar', metaTitle: 'x', metaDescription: 'y', excerpt: '', coverAlt: '', tags: ['ficção'], body: `# H1 duplicado\n\n${'texto '.repeat(60)}` }, facts, opts);
    expect(d.slug).toBe('onde-assistir-interestelar');
    expect(d.body.startsWith('# ')).toBe(false);
    expect(d.body).toContain(`](${facts.links.titlePage})`);
    expect(d.body).toContain(facts.links.source);
    expect(d.coverAlt).toBe('Interestelar (2014)');
  });

  it('corta meta description longa sem passar de 160 caracteres', () => {
    const long = 'Descubra onde assistir interestelar no Brasil em 2026. Consulte as plataformas disponíveis, saiba como acessar e aproveite ao máximo este clássico de ficção científica.';
    const d = finalizeDraft({ title: 'Interestelar', metaTitle: '', metaDescription: long, excerpt: '', coverAlt: '', tags: [], body: 'texto '.repeat(60) }, facts, opts);
    expect(long.length).toBeGreaterThan(160);
    expect(d.metaDescription.length).toBeLessThanOrEqual(160);
    expect(d.metaDescription.length).toBeGreaterThanOrEqual(120);
    expect(d.metaDescription.startsWith('Descubra onde assistir interestelar')).toBe(true);
  });

  it('rascunho bem feito passa o checklist inteiro', () => {
    const d = finalizeDraft({
      title: 'Onde assistir Interestelar', tags: [],
      metaTitle: 'Onde assistir interestelar online hoje', // 38
      metaDescription: 'Descubra onde assistir interestelar no streaming do Brasil, com plataformas, modalidades e dicas para escolher a melhor opção hoje mesmo.',
      excerpt: 'Guia.', coverAlt: 'Cena de Interestelar', body: goodBody(),
    }, facts, opts);
    const ev = evaluateDraft(d, opts.siteHost);
    expect(ev.failed.map((c) => c.id)).toEqual([]);
    expect(ev.score).toBe(100);
  });

  it('pede correção quando o checklist falha e fica com a melhor versão', async () => {
    const calls: string[] = [];
    let n = 0;
    const llm = async (p: { user: string }) => {
      calls.push(p.user);
      n++;
      return n === 1
        ? { model: 'fake', json: { title: 'Interestelar', metaTitle: 'curto', metaDescription: 'curta', excerpt: '', coverAlt: '', tags: [], body: 'texto '.repeat(80) } }
        : { model: 'fake2', json: { title: 'Onde assistir Interestelar', metaTitle: 'Onde assistir interestelar online hoje', metaDescription: 'Descubra onde assistir interestelar no streaming do Brasil, com plataformas, modalidades e dicas para escolher a melhor opção hoje mesmo.', excerpt: '', coverAlt: 'x', tags: [], body: goodBody() } };
    };
    const r = await writeArticleDraft(facts, opts, llm);
    expect(calls).toHaveLength(2);
    expect(calls[1]).toContain('Meta title entre 30 e 60 caracteres');
    expect(r.model).toBe('fake2');
    expect(r.failed).toEqual([]);
  });

  it('não pede correção sem tempo restante', async () => {
    let t = 0;
    let n = 0;
    const llm = async () => { n++; t += 65_000; /* orçamento padrão (1.500 palavras): 70 s */ return { model: 'fake', json: { title: 'Interestelar', metaTitle: '', metaDescription: '', excerpt: '', coverAlt: '', tags: [], body: 'texto '.repeat(80) } }; };
    const r = await writeArticleDraft(facts, opts, llm, () => t);
    expect(n).toBe(1);
    expect(r.failed.length).toBeGreaterThan(0);
  });

  it('prompt de correção traz números atuais', () => {
    const d = finalizeDraft({ title: 'Interestelar', metaTitle: 'abc', metaDescription: '', excerpt: '', coverAlt: '', tags: [], body: 'texto '.repeat(80) }, facts, opts);
    const { failed } = evaluateDraft(d, opts.siteHost);
    expect(buildRepairPrompt(d, failed, 'pt-BR')).toContain('metaTitle 3 caracteres');
  });

  it('categoria: usa a escolhida pela IA se existir, senão a padrão do formato', () => {
    const cats = [{ slug: 'criticas', name: 'Críticas' }, { slug: 'onde-assistir', name: 'Onde assistir' }, { slug: 'lancamentos', name: 'Lançamentos' }];
    expect(pickCategory('lancamentos', 'review', cats)).toBe('lancamentos');
    expect(pickCategory('inventada', 'review', cats)).toBe('criticas');
    expect(pickCategory(undefined, 'where-to-watch', cats)).toBe('onde-assistir');
    expect(pickCategory('x', 'similar', cats)).toBeNull();
    const d = finalizeDraft({ title: 'Interestelar', metaTitle: '', metaDescription: '', excerpt: '', coverAlt: '', tags: [], category: 'lancamentos', body: 'texto '.repeat(60) },
      facts, { ...opts, format: 'review', categories: cats });
    expect(d.categorySlug).toBe('lancamentos');
  });

  it('densidade: mesma conta do checklist (0,3%–3%)', () => {
    const body = `${'palavra '.repeat(197)} onde assistir interestelar`; // 200 palavras, 1 ocorrência = 0,5%
    expect(keywordStats(body, 'onde assistir interestelar')).toMatchObject({ hits: 1, words: 200 });
    expect(isDensityOk(body, 'onde assistir interestelar')).toBe(true);
    expect(isDensityOk('palavra '.repeat(500), 'onde assistir interestelar')).toBe(false);
    expect(isDensityOk('onde assistir interestelar '.repeat(30), 'onde assistir interestelar')).toBe(false);
  });

  it('prompt de correção informa a meta de ocorrências da palavra-chave', () => {
    const d = finalizeDraft({ title: 'Interestelar', metaTitle: '', metaDescription: '', excerpt: '', coverAlt: '', tags: [], body: 'texto '.repeat(800) }, facts, opts);
    const { failed } = evaluateDraft(d, opts.siteHost);
    expect(failed.map((c) => c.id)).toContain('kw-density');
    expect(buildRepairPrompt(d, failed, 'pt-BR')).toMatch(/use-a \d+–\d+ vezes/);
  });

  it('tamanho escolhido: prompt pede a faixa certa e o checklist cobra o mínimo', () => {
    const p = buildPrompt(facts, { ...opts, targetWords: 1500 });
    expect(p.system).toContain('1500 a 1875 palavras (OBRIGATÓRIO: no mínimo 1500)');
    expect(p.system).toContain('7 seções ## de cerca de 171 palavras');
    expect(p.system).toMatch(/entre 12 e 21 vezes/);
    const short = finalizeDraft({ title: 'Interestelar', metaTitle: '', metaDescription: '', excerpt: '', coverAlt: '', tags: [], body: 'texto '.repeat(900) }, facts, opts);
    expect(evaluateDraft(short, opts.siteHost, 1500).failed.map((c) => c.id)).toContain('word-target');
    expect(evaluateDraft(short, opts.siteHost, 800).failed.map((c) => c.id)).not.toContain('word-target');
    expect(wordPlan(100).target).toBe(300);
    expect(timeBudgetFor(2000)).toBeGreaterThan(timeBudgetFor(1000));
  });

  it('artigo curto é ampliado com seções novas antes do FAQ', async () => {
    const short = `Resenha de interestelar.\n\n## Sobre\n\n${'texto '.repeat(500)}\n\n## Perguntas frequentes\n\n### Onde?\nNo Max.`;
    const calls: string[] = [];
    const llm = async (p: { system: string; user: string }) => {
      calls.push(p.system.slice(0, 30));
      if (calls.length === 1) return { model: 'fake', json: { title: 'Interestelar', metaTitle: 'Onde assistir interestelar online hoje', metaDescription: 'x'.repeat(130), excerpt: '', coverAlt: 'x', tags: [], body: short } };
      return { model: 'fake-expand', json: { sections: `## Para quem é\n\n${'novo '.repeat(500)}` } };
    };
    const r = await writeArticleDraft(facts, { ...opts, targetWords: 1000 }, llm);
    expect(r.draft.body.indexOf('## Para quem é')).toBeLessThan(r.draft.body.indexOf('## Perguntas frequentes'));
    expect(r.failed.map((c) => c.id)).not.toContain('word-target');
    expect(r.model).toBe('fake-expand');
  });

  it('3.500 palavras: escreve em partes (1ª parte até 1.800, depois blocos de seções)', async () => {
    expect(expansionRounds(800)).toBe(2);
    expect(expansionRounds(3500)).toBe(4);
    expect(timeBudgetFor(3500)).toBe(170_000);
    const prompts: string[] = [];
    const llm = async (p: { system: string; user: string }) => {
      prompts.push(p.system + p.user);
      if (prompts.length === 1) return { model: 'fake', json: { title: 'Interestelar', metaTitle: 'Onde assistir interestelar online hoje', metaDescription: 'x'.repeat(130), excerpt: '', coverAlt: 'x', tags: [], body: `Resenha de interestelar.\n\n## Sobre\n\n${'texto '.repeat(1700)}\n\n## Perguntas frequentes\n\n### Onde?\nNo Max.` } };
      return { model: 'fake-expand', json: { sections: `## Parte ${prompts.length}\n\n${'novo '.repeat(1000)}` } };
    };
    const r = await writeArticleDraft(facts, { ...opts, targetWords: 3500 }, llm);
    expect(prompts[0]).toContain('1800 a 2250 palavras');
    expect(prompts[1]).toContain('Escreva 1400 a 1550 palavras');
    expect(prompts.filter((p) => p.includes('amplia')).length).toBe(2);
    expect(r.failed.map((c) => c.id)).not.toContain('word-target');
  });

  it('nome do título com as maiúsculas da TMDB, sem mudar a pontuação', () => {
    expect(fixTitleCase('onde assistir jogos vorazes amanhecer na colheita – Guia', 'Jogos Vorazes: Amanhecer na Colheita'))
      .toBe('Onde assistir Jogos Vorazes Amanhecer na Colheita – Guia');
    expect(fixTitleCase('resenha de sem desistir: análise', 'Sem Desistir')).toBe('Resenha de Sem Desistir: análise');
    expect(fixTitleCase('Onde assistir homem-aranha um novo dia', 'Homem-Aranha: Um Novo Dia')).toBe('Onde assistir Homem-Aranha Um Novo Dia');
    expect(fixTitleCase('Toy Story 5 vale a pena?', 'Interestelar')).toBe('Toy Story 5 vale a pena?');
  });

  it('título passa a começar com maiúscula', () => {
    expect(capitalizeTitle('onde assistir interestelar')).toBe('Onde assistir interestelar');
    expect(capitalizeTitle('"órfã" vale a pena?')).toBe('"Órfã" vale a pena?');
    expect(capitalizeTitle('Já certo')).toBe('Já certo');
  });

  it('insere seções antes do veredito quando houver', () => {
    const body = 'Intro.\n\n## Sobre\n\nx\n\n## Veredito final\n\ny\n\n## Perguntas frequentes\n\nz';
    const out = insertSections(body, '## Para quem é\n\nnovo');
    expect(out.indexOf('## Para quem é')).toBeLessThan(out.indexOf('## Veredito final'));
  });

  it('insere seções antes da fonte quando não há FAQ', () => {
    expect(insertSections('Texto.\n\n*Fonte dos dados: TMDB*', '## Nova\n\nconteúdo')).toBe('Texto.\n\n## Nova\n\nconteúdo\n\n*Fonte dos dados: TMDB*');
  });

  it('aceita JSON com cercas de código', () => {
    expect(parseJsonLoose('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseJsonLoose('Aqui está: {"a":2} fim')).toEqual({ a: 2 });
  });
});
