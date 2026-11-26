import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { LocalImportStore } from '@/repositories/omdb-imports/local-store';
import { OmdbImporter, clearDetailsCache } from '@/services/omdb-import/importer';
import { comparableTitle, seedMismatch, toImportedTitle } from '@/services/omdb-import/normalize';
import { consumeQuota, getQuota } from '@/services/omdb-import/quota';
import { buildCollections, discoverLibrary, libraryGenres, topRatedLibrary } from '@/features/omdb-import/library';
import { DEFAULT_FILTERS } from '@/features/catalog/filters';
import { OMDB_SEED_MOVIES, OMDB_SEED_SERIES } from '@/config/omdb-seed';
import { omdbDetailsSchema, type OmdbDetails } from '@/services/omdb/schemas';
import type { ImportedTitle } from '@/features/omdb-import/types';

/** Respostas de teste (mock) — não são dados reais exibidos no site. */
function details(over: Partial<OmdbDetails> = {}): OmdbDetails {
  return omdbDetailsSchema.parse({
    Response: 'True',
    Title: 'Test Movie',
    Year: '2014',
    Rated: 'PG-13',
    Released: '07 Nov 2014',
    Runtime: '169 min',
    Genre: 'Adventure, Drama, Sci-Fi',
    Director: 'Director A',
    Actors: 'Actor A, Actor B',
    Plot: 'Plot text.',
    Poster: 'https://m.media-amazon.com/images/M/abc._V1_SX300.jpg',
    imdbRating: '8.7',
    imdbVotes: '2,000,000',
    imdbID: 'tt0816692',
    Type: 'movie',
    ...over,
  });
}

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
}

let dir: string;
let store: LocalImportStore;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'ff-omdb-'));
  store = new LocalImportStore(path.join(dir, 'db.json'));
  clearDetailsCache();
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});

function importer(fetchImpl: (url: string) => Promise<Response>) {
  return new OmdbImporter({ store, omdbOpts: { apiKey: 'test-key', fetchImpl: fetchImpl as unknown as typeof fetch, retries: 0 } });
}

describe('normalização', () => {
  it('converte detalhes da OMDb sem inventar campos ("N/A" → null)', () => {
    const t = toImportedTitle(details({ Plot: 'N/A', Poster: 'N/A', imdbRating: 'N/A', Rated: 'N/A' }))!;
    expect(t).toMatchObject({ imdbId: 'tt0816692', mediaType: 'movie', year: 2014, runtimeMinutes: 169, plot: null, posterUrl: null, imdbRating: null, rated: null });
    expect(t.genres).toEqual(['Adventure', 'Drama', 'Sci-Fi']);
    expect(t.actors).toEqual(['Actor A', 'Actor B']);
  });

  it('recusa tipos que não são filme/série', () => {
    expect(toImportedTitle(details({ Type: 'episode' }))).toBeNull();
    expect(toImportedTitle(details({ Type: 'game' }))).toBeNull();
  });

  it('valida por ID: tipo, título (similaridade ≥ 0,8) e ano ±3', () => {
    const e = { imdbId: 'tt0816692', title: 'Interstellar', year: 2014, type: 'movie' as const };
    expect(seedMismatch(details({ Title: 'Interstellar' }), e)).toBeNull();
    // OMDb às vezes informa o ano de lançamento nos EUA (ex.: filmes estrangeiros)
    expect(seedMismatch(details({ Title: 'Interstellar', Year: '2017' }), e)).toBeNull();
    expect(seedMismatch(details({ Title: 'Interstellar', Year: '2018' }), e)).toMatch(/ano/);
    expect(seedMismatch(details({ Title: 'Other' }), e)).toMatch(/título/);
    expect(seedMismatch(details({ Title: 'Interstellar', Type: 'series' }), e)).toMatch(/tipo/);
    // Continuação não casa com o original
    expect(seedMismatch(details({ Title: 'Toy Story 3', Year: '1995' }), { ...e, title: 'Toy Story', year: 1995 })).toMatch(/título/);
    expect(seedMismatch(details({ Title: 'Elite Squad 2: The Enemy Within', Year: '2010' }), { ...e, title: 'Elite Squad: The Enemy Within', year: 2010 })).toBeNull();
    expect(comparableTitle('The Matrix')).toBe(comparableTitle('Matrix'));
    expect(comparableTitle('Léon: The Professional')).toBe('leon the professional');
  });

  it('fallback por pesquisa é rígido: título idêntico, ano ±1 e ≥ 1.000 votos (casos reais da OMDb)', () => {
    const e = { imdbId: 'tt0114369', title: 'Seven', year: 1995, type: 'movie' as const };
    // Entradas avulsas que a OMDb devolveu para t=Se7en / t=Seven Samurai — devem ser recusadas
    expect(seedMismatch(details({ Title: 'Se7en (1995)/A Single Man (2009) - 50 Movie Buff Specialists (Ep 51)', Year: '1995', imdbVotes: 'N/A' }), e, 'search')).not.toBeNull();
    expect(seedMismatch(details({ Title: 'Seven Samurai (1954)', Year: '1954', imdbVotes: 'N/A' }), { ...e, title: 'Seven Samurai', year: 1954 }, 'search')).not.toBeNull();
    expect(seedMismatch(details({ Title: 'Seven', Year: '1995', imdbVotes: 'N/A' }), e, 'search')).toMatch(/votos/);
    expect(seedMismatch(details({ Title: 'Seven', Year: '1995', imdbVotes: '2,066,262' }), e, 'search')).toBeNull();
    expect(seedMismatch(details({ Title: 'Seven', Year: '1997', imdbVotes: '2,066,262' }), e, 'search')).toMatch(/ano/);
  });

  it('lista inicial tem 100 filmes e 50 séries, IDs válidos e sem duplicados', () => {
    expect(OMDB_SEED_MOVIES).toHaveLength(100);
    expect(OMDB_SEED_SERIES).toHaveLength(50);
    const ids = [...OMDB_SEED_MOVIES, ...OMDB_SEED_SERIES].map((s) => s.imdbId);
    expect(new Set(ids).size).toBe(150);
    for (const id of ids) expect(id).toMatch(/^tt\d{7,10}$/);
    expect(OMDB_SEED_MOVIES.every((s) => s.type === 'movie')).toBe(true);
    expect(OMDB_SEED_SERIES.every((s) => s.type === 'series')).toBe(true);
  });
});

describe('armazenamento local', () => {
  it('upsert pelo ID IMDb não duplica e preserva publicação/data de importação', async () => {
    const a = toImportedTitle(details())!;
    expect(await store.upsertTitle(a)).toBe('inserted');
    await store.setPublished(a.imdbId, false);
    const b = { ...toImportedTitle(details({ imdbRating: '8.8' }))!, importedAt: '2099-01-01T00:00:00.000Z' };
    expect(await store.upsertTitle(b)).toBe('updated');
    const all = await store.listTitles({ includeUnpublished: true });
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ isPublished: false, importedAt: a.importedAt, imdbRating: 8.8 });
    expect(await store.listTitles()).toHaveLength(0); // oculto não aparece no site
  });

  it('escritas concorrentes são serializadas', async () => {
    await Promise.all(Array.from({ length: 20 }, () => store.incrementUsage('omdb', '2026-11-25', 1)));
    expect(await store.getUsage('omdb', '2026-11-25')).toBe(20);
  });
});

describe('cota diária', () => {
  it('recusa quando o orçamento (limite − reserva) acaba, sem incrementar', async () => {
    vi.stubEnv('OMDB_DAILY_LIMIT', '10');
    vi.stubEnv('OMDB_IMPORT_RESERVE', '3');
    const now = new Date('2026-11-25T12:00:00Z');
    for (let i = 0; i < 7; i++) expect((await consumeQuota(store, 1, now)).ok).toBe(true);
    expect((await consumeQuota(store, 1, now)).ok).toBe(false);
    expect(await getQuota(store, now)).toMatchObject({ used: 7, limit: 10, reserve: 3, remainingForImport: 0 });
    // Novo dia (UTC) → contador zerado
    expect((await consumeQuota(store, 1, new Date('2026-11-26T00:00:01Z'))).ok).toBe(true);
  });
});

describe('importador', () => {
  it('importa, registra histórico e conta 1 requisição; a chave não vai para o histórico', async () => {
    const f = vi.fn(async (url: string) => (url ? json(details()) : json(null)));
    const o = await importer(f).importById('tt0816692');
    expect(o.status).toBe('imported');
    expect(f).toHaveBeenCalledTimes(1);
    expect(String(f.mock.calls[0]![0])).toContain('i=tt0816692');
    const h = await store.listHistory(10);
    expect(h[0]).toMatchObject({ action: 'imported', imdbId: 'tt0816692' });
    expect(JSON.stringify(h)).not.toContain('test-key');
    expect((await getQuota(store)).used).toBe(1);
  });

  it('duplicado é ignorado ANTES de chamar a API (sem gastar cota)', async () => {
    await store.upsertTitle(toImportedTitle(details())!);
    const f = vi.fn(async () => json(details()));
    const o = await importer(f).importById('tt0816692');
    expect(o.status).toBe('duplicate');
    expect(f).not.toHaveBeenCalled();
    expect((await getQuota(store)).used).toBe(0);
  });

  it('ID inexistente → recusado; ID malformado → recusado sem rede', async () => {
    const f = vi.fn(async () => json({ Response: 'False', Error: 'Incorrect IMDb ID.' }));
    expect((await importer(f).importById('tt9999999')).status).toBe('rejected');
    expect((await importer(f).importById('abc')).status).toBe('rejected');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('sem cota → não chama a API', async () => {
    vi.stubEnv('OMDB_DAILY_LIMIT', '2');
    vi.stubEnv('OMDB_IMPORT_RESERVE', '1');
    const f = vi.fn(async () => json(details()));
    await importer(f).importById('tt0816692');
    const o = await importer(f).importById('tt0133093');
    expect(o.status).toBe('quota');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('limite recusado pela própria OMDb → status quota', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ Response: 'False', Error: 'Request limit reached!' }), { status: 401 }));
    expect((await importer(f).importById('tt0816692')).status).toBe('quota');
  });

  it('lista inicial: ID que não confere cai na pesquisa por título+ano e só importa se validar', async () => {
    const f = vi.fn(async (url: string) => {
      const u = new URL(url);
      if (u.searchParams.get('i')) return json(details({ Title: 'Wrong Title', imdbID: 'tt0000001'.replace('0000001', '1234567') }));
      return json(details({ Title: 'Interstellar', imdbID: 'tt0816692' }));
    });
    const o = await importer(f).importById('tt1234567', { expected: { imdbId: 'tt1234567', title: 'Interstellar', year: 2014, type: 'movie' } });
    expect(o.status).toBe('imported');
    expect(o.imdbId).toBe('tt0816692');
    expect(o.message).toMatch(/corrigido/);
    const second = new URL(String(f.mock.calls[1]![0]));
    expect(second.searchParams.get('t')).toBe('Interstellar');
    expect(second.searchParams.get('y')).toBe('2014');
    expect(second.searchParams.get('type')).toBe('movie');
  });

  it('lista inicial: sem correspondência válida → recusado, nada gravado', async () => {
    const f = vi.fn(async () => json(details({ Title: 'Something Else', Year: '1990' })));
    // ID e pesquisa retornam algo que não confere → nada gravado
    const o = await importer(f).importById('tt7654321', { expected: { imdbId: 'tt7654321', title: 'Interstellar', year: 2014, type: 'movie' } });
    expect(o.status).toBe('rejected');
    expect(await store.listTitles({ includeUnpublished: true })).toHaveLength(0);
  });

  it('pesquisa marca títulos já importados e ignora episódios', async () => {
    await store.upsertTitle(toImportedTitle(details())!);
    const f = vi.fn(async () =>
      json({
        Response: 'True',
        totalResults: '3',
        Search: [
          { Title: 'Interstellar', Year: '2014', imdbID: 'tt0816692', Type: 'movie', Poster: 'N/A' },
          { Title: 'Other', Year: '2015', imdbID: 'tt1111111', Type: 'series', Poster: 'N/A' },
          { Title: 'Ep', Year: '2016', imdbID: 'tt2222222', Type: 'episode', Poster: 'N/A' },
        ],
      }),
    );
    const r = await importer(f).search('inter', 'all', null, 1);
    expect(r.ok && r.hits.map((h) => [h.imdbId, h.alreadyImported, h.mediaType])).toEqual([
      ['tt0816692', true, 'movie'],
      ['tt1111111', false, 'tv'],
    ]);
  });
});

describe('organização da biblioteca', () => {
  const mk = (id: string, over: Partial<OmdbDetails>, importedAt: string): ImportedTitle => ({ ...toImportedTitle(details({ imdbID: id, ...over }))!, importedAt });
  const lib: ImportedTitle[] = [
    mk('tt0000101', { Title: 'A', Genre: 'Drama', imdbRating: '9.0', Year: '1994' }, '2026-01-01'),
    mk('tt0000102', { Title: 'B', Genre: 'Drama, Crime', imdbRating: '8.0', Year: '2008', Runtime: '90 min' }, '2026-01-03'),
    mk('tt0000103', { Title: 'C', Genre: 'Comedy', imdbRating: '7.0', Year: '2015' }, '2026-01-02'),
    mk('tt0000104', { Title: 'D', Genre: 'Drama', imdbRating: '6.0', Year: '2020', imdbVotes: '10' }, '2026-01-04'),
    mk('tt0000105', { Title: 'S', Genre: 'Drama', imdbRating: '9.5', Year: '2010', Type: 'series' }, '2026-01-05'),
  ];

  it('discover: tipo, gênero, ano, nota, duração e ordenações', () => {
    const f = { ...DEFAULT_FILTERS };
    expect(discoverLibrary(lib, 'movie', { ...f, sort: 'rating' })!.results.map((t) => t.title)).toEqual(['A', 'B', 'C', 'D']);
    expect(discoverLibrary(lib, 'movie', f)!.results.map((t) => t.title)).toEqual(['D', 'B', 'C', 'A']); // importação mais recente
    expect(discoverLibrary(lib, 'movie', { ...f, genres: [18, 80] })!.results.map((t) => t.title)).toEqual(['B']);
    expect(discoverLibrary(lib, 'movie', { ...f, yearFrom: 2000, yearTo: 2016 })!.totalResults).toBe(2);
    expect(discoverLibrary(lib, 'movie', { ...f, minRating: 8 })!.totalResults).toBe(2);
    expect(discoverLibrary(lib, 'movie', { ...f, runtimeMax: 100 })!.results.map((t) => t.title)).toEqual(['B']);
    expect(discoverLibrary(lib, 'tv', f)!.totalResults).toBe(1);
  });

  it('filtros sem dados na OMDb (plataforma, modalidade, país…) → não suportado', () => {
    expect(discoverLibrary(lib, 'movie', { ...DEFAULT_FILTERS, providers: [8] })).toBeNull();
    expect(discoverLibrary(lib, 'movie', { ...DEFAULT_FILTERS, monetization: ['free'] })).toBeNull();
  });

  it('mais bem avaliados exige mínimo de votos; gêneros traduzidos', () => {
    expect(topRatedLibrary(lib, 'movie', 1).results.map((t) => t.title)).toEqual(['A', 'B', 'C']);
    expect(libraryGenres(lib, 'movie', 'pt-BR').map((g) => g.name)).toEqual(['Comédia', 'Crime', 'Drama']);
  });

  it('coleções da homepage: recentes, top filmes e gêneros com títulos suficientes', () => {
    const c = buildCollections(lib, 'pt-BR', { minPerGenre: 3 });
    expect(c.map((x) => x.key)).toEqual(['recent', 'genre-18']);
    expect(c[0]!.items[0]!.title).toBe('S');
    expect(buildCollections([], 'pt-BR')).toEqual([]);
  });
});
