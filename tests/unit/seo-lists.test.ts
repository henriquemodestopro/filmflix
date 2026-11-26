import { describe, expect, it } from 'vitest';
import { countLinks, seoChecks, seoScore, wordCount } from '@/lib/seo/score';
import { titleJsonLd, breadcrumbJsonLd } from '@/lib/seo/jsonld';
import { EMPTY_STATE, mergeItems, parseStored, pushHistory, toggleItem } from '@/features/user-lists/store';
import { isRecentRelease } from '@/components/MovieCard';
import type { TitleDetails } from '@/types/catalog';

describe('pontuação SEO interna', () => {
  const base = {
    metaTitle: 'Onde assistir Interestelar (2014) online? | FilmFlix',
    metaDescription: 'Veja onde assistir Interestelar no streaming, para alugar ou comprar no Brasil, com disponibilidade atualizada por plataforma e modalidade.',
    focusKeyword: 'onde assistir interestelar',
    slug: 'onde-assistir-interestelar',
    content: `Onde assistir Interestelar hoje? ${'palavra '.repeat(320)} [guia](/br/filmes) [fonte](https://example.com)`,
    hasImage: true,
    imageAlt: 'Pôster',
    internalLinks: 1,
    externalLinks: 1,
    noindex: false,
  };
  it('conteúdo completo pontua alto', () => {
    expect(seoScore(base)).toBeGreaterThanOrEqual(90);
  });
  it('conteúdo fraco pontua baixo e aponta problemas', () => {
    const weak = { ...base, metaTitle: 'X', metaDescription: '', focusKeyword: '', content: 'curto', internalLinks: 0, externalLinks: 0, noindex: true };
    expect(seoScore(weak)).toBeLessThan(30);
    expect(seoChecks(weak).filter((c) => !c.ok).map((c) => c.id)).toContain('title-len');
  });
  it('conta palavras e links', () => {
    expect(wordCount('<p>um dois</p> três')).toBe(3);
    expect(countLinks('[a](/br) [b](https://x.com) [c](https://filmflix.com/x)', 'filmflix.com')).toEqual({ internal: 2, external: 1 });
  });
});

describe('JSON-LD', () => {
  it('Movie sem campos inventados nem aggregateRating', () => {
    const d = {
      id: 1, mediaType: 'movie', title: 'Filme', originalTitle: 'Movie', year: 2020, releaseDate: '2020-01-01', overview: 'S',
      posterPath: '/p.jpg', backdropPath: null, rating: 8, voteCount: 10, ratingSource: 'TMDB', genreIds: [], popularity: 1,
      tagline: null, runtime: 120, genres: [{ id: 1, name: 'Drama' }], status: null, certification: null, directors: ['D'], creators: [],
      cast: [], countries: [], originalLanguage: 'en', trailer: null, recommendations: [], similar: [], numberOfSeasons: null,
      numberOfEpisodes: null, firstAirDate: null, lastAirDate: null, lastEpisode: null, nextEpisode: null, seasons: [], fetchedAt: '',
    } as TitleDetails;
    const j = titleJsonLd(d, '/br/filmes/filme-1', 'pt-BR');
    expect(j['@type']).toBe('Movie');
    expect(j.duration).toBe('PT120M');
    expect(j.alternateName).toBe('Movie');
    expect(j).not.toHaveProperty('aggregateRating');
    expect(j).not.toHaveProperty('actor');
    expect(j.image).toBe('https://image.tmdb.org/t/p/w500/p.jpg');
  });
  it('BreadcrumbList com URLs absolutas', () => {
    const b = breadcrumbJsonLd([{ name: 'Início', href: '/br' }, { name: 'Filmes', href: '/br/filmes' }]);
    expect(b.itemListElement[1]).toMatchObject({ position: 2, item: expect.stringMatching(/^https?:\/\/.+\/br\/filmes$/) });
  });
});

describe('listas do usuário', () => {
  const item = { id: 1, type: 'movie' as const, title: 'A', posterPath: null, year: 2020 };
  it('alterna itens e mantém o mais recente primeiro', () => {
    const one = toggleItem([], item, new Date('2026-01-01'));
    expect(one).toHaveLength(1);
    expect(toggleItem(one, item)).toHaveLength(0);
  });
  it('mescla local + remoto sem duplicar', () => {
    const a = [{ ...item, addedAt: '2026-01-01' }];
    const b = [{ ...item, addedAt: '2026-02-01' }, { ...item, id: 2, addedAt: '2025-01-01' }];
    const m = mergeItems(a, b);
    expect(m.map((x) => x.id)).toEqual([1, 2]);
    expect(m[0]?.addedAt).toBe('2026-02-01');
  });
  it('recupera de armazenamento corrompido', () => {
    expect(parseStored('{oops')).toEqual(EMPTY_STATE);
    expect(parseStored(JSON.stringify({ favorites: [{ id: 'x' }, { id: 3, type: 'tv', title: 'T', addedAt: '' }] })).favorites).toHaveLength(1);
  });
  it('histórico de busca sem duplicatas e limitado', () => {
    let h: string[] = [];
    for (const q of ['duna', 'Duna', 'x', 'matrix']) h = pushHistory(h, q, 2);
    expect(h).toEqual(['matrix', 'Duna']);
  });
  it('selo "Novo" só para lançamentos reais recentes', () => {
    const now = Date.parse('2026-11-25T00:00:00Z');
    expect(isRecentRelease('2026-11-10', now)).toBe(true);
    expect(isRecentRelease('2026-12-10', now)).toBe(false);
    expect(isRecentRelease('2025-01-01', now)).toBe(false);
    expect(isRecentRelease(null, now)).toBe(false);
  });
});
