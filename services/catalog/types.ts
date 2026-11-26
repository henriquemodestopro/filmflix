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

/** Contrato do catálogo. Implementações: TMDB (real), OMDb (testes locais) e Demo (fictícia, identificada). */
export interface CatalogService {
  readonly mode: 'tmdb' | 'omdb' | 'demo';
  /** Seleção fixa para a homepage quando a fonte não oferece listas (OMDb). Não é ranking. */
  showcase?(ctx: CatalogContext): Promise<SourceResult<Paged<TitleSummary>>>;
  trending(type: MediaType | 'all', window: 'day' | 'week', ctx: CatalogContext, page?: number): Promise<SourceResult<Paged<TitleSummary>>>;
  popular(type: MediaType, ctx: CatalogContext, page?: number): Promise<SourceResult<Paged<TitleSummary>>>;
  topRated(type: MediaType, ctx: CatalogContext, page?: number): Promise<SourceResult<Paged<TitleSummary>>>;
  /** Lançamentos nos cinemas (now_playing da região) */
  nowPlaying(ctx: CatalogContext, page?: number): Promise<SourceResult<Paged<TitleSummary>>>;
  upcoming(ctx: CatalogContext, page?: number): Promise<SourceResult<Paged<TitleSummary>>>;
  /** Títulos recentes com disponibilidade atual em assinatura na região (não é data de chegada). */
  streamingReleases(type: MediaType, ctx: CatalogContext, page?: number): Promise<SourceResult<Paged<TitleSummary>>>;
  discover(type: MediaType, filters: DiscoverFilters, ctx: CatalogContext): Promise<SourceResult<Paged<TitleSummary>>>;
  search(query: string, ctx: CatalogContext, page?: number): Promise<SourceResult<Paged<TitleSummary>>>;
  details(type: MediaType, id: number, ctx: CatalogContext): Promise<SourceResult<TitleDetails>>;
  season(tvId: number, seasonNumber: number, ctx: CatalogContext): Promise<SourceResult<SeasonDetails>>;
  genres(type: MediaType, ctx: CatalogContext): Promise<SourceResult<Genre[]>>;
  providers(type: MediaType, ctx: CatalogContext): Promise<SourceResult<WatchProvider[]>>;
}
