import 'server-only';
import { isDemoMode } from '@/lib/env.server';
import { DemoCatalogService } from './demo-catalog';
import { TmdbCatalogService } from './tmdb-catalog';
import type { CatalogService } from './types';

let instance: CatalogService | null = null;

/** Retorna TMDB quando há token; caso contrário o catálogo fictício de demonstração. */
export function getCatalog(): CatalogService {
  if (!instance) instance = isDemoMode() ? new DemoCatalogService() : new TmdbCatalogService();
  return instance;
}

export type { CatalogService } from './types';
