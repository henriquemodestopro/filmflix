import 'server-only';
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
import { tmdbFetch } from '@/services/tmdb/client';
import { mapDetails, mapList } from '@/services/tmdb/mappers';
import {
  detailsSchema,
  genreListSchema,
  pagedSchema,
  providerListSchema,
  seasonSchema,
} from '@/services/tmdb/schemas';
import { buildDiscoverParams, todayIso } from './discover-params';
import type { CatalogService } from './types';

type PagedRaw = { page: number; total_pages: number; total_results: number; results: Parameters<typeof mapList>[0] };

function toPaged(raw: PagedRaw, type?: MediaType): Paged<TitleSummary> {
  return {
    page: raw.page,
    // TMDB limita a navegação a 500 páginas
    totalPages: Math.min(raw.total_pages, 500),
    totalResults: raw.total_results,
    results: mapList(raw.results, type),
  };
}

async function paged(
  path: string,
  params: Record<string, string | number | boolean | undefined>,
  type: MediaType | undefined,
  revalidate: number,
): Promise<SourceResult<Paged<TitleSummary>>> {
  const r = await tmdbFetch(path, params, pagedSchema, { revalidate, tags: ['tmdb', path.split('/')[1] ?? 'tmdb'] });
  return r.ok ? { ok: true, data: toPaged(r.data, type) } : r;
}

export class TmdbCatalogService implements CatalogService {
  readonly mode = 'tmdb' as const;

  trending(type: MediaType | 'all', window: 'day' | 'week', ctx: CatalogContext, page = 1) {
    return paged(`/trending/${type}/${window}`, { language: ctx.language, page }, type === 'all' ? undefined : type, 60 * 60 * 6);
  }

  popular(type: MediaType, ctx: CatalogContext, page = 1) {
    return paged(`/${type}/popular`, { language: ctx.language, page, region: type === 'movie' ? ctx.region.apiRegion : undefined }, type, 60 * 60 * 6);
  }

  topRated(type: MediaType, ctx: CatalogContext, page = 1) {
    return paged(`/${type}/top_rated`, { language: ctx.language, page, region: type === 'movie' ? ctx.region.apiRegion : undefined }, type, 60 * 60 * 24);
  }

  nowPlaying(ctx: CatalogContext, page = 1) {
    return paged('/movie/now_playing', { language: ctx.language, page, region: ctx.region.apiRegion }, 'movie', 60 * 60 * 12);
  }

  upcoming(ctx: CatalogContext, page = 1) {
    return paged('/movie/upcoming', { language: ctx.language, page, region: ctx.region.apiRegion }, 'movie', 60 * 60 * 12);
  }

  streamingReleases(type: MediaType, ctx: CatalogContext, page = 1) {
    const dateField = type === 'movie' ? 'primary_release_date' : 'first_air_date';
    const since = new Date(Date.now() - 1000 * 60 * 60 * 24 * 180).toISOString().slice(0, 10);
    return paged(
      `/discover/${type}`,
      {
        language: ctx.language,
        page,
        watch_region: ctx.region.apiRegion,
        with_watch_monetization_types: 'flatrate',
        sort_by: 'popularity.desc',
        [`${dateField}.gte`]: since,
        [`${dateField}.lte`]: todayIso(),
        include_adult: false,
      },
      type,
      60 * 60 * 12,
    );
  }

  discover(type: MediaType, filters: DiscoverFilters, ctx: CatalogContext) {
    if (filters.sort === 'trending') return this.trending(type, 'week', ctx, filters.page);
    return paged(`/discover/${type}`, buildDiscoverParams(type, filters, ctx), type, 60 * 60 * 6);
  }

  search(query: string, ctx: CatalogContext, page = 1) {
    return paged('/search/multi', { query, language: ctx.language, page, include_adult: false }, undefined, 60 * 30);
  }

  async details(type: MediaType, id: number, ctx: CatalogContext): Promise<SourceResult<TitleDetails>> {
    const append =
      type === 'movie'
        ? 'credits,videos,recommendations,similar,release_dates'
        : 'credits,videos,recommendations,similar,content_ratings';
    const r = await tmdbFetch(
      `/${type}/${id}`,
      { language: ctx.language, append_to_response: append, include_video_language: `${ctx.language.split('-')[0]},en,null` },
      detailsSchema,
      { revalidate: 60 * 60 * 12, tags: [`title-${type}-${id}`] },
    );
    return r.ok ? { ok: true, data: mapDetails(r.data, type, ctx.region.apiRegion, ctx.language) } : r;
  }

  async season(tvId: number, seasonNumber: number, ctx: CatalogContext): Promise<SourceResult<SeasonDetails>> {
    const r = await tmdbFetch(`/tv/${tvId}/season/${seasonNumber}`, { language: ctx.language }, seasonSchema, {
      revalidate: 60 * 60 * 12,
      tags: [`title-tv-${tvId}`],
    });
    if (!r.ok) return r;
    const s = r.data;
    return {
      ok: true,
      data: {
        seasonNumber: s.season_number,
        name: s.name ?? '',
        overview: s.overview ?? '',
        airDate: s.air_date ?? null,
        posterPath: s.poster_path ?? null,
        episodes: (s.episodes ?? []).map((e) => ({
          episodeNumber: e.episode_number,
          name: e.name ?? '',
          overview: e.overview ?? '',
          airDate: e.air_date ?? null,
          runtime: e.runtime ?? null,
          stillPath: e.still_path ?? null,
          rating: e.vote_average && e.vote_average > 0 ? e.vote_average : null,
        })),
      },
    };
  }

  async genres(type: MediaType, ctx: CatalogContext): Promise<SourceResult<Genre[]>> {
    const r = await tmdbFetch(`/genre/${type}/list`, { language: ctx.language }, genreListSchema, { revalidate: 60 * 60 * 24 * 7 });
    return r.ok ? { ok: true, data: r.data.genres } : r;
  }

  async providers(type: MediaType, ctx: CatalogContext): Promise<SourceResult<WatchProvider[]>> {
    const r = await tmdbFetch(
      `/watch/providers/${type}`,
      { language: ctx.language, watch_region: ctx.region.apiRegion },
      providerListSchema,
      { revalidate: 60 * 60 * 24 },
    );
    if (!r.ok) return r;
    const region = ctx.region.apiRegion;
    return {
      ok: true,
      data: r.data.results
        .map((p) => ({
          id: p.provider_id,
          name: p.provider_name,
          logoPath: p.logo_path ?? null,
          displayPriority: p.display_priorities?.[region] ?? p.display_priority ?? null,
        }))
        .sort((a, b) => (a.displayPriority ?? 999) - (b.displayPriority ?? 999)),
    };
  }
}
