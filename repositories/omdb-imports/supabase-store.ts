import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ImportAction, ImportHistoryEntry, ImportedTitle } from '@/features/omdb-import/types';
import { omdbDetailsSchema } from '@/services/omdb/schemas';
import type { ImportStore, NewHistoryEntry } from './types';
import { logger } from '@/lib/logger';

type Row = { imdb_id: string; is_published: boolean; imported_at: string; data: unknown };

function fromRow(r: Row): ImportedTitle | null {
  const d = r.data as Partial<ImportedTitle> | null;
  // Revalida o bruto da OMDb guardado no banco antes de usar.
  const raw = omdbDetailsSchema.safeParse(d?.raw);
  if (!d || !raw.success) return null;
  return { ...(d as ImportedTitle), raw: raw.data, imdbId: r.imdb_id, isPublished: r.is_published, importedAt: r.imported_at };
}

/**
 * Armazenamento no Supabase (migrations 20261125000005/6). Só no servidor.
 * privileged = chave secreta (service_role); caso contrário, sessão do administrador
 * (escrita autorizada por RLS) ou cliente anônimo (somente leitura de publicados).
 */
export class SupabaseImportStore implements ImportStore {
  readonly kind = 'supabase' as const;
  constructor(
    private readonly sb: SupabaseClient,
    private readonly opts: { privileged: boolean } = { privileged: false },
  ) {}

  async listTitles(opts: { includeUnpublished?: boolean } = {}) {
    let q = this.sb.from('omdb_titles').select('imdb_id,is_published,imported_at,data').order('imported_at', { ascending: false }).limit(5000);
    if (!opts.includeUnpublished) q = q.eq('is_published', true);
    const { data, error } = await q;
    if (error) throw new Error(`omdb_titles: ${error.message}`);
    return ((data ?? []) as Row[]).map(fromRow).filter((x): x is ImportedTitle => x !== null);
  }

  async getTitle(imdbId: string) {
    const { data, error } = await this.sb.from('omdb_titles').select('imdb_id,is_published,imported_at,data').eq('imdb_id', imdbId).maybeSingle();
    if (error) throw new Error(`omdb_titles: ${error.message}`);
    return data ? fromRow(data as Row) : null;
  }

  async existingIds(ids: string[]) {
    if (ids.length === 0) return new Set<string>();
    const { data, error } = await this.sb.from('omdb_titles').select('imdb_id').in('imdb_id', ids);
    if (error) throw new Error(`omdb_titles: ${error.message}`);
    return new Set((data ?? []).map((r) => r.imdb_id as string));
  }

  async upsertTitle(rec: ImportedTitle, actorId?: string | null): Promise<'inserted' | 'updated'> {
    const existing = await this.sb.from('omdb_titles').select('imdb_id').eq('imdb_id', rec.imdbId).maybeSingle();
    const cols = {
      media_type: rec.mediaType,
      title: rec.title,
      year: rec.year,
      imdb_rating: rec.imdbRating,
      data: rec,
      fetched_at: rec.fetchedAt,
    };
    if (existing.data) {
      const { error } = await this.sb.from('omdb_titles').update(cols).eq('imdb_id', rec.imdbId);
      if (error) throw new Error(`omdb_titles: ${error.message}`);
      return 'updated';
    }
    const { error } = await this.sb.from('omdb_titles').insert({ imdb_id: rec.imdbId, ...cols, is_published: rec.isPublished, imported_by: actorId ?? null });
    // Corrida com outra importação do mesmo ID: a chave primária impede o duplicado.
    if (error?.code === '23505') return 'updated';
    if (error) throw new Error(`omdb_titles: ${error.message}`);
    return 'inserted';
  }

  async setPublished(imdbId: string, published: boolean) {
    const { error } = await this.sb.from('omdb_titles').update({ is_published: published }).eq('imdb_id', imdbId);
    if (error) throw new Error(`omdb_titles: ${error.message}`);
  }

  async addHistory(entry: NewHistoryEntry, actorId?: string | null) {
    // Histórico é auxiliar: falha aqui não desfaz a importação, mas fica registrada no log.
    const { error } = await this.sb.from('omdb_import_history').insert({
      imdb_id: entry.imdbId,
      title: entry.title,
      action: entry.action,
      message: entry.message?.slice(0, 500) ?? null,
      batch_id: entry.batchId,
      actor_id: actorId ?? null,
    });
    if (error) logger.warn('omdb_history.insert_error', { code: error.code });
  }

  async listHistory(limit: number): Promise<ImportHistoryEntry[]> {
    const { data } = await this.sb.from('omdb_import_history').select('id,created_at,imdb_id,title,action,message,batch_id').order('created_at', { ascending: false }).limit(limit);
    return (data ?? []).map((r) => ({
      id: String(r.id),
      createdAt: r.created_at as string,
      imdbId: r.imdb_id as string | null,
      title: r.title as string | null,
      action: r.action as ImportAction,
      message: r.message as string | null,
      batchId: r.batch_id as string | null,
    }));
  }

  async getUsage(provider: string, day: string) {
    const { data } = await this.sb.from('api_usage_daily').select('requests').eq('provider', provider).eq('day', day).maybeSingle();
    return (data?.requests as number | undefined) ?? 0;
  }

  async incrementUsage(provider: string, day: string, n: number) {
    const fn = this.opts.privileged ? 'increment_api_usage' : 'staff_increment_api_usage';
    const { data, error } = await this.sb.rpc(fn, { p_provider: provider, p_day: day, p_n: n });
    if (error) throw new Error(`api_usage_daily: ${error.message}`);
    return Number(data) || 0;
  }
}
