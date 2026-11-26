import 'server-only';
import { catalogSource } from '@/lib/env.server';
import { DEMO_PROVIDERS, DEMO_TITLES } from '@/services/catalog/demo-data';
import type { MediaType } from '@/types/catalog';
import type { OffersResult, StreamingProviderService } from '@/types/streaming';
import { JustWatchStreamingService } from './justwatch';
import { TmdbStreamingService } from './tmdb-providers';
import { WatchmodeStreamingService } from './watchmode';

/** Ofertas fictícias para o modo demonstração (sem preços e sem links). */
class DemoStreamingService implements StreamingProviderService {
  readonly source = 'demo' as const;
  isConfigured() {
    return true;
  }
  async getOffers(input: { mediaType: MediaType; tmdbId: number; apiRegion: string }): Promise<OffersResult> {
    const fetchedAt = new Date().toISOString();
    const d = DEMO_TITLES.find((x) => x.id === input.tmdbId && x.type === input.mediaType);
    const offers = (d?.providers ?? []).map((p) => ({
      titleId: input.tmdbId,
      titleType: input.mediaType,
      providerId: `demo:${p.id}`,
      providerName: DEMO_PROVIDERS.find((x) => x.id === p.id)?.name ?? 'Demo',
      providerLogo: null,
      region: input.apiRegion,
      monetization: p.kind,
      price: null,
      currency: null,
      quality: null,
      audioLanguages: null,
      subtitleLanguages: null,
      url: null,
      urlKind: null,
      source: 'demo' as const,
      updatedAt: fetchedAt,
    }));
    return { status: offers.length ? 'ok' : 'empty', offers, aggregatorUrl: null, source: 'demo', attribution: null, fetchedAt };
  }
}

/**
 * Serviço composto: tenta provedores na ordem de prioridade (JustWatch Partner →
 * Watchmode → TMDB) e usa o primeiro configurado que responder sem erro.
 * Fontes não são misturadas: a UI sempre rotula a fonte da oferta exibida.
 */
export class CompositeStreamingService {
  constructor(private readonly services: StreamingProviderService[]) {}
  async getOffers(input: { mediaType: MediaType; tmdbId: number; apiRegion: string; currency: string }): Promise<OffersResult> {
    let last: OffersResult | null = null;
    for (const s of this.services) {
      if (!s.isConfigured()) continue;
      const r = await s.getOffers(input);
      if (r.status === 'ok' || r.status === 'empty') return r;
      last = r;
    }
    return (
      last ?? {
        status: 'not_configured',
        offers: [],
        aggregatorUrl: null,
        source: 'tmdb',
        attribution: null,
        fetchedAt: new Date().toISOString(),
      }
    );
  }
}

export function getStreamingService(): CompositeStreamingService {
  const source = catalogSource();
  if (source === 'demo') return new CompositeStreamingService([new DemoStreamingService()]);
  // OMDb não informa disponibilidade e seus IDs (IMDb) não são IDs TMDB: nenhuma
  // oferta é exibida — a UI mostra "fonte de disponibilidade não configurada".
  if (source === 'omdb') return new CompositeStreamingService([]);
  return new CompositeStreamingService([
    new JustWatchStreamingService(),
    new WatchmodeStreamingService(),
    new TmdbStreamingService(),
  ]);
}
