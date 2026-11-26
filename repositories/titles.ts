import 'server-only';
import { unstable_cache } from 'next/cache';
import { getPublicSupabase } from '@/lib/supabase/server';
import type { TitleSummary } from '@/types/catalog';
import { yearOf } from '@/utils/format';

/**
 * Títulos importados/publicados no banco FilmFlix (curadoria editorial).
 * Retorna [] quando o Supabase não está configurado — nunca preenche com dados falsos.
 */
export const listRecentlyAddedTitles = unstable_cache(
  async (locale: string, limit = 20): Promise<TitleSummary[]> => {
    const sb = getPublicSupabase();
    if (!sb) return [];
    const { data } = await sb
      .from('titles')
      .select('tmdb_id,media_type,original_title,release_date,poster_path,backdrop_path,tmdb_rating,tmdb_vote_count,popularity,published_at,title_translations(locale,title,overview)')
      .eq('is_published', true)
      .order('published_at', { ascending: false })
      .limit(limit);
    return (data ?? []).map((r) => {
      const tr = (r.title_translations as { locale: string; title: string; overview: string | null }[]).find((x) => x.locale === locale);
      return {
        id: r.tmdb_id as number,
        mediaType: r.media_type as 'movie' | 'tv',
        title: tr?.title ?? (r.original_title as string),
        originalTitle: r.original_title as string,
        year: yearOf(r.release_date as string | null),
        releaseDate: r.release_date as string | null,
        overview: tr?.overview ?? '',
        posterPath: r.poster_path as string | null,
        backdropPath: r.backdrop_path as string | null,
        rating: (r.tmdb_vote_count as number | null) ? (r.tmdb_rating as number | null) : null,
        voteCount: r.tmdb_vote_count as number | null,
        ratingSource: 'TMDB' as const,
        genreIds: [],
        popularity: r.popularity as number | null,
      };
    });
  },
  ['recently-added'],
  { revalidate: 600, tags: ['titles'] },
);

/** IDs publicados para sitemaps (quando o banco está configurado). */
export async function listPublishedTitleIds(type: 'movie' | 'tv', offset: number, limit: number) {
  const sb = getPublicSupabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from('titles')
    .select('tmdb_id,original_title,updated_at,title_translations(locale,title)')
    .eq('is_published', true)
    .eq('media_type', type)
    .order('tmdb_id')
    .range(offset, offset + limit - 1);
  if (error) return null;
  return (data ?? []) as { tmdb_id: number; original_title: string; updated_at: string; title_translations: { locale: string; title: string }[] }[];
}
