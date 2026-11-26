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
import { OMDB_SHOWCASE_IDS } from '@/config/omdb-showcase';
import { omdbFetch, type OmdbRequestOptions } from '@/services/omdb/client';
import { mapDetails, mapSearchItem, mapSeason, numericToImdb } from '@/services/omdb/mappers';
import { omdbDetailsSchema, omdbSearchSchema, omdbSeasonSchema } from '@/services/omdb/schemas';
import { normalizeText } from '@/utils/text';
import { getPublishedLibrary } from '@/repositories/omdb-imports';
import { discoverLibrary, libraryGenres, toDetails, toSummaries, topRatedLibrary } from '@/features/omdb-import/library';
import type { ImportedTitle } from '@/features/omdb-import/types';
import type { CatalogService } from './types';

/** A OMDb não oferece listas, rankings, descoberta, gêneros nem provedores. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- assinatura compatível com o contrato
const unsupported = async <T,>(..._args: unknown[]): Promise<SourceResult<T>> => ({ ok: false, error: 'not_configured' });

const DAY = 60 * 60 * 24;
const OMDB_PAGE_SIZE = 10;
const MAX_PAGES = 100; // limite de paginação da OMDb

/**
 * Catálogo via OMDb — somente para testes locais NÃO comerciais.
 * Fornece: busca (filmes/séries), detalhes, pôster, sinopse (inglês), nota IMDb,
 * Rotten Tomatoes/Metacritic, elenco principal, direção, temporadas e episódios.
 * Não fornece: disponibilidade em streaming, trailers, listas ou fundos (backdrops).
 */
export class OmdbCatalogService implements CatalogService {
  readonly mode = 'omdb' as const;

  constructor(
    private readonly opts: OmdbRequestOptions = {},
    /** Títulos importados pelo painel (Admin → Importar filmes e séries). */
    private readonly library: () => Promise<ImportedTitle[]> = getPublishedLibrary,
  ) {}

  // Sem dados de popularidade/tendência/lançamentos/streaming na OMDb.
  trending = unsupported<Paged<TitleSummary>>;
  popular = unsupported<Paged<TitleSummary>>;
  nowPlaying = unsupported<Paged<TitleSummary>>;
  upcoming = unsupported<Paged<TitleSummary>>;
  streamingReleases = unsupported<Paged<TitleSummary>>;
  providers = unsupported<WatchProvider[]>;

  /** Biblioteca importada; vazia → "não configurado" (aviso neutro na interface). */
  private async lib(): Promise<ImportedTitle[] | null> {
    const lib = await this.library();
    return lib.length > 0 ? lib : null;
  }

  /** Mais bem avaliados entre os títulos importados (nota IMDb, mínimo de votos). */
  async topRated(type: MediaType, ctx: CatalogContext, page = 1): Promise<SourceResult<Paged<TitleSummary>>> {
    const lib = await this.lib();
    if (!lib) return { ok: false, error: 'not_configured' };
    const p = topRatedLibrary(lib, type, page);
    return { ok: true, data: { ...p, results: toSummaries(p.results, ctx.region.apiRegion, ctx.language) } };
  }

  /** Catálogo (filmes/séries/gêneros) a partir dos títulos importados. */
  async discover(type: MediaType, filters: DiscoverFilters, ctx: CatalogContext): Promise<SourceResult<Paged<TitleSummary>>> {
    const lib = await this.lib();
    if (!lib) return { ok: false, error: 'not_configured' };
    const p = discoverLibrary(lib, type, filters);
    if (!p) return { ok: false, error: 'not_configured' }; // plataforma/modalidade/país… exigem TMDB
    return { ok: true, data: { ...p, results: toSummaries(p.results, ctx.region.apiRegion, ctx.language) } };
  }

  async genres(type: MediaType, ctx: CatalogContext): Promise<SourceResult<Genre[]>> {
    const lib = await this.lib();
    if (!lib) return { ok: false, error: 'not_configured' };
    return { ok: true, data: libraryGenres(lib, type, ctx.language) };
  }

  async search(query: string, _ctx: CatalogContext, page = 1): Promise<SourceResult<Paged<TitleSummary>>> {
    // OMDb não ignora acentos: normalizamos ("Ação" → "acao").
    const q = normalizeText(query);
    const p = Math.min(Math.max(1, page), MAX_PAGES);
    if (q.length < 2) return { ok: true, data: { page: p, totalPages: 1, totalResults: 0, results: [] } };
    const r = await omdbFetch({ s: q, page: p }, omdbSearchSchema, { revalidate: 60 * 60 * 6, ...this.opts });
    if (!r.ok) return r;
    if (!r.data) return { ok: true, data: { page: p, totalPages: 1, totalResults: 0, results: [] } };
    // A OMDb pode repetir um mesmo imdbID na mesma página
    const seen = new Set<string>();
    const results = r.data.Search.filter((i) => !seen.has(i.imdbID) && seen.add(i.imdbID))
      .map(mapSearchItem)
      .filter((x): x is TitleSummary => x !== null);
    const total = Number(r.data.totalResults ?? results.length) || results.length;
    return {
      ok: true,
      data: { page: p, totalPages: Math.min(Math.max(1, Math.ceil(total / OMDB_PAGE_SIZE)), MAX_PAGES), totalResults: total, results },
    };
  }

  async details(type: MediaType, id: number, ctx: CatalogContext): Promise<SourceResult<TitleDetails>> {
    // Título já importado: usa os dados gravados (não gasta cota da OMDb).
    const stored = (await this.library()).find((t) => t.imdbId === numericToImdb(id));
    if (stored) {
      const d = toDetails(stored, ctx.region.apiRegion, ctx.language);
      if (d && d.mediaType === type) return { ok: true, data: d };
      if (d) return { ok: false, error: 'not_found' };
    }
    const r = await omdbFetch({ i: numericToImdb(id), plot: 'full' }, omdbDetailsSchema, { revalidate: DAY, ...this.opts });
    if (!r.ok) return r;
    if (!r.data) return { ok: false, error: 'not_found' };
    const d = mapDetails(r.data, ctx.region.apiRegion, ctx.language);
    // Rota de filme com ID de série (ou vice-versa) → 404 real
    if (!d || d.mediaType !== type) return { ok: false, error: 'not_found' };
    return { ok: true, data: d };
  }

  async season(tvId: number, seasonNumber: number, ctx: CatalogContext): Promise<SourceResult<SeasonDetails>> {
    if (!Number.isInteger(seasonNumber) || seasonNumber < 1) return { ok: false, error: 'not_found' };
    const r = await omdbFetch({ i: numericToImdb(tvId), Season: seasonNumber }, omdbSeasonSchema, { revalidate: DAY, ...this.opts });
    if (!r.ok) return r;
    if (!r.data) return { ok: false, error: 'not_found' };
    return { ok: true, data: mapSeason(r.data, seasonNumber, ctx.language) };
  }

  /** Seleção fixa para a homepage (config/omdb-showcase.ts) — não é ranking. */
  async showcase(ctx: CatalogContext): Promise<SourceResult<Paged<TitleSummary>>> {
    const all = await Promise.all(
      OMDB_SHOWCASE_IDS.map(async (imdb) => {
        const n = Number(imdb.slice(2));
        const movie = await this.details('movie', n, ctx);
        if (movie.ok) return movie;
        return movie.error === 'not_found' ? this.details('tv', n, ctx) : movie;
      }),
    );
    const results: TitleSummary[] = all.filter((r) => r.ok).map((r) => (r as { ok: true; data: TitleDetails }).data);
    if (results.length === 0) {
      const firstError = all.find((r) => !r.ok) as { ok: false; error: 'unavailable' } | undefined;
      return { ok: false, error: firstError?.error ?? 'unavailable' };
    }
    return { ok: true, data: { page: 1, totalPages: 1, totalResults: results.length, results } };
  }
}
