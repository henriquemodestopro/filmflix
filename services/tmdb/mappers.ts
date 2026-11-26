import type { MediaType, TitleDetails, TitleSummary, Trailer } from '@/types/catalog';
import { yearOf } from '@/utils/format';
import type { TmdbDetails, TmdbListItem } from './schemas';

export function mapListItem(item: TmdbListItem, fallbackType?: MediaType): TitleSummary | null {
  const type: MediaType | null =
    item.media_type === 'movie' || item.media_type === 'tv' ? item.media_type : fallbackType ?? null;
  if (!type) return null; // ignora pessoas em /search/multi
  if (item.adult) return null;
  const title = (type === 'movie' ? item.title : item.name) ?? item.title ?? item.name ?? '';
  if (!title) return null;
  const date = (type === 'movie' ? item.release_date : item.first_air_date) || null;
  const votes = item.vote_count ?? null;
  return {
    id: item.id,
    mediaType: type,
    title,
    originalTitle: (type === 'movie' ? item.original_title : item.original_name) ?? title,
    year: yearOf(date),
    releaseDate: date,
    overview: item.overview ?? '',
    posterPath: item.poster_path ?? null,
    backdropPath: item.backdrop_path ?? null,
    // Sem votos, a média da TMDB não é significativa: não exibimos.
    rating: votes && votes > 0 && item.vote_average != null ? item.vote_average : null,
    voteCount: votes,
    ratingSource: 'TMDB',
    genreIds: item.genre_ids ?? [],
    popularity: item.popularity ?? null,
  };
}

export function mapList(items: TmdbListItem[], fallbackType?: MediaType): TitleSummary[] {
  return items.map((i) => mapListItem(i, fallbackType)).filter((x): x is TitleSummary => x !== null);
}

/** Escolhe trailer oficial do YouTube, preferindo o idioma pedido. */
export function pickTrailer(videos: TmdbDetails['videos'], lang: string): Trailer | null {
  const list = (videos?.results ?? []).filter(
    (v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser') && /^[\w-]{6,20}$/.test(v.key),
  );
  if (list.length === 0) return null;
  const score = (v: (typeof list)[number]) =>
    (v.official ? 4 : 0) + (v.type === 'Trailer' ? 2 : 0) + (v.iso_639_1 === lang ? 1 : 0);
  const best = [...list].sort((a, b) => score(b) - score(a))[0]!;
  return { key: best.key, name: best.name, site: 'YouTube', official: Boolean(best.official) };
}

function certificationFor(d: TmdbDetails, type: MediaType, apiRegion: string): string | null {
  if (type === 'movie') {
    const r = d.release_dates?.results.find((x) => x.iso_3166_1 === apiRegion);
    const c = r?.release_dates.map((x) => x.certification?.trim()).find((x) => x);
    return c || null;
  }
  const r = d.content_ratings?.results.find((x) => x.iso_3166_1 === apiRegion);
  return r?.rating?.trim() || null;
}

export function mapDetails(d: TmdbDetails, type: MediaType, apiRegion: string, lang: string): TitleDetails {
  const base = mapListItem(
    {
      ...d,
      media_type: type,
      genre_ids: (d.genres ?? []).map((g) => g.id),
    },
    type,
  );
  const title = (type === 'movie' ? d.title : d.name) ?? '';
  const crew = d.credits?.crew ?? [];
  const runtime = type === 'movie' ? d.runtime ?? null : d.episode_run_time?.[0] ?? null;
  const ep = (e: TmdbDetails['last_episode_to_air']) =>
    e ? { seasonNumber: e.season_number, episodeNumber: e.episode_number, name: e.name ?? '', airDate: e.air_date ?? null } : null;

  const countries =
    d.production_countries?.map((c) => ({ code: c.iso_3166_1, name: c.name })) ??
    (d.origin_country ?? []).map((c) => ({ code: c, name: c }));

  return {
    ...(base ?? {
      id: d.id,
      mediaType: type,
      title,
      originalTitle: title,
      year: null,
      releaseDate: null,
      overview: d.overview ?? '',
      posterPath: d.poster_path ?? null,
      backdropPath: d.backdrop_path ?? null,
      rating: null,
      voteCount: null,
      ratingSource: 'TMDB' as const,
      genreIds: [],
      popularity: null,
    }),
    tagline: d.tagline || null,
    runtime: runtime && runtime > 0 ? runtime : null,
    genres: d.genres ?? [],
    status: d.status ?? null,
    certification: certificationFor(d, type, apiRegion),
    directors: crew.filter((c) => c.job === 'Director').map((c) => c.name).slice(0, 3),
    creators: (d.created_by ?? []).map((c) => c.name).slice(0, 4),
    cast: (d.credits?.cast ?? [])
      .slice(0, 12)
      .map((c) => ({ id: c.id, name: c.name, character: c.character ?? null, profilePath: c.profile_path ?? null })),
    countries,
    originalLanguage: d.original_language ?? null,
    trailer: pickTrailer(d.videos, lang.split('-')[0] ?? lang),
    recommendations: mapList(d.recommendations?.results ?? [], type).slice(0, 12),
    similar: mapList(d.similar?.results ?? [], type).slice(0, 12),
    numberOfSeasons: d.number_of_seasons ?? null,
    numberOfEpisodes: d.number_of_episodes ?? null,
    firstAirDate: d.first_air_date || null,
    lastAirDate: d.last_air_date || null,
    lastEpisode: ep(d.last_episode_to_air),
    nextEpisode: ep(d.next_episode_to_air),
    seasons: (d.seasons ?? [])
      .filter((s) => s.season_number > 0)
      .map((s) => ({
        seasonNumber: s.season_number,
        name: s.name ?? `Season ${s.season_number}`,
        episodeCount: s.episode_count ?? null,
        airDate: s.air_date ?? null,
        posterPath: s.poster_path ?? null,
        overview: s.overview ?? '',
      })),
    fetchedAt: new Date().toISOString(),
  };
}
