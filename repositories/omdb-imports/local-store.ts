import 'server-only';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ImportHistoryEntry, ImportedTitle } from '@/features/omdb-import/types';
import type { ImportStore, NewHistoryEntry } from './types';

interface LocalData {
  version: 1;
  titles: Record<string, ImportedTitle>;
  history: ImportHistoryEntry[];
  usage: Record<string, Record<string, number>>;
}

const HISTORY_MAX = 1000;
const empty = (): LocalData => ({ version: 1, titles: {}, history: [], usage: {} });

/**
 * Armazenamento LOCAL (arquivo JSON fora do Git) usado enquanto o Supabase não está
 * conectado — somente para desenvolvimento/testes não comerciais nesta máquina.
 * Escritas são serializadas por uma fila em memória (um processo de servidor).
 */
export class LocalImportStore implements ImportStore {
  readonly kind = 'local' as const;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly file: string = defaultLocalFile()) {}

  private async read(): Promise<LocalData> {
    try {
      const parsed = JSON.parse(await readFile(this.file, 'utf8')) as Partial<LocalData>;
      return { ...empty(), ...parsed, version: 1 };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return empty();
      throw e;
    }
  }

  private mutate<T>(fn: (d: LocalData) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const d = await this.read();
      const out = fn(d);
      await mkdir(path.dirname(this.file), { recursive: true });
      await writeFile(this.file, JSON.stringify(d), 'utf8');
      return out;
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  async listTitles(opts: { includeUnpublished?: boolean } = {}) {
    const d = await this.read();
    return Object.values(d.titles)
      .filter((t) => opts.includeUnpublished || t.isPublished)
      .sort((a, b) => b.importedAt.localeCompare(a.importedAt));
  }

  async getTitle(imdbId: string) {
    return (await this.read()).titles[imdbId] ?? null;
  }

  async existingIds(ids: string[]) {
    const d = await this.read();
    return new Set(ids.filter((id) => d.titles[id]));
  }

  upsertTitle(rec: ImportedTitle): Promise<'inserted' | 'updated'> {
    return this.mutate((d) => {
      const prev = d.titles[rec.imdbId];
      d.titles[rec.imdbId] = prev ? { ...rec, isPublished: prev.isPublished, importedAt: prev.importedAt } : rec;
      return prev ? 'updated' : 'inserted';
    });
  }

  async setPublished(imdbId: string, published: boolean) {
    await this.mutate((d) => {
      const t = d.titles[imdbId];
      if (t) t.isPublished = published;
    });
  }

  async addHistory(entry: NewHistoryEntry) {
    await this.mutate((d) => {
      d.history.unshift({ ...entry, id: randomUUID(), createdAt: new Date().toISOString() });
      if (d.history.length > HISTORY_MAX) d.history.length = HISTORY_MAX;
    });
  }

  async listHistory(limit: number) {
    return (await this.read()).history.slice(0, limit);
  }

  async getUsage(provider: string, day: string) {
    return (await this.read()).usage[provider]?.[day] ?? 0;
  }

  incrementUsage(provider: string, day: string, n: number) {
    return this.mutate((d) => {
      const p = (d.usage[provider] ??= {});
      p[day] = (p[day] ?? 0) + Math.max(0, n);
      // Mantém só os últimos 31 dias
      for (const k of Object.keys(p).sort().slice(0, -31)) delete p[k];
      return p[day];
    });
  }
}

export function defaultLocalFile(): string {
  const dir = process.env.FILMFLIX_DATA_DIR?.trim() || path.join(process.cwd(), '.data');
  return path.join(dir, 'omdb-imports.json');
}
