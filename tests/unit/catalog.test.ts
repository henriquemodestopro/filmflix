import { describe, expect, it } from 'vitest';
import { REGIONS } from '@/config/regions';
import { DEFAULT_FILTERS, isIndexableListing, parseFilters, serializeFilters } from '@/features/catalog/filters';
import { buildDiscoverParams } from '@/services/catalog/discover-params';
import { mapDetails, mapListItem, pickTrailer } from '@/services/tmdb/mappers';
import { normalizeTmdbProviders, normalizeWatchmodeSources, groupOffers } from '@/services/streaming/normalize';
import { DemoCatalogService } from '@/services/catalog/demo-catalog';
import { rankRecommendations } from '@/features/recommendations/rank';
import type { TitleSummary } from '@/types/catalog';

const ctxBR = { region: REGIONS.br, language: 'pt-BR' };

describe('filtros', () => {
  it('valida e ignora parâmetros inválidos', () => {
    const f = parseFilters({ genres: '28,12,abc', providers: '8|337', from: '2020', to: '1990', rating: '11', offer: 'subscription,bogus', sort: 'nope', page: '3' });
    expect(f.genres).toEqual([28, 12]);
    expect(f.providers).toEqual([8, 337]);
    expect([f.yearFrom, f.yearTo]).toEqual([1990, 2020]); // invertidos
    expect(f.minRating).toBeNull();
    expect(f.monetization).toEqual(['subscription']);
    expect(f.sort).toBe('popularity');
    expect(f.page).toBe(3);
  });
  it('serializa de forma canônica e estável', () => {
    const q = serializeFilters({ ...DEFAULT_FILTERS, genres: [28, 12], monetization: ['rent', 'free'], sort: 'rating', page: 1 });
    expect(q).toEqual({ genres: '12,28', offer: 'free,rent', sort: 'rating' });
    expect(parseFilters(q).genres).toEqual([12, 28]);
  });
  it('só a listagem sem filtros é indexável', () => {
    expect(isIndexableListing({ ...DEFAULT_FILTERS, page: 4 })).toBe(true);
    expect(isIndexableListing({ ...DEFAULT_FILTERS, genres: [28] })).toBe(false);
    expect(isIndexableListing({ ...DEFAULT_FILTERS, sort: 'rating' })).toBe(false);
  });
});

describe('discover TMDB', () => {
  const now = new Date('2026-11-25T12:00:00Z');
  it('mapeia filtros de filme', () => {
    const p = buildDiscoverParams('movie', { ...DEFAULT_FILTERS, genres: [28], providers: [8, 337], monetization: ['subscription', 'ads'], yearFrom: 2010, yearTo: 2020, minRating: 7, runtimeMax: 120, certification: '14', sort: 'recent' }, ctxBR, now);
    expect(p).toMatchObject({
      language: 'pt-BR', watch_region: 'BR', region: 'BR', with_genres: '28', with_watch_providers: '8|337',
      with_watch_monetization_types: 'flatrate|ads', 'primary_release_date.gte': '2010-01-01', 'primary_release_date.lte': '2020-12-31',
      'vote_average.gte': 7, 'vote_count.gte': 50, 'with_runtime.lte': 120, certification: '14', certification_country: 'BR', sort_by: 'primary_release_date.desc',
    });
  });
  it('séries usam first_air_date e não usam certificação', () => {
    const p = buildDiscoverParams('tv', { ...DEFAULT_FILTERS, certification: '14', sort: 'alpha', yearFrom: 2000 }, ctxBR, now);
    expect(p.sort_by).toBe('name.asc');
    expect(p['first_air_date.gte']).toBe('2000-01-01');
    expect(p.certification).toBeUndefined();
    expect(p.region).toBeUndefined();
  });
  it('mapeia região UK → GB', () => {
    expect(buildDiscoverParams('movie', DEFAULT_FILTERS, { region: REGIONS.uk, language: 'en-GB' }).watch_region).toBe('GB');
  });
});

describe('mapeamento TMDB', () => {
  it('ignora pessoas e adultos; nota nula sem votos', () => {
    expect(mapListItem({ id: 1, media_type: 'person', name: 'X' })).toBeNull();
    expect(mapListItem({ id: 1, media_type: 'movie', title: 'X', adult: true })).toBeNull();
    const m = mapListItem({ id: 2, media_type: 'movie', title: 'Y', vote_average: 8, vote_count: 0, release_date: '2020-01-01' });
    expect(m?.rating).toBeNull();
    expect(m?.year).toBe(2020);
  });
  it('escolhe trailer oficial do YouTube no idioma', () => {
    const t = pickTrailer({ results: [
      { key: 'aaaaaaaaaaa', name: 'Teaser', site: 'YouTube', type: 'Teaser', official: true, iso_639_1: 'pt' },
      { key: 'bbbbbbbbbbb', name: 'Trailer', site: 'YouTube', type: 'Trailer', official: true, iso_639_1: 'pt' },
      { key: 'ccccccccccc', name: 'Vimeo', site: 'Vimeo', type: 'Trailer', official: true, iso_639_1: 'pt' },
    ] }, 'pt');
    expect(t?.key).toBe('bbbbbbbbbbb');
    expect(pickTrailer({ results: [{ key: 'x', name: 'n', site: 'Vimeo', type: 'Trailer' }] }, 'pt')).toBeNull();
  });
  it('detalhes: certificação da região, diretores, temporadas sem especiais', () => {
    const d = mapDetails({
      id: 1396, name: 'Breaking Bad', original_name: 'Breaking Bad', first_air_date: '2008-01-20', episode_run_time: [45],
      credits: { cast: [], crew: [] }, created_by: [{ id: 1, name: 'Vince Gilligan' }],
      seasons: [{ season_number: 0, name: 'Specials' }, { season_number: 1, name: 'Season 1', episode_count: 7 }],
      content_ratings: { results: [{ iso_3166_1: 'BR', rating: '16' }, { iso_3166_1: 'US', rating: 'TV-MA' }] },
    }, 'tv', 'BR', 'pt-BR');
    expect(d.certification).toBe('16');
    expect(d.creators).toEqual(['Vince Gilligan']);
    expect(d.seasons.map((s) => s.seasonNumber)).toEqual([1]);
    expect(d.runtime).toBe(45);
  });
});

describe('ofertas', () => {
  const ctx = { mediaType: 'movie' as const, tmdbId: 157336, apiRegion: 'BR', fetchedAt: '2026-11-25T00:00:00Z' };
  it('normaliza TMDB sem inventar preço/link', () => {
    const r = normalizeTmdbProviders({ results: { BR: {
      link: 'https://www.themoviedb.org/movie/157336/watch?locale=BR',
      flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg', display_priority: 1 }],
      rent: [{ provider_id: 2, provider_name: 'Apple TV', logo_path: null, display_priority: 2 }],
    } } }, ctx);
    expect(r.status).toBe('ok');
    expect(r.offers).toHaveLength(2);
    expect(r.offers.every((o) => o.price === null && o.url === null && o.currency === null)).toBe(true);
    expect(r.aggregatorUrl).toContain('themoviedb.org');
    expect(r.attribution).toBe('JustWatch');
    expect(groupOffers(r.offers).rent).toHaveLength(1);
  });
  it('região sem dados ≠ erro', () => {
    expect(normalizeTmdbProviders({ results: { US: {} } }, ctx).status).toBe('empty');
  });
  it('rejeita link agregador fora da allowlist', () => {
    const r = normalizeTmdbProviders({ results: { BR: { link: 'https://evil.example/x', flatrate: [] } } }, ctx);
    expect(r.aggregatorUrl).toBeNull();
  });
  it('Watchmode: valida URLs, ignora TVE e outras regiões, preço sem moeda', () => {
    const r = normalizeWatchmodeSources([
      { source_id: 1, name: 'Netflix', type: 'sub', region: 'BR', web_url: 'https://www.netflix.com/title/1', format: 'HD' },
      { source_id: 2, name: 'Cable', type: 'tve', region: 'BR', web_url: 'https://x.com' },
      { source_id: 3, name: 'Store', type: 'rent', region: 'US', web_url: 'https://y.com', price: 3.99 },
      { source_id: 4, name: 'Bad', type: 'buy', region: 'BR', web_url: 'javascript:alert(1)', price: 9.9 },
    ], ctx);
    expect(r.offers.map((o) => o.providerName)).toEqual(['Netflix', 'Bad']);
    expect(r.offers[0]?.urlKind).toBe('direct');
    expect(r.offers[1]?.url).toBeNull();
    expect(r.offers[1]?.currency).toBeNull();
  });
});

describe('catálogo de demonstração', () => {
  const demo = new DemoCatalogService();
  it('busca sem acento encontra títulos com acento', async () => {
    const r = await demo.search('ultimo trem', ctxBR);
    expect(r.ok && r.data.results[0]?.title).toBe('Último Trem para Aurora');
  });
  it('filtros combinados', async () => {
    const r = await demo.discover('movie', { ...DEFAULT_FILTERS, monetization: ['ads', 'free'], minRating: 7.5 }, ctxBR);
    expect(r.ok && r.data.results.every((x) => (x.rating ?? 0) >= 7.5)).toBe(true);
    expect(r.ok && r.data.results.length).toBeGreaterThan(0);
  });
  it('rótulo de fonte DEMO e 404 para ID inexistente', async () => {
    const r = await demo.details('movie', 900001, ctxBR);
    expect(r.ok && r.data.ratingSource).toBe('DEMO');
    const n = await demo.details('tv', 900001, ctxBR);
    expect(n).toEqual({ ok: false, error: 'not_found' });
  });
});

describe('recomendações', () => {
  const t = (id: number, extra: Partial<TitleSummary> = {}): TitleSummary => ({
    id, mediaType: 'movie', title: `T${id}`, originalTitle: `T${id}`, year: 2020, releaseDate: null, overview: '', posterPath: null,
    backdropPath: null, rating: null, voteCount: null, ratingSource: 'TMDB', genreIds: [], popularity: null, ...extra,
  });
  it('prioriza itens presentes em várias fontes e gêneros preferidos', () => {
    const r = rankRecommendations([
      { items: [t(1), t(2), t(3)], weight: 3 },
      { items: [t(3), t(4, { genreIds: [28] })], weight: 2 },
    ], [28]);
    expect(r[0]?.id).toBe(3);
    expect(r.map((x) => x.id)).toContain(4);
  });
});
