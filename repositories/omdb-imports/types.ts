import type { ImportHistoryEntry, ImportedTitle } from '@/features/omdb-import/types';

export type NewHistoryEntry = Omit<ImportHistoryEntry, 'id' | 'createdAt'>;

/** Persistência dos títulos importados, do histórico e do contador diário de requisições. */
export interface ImportStore {
  readonly kind: 'supabase' | 'local';
  listTitles(opts?: { includeUnpublished?: boolean }): Promise<ImportedTitle[]>;
  getTitle(imdbId: string): Promise<ImportedTitle | null>;
  existingIds(ids: string[]): Promise<Set<string>>;
  /** Insere ou atualiza pelo ID IMDb (chave única → sem duplicados). Preserva publicação e data de importação. */
  upsertTitle(rec: ImportedTitle, actorId?: string | null): Promise<'inserted' | 'updated'>;
  setPublished(imdbId: string, published: boolean): Promise<void>;
  addHistory(entry: NewHistoryEntry, actorId?: string | null): Promise<void>;
  listHistory(limit: number): Promise<ImportHistoryEntry[]>;
  getUsage(provider: string, day: string): Promise<number>;
  incrementUsage(provider: string, day: string, n: number): Promise<number>;
}
