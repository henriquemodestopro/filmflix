import 'server-only';
import { cache } from 'react';
import { isSupabaseConfigured } from '@/lib/env';
import { serverEnv } from '@/lib/env.server';
import { getServiceSupabase } from '@/lib/supabase/server';
import { logger } from '@/lib/logger';
import type { ImportedTitle, StorageKind } from '@/features/omdb-import/types';
import { LocalImportStore } from './local-store';
import { SupabaseImportStore } from './supabase-store';
import type { ImportStore } from './types';

/**
 * Onde as importações ficam:
 * - Supabase conectado (URL + chave publicável + chave secreta) → tabelas omdb_*;
 * - Supabase não configurado → arquivo local `.data/omdb-imports.json` (fora do Git);
 * - Supabase parcialmente configurado (sem chave secreta) → importação bloqueada,
 *   para não gravar em um lugar e ler de outro.
 */
export function importStorageKind(): StorageKind {
  const pub = isSupabaseConfigured();
  const secret = Boolean(serverEnv.supabaseSecretKey);
  if (pub && secret) return 'supabase';
  if (!pub && !secret) return 'local';
  return 'misconfigured';
}

let local: LocalImportStore | null = null;

export function getImportStore(): ImportStore | null {
  const kind = importStorageKind();
  if (kind === 'supabase') {
    const sb = getServiceSupabase();
    return sb ? new SupabaseImportStore(sb) : null;
  }
  if (kind === 'local') return (local ??= new LocalImportStore());
  return null;
}

/** Biblioteca publicada (uma leitura por requisição). Falha de leitura → lista vazia + log, nunca dados falsos. */
export const getPublishedLibrary = cache(async (): Promise<ImportedTitle[]> => {
  const store = getImportStore();
  if (!store) return [];
  try {
    return await store.listTitles();
  } catch (e) {
    logger.warn('omdb_library.read_error', { name: e instanceof Error ? e.name : 'unknown' });
    return [];
  }
});

export type { ImportStore } from './types';
