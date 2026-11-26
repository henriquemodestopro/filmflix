import type { CastMember, ExternalRating, Genre, MediaType, SeasonDetails, TitleDetails, TitleSummary } from '@/types/catalog';
import type { OmdbDetails, OmdbSearchItem, OmdbSeason } from './schemas';

/**
 * IDs: a OMDb usa IDs do IMDb ("tt0816692"). As rotas do site usam ID numérico,
 * então usamos a parte numérica (816692) e reconstruímos com 7 dígitos no mínimo.
 */
export function imdbToNumeric(imdbId: string): number | null {
  const m = /^tt(\d{1,10})$/.exec(imdbId);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function numericToImdb(id: number): string {
  return `tt${String(id).padStart(7, '0')}`;
}

/** "N/A" e vazio → null */
export function na(v: string | undefined | null): string | null {
  const t = v?.trim();
  return t && t !== 'N/A' ? t : null;
}

export function omdbType(type: string): MediaType | null {
  if (type === 'movie') return 'movie';
  if (type === 'series') return 'tv';
  return null; // episode, game
}

export function list(v: string | undefined): string[] {
  const s = na(v);
  return s ? s.split(',').map((x) => x.trim()).filter(Boolean) : [];
}

/** "2008–2013", "2019–", "2014" → 2008 / 2019 / 2014 */
export function parseYear(v: string | undefined): number | null {
  const m = /^(\d{4})/.exec(na(v) ?? '');
  return m ? Number(m[1]) : null;
}

const MONTHS: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };

/** "07 Nov 2014" ou "2014-11-07" → "2014-11-07" */
export function parseReleased(v: string | undefined): string | null {
  const s = na(v);
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = /^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/.exec(s);
  if (!m || !MONTHS[m[2]!]) return null;
  return `${m[3]}-${MONTHS[m[2]!]}-${m[1]!.padStart(2, '0')}`;
}

/** "148 min" → 148 */
export function parseRuntime(v: string | undefined): number | null {
  const m = /^(\d+)\s*min/.exec(na(v) ?? '');
  return m ? Number(m[1]) : null;
}

export function parseRating(v: string | undefined): number | null {
  const n = Number(na(v));
  return na(v) && Number.isFinite(n) && n > 0 ? n : null;
}

export function parseVotes(v: string | undefined): number | null {
  const s = na(v)?.replace(/,/g, '');
  const n = Number(s);
  return s && Number.isFinite(n) ? n : null;
}

/** Pôster: somente URL https da Amazon (CDN usada pela OMDb). */
export function posterUrl(v: string | undefined): string | null {
  const s = na(v);
  return s && /^https:\/\/m\.media-amazon\.com\/images\/[\w@.,%+/-]+\.jpg$/.test(s) ? s : null;
}

/**
 * Gêneros OMDb (texto em inglês) → IDs de gênero do TMDB, para manter IDs estáveis
 * entre fontes, com nomes traduzidos. Gêneros sem equivalente TMDB usam IDs 9xxx.
 */
const GENRES: Record<string, { id: number; pt: string; en: string }> = {
  Action: { id: 28, pt: 'Ação', en: 'Action' },
  Adventure: { id: 12, pt: 'Aventura', en: 'Adventure' },
  Animation: { id: 16, pt: 'Animação', en: 'Animation' },
  Comedy: { id: 35, pt: 'Comédia', en: 'Comedy' },
  Crime: { id: 80, pt: 'Crime', en: 'Crime' },
  Documentary: { id: 99, pt: 'Documentário', en: 'Documentary' },
  Drama: { id: 18, pt: 'Drama', en: 'Drama' },
  Family: { id: 10751, pt: 'Família', en: 'Family' },
  Fantasy: { id: 14, pt: 'Fantasia', en: 'Fantasy' },
  History: { id: 36, pt: 'História', en: 'History' },
  Horror: { id: 27, pt: 'Terror', en: 'Horror' },
  Music: { id: 10402, pt: 'Música', en: 'Music' },
  Mystery: { id: 9648, pt: 'Mistério', en: 'Mystery' },
  Romance: { id: 10749, pt: 'Romance', en: 'Romance' },
  'Sci-Fi': { id: 878, pt: 'Ficção científica', en: 'Science Fiction' },
  Thriller: { id: 53, pt: 'Suspense', en: 'Thriller' },
  War: { id: 10752, pt: 'Guerra', en: 'War' },
  Western: { id: 37, pt: 'Faroeste', en: 'Western' },
  Biography: { id: 9001, pt: 'Biografia', en: 'Biography' },
  Musical: { id: 9002, pt: 'Musical', en: 'Musical' },
  Sport: { id: 9003, pt: 'Esporte', en: 'Sport' },
  'Film-Noir': { id: 9004, pt: 'Noir', en: 'Film-Noir' },
  Short: { id: 9005, pt: 'Curta-metragem', en: 'Short' },
  News: { id: 9006, pt: 'Notícias', en: 'News' },
  'Reality-TV': { id: 9007, pt: 'Reality show', en: 'Reality-TV' },
  'Talk-Show': { id: 9008, pt: 'Talk show', en: 'Talk-Show' },
  'Game-Show': { id: 9009, pt: 'Game show', en: 'Game-Show' },
};

export function mapGenres(v: string | undefined, language: string): Genre[] {
  const pt = language.startsWith('pt');
  return list(v)
    .map((name) => {
      const g = GENRES[name];
      return g ? { id: g.id, name: pt ? g.pt : g.en } : null;
    })
    .filter((g): g is Genre => g !== null);
}

/** Classificação da OMDb é a norte-americana (MPA/TV): só exibida na região US. */
function certification(rated: string | undefined, apiRegion: string): string | null {
  const r = na(rated);
  if (!r || apiRegion !== 'US' || /^(not rated|unrated|approved|passed)$/i.test(r)) return null;
  return r;
}

function externalRatings(d: OmdbDetails): ExternalRating[] {
  return (d.Ratings ?? [])
    .filter((r) => r.Source === 'Rotten Tomatoes' || r.Source === 'Metacritic')
    .map((r) => ({ source: r.Source, value: r.Value }))
    .filter((r) => na(r.value) !== null);
}

export function mapSearchItem(item: OmdbSearchItem): TitleSummary | null {
  const type = omdbType(item.Type);
  const id = imdbToNumeric(item.imdbID);
  if (!type || !id || !na(item.Title)) return null;
  const year = parseYear(item.Year);
  return {
    id,
    mediaType: type,
    title: item.Title,
    originalTitle: item.Title,
    year,
    releaseDate: null,
    overview: '',
    posterPath: posterUrl(item.Poster),
    backdropPath: null,
    rating: null, // a busca da OMDb não traz nota
    voteCount: null,
    ratingSource: 'IMDb',
    genreIds: [],
    popularity: null,
  };
}

export function mapDetails(d: OmdbDetails, apiRegion: string, language: string): TitleDetails | null {
  const type = omdbType(d.Type);
  const id = imdbToNumeric(d.imdbID);
  if (!type || !id) return null;
  const released = parseReleased(d.Released);
  const genres = mapGenres(d.Genre, language);
  const cast: CastMember[] = list(d.Actors).map((name, i) => ({ id: i + 1, name, character: null, profilePath: null }));
  const totalSeasons = type === 'tv' ? Number(na(d.totalSeasons)) : NaN;
  const seasons = Number.isInteger(totalSeasons) && totalSeasons > 0 && totalSeasons <= 100 ? totalSeasons : null;
  const pt = language.startsWith('pt');
  return {
    id,
    mediaType: type,
    title: d.Title,
    originalTitle: d.Title,
    year: parseYear(d.Year),
    releaseDate: released,
    overview: na(d.Plot) ?? '',
    posterPath: posterUrl(d.Poster),
    backdropPath: null,
    rating: parseRating(d.imdbRating),
    voteCount: parseVotes(d.imdbVotes),
    ratingSource: 'IMDb',
    genreIds: genres.map((g) => g.id),
    popularity: null,
    tagline: null,
    runtime: parseRuntime(d.Runtime),
    genres,
    status: null,
    certification: certification(d.Rated, apiRegion),
    directors: list(d.Director),
    creators: [],
    cast,
    countries: list(d.Country).map((name) => ({ code: name, name })),
    originalLanguage: null,
    trailer: null,
    recommendations: [],
    similar: [],
    externalRatings: externalRatings(d),
    numberOfSeasons: seasons,
    numberOfEpisodes: null,
    firstAirDate: type === 'tv' ? released : null,
    lastAirDate: null,
    lastEpisode: null,
    nextEpisode: null,
    seasons: Array.from({ length: seasons ?? 0 }, (_, i) => ({
      seasonNumber: i + 1,
      name: pt ? `Temporada ${i + 1}` : `Season ${i + 1}`,
      episodeCount: null,
      airDate: null,
      posterPath: null,
      overview: '',
    })),
    fetchedAt: new Date().toISOString(),
  };
}

export function mapSeason(s: OmdbSeason, seasonNumber: number, language: string): SeasonDetails {
  const pt = language.startsWith('pt');
  return {
    seasonNumber,
    name: pt ? `Temporada ${seasonNumber}` : `Season ${seasonNumber}`,
    overview: '',
    airDate: parseReleased(s.Episodes[0]?.Released),
    posterPath: null,
    episodes: s.Episodes.map((e) => ({
      episodeNumber: Number(e.Episode),
      name: na(e.Title) ?? '',
      overview: '',
      airDate: parseReleased(e.Released),
      runtime: null,
      stillPath: null,
      rating: parseRating(e.imdbRating),
    })).filter((e) => Number.isInteger(e.episodeNumber) && e.episodeNumber > 0),
  };
}
