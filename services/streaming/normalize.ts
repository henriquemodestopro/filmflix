import type { MediaType, Monetization } from '@/types/catalog';
import type { OffersResult, StreamingOffer } from '@/types/streaming';
import type { TmdbWatchProviders } from '@/services/tmdb/schemas';
import { safeExternalUrl } from '@/utils/url';

const TMDB_KIND: Record<'flatrate' | 'free' | 'ads' | 'rent' | 'buy', Monetization> = {
  flatrate: 'subscription',
  free: 'free',
  ads: 'ads',
  rent: 'rent',
  buy: 'buy',
};

export const JUSTWATCH_ATTRIBUTION = 'JustWatch';

/** TMDB watch/providers → ofertas normalizadas (somente campos realmente fornecidos). */
export function normalizeTmdbProviders(
  data: TmdbWatchProviders,
  ctx: { mediaType: MediaType; tmdbId: number; apiRegion: string; fetchedAt: string },
): OffersResult {
  const region = data.results[ctx.apiRegion];
  if (!region) {
    return { status: 'empty', offers: [], aggregatorUrl: null, source: 'tmdb', attribution: JUSTWATCH_ATTRIBUTION, fetchedAt: ctx.fetchedAt };
  }
  const offers: StreamingOffer[] = [];
  for (const key of Object.keys(TMDB_KIND) as (keyof typeof TMDB_KIND)[]) {
    for (const p of region[key] ?? []) {
      offers.push({
        titleId: ctx.tmdbId,
        titleType: ctx.mediaType,
        providerId: `tmdb:${p.provider_id}`,
        providerName: p.provider_name,
        providerLogo: p.logo_path ?? null,
        region: ctx.apiRegion,
        monetization: TMDB_KIND[key],
        price: null,
        currency: null,
        quality: null,
        audioLanguages: null,
        subtitleLanguages: null,
        url: null,
        urlKind: null,
        source: 'tmdb',
        updatedAt: ctx.fetchedAt,
      });
    }
  }
  const aggregatorUrl = safeExternalUrl(region.link ?? null, ['themoviedb.org']);
  return {
    status: offers.length ? 'ok' : 'empty',
    offers,
    aggregatorUrl,
    source: 'tmdb',
    attribution: JUSTWATCH_ATTRIBUTION,
    fetchedAt: ctx.fetchedAt,
  };
}

/** Resposta de /v1/title/{id}/sources da Watchmode (campos usados). */
export interface WatchmodeSource {
  source_id: number;
  name: string;
  type: string;
  region: string;
  web_url?: string | null;
  format?: string | null;
  price?: number | null;
}

const WATCHMODE_KIND: Record<string, Monetization | undefined> = {
  sub: 'subscription',
  free: 'free',
  rent: 'rent',
  buy: 'buy',
  // 'tve' (TV Everywhere, exige assinatura de TV) é ignorado para não induzir a erro.
};

export function normalizeWatchmodeSources(
  sources: WatchmodeSource[],
  ctx: { mediaType: MediaType; tmdbId: number; apiRegion: string; fetchedAt: string },
): OffersResult {
  const offers: StreamingOffer[] = [];
  for (const s of sources) {
    const kind = WATCHMODE_KIND[s.type];
    if (!kind || s.region !== ctx.apiRegion) continue;
    const url = safeExternalUrl(s.web_url ?? null);
    offers.push({
      titleId: ctx.tmdbId,
      titleType: ctx.mediaType,
      providerId: `watchmode:${s.source_id}`,
      providerName: s.name,
      providerLogo: null,
      region: ctx.apiRegion,
      monetization: kind,
      price: typeof s.price === 'number' ? s.price : null,
      // A Watchmode não declara moeda por oferta na resposta: mantemos null (preço não é exibido sem moeda).
      currency: null,
      quality: s.format ?? null,
      audioLanguages: null,
      subtitleLanguages: null,
      url,
      urlKind: url ? 'direct' : null,
      source: 'watchmode',
      updatedAt: ctx.fetchedAt,
    });
  }
  return {
    status: offers.length ? 'ok' : 'empty',
    offers,
    aggregatorUrl: null,
    source: 'watchmode',
    attribution: 'Watchmode',
    fetchedAt: ctx.fetchedAt,
  };
}

/** Agrupa ofertas por modalidade para as abas da UI. */
export function groupOffers(offers: StreamingOffer[]): Record<Monetization, StreamingOffer[]> {
  const g: Record<Monetization, StreamingOffer[]> = { subscription: [], free: [], ads: [], rent: [], buy: [] };
  for (const o of offers) g[o.monetization].push(o);
  return g;
}
