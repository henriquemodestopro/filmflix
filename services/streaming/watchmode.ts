import 'server-only';
import { z } from 'zod';
import { serverEnv } from '@/lib/env.server';
import { logger } from '@/lib/logger';
import type { OffersResult, StreamingProviderService } from '@/types/streaming';
import { normalizeWatchmodeSources } from './normalize';

const sourcesSchema = z.array(
  z.object({
    source_id: z.number(),
    name: z.string(),
    type: z.string(),
    region: z.string(),
    web_url: z.string().nullish(),
    format: z.string().nullish(),
    price: z.number().nullish(),
  }),
);

/**
 * Adaptador opcional Watchmode (https://api.watchmode.com/). Requer chave e plano
 * compatível com uso comercial. Usa o formato de ID "movie-{tmdbId}"/"tv-{tmdbId}".
 * NÃO VALIDADO AO VIVO — confirme o contrato/documentação antes de ativar.
 */
export class WatchmodeStreamingService implements StreamingProviderService {
  readonly source = 'watchmode' as const;
  constructor(private readonly fetchImpl: typeof fetch = fetch) {}
  isConfigured() {
    return Boolean(serverEnv.watchmodeKey);
  }
  async getOffers(input: { mediaType: 'movie' | 'tv'; tmdbId: number; apiRegion: string }): Promise<OffersResult> {
    const fetchedAt = new Date().toISOString();
    const base = { offers: [], aggregatorUrl: null, source: 'watchmode' as const, attribution: 'Watchmode', fetchedAt };
    const key = serverEnv.watchmodeKey;
    if (!key) return { ...base, status: 'not_configured' };
    const url = new URL(`https://api.watchmode.com/v1/title/${input.mediaType}-${input.tmdbId}/sources/`);
    url.searchParams.set('regions', input.apiRegion);
    try {
      const res = await this.fetchImpl(url, {
        headers: { 'X-API-Key': key, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 60 * 60 * 12 },
      } as RequestInit);
      if (res.status === 404) return { ...base, status: 'empty' };
      if (!res.ok) {
        logger.warn('watchmode.http_error', { status: res.status });
        return { ...base, status: 'error' };
      }
      const parsed = sourcesSchema.safeParse(await res.json());
      if (!parsed.success) return { ...base, status: 'error' };
      return normalizeWatchmodeSources(parsed.data, { ...input, fetchedAt });
    } catch (e) {
      logger.warn('watchmode.network_error', { name: e instanceof Error ? e.name : 'unknown' });
      return { ...base, status: 'error' };
    }
  }
}
