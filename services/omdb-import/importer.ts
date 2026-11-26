import 'server-only';
import type { ImportOutcome, SearchHit } from '@/features/omdb-import/types';
import type { ImportStore } from '@/repositories/omdb-imports/types';
import { omdbFetch, type OmdbRequestOptions } from '@/services/omdb/client';
import { na, omdbType, posterUrl } from '@/services/omdb/mappers';
import { omdbDetailsSchema, omdbSearchSchema, type OmdbDetails } from '@/services/omdb/schemas';
import { IMDB_ID_RE, seedMismatch, toImportedTitle, type SeedEntry } from './normalize';
import { consumeQuota } from './quota';

/** Importações sempre consultam a OMDb sem cache do Next — a contagem de requisições fica exata. */
const NO_CACHE: OmdbRequestOptions = { revalidate: 0 };

/**
 * Cache curto em memória dos detalhes já buscados (prévia por ID → importar
 * não gasta outra requisição). 10 minutos, até 300 itens.
 */
const recent = new Map<string, { at: number; data: OmdbDetails }>();
const RECENT_TTL = 10 * 60_000;

function remember(d: OmdbDetails) {
  recent.set(d.imdbID, { at: Date.now(), data: d });
  if (recent.size > 300) recent.delete(recent.keys().next().value!);
}

/** Somente para testes. */
export function clearDetailsCache() {
  recent.clear();
}

type FetchResult = { ok: true; data: OmdbDetails } | { ok: false; outcome: ImportOutcome };

const ERR_MSG: Record<string, string> = {
  not_found: 'Não encontrado na OMDb.',
  rate_limited: 'A OMDb recusou a requisição: limite diário da chave atingido.',
  not_configured: 'OMDB_API_KEY não configurada no servidor.',
  invalid_response: 'Resposta inválida da OMDb.',
  unavailable: 'OMDb indisponível no momento. Tente novamente mais tarde.',
};

export interface ImporterDeps {
  store: ImportStore;
  omdbOpts?: OmdbRequestOptions;
  now?: () => Date;
}

export class OmdbImporter {
  constructor(private readonly deps: ImporterDeps) {}

  private get store() {
    return this.deps.store;
  }

  private async request<T>(params: Record<string, string | number | undefined>, schema: Parameters<typeof omdbFetch>[1]): Promise<
    { ok: true; data: T | null } | { ok: false; status: 'quota' | 'not_found' | 'error'; message: string }
  > {
    const q = await consumeQuota(this.store, 1, this.deps.now?.());
    if (!q.ok) return { ok: false, status: 'quota', message: 'Orçamento diário de requisições da OMDb para importação esgotado. Tente amanhã ou ajuste OMDB_DAILY_LIMIT/OMDB_IMPORT_RESERVE.' };
    const r = await omdbFetch(params, schema, { ...NO_CACHE, ...this.deps.omdbOpts });
    if (!r.ok) {
      return { ok: false, status: r.error === 'rate_limited' ? 'quota' : r.error === 'not_found' ? 'not_found' : 'error', message: ERR_MSG[r.error] ?? ERR_MSG.unavailable! };
    }
    return { ok: true, data: r.data as T | null };
  }

  /** Detalhes completos por ID IMDb (plot completo). */
  async fetchDetails(imdbId: string, opts: { fresh?: boolean } = {}): Promise<FetchResult> {
    const hit = opts.fresh ? undefined : recent.get(imdbId);
    if (hit && Date.now() - hit.at < RECENT_TTL) return { ok: true, data: hit.data };
    const r = await this.request<OmdbDetails>({ i: imdbId, plot: 'full' }, omdbDetailsSchema);
    if (!r.ok) {
      const status = r.status === 'not_found' ? 'rejected' : r.status;
      return { ok: false, outcome: { status, imdbId, title: null, message: r.message } };
    }
    if (!r.data) return { ok: false, outcome: { status: 'rejected', imdbId, title: null, message: ERR_MSG.not_found! } };
    remember(r.data);
    return { ok: true, data: r.data };
  }

  /** Busca por título (prévia com capa, título e ano). */
  async search(query: string, type: 'movie' | 'series' | 'all', year: number | null, page: number): Promise<
    { ok: true; hits: SearchHit[]; total: number } | { ok: false; status: 'quota' | 'error'; message: string }
  > {
    const r = await this.request<{ Search: { Title: string; Year?: string; imdbID: string; Type: string; Poster?: string }[]; totalResults?: string }>(
      { s: query, type: type === 'all' ? undefined : type, y: year ?? undefined, page },
      omdbSearchSchema,
    );
    if (!r.ok) return r.status === 'not_found' ? { ok: true, hits: [], total: 0 } : { ok: false, status: r.status, message: r.message };
    if (!r.data) return { ok: true, hits: [], total: 0 };
    const seen = new Set<string>();
    const items = r.data.Search.filter((i) => IMDB_ID_RE.test(i.imdbID) && omdbType(i.Type) && !seen.has(i.imdbID) && seen.add(i.imdbID));
    const existing = await this.store.existingIds(items.map((i) => i.imdbID));
    return {
      ok: true,
      total: Number(r.data.totalResults) || items.length,
      hits: items.map((i) => ({
        imdbId: i.imdbID,
        mediaType: omdbType(i.Type)!,
        title: i.Title,
        year: na(i.Year),
        posterUrl: posterUrl(i.Poster),
        alreadyImported: existing.has(i.imdbID),
      })),
    };
  }

  /**
   * Importa um título pelo ID IMDb. Duplicados são detectados ANTES de chamar a
   * API (não gastam cota); `refresh` força a atualização dos dados.
   */
  async importById(imdbId: string, opts: { refresh?: boolean; batchId?: string | null; actorId?: string | null; expected?: SeedEntry } = {}): Promise<ImportOutcome> {
    const batchId = opts.batchId ?? null;
    if (!IMDB_ID_RE.test(imdbId)) return this.log({ status: 'rejected', imdbId: null, title: null, message: 'ID IMDb inválido (formato tt1234567).' }, batchId, opts.actorId);

    if (!opts.refresh) {
      const existing = await this.store.getTitle(imdbId);
      if (existing) return this.log({ status: 'duplicate', imdbId, title: existing.title, message: 'Já importado — ignorado (sem nova requisição).' }, batchId, opts.actorId);
    }

    const r = await this.fetchDetails(imdbId, { fresh: opts.refresh });
    if (!r.ok) return this.log({ ...r.outcome, title: opts.expected?.title ?? null }, batchId, opts.actorId);

    let details = r.data;
    if (opts.expected) {
      const mismatch = seedMismatch(details, opts.expected);
      if (mismatch) {
        // Fallback: pesquisa por título + ano + tipo e valida de novo.
        const alt = await this.request<OmdbDetails>({ t: opts.expected.title, y: opts.expected.year, type: opts.expected.type, plot: 'full' }, omdbDetailsSchema);
        if (!alt.ok || !alt.data || seedMismatch(alt.data, opts.expected, 'search')) {
          const why = !alt.ok && alt.status === 'quota' ? alt.message : `ID ${imdbId}: ${mismatch}; pesquisa por título/ano sem correspondência válida.`;
          return this.log({ status: !alt.ok && alt.status === 'quota' ? 'quota' : 'rejected', imdbId, title: opts.expected.title, message: why }, batchId, opts.actorId);
        }
        details = alt.data;
        remember(details);
        if (!opts.refresh && details.imdbID !== imdbId) {
          const dup = await this.store.getTitle(details.imdbID);
          if (dup) return this.log({ status: 'duplicate', imdbId: details.imdbID, title: dup.title, message: `Corrigido pela pesquisa (${imdbId} → ${details.imdbID}); já importado.` }, batchId, opts.actorId);
        }
      }
    }

    const rec = toImportedTitle(details, this.deps.now?.() ?? new Date());
    if (!rec) return this.log({ status: 'rejected', imdbId, title: details.Title, message: `Tipo não suportado (${details.Type}). Apenas filmes e séries.` }, batchId, opts.actorId);

    try {
      const res = await this.store.upsertTitle(rec, opts.actorId);
      const corrected = rec.imdbId !== imdbId ? ` (ID corrigido pela pesquisa: ${imdbId} → ${rec.imdbId})` : '';
      return this.log(
        { status: res === 'inserted' ? 'imported' : 'updated', imdbId: rec.imdbId, title: rec.title, message: (res === 'inserted' ? 'Importado.' : 'Dados atualizados.') + corrected },
        batchId,
        opts.actorId,
      );
    } catch {
      return this.log({ status: 'error', imdbId, title: rec.title, message: 'Falha ao gravar no armazenamento.' }, batchId, opts.actorId);
    }
  }

  private async log(o: ImportOutcome, batchId: string | null, actorId?: string | null): Promise<ImportOutcome> {
    try {
      await this.store.addHistory({ imdbId: o.imdbId, title: o.title, action: o.status, message: o.message, batchId }, actorId);
    } catch {
      // Histórico é auxiliar: não derruba a importação.
    }
    return o;
  }
}
