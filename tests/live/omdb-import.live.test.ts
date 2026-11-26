import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { LocalImportStore } from '@/repositories/omdb-imports/local-store';
import { OmdbImporter } from '@/services/omdb-import/importer';
import { getQuota } from '@/services/omdb-import/quota';
import { OMDB_SEED, OMDB_SEED_MOVIES } from '@/config/omdb-seed';

/**
 * Teste AO VIVO contra a OMDb (gasta cota real). Não roda no `npm test`.
 *   npm run test:live                 → importa 5 títulos da lista inicial
 *   LIVE_SEED=1 npm run test:live     → depois do teste de 5, importa a lista inicial completa
 * Grava no armazenamento local (.data/omdb-imports.json) — o mesmo usado pelo site sem Supabase.
 * A chave vem de .env.local e nunca é impressa.
 */
// O Next não carrega .env.local com NODE_ENV=test; lemos só as variáveis da OMDb.
try {
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const m = /^(OMDB_[A-Z_]+)=(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]!]) process.env[m[1]!] = m[2]!.trim().replace(/^["']|["']$/g, '');
  }
} catch {
  // sem .env.local → teste pulado
}

const hasKey = Boolean(process.env.OMDB_API_KEY?.trim());
const store = new LocalImportStore();
const importer = new OmdbImporter({ store });
const OK = ['imported', 'updated', 'duplicate'];

describe.skipIf(!hasKey)('OMDb ao vivo', () => {
  it('importa 5 títulos (3 filmes + 2 séries) com validação', async () => {
    const batchId = crypto.randomUUID();
    const idx = [0, 1, 2, OMDB_SEED_MOVIES.length, OMDB_SEED_MOVIES.length + 1];
    const out = [];
    for (const i of idx) out.push(await importer.importById(OMDB_SEED[i]!.imdbId, { expected: OMDB_SEED[i], batchId }));
    console.table(out.map((o) => ({ status: o.status, imdbId: o.imdbId, title: o.title, message: o.message })));
    console.log('cota:', await getQuota(store));
    for (const o of out) expect(OK, `${o.imdbId}: ${o.message}`).toContain(o.status);
    const saved = await store.listTitles();
    for (const o of out) {
      const t = saved.find((s) => s.imdbId === o.imdbId)!;
      expect(t.title.length).toBeGreaterThan(0);
      expect(t.raw.imdbID).toBe(o.imdbId);
    }
  }, 120_000);

  it.runIf(process.env.LIVE_SEED === '1')('importa a lista inicial completa em lote', async () => {
    const batchId = crypto.randomUUID();
    const counts: Record<string, number> = {};
    const problems = [];
    for (const entry of OMDB_SEED) {
      const o = await importer.importById(entry.imdbId, { expected: entry, batchId });
      counts[o.status] = (counts[o.status] ?? 0) + 1;
      if (!OK.includes(o.status) || o.message.includes('corrigido')) problems.push({ seed: `${entry.title} (${entry.year})`, status: o.status, imdbId: o.imdbId, message: o.message });
      if (o.status === 'quota') break;
    }
    console.log('resultado do lote:', counts);
    if (problems.length) console.table(problems);
    console.log('cota:', await getQuota(store));
    expect(counts.quota ?? 0).toBe(0);
  }, 900_000);
});
