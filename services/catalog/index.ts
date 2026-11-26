import 'server-only';
import { catalogSource } from '@/lib/env.server';
import { DemoCatalogService } from './demo-catalog';
import { OmdbCatalogService } from './omdb-catalog';
import { TmdbCatalogService } from './tmdb-catalog';
import type { CatalogService } from './types';

let instance: CatalogService | null = null;

/** TMDB quando há token; OMDb (testes locais) quando há chave; senão o catálogo fictício de demonstração. */
export function getCatalog(): CatalogService {
  if (!instance) {
    const source = catalogSource();
    instance = source === 'tmdb' ? new TmdbCatalogService() : source === 'omdb' ? new OmdbCatalogService() : new DemoCatalogService();
  }
  return instance;
}

export type { CatalogService } from './types';
