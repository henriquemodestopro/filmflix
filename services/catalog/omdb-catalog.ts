import 'server-only';
import type {
  CatalogContext,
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

  constructor(private readonly opts: OmdbRequestOptions = {}) {}

  trending = unsupported<Paged<TitleSummary>>;
  popular = unsupported<Paged<TitleSummary>>;
  topRated = unsupported<Paged<TitleSummary>>;
  nowPlaying = unsupported<Paged<TitleSummary>>;
  upcoming = unsupported<Paged<TitleSummary>>;
  streamingReleases = unsupported<Paged<TitleSummary>>;
  discover = unsupported<Paged<TitleSummary>>;
  genres = unsupported<Genre[]>;
  providers = unsupported<WatchProvider[]>;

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
