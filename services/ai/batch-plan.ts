/**
 * Planejamento de lotes de rascunhos por gênero (função pura, testável).
 * Escolhe títulos lançados e com dados suficientes, sem repetir entre gêneros
 * e pulando os que já têm artigo com a mesma palavra-chave.
 */
import type { MediaType, TitleSummary } from '@/types/catalog';
import { suggestKeyword, type ArticleFormat } from './article-formats';

export interface BatchItem {
  type: MediaType;
  tmdbId: number;
  title: string;
  year: number | null;
  genreId: number;
  genreName: string;
  focusKeyword: string;
}

export const BATCH_LIMITS = { maxGenres: 10, maxPerGenre: 20, maxTotal: 100, maxYearsBack: 10 } as const;

/** "Últimos N anos" inclui o ano atual: N=3 em 2026 → 2024–2026. */
export function yearRange(yearsBack: number, now = new Date()): { from: number; to: number } {
  const to = now.getUTCFullYear();
  return { from: to - Math.max(1, yearsBack) + 1, to };
}

/** Título apto: já lançado, com sinopse e um mínimo de votos (evita páginas sem informação útil). */
export function isEligible(t: TitleSummary, today: string, minVotes = 20): boolean {
  return Boolean(t.overview?.trim()) && (t.voteCount ?? 0) >= minVotes && Boolean(t.releaseDate) && (t.releaseDate as string) <= today;
}

export function pickForGenre(
  candidates: TitleSummary[],
  opts: {
    genreId: number;
    genreName: string;
    perGenre: number;
    format: ArticleFormat;
    locale: 'pt-BR' | 'en-US';
    today: string;
    taken: Set<string>;
    existingKeywords: Set<string>;
  },
): BatchItem[] {
  const out: BatchItem[] = [];
  for (const t of candidates) {
    if (out.length >= opts.perGenre) break;
    const key = `${t.mediaType}-${t.id}`;
    if (opts.taken.has(key) || !isEligible(t, opts.today)) continue;
    const focusKeyword = suggestKeyword(opts.format, t.title, t.mediaType, opts.locale);
    if (opts.existingKeywords.has(focusKeyword)) continue;
    opts.taken.add(key);
    out.push({ type: t.mediaType, tmdbId: t.id, title: t.title, year: t.year, genreId: opts.genreId, genreName: opts.genreName, focusKeyword });
  }
  return out;
}
