import type { MediaType, Monetization } from './catalog';

export type OfferSource = 'tmdb' | 'watchmode' | 'justwatch' | 'demo';

/** Oferta normalizada. Campos não fornecidos pela fonte são null — nunca inventados. */
export interface StreamingOffer {
  titleId: number;
  titleType: MediaType;
  providerId: string;
  providerName: string;
  providerLogo: string | null;
  region: string;
  monetization: Monetization;
  price: number | null;
  currency: string | null;
  quality: string | null;
  audioLanguages: string[] | null;
  subtitleLanguages: string[] | null;
  /** URL de destino validada. null quando a fonte não fornece link direto. */
  url: string | null;
  /** 'direct' = página oficial do serviço; 'aggregator' = página de consulta de terceiros */
  urlKind: 'direct' | 'aggregator' | null;
  source: OfferSource;
  updatedAt: string;
}

export type OffersStatus = 'ok' | 'empty' | 'error' | 'not_configured';

export interface OffersResult {
  status: OffersStatus;
  offers: StreamingOffer[];
  /** Página agregadora (ex.: TMDB/JustWatch) para "consultar disponibilidade" */
  aggregatorUrl: string | null;
  source: OfferSource;
  attribution: string | null;
  fetchedAt: string;
}

export interface StreamingProviderService {
  readonly source: OfferSource;
  isConfigured(): boolean;
  getOffers(input: { mediaType: MediaType; tmdbId: number; apiRegion: string; currency: string }): Promise<OffersResult>;
}
