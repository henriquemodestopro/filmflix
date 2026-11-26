import type {
  CatalogContext,
  DiscoverFilters,
  Genre,
  MediaType,
  Paged,
  SeasonDetails,
  SourceResult,
  TitleDetails,
  TitleSummary,
  WatchProvider,
} from '@/types/catalog';
import { normalizeText } from '@/utils/text';
import { DEMO_GENRES, DEMO_PROVIDERS, DEMO_TITLES, type DemoTitle } from './demo-data';
import type { CatalogService } from './types';

const PAGE_SIZE = 20;
const lang = (ctx: CatalogContext): 'pt-BR' | 'en-US' => (ctx.language.startsWith('pt') ? 'pt-BR' : 'en-US');

export function demoPoster(id: number) {
  return `/demo/poster-${id}.svg`;
}
export function demoBackdrop(id: number) {
  return `/demo/backdrop-${id}.svg`;
}

function toSummary(d: DemoTitle, ctx: CatalogContext): TitleSummary {
  const l = lang(ctx);
  return {
    id: d.id,
    mediaType: d.type,
    title: d.title[l],
    originalTitle: d.title['en-US'],
    year: d.year,
    releaseDate: `${d.year}-06-01`,
    overview: d.overview[l],
    posterPath: demoPoster(d.id),
    backdropPath: demoBackdrop(d.id),
    rating: d.rating,
    voteCount: null,
    ratingSource: 'DEMO',
    genreIds: d.genreIds,
    popularity: null,
  };
}

function page<T>(items: T[], p = 1): Paged<T> {
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const cur = Math.min(Math.max(1, p), totalPages);
  return { page: cur, totalPages, totalResults: items.length, results: items.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE) };
}

const ok = <T,>(data: T): SourceResult<T> => ({ ok: true, data });
const byType = (type: MediaType | 'all') => DEMO_TITLES.filter((d) => type === 'all' || d.type === type);

export class DemoCatalogService implements CatalogService {
  readonly mode = 'demo' as const;

  async trending(type: MediaType | 'all', _w: 'day' | 'week', ctx: CatalogContext, p = 1) {
    return ok(page(byType(type).map((d) => toSummary(d, ctx)), p));
  }
  async popular(type: MediaType, ctx: CatalogContext, p = 1) {
    return ok(page(byType(type).map((d) => toSummary(d, ctx)), p));
  }
  async topRated(type: MediaType, ctx: CatalogContext, p = 1) {
    return ok(page([...byType(type)].sort((a, b) => b.rating - a.rating).map((d) => toSummary(d, ctx)), p));
  }
  async nowPlaying(ctx: CatalogContext, p = 1) {
    return ok(page(byType('movie').filter((d) => d.year >= 2025).map((d) => toSummary(d, ctx)), p));
  }
  async upcoming(ctx: CatalogContext, p = 1) {
    return ok(page(byType('movie').filter((d) => d.year >= 2026).map((d) => toSummary(d, ctx)), p));
  }
  async streamingReleases(type: MediaType, ctx: CatalogContext, p = 1) {
    return ok(
      page(
        byType(type)
          .filter((d) => d.providers.some((x) => x.kind === 'subscription'))
          .sort((a, b) => b.year - a.year)
          .map((d) => toSummary(d, ctx)),
        p,
      ),
    );
  }

  async discover(type: MediaType, f: DiscoverFilters, ctx: CatalogContext) {
    let list = byType(type);
    if (f.genres.length) list = list.filter((d) => f.genres.every((g) => d.genreIds.includes(g)));
    if (f.providers.length) list = list.filter((d) => d.providers.some((p) => f.providers.includes(p.id)));
    if (f.monetization.length) list = list.filter((d) => d.providers.some((p) => f.monetization.includes(p.kind)));
    if (f.yearFrom) list = list.filter((d) => d.year >= f.yearFrom!);
    if (f.yearTo) list = list.filter((d) => d.year <= f.yearTo!);
    if (f.minRating != null) list = list.filter((d) => d.rating >= f.minRating!);
    if (f.runtimeMin != null) list = list.filter((d) => d.runtime >= f.runtimeMin!);
    if (f.runtimeMax != null) list = list.filter((d) => d.runtime <= f.runtimeMax!);
    const l = lang(ctx);
    const sorted = [...list];
    switch (f.sort) {
      case 'recent': sorted.sort((a, b) => b.year - a.year); break;
      case 'oldest': sorted.sort((a, b) => a.year - b.year); break;
      case 'rating': sorted.sort((a, b) => b.rating - a.rating); break;
      case 'alpha': sorted.sort((a, b) => a.title[l].localeCompare(b.title[l], l)); break;
      default: break;
    }
    return ok(page(sorted.map((d) => toSummary(d, ctx)), f.page));
  }

  async search(query: string, ctx: CatalogContext, p = 1) {
    const q = normalizeText(query);
    if (!q) return ok(page<TitleSummary>([], p));
    const list = DEMO_TITLES.filter(
      (d) => normalizeText(d.title['pt-BR']).includes(q) || normalizeText(d.title['en-US']).includes(q),
    );
    return ok(page(list.map((d) => toSummary(d, ctx)), p));
  }

  async details(type: MediaType, id: number, ctx: CatalogContext): Promise<SourceResult<TitleDetails>> {
    const d = DEMO_TITLES.find((x) => x.id === id && x.type === type);
    if (!d) return { ok: false, error: 'not_found' };
    const l = lang(ctx);
    const others = DEMO_TITLES.filter((x) => x.type === type && x.id !== id);
    const related = others.filter((x) => x.genreIds.some((g) => d.genreIds.includes(g)));
    return ok({
      ...toSummary(d, ctx),
      tagline: null,
      runtime: d.runtime,
      genres: DEMO_GENRES.filter((g) => d.genreIds.includes(g.id)).map((g) => ({ id: g.id, name: g[l] })),
      status: type === 'tv' ? (l === 'pt-BR' ? 'Em exibição (demo)' : 'Returning (demo)') : null,
      certification: null,
      directors: type === 'movie' ? ['Demo Director'] : [],
      creators: type === 'tv' ? ['Demo Creator'] : [],
      cast: [1, 2, 3, 4].map((n) => ({ id: n, name: `Demo Actor ${n}`, character: `Demo Role ${n}`, profilePath: null })),
      countries: [],
      originalLanguage: null,
      trailer: null,
      recommendations: related.slice(0, 8).map((x) => toSummary(x, ctx)),
      similar: others.slice(0, 8).map((x) => toSummary(x, ctx)),
      numberOfSeasons: d.seasons ?? null,
      numberOfEpisodes: d.seasons ? d.seasons * 8 : null,
      firstAirDate: type === 'tv' ? `${d.year}-03-01` : null,
      lastAirDate: null,
      lastEpisode: null,
      nextEpisode: null,
      seasons: Array.from({ length: d.seasons ?? 0 }, (_, i) => ({
        seasonNumber: i + 1,
        name: l === 'pt-BR' ? `Temporada ${i + 1}` : `Season ${i + 1}`,
        episodeCount: 8,
        airDate: `${d.year + i}-03-01`,
        posterPath: null,
        overview: '',
      })),
      fetchedAt: new Date().toISOString(),
    });
  }

  async season(tvId: number, n: number, ctx: CatalogContext): Promise<SourceResult<SeasonDetails>> {
    const d = DEMO_TITLES.find((x) => x.id === tvId && x.type === 'tv');
    if (!d || !d.seasons || n < 1 || n > d.seasons) return { ok: false, error: 'not_found' };
    const l = lang(ctx);
    return ok({
      seasonNumber: n,
      name: l === 'pt-BR' ? `Temporada ${n}` : `Season ${n}`,
      overview: '',
      airDate: `${d.year + n - 1}-03-01`,
      posterPath: null,
      episodes: Array.from({ length: 8 }, (_, i) => ({
        episodeNumber: i + 1,
        name: l === 'pt-BR' ? `Episódio de demonstração ${i + 1}` : `Demo episode ${i + 1}`,
        overview: '',
        airDate: null,
        runtime: d.runtime,
        stillPath: null,
        rating: null,
      })),
    });
  }

  async genres(_type: MediaType, ctx: CatalogContext): Promise<SourceResult<Genre[]>> {
    const l = lang(ctx);
    return ok(DEMO_GENRES.map((g) => ({ id: g.id, name: g[l] })));
  }

  async providers(): Promise<SourceResult<WatchProvider[]>> {
    return ok(DEMO_PROVIDERS.map((p, i) => ({ id: p.id, name: p.name, logoPath: null, displayPriority: i })));
  }
}
