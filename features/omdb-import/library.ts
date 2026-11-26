import type { DiscoverFilters, Genre, MediaType, Paged, TitleDetails, TitleSummary } from '@/types/catalog';
import { mapDetails, mapGenres } from '@/services/omdb/mappers';
import { normalizeText } from '@/utils/text';
import type { ImportedTitle } from './types';

/**
 * Organização automática dos títulos importados (somente dados da OMDb):
 * tipo, gênero, nota IMDb e data de importação. Nada de popularidade/tendência,
 * que a OMDb não fornece.
 */

export const LIBRARY_PAGE_SIZE = 24;
/** Mínimo de votos IMDb para entrar em "mais bem avaliados" (evita notas com poucos votos). */
export const MIN_VOTES_FOR_TOP = 1000;

export function toDetails(t: ImportedTitle, apiRegion: string, language: string): TitleDetails | null {
  return mapDetails(t.raw, apiRegion, language);
}

export function toSummaries(list: ImportedTitle[], apiRegion: string, language: string): TitleSummary[] {
  return list.map((t) => toDetails(t, apiRegion, language)).filter((x): x is TitleDetails => x !== null);
}

const byRating = (a: ImportedTitle, b: ImportedTitle) =>
  (b.imdbRating ?? -1) - (a.imdbRating ?? -1) || (b.imdbVotes ?? 0) - (a.imdbVotes ?? 0) || a.title.localeCompare(b.title);

export function genreIdsOf(t: ImportedTitle): number[] {
  return mapGenres(t.raw.Genre, 'en').map((g) => g.id);
}

export interface LibraryCollection {
  key: string;
  kind: 'recent' | 'top-movies' | 'top-series' | 'genre';
  genre?: Genre;
  items: ImportedTitle[];
}

/** Coleções para a homepage: recentes, mais bem avaliados (IMDb) por tipo e gêneros com títulos suficientes. */
export function buildCollections(lib: ImportedTitle[], language: string, opts: { perRow?: number; maxGenres?: number; minPerGenre?: number } = {}): LibraryCollection[] {
  const perRow = opts.perRow ?? 20;
  const out: LibraryCollection[] = [];
  if (lib.length === 0) return out;
  out.push({ key: 'recent', kind: 'recent', items: [...lib].sort((a, b) => b.importedAt.localeCompare(a.importedAt)).slice(0, perRow) });
  const top = (type: 'movie' | 'tv') => lib.filter((t) => t.mediaType === type && t.imdbRating !== null && (t.imdbVotes ?? 0) >= MIN_VOTES_FOR_TOP).sort(byRating).slice(0, perRow);
  const movies = top('movie');
  const series = top('tv');
  if (movies.length >= 4) out.push({ key: 'top-movies', kind: 'top-movies', items: movies });
  if (series.length >= 4) out.push({ key: 'top-series', kind: 'top-series', items: series });

  const counts = new Map<number, { genre: Genre; items: ImportedTitle[] }>();
  for (const t of lib) {
    for (const g of mapGenres(t.raw.Genre, language)) {
      const e = counts.get(g.id) ?? { genre: g, items: [] };
      e.items.push(t);
      counts.set(g.id, e);
    }
  }
  const genres = [...counts.values()]
    .filter((e) => e.items.length >= (opts.minPerGenre ?? 5))
    .sort((a, b) => b.items.length - a.items.length || a.genre.name.localeCompare(b.genre.name))
    .slice(0, opts.maxGenres ?? 8);
  for (const e of genres) out.push({ key: `genre-${e.genre.id}`, kind: 'genre', genre: e.genre, items: [...e.items].sort(byRating).slice(0, perRow) });
  return out;
}

/** Gêneros presentes na biblioteca para o tipo pedido. */
export function libraryGenres(lib: ImportedTitle[], type: MediaType, language: string): Genre[] {
  const map = new Map<number, Genre>();
  for (const t of lib) if (t.mediaType === type) for (const g of mapGenres(t.raw.Genre, language)) map.set(g.id, g);
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, language));
}

/**
 * Filtros suportados sobre a biblioteca: gênero, anos, nota mínima, duração e as
 * ordenações recentes/avaliação/antigos/alfabética. "Popularidade"/"tendências"
 * (sem dados na OMDb) usam a ordem de importação mais recente.
 * Filtros de plataforma, modalidade, país, idioma e classificação → null (não suportados).
 */
export function discoverLibrary(lib: ImportedTitle[], type: MediaType, f: DiscoverFilters): Paged<ImportedTitle> | null {
  if (f.providers.length || f.monetization.length || f.country || f.language || f.certification) return null;
  let list = lib.filter((t) => t.mediaType === type);
  if (f.genres.length) list = list.filter((t) => { const ids = genreIdsOf(t); return f.genres.every((g) => ids.includes(g)); });
  if (f.yearFrom) list = list.filter((t) => t.year !== null && t.year >= f.yearFrom!);
  if (f.yearTo) list = list.filter((t) => t.year !== null && t.year <= f.yearTo!);
  if (f.minRating) list = list.filter((t) => t.imdbRating !== null && t.imdbRating >= f.minRating!);
  if (f.runtimeMin) list = list.filter((t) => t.runtimeMinutes !== null && t.runtimeMinutes >= f.runtimeMin!);
  if (f.runtimeMax) list = list.filter((t) => t.runtimeMinutes !== null && t.runtimeMinutes <= f.runtimeMax!);
  const sorted = [...list];
  switch (f.sort) {
    case 'rating': sorted.sort(byRating); break;
    case 'recent': sorted.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title)); break;
    case 'oldest': sorted.sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.title.localeCompare(b.title)); break;
    case 'alpha': sorted.sort((a, b) => normalizeText(a.title).localeCompare(normalizeText(b.title))); break;
    default: sorted.sort((a, b) => b.importedAt.localeCompare(a.importedAt));
  }
  const totalPages = Math.max(1, Math.ceil(sorted.length / LIBRARY_PAGE_SIZE));
  const page = Math.min(Math.max(1, f.page), totalPages);
  return { page, totalPages, totalResults: sorted.length, results: sorted.slice((page - 1) * LIBRARY_PAGE_SIZE, page * LIBRARY_PAGE_SIZE) };
}

/** "Mais bem avaliados" da biblioteca, pela nota IMDb (com mínimo de votos). */
export function topRatedLibrary(lib: ImportedTitle[], type: MediaType, page: number): Paged<ImportedTitle> {
  const list = lib.filter((t) => t.mediaType === type && t.imdbRating !== null && (t.imdbVotes ?? 0) >= MIN_VOTES_FOR_TOP).sort(byRating);
  const totalPages = Math.max(1, Math.ceil(list.length / LIBRARY_PAGE_SIZE));
  const p = Math.min(Math.max(1, page), totalPages);
  return { page: p, totalPages, totalResults: list.length, results: list.slice((p - 1) * LIBRARY_PAGE_SIZE, p * LIBRARY_PAGE_SIZE) };
}
