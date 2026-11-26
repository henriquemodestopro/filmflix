import { describe, expect, it, vi } from 'vitest';
import { REGIONS } from '@/config/regions';
import { buildOmdbUrl, mapOmdbError, omdbFetch } from '@/services/omdb/client';
import { imdbToNumeric, numericToImdb, parseReleased, parseRuntime, parseYear, posterUrl } from '@/services/omdb/mappers';
import { omdbDetailsSchema } from '@/services/omdb/schemas';
import { OmdbCatalogService } from '@/services/catalog/omdb-catalog';
import { tmdbImage } from '@/lib/images';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const BR = { region: REGIONS.br, language: 'pt-BR' };
const US = { region: REGIONS.us, language: 'en-US' };
const POSTER = 'https://m.media-amazon.com/images/M/MV5BYzdjMDAxZGItMjI2My00ODA1LTlkNzItOWFjMDU5ZDJlYWY3XkEyXkFqcGc@._V1_SX300.jpg';

// Respostas no formato documentado em https://www.omdbapi.com/ (valores de exemplo para o mock)
const movie = {
  Response: 'True', Title: 'Interstellar', Year: '2014', Rated: 'PG-13', Released: '07 Nov 2014', Runtime: '169 min',
  Genre: 'Adventure, Drama, Sci-Fi', Director: 'Christopher Nolan', Writer: 'Jonathan Nolan, Christopher Nolan',
  Actors: 'Matthew McConaughey, Anne Hathaway, Jessica Chastain', Plot: 'A team of explorers travel through a wormhole.',
  Language: 'English', Country: 'United States, United Kingdom', Awards: 'N/A', Poster: POSTER,
  Ratings: [{ Source: 'Internet Movie Database', Value: '8.7/10' }, { Source: 'Rotten Tomatoes', Value: '73%' }, { Source: 'Metacritic', Value: '74/100' }],
  Metascore: '74', imdbRating: '8.7', imdbVotes: '2,345,678', imdbID: 'tt0816692', Type: 'movie',
};
const series = { ...movie, Title: 'Breaking Bad', Year: '2008–2013', Rated: 'TV-MA', Type: 'series', imdbID: 'tt0903747', totalSeasons: '5', Director: 'N/A', Ratings: [] };

function service(f: ReturnType<typeof vi.fn>) {
  return new OmdbCatalogService({ apiKey: 'k', fetchImpl: f as unknown as typeof fetch, retries: 0 }, async () => []);
}

describe('OMDb — utilitários', () => {
  it('converte IDs IMDb ↔ numéricos (ida e volta)', () => {
    expect(imdbToNumeric('tt0816692')).toBe(816692);
    expect(numericToImdb(816692)).toBe('tt0816692');
    expect(numericToImdb(10872600)).toBe('tt10872600');
    expect(imdbToNumeric('nm0000123')).toBeNull();
  });
  it('interpreta ano, data e duração; N/A vira null', () => {
    expect(parseYear('2008–2013')).toBe(2008);
    expect(parseYear('N/A')).toBeNull();
    expect(parseReleased('07 Nov 2014')).toBe('2014-11-07');
    expect(parseReleased('2008-01-20')).toBe('2008-01-20');
    expect(parseReleased('N/A')).toBeNull();
    expect(parseRuntime('169 min')).toBe(169);
  });
  it('aceita só pôsteres https do CDN da OMDb e ajusta a largura', () => {
    expect(posterUrl(POSTER)).toBe(POSTER);
    expect(posterUrl('N/A')).toBeNull();
    expect(posterUrl('http://evil.example/x.jpg')).toBeNull();
    expect(tmdbImage(POSTER, 'w500')).toMatch(/_SX500\.jpg$/);
    expect(tmdbImage('https://m.media-amazon.com/images/../x.png', 'w500')).toBeNull();
  });
  it('mapeia erros da OMDb', () => {
    expect(mapOmdbError('Movie not found!')).toBe('not_found');
    expect(mapOmdbError('Too many results.')).toBe('empty');
    expect(mapOmdbError('Request limit reached!')).toBe('rate_limited');
    expect(mapOmdbError('Invalid API key!')).toBe('unavailable');
  });
  it('monta URL com a chave e omite vazios', () => {
    expect(buildOmdbUrl({ s: 'matrix', page: 2, type: undefined }, 'k')).toBe('https://www.omdbapi.com/?apikey=k&s=matrix&page=2');
  });
});

describe('OMDb — cliente', () => {
  it('sem chave → not_configured, sem chamar a rede', async () => {
    const f = vi.fn();
    const r = await omdbFetch({ i: 'tt1' }, omdbDetailsSchema, { apiKey: '', fetchImpl: f as unknown as typeof fetch });
    expect(r).toEqual({ ok: false, error: 'not_configured' });
    expect(f).not.toHaveBeenCalled();
  });
  it('chave inválida (401) → unavailable; limite → rate_limited', async () => {
    const f = vi.fn().mockResolvedValueOnce(json(401, { Response: 'False', Error: 'Invalid API key!' }))
      .mockResolvedValueOnce(json(401, { Response: 'False', Error: 'Request limit reached!' }));
    const opts = { apiKey: 'k', fetchImpl: f as unknown as typeof fetch, retries: 0 };
    expect(await omdbFetch({ i: 'tt1' }, omdbDetailsSchema, opts)).toEqual({ ok: false, error: 'unavailable' });
    expect(await omdbFetch({ i: 'tt1' }, omdbDetailsSchema, opts)).toEqual({ ok: false, error: 'rate_limited' });
  });
  it('retry em 5xx e depois sucesso', async () => {
    const f = vi.fn().mockResolvedValueOnce(json(503, {})).mockResolvedValueOnce(json(200, movie));
    const r = await omdbFetch({ i: 'tt0816692' }, omdbDetailsSchema, { apiKey: 'k', fetchImpl: f as unknown as typeof fetch, retries: 1 });
    expect(r.ok).toBe(true);
    expect(f).toHaveBeenCalledTimes(2);
  });
});

describe('OMDb — catálogo', () => {
  it('busca: normaliza acentos, ignora episódios/jogos, remove duplicados e pagina de 10 em 10', async () => {
    const f = vi.fn().mockResolvedValue(json(200, {
      Response: 'True', totalResults: '25',
      Search: [
        { Title: 'Ação', Year: '2001', imdbID: 'tt0000001', Type: 'movie', Poster: 'N/A' },
        { Title: 'Ação', Year: '2001', imdbID: 'tt0000001', Type: 'movie', Poster: 'N/A' },
        { Title: 'Série', Year: '2019–', imdbID: 'tt0000002', Type: 'series', Poster: POSTER },
        { Title: 'Ep', Year: '2019', imdbID: 'tt0000003', Type: 'episode', Poster: 'N/A' },
        { Title: 'Jogo', Year: '2019', imdbID: 'tt0000004', Type: 'game', Poster: 'N/A' },
      ],
    }));
    const r = await service(f).search('  AÇÃO ', BR, 2);
    expect(String(f.mock.calls[0]![0])).toContain('s=acao');
    expect(String(f.mock.calls[0]![0])).toContain('page=2');
    expect(r.ok && r.data.results.map((x) => [x.id, x.mediaType])).toEqual([[1, 'movie'], [2, 'tv']]);
    expect(r.ok && r.data.totalPages).toBe(3);
    expect(r.ok && r.data.results[0]!.rating).toBeNull(); // a busca não traz nota: nada inventado
  });
  it('busca sem resultado ou "Too many results" → lista vazia (não é erro)', async () => {
    const f = vi.fn().mockResolvedValueOnce(json(200, { Response: 'False', Error: 'Movie not found!' }))
      .mockResolvedValueOnce(json(200, { Response: 'False', Error: 'Too many results.' }));
    const s = service(f);
    expect(await s.search('zzzzqq', BR)).toMatchObject({ ok: true, data: { totalResults: 0, results: [] } });
    expect(await s.search('ab', BR)).toMatchObject({ ok: true, data: { totalResults: 0 } });
  });
  it('detalhes de filme: nota IMDb, notas extras, elenco, direção, gêneros traduzidos', async () => {
    const f = vi.fn().mockResolvedValue(json(200, movie));
    const r = await service(f).details('movie', 816692, BR);
    expect(String(f.mock.calls[0]![0])).toContain('i=tt0816692');
    if (!r.ok) throw new Error('esperava sucesso');
    const d = r.data;
    expect(d).toMatchObject({ id: 816692, title: 'Interstellar', year: 2014, runtime: 169, rating: 8.7, ratingSource: 'IMDb', voteCount: 2345678, releaseDate: '2014-11-07' });
    expect(d.directors).toEqual(['Christopher Nolan']);
    expect(d.cast.map((c) => c.name)).toEqual(['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain']);
    expect(d.genres.map((g) => g.name)).toEqual(['Aventura', 'Drama', 'Ficção científica']);
    expect(d.externalRatings).toEqual([{ source: 'Rotten Tomatoes', value: '73%' }, { source: 'Metacritic', value: '74/100' }]);
    expect(d.certification).toBeNull(); // classificação dos EUA não é exibida no Brasil
    expect(d.trailer).toBeNull();
    expect(d.backdropPath).toBeNull();
  });
  it('classificação americana aparece na região US', async () => {
    const f = vi.fn().mockResolvedValue(json(200, movie));
    const r = await service(f).details('movie', 816692, US);
    expect(r.ok && r.data.certification).toBe('PG-13');
  });
  it('tipo errado na rota → not_found (404 real); série tem temporadas', async () => {
    const f = vi.fn().mockImplementation(async () => json(200, series)); // um Response novo por chamada
    const s = service(f);
    expect(await s.details('movie', 903747, BR)).toEqual({ ok: false, error: 'not_found' });
    const tv = await s.details('tv', 903747, BR);
    expect(tv.ok && tv.data.numberOfSeasons).toBe(5);
    expect(tv.ok && tv.data.seasons.map((x) => x.name)).toEqual(['Temporada 1', 'Temporada 2', 'Temporada 3', 'Temporada 4', 'Temporada 5']);
    expect(tv.ok && tv.data.firstAirDate).toBe('2014-11-07');
  });
  it('temporada: episódios com data e nota IMDb', async () => {
    const f = vi.fn().mockResolvedValue(json(200, {
      Response: 'True', Title: 'Breaking Bad', Season: '1', totalSeasons: '5',
      Episodes: [{ Title: 'Pilot', Released: '2008-01-20', Episode: '1', imdbRating: '9.0', imdbID: 'tt0959621' }, { Title: 'N/A', Released: 'N/A', Episode: '2', imdbRating: 'N/A', imdbID: 'tt0959622' }],
    }));
    const r = await service(f).season(903747, 1, BR);
    expect(String(f.mock.calls[0]![0])).toContain('Season=1');
    expect(r.ok && r.data.episodes).toEqual([
      { episodeNumber: 1, name: 'Pilot', overview: '', airDate: '2008-01-20', runtime: null, stillPath: null, rating: 9 },
      { episodeNumber: 2, name: '', overview: '', airDate: null, runtime: null, stillPath: null, rating: null },
    ]);
  });
  it('listas, gêneros e provedores não são oferecidos pela OMDb → not_configured (nada inventado)', async () => {
    const f = vi.fn();
    const s = service(f);
    for (const r of [await s.popular('movie', BR), await s.trending('all', 'week', BR), await s.providers('movie', BR), await s.genres('movie', BR)]) {
      expect(r).toEqual({ ok: false, error: 'not_configured' });
    }
    expect(f).not.toHaveBeenCalled();
  });
});
