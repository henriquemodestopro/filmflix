import 'server-only';
import { cache } from 'react';
import { isSupabaseConfigured } from '@/lib/env';
import { serverEnv } from '@/lib/env.server';
import { getAdminSupabase, getPublicSupabase } from '@/lib/supabase/server';
import { logger } from '@/lib/logger';
import type { ImportedTitle, StorageKind } from '@/features/omdb-import/types';
import { LocalImportStore } from './local-store';
import { SupabaseImportStore } from './supabase-store';
import type { ImportStore } from './types';

/**
 * Onde as importações ficam (armazenamento permanente):
 * - Supabase conectado (URL + chave publicável) → tabelas omdb_*. Gravação pela sessão do
 *   administrador (RLS is_staff) ou pela chave secreta, se existir; leitura pública pela
 *   chave publicável (RLS: somente publicados).
 * - Supabase não configurado → arquivo local `.data/omdb-imports.json` (fora do Git, só dev).
 * - Só a chave secreta, sem URL/chave publicável → importação bloqueada (configuração incoerente).
 */
export function importStorageKind(): StorageKind {
  if (isSupabaseConfigured()) return 'supabase';
  return serverEnv.supabaseSecretKey ? 'misconfigured' : 'local';
}

let local: LocalImportStore | null = null;

/**
 * Armazenamento para o painel administrativo. Chame SOMENTE após getAdminContext()
 * confirmar administrador (ou modo demonstração local, que usa o arquivo).
 */
export async function getImportStore(): Promise<ImportStore | null> {
  const kind = importStorageKind();
  if (kind === 'supabase') {
    const admin = await getAdminSupabase();
    return admin ? new SupabaseImportStore(admin.sb, { privileged: admin.privileged }) : null;
  }
  if (kind === 'local') return (local ??= new LocalImportStore());
  return null;
}

/** Leitura pública: chave publicável sem sessão — o RLS devolve apenas títulos publicados. */
function getPublicImportStore(): ImportStore | null {
  const kind = importStorageKind();
  if (kind === 'supabase') {
    const sb = getPublicSupabase();
    return sb ? new SupabaseImportStore(sb, { privileged: false }) : null;
  }
  if (kind === 'local') return (local ??= new LocalImportStore());
  return null;
}

/** Biblioteca publicada (uma leitura por requisição). Falha de leitura → lista vazia + log, nunca dados falsos. */
export const getPublishedLibrary = cache(async (): Promise<ImportedTitle[]> => {
  const store = getPublicImportStore();
  if (!store) return [];
  try {
    return await store.listTitles();
  } catch (e) {
    logger.warn('omdb_library.read_error', { name: e instanceof Error ? e.name : 'unknown' });
    return [];
  }
});

export type { ImportStore } from './types';
