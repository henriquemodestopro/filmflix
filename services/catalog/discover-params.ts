import type { CatalogContext, DiscoverFilters, MediaType, Monetization } from '@/types/catalog';

const MONETIZATION_TO_TMDB: Record<Monetization, string> = {
  subscription: 'flatrate',
  free: 'free',
  ads: 'ads',
  rent: 'rent',
  buy: 'buy',
};

export function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Traduz filtros FilmFlix → parâmetros de /discover/{movie|tv} da TMDB.
 * Função pura para facilitar testes.
 */
export function buildDiscoverParams(
  type: MediaType,
  f: DiscoverFilters,
  ctx: CatalogContext,
  now = new Date(),
): Record<string, string | number | boolean> {
  const isMovie = type === 'movie';
  const dateField = isMovie ? 'primary_release_date' : 'first_air_date';
  const p: Record<string, string | number | boolean> = {
    language: ctx.language,
    page: Math.min(Math.max(f.page, 1), 500),
    include_adult: false,
    watch_region: ctx.region.apiRegion,
  };
  if (isMovie) p.region = ctx.region.apiRegion;

  const sortMap: Record<string, string> = isMovie
    ? { popularity: 'popularity.desc', recent: 'primary_release_date.desc', rating: 'vote_average.desc', oldest: 'primary_release_date.asc', alpha: 'title.asc', trending: 'popularity.desc' }
    : { popularity: 'popularity.desc', recent: 'first_air_date.desc', rating: 'vote_average.desc', oldest: 'first_air_date.asc', alpha: 'name.asc', trending: 'popularity.desc' };
  p.sort_by = sortMap[f.sort] ?? 'popularity.desc';

  if (f.sort === 'rating') p['vote_count.gte'] = 200;
  if (f.sort === 'recent') p[`${dateField}.lte`] = todayIso(now);
  if (f.sort === 'oldest' || f.sort === 'alpha') p['vote_count.gte'] = Math.max(Number(p['vote_count.gte'] ?? 0), 20);

  if (f.genres.length) p.with_genres = f.genres.join(',');
  if (f.providers.length) p.with_watch_providers = f.providers.join('|');
  if (f.monetization.length) p.with_watch_monetization_types = f.monetization.map((m) => MONETIZATION_TO_TMDB[m]).join('|');
  if (f.yearFrom) p[`${dateField}.gte`] = `${f.yearFrom}-01-01`;
  if (f.yearTo) {
    const end = `${f.yearTo}-12-31`;
    const cur = p[`${dateField}.lte`];
    p[`${dateField}.lte`] = typeof cur === 'string' && cur < end ? cur : end;
  }
  if (f.minRating != null) {
    p['vote_average.gte'] = f.minRating;
    p['vote_count.gte'] = Math.max(Number(p['vote_count.gte'] ?? 0), 50);
  }
  if (f.runtimeMin != null) p['with_runtime.gte'] = f.runtimeMin;
  if (f.runtimeMax != null) p['with_runtime.lte'] = f.runtimeMax;
  if (f.country) p.with_origin_country = f.country;
  if (f.language) p.with_original_language = f.language;
  if (isMovie && f.certification) {
    p.certification = f.certification;
    p.certification_country = ctx.region.apiRegion;
  }
  return p;
}
