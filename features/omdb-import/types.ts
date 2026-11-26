import type { OmdbDetails } from '@/services/omdb/schemas';

/** Tipos compartilhados (servidor e painel). Nada aqui contém segredos. */

export type ImportMediaType = 'movie' | 'tv';

/**
 * Título importado da OMDb. `raw` guarda a resposta validada exatamente como a
 * OMDb entregou; os demais campos são derivados dela ("N/A" → null). Nada é inventado.
 */
export interface ImportedTitle {
  imdbId: string;
  mediaType: ImportMediaType;
  title: string;
  year: number | null;
  imdbRating: number | null;
  imdbVotes: number | null;
  runtimeMinutes: number | null;
  genres: string[];
  directors: string[];
  actors: string[];
  plot: string | null;
  posterUrl: string | null;
  /** Classificação indicativa como a OMDb informa (norte-americana: MPA/TV). */
  rated: string | null;
  isPublished: boolean;
  importedAt: string;
  fetchedAt: string;
  raw: OmdbDetails;
}

export type ImportAction = 'imported' | 'updated' | 'duplicate' | 'rejected' | 'error' | 'quota';

export interface ImportHistoryEntry {
  id: string;
  createdAt: string;
  imdbId: string | null;
  title: string | null;
  action: ImportAction;
  message: string | null;
  batchId: string | null;
}

export interface QuotaStatus {
  day: string;
  used: number;
  limit: number;
  reserve: number;
  /** Requisições ainda permitidas para importação hoje (limite − reserva − usadas). */
  remainingForImport: number;
}

export interface SearchHit {
  imdbId: string;
  mediaType: ImportMediaType;
  title: string;
  year: string | null;
  posterUrl: string | null;
  alreadyImported: boolean;
}

export interface ImportOutcome {
  status: ImportAction;
  imdbId: string | null;
  title: string | null;
  message: string;
}

export type StorageKind = 'supabase' | 'local' | 'misconfigured';
