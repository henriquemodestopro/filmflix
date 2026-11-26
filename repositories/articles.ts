import 'server-only';
import { unstable_cache } from 'next/cache';
import { getPublicSupabase } from '@/lib/supabase/server';
import { logger } from '@/lib/logger';

export interface ArticleSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverUrl: string | null;
  coverAlt: string | null;
  author: string;
  publishedAt: string;
  updatedAt: string;
  category: string | null;
}

export interface Article extends ArticleSummary {
  bodyMarkdown: string;
  metaTitle: string | null;
  metaDescription: string | null;
  canonicalUrl: string | null;
  noindex: boolean;
  tags: string[];
  relatedTitleIds: { type: 'movie' | 'tv'; id: number }[];
  /** Outras traduções publicadas (locale → slug) para hreflang */
  translations: Record<string, string>;
}

type Row = {
  id: string;
  published_at: string;
  updated_at: string;
  cover_url: string | null;
  author_name: string | null;
  tags: string[] | null;
  related_titles: { type: 'movie' | 'tv'; id: number }[] | null;
  article_categories: { slug: string } | null;
  article_translations: {
    locale: string;
    slug: string;
    title: string;
    excerpt: string | null;
    body_markdown: string;
    cover_alt: string | null;
    meta_title: string | null;
    meta_description: string | null;
    canonical_url: string | null;
    noindex: boolean;
  }[];
};

const SELECT =
  'id,published_at,updated_at,cover_url,author_name,tags,related_titles,article_categories(slug),article_translations!inner(locale,slug,title,excerpt,body_markdown,cover_alt,meta_title,meta_description,canonical_url,noindex)';

function toArticle(r: Row, locale: string): Article | null {
  const tr = r.article_translations.find((x) => x.locale === locale);
  if (!tr) return null;
  return {
    id: r.id,
    slug: tr.slug,
    title: tr.title,
    excerpt: tr.excerpt ?? '',
    coverUrl: r.cover_url,
    coverAlt: tr.cover_alt,
    author: r.author_name ?? 'FilmFlix',
    publishedAt: r.published_at,
    updatedAt: r.updated_at,
    category: r.article_categories?.slug ?? null,
    bodyMarkdown: tr.body_markdown,
    metaTitle: tr.meta_title,
    metaDescription: tr.meta_description,
    canonicalUrl: tr.canonical_url,
    noindex: tr.noindex,
    tags: r.tags ?? [],
    relatedTitleIds: r.related_titles ?? [],
    translations: Object.fromEntries(r.article_translations.map((x) => [x.locale, x.slug])),
  };
}

/** Artigos publicados (status=published e published_at <= agora — RLS também garante). */
export const listPublishedArticles = unstable_cache(
  async (locale: string, limit = 12, offset = 0): Promise<{ ok: boolean; items: ArticleSummary[] }> => {
    const sb = getPublicSupabase();
    if (!sb) return { ok: true, items: [] };
    const { data, error } = await sb
      .from('articles')
      .select(SELECT)
      .eq('status', 'published')
      .lte('published_at', new Date().toISOString())
      .eq('article_translations.locale', locale)
      .order('published_at', { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) {
      logger.warn('articles.list_error', { code: error.code });
      return { ok: false, items: [] };
    }
    return { ok: true, items: ((data ?? []) as unknown as Row[]).map((r) => toArticle(r, locale)).filter((a): a is Article => !!a) };
  },
  ['articles-list'],
  { revalidate: 300, tags: ['articles'] },
);

export const getPublishedArticle = unstable_cache(
  async (locale: string, slug: string): Promise<Article | null> => {
    const sb = getPublicSupabase();
    if (!sb) return null;
    const { data: tr } = await sb.from('article_translations').select('article_id').eq('locale', locale).eq('slug', slug).maybeSingle();
    if (!tr) return null;
    const { data, error } = await sb
      .from('articles')
      .select(SELECT.replace('article_translations!inner', 'article_translations'))
      .eq('id', tr.article_id)
      .eq('status', 'published')
      .lte('published_at', new Date().toISOString())
      .maybeSingle();
    if (error || !data) return null;
    return toArticle(data as unknown as Row, locale);
  },
  ['article-by-slug'],
  { revalidate: 300, tags: ['articles'] },
);

/** Artigos publicados de um autor (página de autor). Sem nome definido, o autor é "FilmFlix". */
export const listArticlesByAuthor = unstable_cache(
  async (locale: string, authorName: string): Promise<ArticleSummary[]> => {
    const sb = getPublicSupabase();
    if (!sb) return [];
    let q = sb
      .from('articles')
      .select(SELECT)
      .eq('status', 'published')
      .lte('published_at', new Date().toISOString())
      .eq('article_translations.locale', locale);
    q = authorName === 'FilmFlix' ? q.or('author_name.is.null,author_name.eq.FilmFlix') : q.eq('author_name', authorName);
    const { data } = await q.order('published_at', { ascending: false }).limit(60);
    return ((data ?? []) as unknown as Row[]).map((r) => toArticle(r, locale)).filter((a): a is Article => !!a);
  },
  ['articles-by-author'],
  { revalidate: 600, tags: ['articles'] },
);

/** Nomes de autores com artigo publicado (para resolver o slug da página de autor e o sitemap). */
export const listAuthorNames = unstable_cache(
  async (): Promise<string[]> => {
    const sb = getPublicSupabase();
    if (!sb) return [];
    const { data } = await sb.from('articles').select('author_name').eq('status', 'published').lte('published_at', new Date().toISOString()).limit(2000);
    return [...new Set(((data ?? []) as { author_name: string | null }[]).map((r) => r.author_name ?? 'FilmFlix'))];
  },
  ['article-authors'],
  { revalidate: 600, tags: ['articles'] },
);

/** Artigos que citam um título (para a página do título). */
export const listArticlesForTitle = unstable_cache(
  async (locale: string, type: 'movie' | 'tv', id: number): Promise<ArticleSummary[]> => {
    const sb = getPublicSupabase();
    if (!sb) return [];
    const { data } = await sb
      .from('articles')
      .select(SELECT)
      .eq('status', 'published')
      .lte('published_at', new Date().toISOString())
      .eq('article_translations.locale', locale)
      .contains('related_titles', [{ type, id }])
      .limit(4);
    return ((data ?? []) as unknown as Row[]).map((r) => toArticle(r, locale)).filter((a): a is Article => !!a);
  },
  ['articles-for-title'],
  { revalidate: 600, tags: ['articles'] },
);
