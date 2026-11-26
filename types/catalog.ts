import type { RegionConfig } from '@/config/regions';

export type MediaType = 'movie' | 'tv';
export type RatingSource = 'TMDB' | 'IMDb' | 'DEMO';

/** Notas adicionais exatamente como a fonte fornece (ex.: Rotten Tomatoes "93%"). */
export interface ExternalRating {
  source: string;
  value: string;
}

export interface TitleSummary {
  id: number;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  year: number | null;
  releaseDate: string | null;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  rating: number | null;
  voteCount: number | null;
  ratingSource: RatingSource;
  genreIds: number[];
  popularity: number | null;
}

export interface Genre {
  id: number;
  name: string;
}

export interface CastMember {
  id: number;
  name: string;
  character: string | null;
  profilePath: string | null;
}

export interface Trailer {
  key: string;
  name: string;
  site: 'YouTube';
  official: boolean;
}

export interface EpisodeRef {
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  airDate: string | null;
}

export interface SeasonSummary {
  seasonNumber: number;
  name: string;
  episodeCount: number | null;
  airDate: string | null;
  posterPath: string | null;
  overview: string;
}

export interface TitleDetails extends TitleSummary {
  tagline: string | null;
  runtime: number | null;
  genres: Genre[];
  status: string | null;
  certification: string | null;
  directors: string[];
  creators: string[];
  cast: CastMember[];
  countries: { code: string; name: string }[];
  originalLanguage: string | null;
  trailer: Trailer | null;
  recommendations: TitleSummary[];
  similar: TitleSummary[];
  /** Notas de outras fontes, quando a fonte do catálogo as fornece (OMDb). */
  externalRatings?: ExternalRating[];
  // Séries
  numberOfSeasons: number | null;
  numberOfEpisodes: number | null;
  firstAirDate: string | null;
  lastAirDate: string | null;
  lastEpisode: EpisodeRef | null;
  nextEpisode: EpisodeRef | null;
  seasons: SeasonSummary[];
  fetchedAt: string;
}

export interface Episode {
  episodeNumber: number;
  name: string;
  overview: string;
  airDate: string | null;
  runtime: number | null;
  stillPath: string | null;
  rating: number | null;
}

export interface SeasonDetails {
  seasonNumber: number;
  name: string;
  overview: string;
  airDate: string | null;
  posterPath: string | null;
  episodes: Episode[];
}

export interface Paged<T> {
  page: number;
  totalPages: number;
  totalResults: number;
  results: T[];
}

export interface WatchProvider {
  id: number;
  name: string;
  logoPath: string | null;
  displayPriority: number | null;
}

export interface CatalogContext {
  region: RegionConfig;
  /** Idioma do conteúdo enviado à API (ex.: pt-BR) */
  language: string;
}

export const MONETIZATIONS = ['subscription', 'free', 'ads', 'rent', 'buy'] as const;
export type Monetization = (typeof MONETIZATIONS)[number];

export const SORTS = ['popularity', 'recent', 'rating', 'oldest', 'alpha', 'trending'] as const;
export type SortOption = (typeof SORTS)[number];

export interface DiscoverFilters {
  genres: number[];
  providers: number[];
  yearFrom: number | null;
  yearTo: number | null;
  minRating: number | null;
  runtimeMin: number | null;
  runtimeMax: number | null;
  country: string | null;
  language: string | null;
  certification: string | null;
  monetization: Monetization[];
  sort: SortOption;
  page: number;
}

/** Resultado de chamadas externas: distingue "sem dados" de "falha da fonte". */
export type SourceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: 'unavailable' | 'not_found' | 'rate_limited' | 'invalid_response' | 'not_configured' };
