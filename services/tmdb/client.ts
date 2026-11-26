import 'server-only';
import type { z } from 'zod';
import { serverEnv } from '@/lib/env.server';
import { logger } from '@/lib/logger';
import type { SourceResult } from '@/types/catalog';

export const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

export interface TmdbRequestOptions {
  /** Segundos de cache (Next Data Cache). TMDB permite cache; respeite os termos da licença. */
  revalidate?: number;
  tags?: string[];
  timeoutMs?: number;
  retries?: number;
  /** Injetável para testes */
  fetchImpl?: typeof fetch;
  token?: string;
}

/** Limitador simples (token bucket) por instância — evita rajadas contra a API. */
class RateLimiter {
  private tokens: number;
  private last = Date.now();
  constructor(private readonly capacity: number, private readonly refillPerSec: number) {
    this.tokens = capacity;
  }
  async take(): Promise<void> {
    for (;;) {
      const now = Date.now();
      this.tokens = Math.min(this.capacity, this.tokens + ((now - this.last) / 1000) * this.refillPerSec);
      this.last = now;
      if (this.tokens >= 1) {
        this.tokens -= 1;
        return;
      }
      await sleep(Math.ceil(((1 - this.tokens) / this.refillPerSec) * 1000));
    }
  }
}

const limiter = new RateLimiter(40, 35);

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export function buildTmdbUrl(path: string, params: Record<string, string | number | boolean | null | undefined> = {}): string {
  const url = new URL(`${TMDB_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`);
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    url.searchParams.set(k, String(v));
  }
  return url.toString();
}

/**
 * Cliente centralizado: Bearer somente no servidor, timeout, retry com backoff
 * exponencial (apenas 429/5xx/rede), validação Zod e logs sem segredos.
 */
export async function tmdbFetch<S extends z.ZodType>(
  path: string,
  params: Record<string, string | number | boolean | null | undefined>,
  schema: S,
  opts: TmdbRequestOptions = {},
): Promise<SourceResult<z.infer<S>>> {
  const token = opts.token ?? serverEnv.tmdbToken;
  if (!token) return { ok: false, error: 'not_configured' };
  const url = buildTmdbUrl(path, params);
  const doFetch = opts.fetchImpl ?? fetch;
  const retries = opts.retries ?? 2;
  const timeoutMs = opts.timeoutMs ?? 8000;

  for (let attempt = 0; attempt <= retries; attempt++) {
    await limiter.take();
    try {
      const res = await doFetch(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
        next: { revalidate: opts.revalidate ?? 3600, tags: opts.tags },
      } as RequestInit);

      if (res.status === 404) return { ok: false, error: 'not_found' };
      if (res.status === 429 || res.status >= 500) {
        if (attempt < retries) {
          const retryAfter = Number(res.headers.get('retry-after'));
          await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 5) * 1000 : 300 * 2 ** attempt);
          continue;
        }
        logger.warn('tmdb.http_error', { path, status: res.status });
        return { ok: false, error: res.status === 429 ? 'rate_limited' : 'unavailable' };
      }
      if (!res.ok) {
        logger.warn('tmdb.http_error', { path, status: res.status });
        return { ok: false, error: 'unavailable' };
      }
      const json: unknown = await res.json();
      const parsed = schema.safeParse(json);
      if (!parsed.success) {
        logger.warn('tmdb.invalid_response', { path, issues: parsed.error.issues.slice(0, 3).map((i) => i.path.join('.')) });
        return { ok: false, error: 'invalid_response' };
      }
      return { ok: true, data: parsed.data };
    } catch (err) {
      if (attempt < retries) {
        await sleep(300 * 2 ** attempt);
        continue;
      }
      logger.warn('tmdb.network_error', { path, name: err instanceof Error ? err.name : 'unknown' });
      return { ok: false, error: 'unavailable' };
    }
  }
  return { ok: false, error: 'unavailable' };
}
