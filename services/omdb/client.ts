import 'server-only';
import type { z } from 'zod';
import { serverEnv } from '@/lib/env.server';
import { logger } from '@/lib/logger';
import type { SourceResult } from '@/types/catalog';
import { omdbErrorSchema } from './schemas';

export const OMDB_BASE_URL = 'https://www.omdbapi.com/';

export interface OmdbRequestOptions {
  /** Segundos de cache (Next Data Cache). O plano gratuito da OMDb tem cota diária. */
  revalidate?: number;
  timeoutMs?: number;
  retries?: number;
  fetchImpl?: typeof fetch;
  apiKey?: string;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export function buildOmdbUrl(params: Record<string, string | number | undefined>, apiKey: string): string {
  const url = new URL(OMDB_BASE_URL);
  url.searchParams.set('apikey', apiKey);
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === '') continue;
    url.searchParams.set(k, String(v));
  }
  return url.toString();
}

/** Converte a mensagem de erro da OMDb (HTTP 200/401 com Response:"False"). */
export function mapOmdbError(message: string | undefined): 'not_found' | 'rate_limited' | 'unavailable' | 'empty' {
  const m = (message ?? '').toLowerCase();
  if (m.includes('too many results')) return 'empty';
  if (m.includes('not found') || m.includes('incorrect imdb id')) return 'not_found';
  if (m.includes('limit')) return 'rate_limited';
  return 'unavailable';
}

/**
 * Cliente OMDb: chave somente no servidor, timeout, retry limitado (rede/5xx),
 * validação Zod e logs sem a chave (a URL nunca é registrada).
 * Retorna `empty` como sucesso nulo para buscas sem resultado.
 */
export async function omdbFetch<S extends z.ZodType>(
  params: Record<string, string | number | undefined>,
  schema: S,
  opts: OmdbRequestOptions = {},
): Promise<SourceResult<z.infer<S> | null>> {
  const apiKey = opts.apiKey ?? serverEnv.omdbKey;
  if (!apiKey) return { ok: false, error: 'not_configured' };
  const url = buildOmdbUrl(params, apiKey);
  const doFetch = opts.fetchImpl ?? fetch;
  const retries = opts.retries ?? 1;
  const op = params.s ? 'search' : params.Season ? 'season' : 'details';

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await doFetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
        next: { revalidate: opts.revalidate ?? 60 * 60 * 24 },
      } as RequestInit);

      if (res.status >= 500) {
        if (attempt < retries) {
          await sleep(400 * 2 ** attempt);
          continue;
        }
        logger.warn('omdb.http_error', { op, status: res.status });
        return { ok: false, error: 'unavailable' };
      }
      const json: unknown = await res.json().catch(() => null);
      const err = omdbErrorSchema.safeParse(json);
      if (err.success) {
        const kind = mapOmdbError(err.data.Error);
        if (kind === 'empty' || (kind === 'not_found' && op === 'search')) return { ok: true, data: null };
        if (kind !== 'not_found') logger.warn('omdb.api_error', { op, status: res.status, kind });
        return { ok: false, error: kind };
      }
      if (!res.ok) {
        logger.warn('omdb.http_error', { op, status: res.status });
        return { ok: false, error: 'unavailable' };
      }
      const parsed = schema.safeParse(json);
      if (!parsed.success) {
        logger.warn('omdb.invalid_response', { op, issues: parsed.error.issues.slice(0, 3).map((i) => i.path.join('.')) });
        return { ok: false, error: 'invalid_response' };
      }
      return { ok: true, data: parsed.data };
    } catch (e) {
      if (attempt < retries) {
        await sleep(400 * 2 ** attempt);
        continue;
      }
      logger.warn('omdb.network_error', { op, name: e instanceof Error ? e.name : 'unknown' });
      return { ok: false, error: 'unavailable' };
    }
  }
  return { ok: false, error: 'unavailable' };
}
