import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { LocalImportStore, defaultLocalFile } from '@/repositories/omdb-imports/local-store';
import { OMDB_SEED } from '@/config/omdb-seed';
import { seedMismatch } from '@/services/omdb-import/normalize';

/** Confere os títulos já gravados localmente contra a lista inicial (sem rede). */
describe.skipIf(!existsSync(defaultLocalFile()))('consistência da biblioteca local', () => {
  it('todo título da lista inicial gravado passa na validação por ID', async () => {
    const lib = await new LocalImportStore().listTitles({ includeUnpublished: true });
    const byId = new Map(lib.map((t) => [t.imdbId, t]));
    const problems = OMDB_SEED.filter((e) => byId.has(e.imdbId)).map((e) => ({ e, why: seedMismatch(byId.get(e.imdbId)!.raw, e) })).filter((x) => x.why);
    console.log(`gravados da lista: ${OMDB_SEED.filter((e) => byId.has(e.imdbId)).length}/${OMDB_SEED.length}; fora da lista: ${lib.filter((t) => !OMDB_SEED.some((e) => e.imdbId === t.imdbId)).map((t) => t.imdbId).join(', ') || 'nenhum'}`);
    expect(problems.map((p) => `${p.e.title}: ${p.why}`)).toEqual([]);
  });
});
