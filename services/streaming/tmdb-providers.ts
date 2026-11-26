import 'server-only';
import { tmdbFetch } from '@/services/tmdb/client';
import { watchProvidersSchema } from '@/services/tmdb/schemas';
import { normalizeTmdbProviders } from './normalize';
import type { OffersResult, StreamingProviderService } from '@/types/streaming';
import { serverEnv } from '@/lib/env.server';

/**
 * Adaptador inicial: TMDB Watch Providers (dados fornecidos pela JustWatch).
 * Não fornece links diretos, preços, qualidade ou idiomas — esses campos ficam null.
 * Atribuição obrigatória à JustWatch.
 */
export class TmdbStreamingService implements StreamingProviderService {
  readonly source = 'tmdb' as const;
  isConfigured() {
    return Boolean(serverEnv.tmdbToken);
  }
  async getOffers(input: { mediaType: 'movie' | 'tv'; tmdbId: number; apiRegion: string }): Promise<OffersResult> {
    const fetchedAt = new Date().toISOString();
    const r = await tmdbFetch(`/${input.mediaType}/${input.tmdbId}/watch/providers`, {}, watchProvidersSchema, {
      revalidate: 60 * 60 * 12,
      tags: [`offers-${input.mediaType}-${input.tmdbId}`],
    });
    if (!r.ok) {
      return {
        status: r.error === 'not_configured' ? 'not_configured' : r.error === 'not_found' ? 'empty' : 'error',
        offers: [],
        aggregatorUrl: null,
        source: 'tmdb',
        attribution: null,
        fetchedAt,
      };
    }
    return normalizeTmdbProviders(r.data, { ...input, fetchedAt });
  }
}
