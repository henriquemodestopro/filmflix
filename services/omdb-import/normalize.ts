import type { ImportedTitle } from '@/features/omdb-import/types';
import { list, na, omdbType, parseRating, parseRuntime, parseVotes, parseYear, posterUrl } from '@/services/omdb/mappers';
import type { OmdbDetails } from '@/services/omdb/schemas';
import { normalizeText } from '@/utils/text';

export const IMDB_ID_RE = /^tt\d{7,10}$/;

/** Converte a resposta de detalhes da OMDb em registro importável. null = tipo não suportado. */
export function toImportedTitle(d: OmdbDetails, now: Date = new Date()): ImportedTitle | null {
  const mediaType = omdbType(d.Type);
  if (!mediaType || !IMDB_ID_RE.test(d.imdbID) || !na(d.Title)) return null;
  const iso = now.toISOString();
  return {
    imdbId: d.imdbID,
    mediaType,
    title: d.Title.trim(),
    year: parseYear(d.Year),
    imdbRating: parseRating(d.imdbRating),
    imdbVotes: parseVotes(d.imdbVotes),
    runtimeMinutes: parseRuntime(d.Runtime),
    genres: list(d.Genre),
    directors: list(d.Director),
    actors: list(d.Actors),
    plot: na(d.Plot),
    posterUrl: posterUrl(d.Poster),
    rated: na(d.Rated),
    isPublished: true,
    importedAt: iso,
    fetchedAt: iso,
    raw: d,
  };
}

/** Título comparável: sem acentos, pontuação e artigo inicial ("The Matrix" ≈ "matrix"). */
export function comparableTitle(s: string): string {
  return normalizeText(s)
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/^(the|a|an|o|a|os|as|el|la|le|les) /, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SeedEntry {
  imdbId: string;
  title: string;
  year: number;
  type: 'movie' | 'series';
}

/** Similaridade de Jaccard entre as palavras dos títulos (0–1). */
export function titleSimilarity(a: string, b: string): number {
  const A = new Set(comparableTitle(a).split(' ').filter(Boolean));
  const B = new Set(comparableTitle(b).split(' ').filter(Boolean));
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Mínimo de votos IMDb para aceitar um resultado de PESQUISA (descarta entradas avulsas/duplicadas). */
export const MIN_VOTES_FOR_SEARCH_MATCH = 1000;

/**
 * Valida a resposta da OMDb contra a entrada esperada. Retorna o motivo da recusa ou null.
 * - `id` (consulta pelo ID IMDb): mesmo tipo, título com similaridade ≥ 0,8 e ano ±3
 *   (a OMDb às vezes informa o ano de lançamento nos EUA para filmes estrangeiros).
 * - `search` (fallback por título+ano): mais rígido — título idêntico (normalizado),
 *   ano ±1 e pelo menos 1.000 votos no IMDb, para não aceitar entradas avulsas.
 */
export function seedMismatch(d: OmdbDetails, expected: SeedEntry, mode: 'id' | 'search' = 'id'): string | null {
  const type = omdbType(d.Type);
  const want = expected.type === 'series' ? 'tv' : 'movie';
  if (type !== want) return `tipo diferente (OMDb: ${d.Type})`;
  const year = parseYear(d.Year);
  const tolerance = mode === 'id' ? 3 : 1;
  if (year === null || Math.abs(year - expected.year) > tolerance) return `ano diferente (OMDb: ${d.Year ?? 'N/A'}, esperado: ${expected.year})`;
  const titleOk = mode === 'id' ? titleSimilarity(d.Title, expected.title) >= 0.8 : comparableTitle(d.Title) === comparableTitle(expected.title);
  if (!titleOk) return `título diferente (OMDb: "${d.Title}")`;
  if (mode === 'search' && (parseVotes(d.imdbVotes) ?? 0) < MIN_VOTES_FOR_SEARCH_MATCH) return 'resultado da pesquisa sem votos suficientes no IMDb';
  return null;
}
