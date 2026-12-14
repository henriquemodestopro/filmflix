import Link from 'next/link';
import { adminReader } from '@/features/admin/data';
import { AiArticleGenerator } from '@/components/admin/AiArticleGenerator';
import { AiBatchGenerator } from '@/components/admin/AiBatchGenerator';
import { ArticlesBulkTable, type ArticleRow } from '@/components/admin/ArticlesBulkTable';
import { isAiConfigured } from '@/services/ai/llm';
import { isDensityOk, keywordStats } from '@/services/ai/article-writer';
import { catalogSource, serverEnv } from '@/lib/env.server';
import { publicEnv } from '@/lib/env';
import { countLinks, seoScore, wordCount } from '@/lib/seo/score';
import { getCatalog } from '@/services/catalog';
import { REGIONS } from '@/config/regions';
import { DEFAULT_AUTHOR_NAME } from '@/config/authors';

type Tr = {
  locale: 'pt-BR' | 'en-US'; title: string; slug: string; body_markdown: string | null; focus_keyword: string | null;
  meta_title: string | null; meta_description: string | null; cover_alt: string | null; noindex: boolean;
};
type Row = {
  id: string; status: string; author_name: string | null; published_at: string | null; scheduled_at: string | null; updated_at: string; cover_url: string | null;
  related_titles: { ai?: boolean }[] | null; article_categories: { name_pt: string } | null; article_translations: Tr[];
};

export default async function ArticlesAdmin() {
  const { sb, readOnly } = await adminReader();
  const { data } = sb
    ? await sb
        .from('articles')
        .select('id,status,author_name,published_at,scheduled_at,updated_at,cover_url,related_titles,article_categories(name_pt),article_translations(locale,title,slug,body_markdown,focus_keyword,meta_title,meta_description,cover_alt,noindex)')
        .order('updated_at', { ascending: false })
        .limit(200)
    : { data: [] };

  let host = '';
  try {
    host = new URL(publicEnv.siteUrl).host;
  } catch {
    /* ignore */
  }
  const rows: ArticleRow[] = ((data ?? []) as unknown as Row[]).map((a) => {
    const tr = a.article_translations.find((t) => t.locale === 'pt-BR') ?? a.article_translations[0];
    const body = tr?.body_markdown ?? '';
    const kw = tr?.focus_keyword ?? '';
    const links = countLinks(body, host);
    const score = tr
      ? seoScore({
          metaTitle: tr.meta_title ?? '', metaDescription: tr.meta_description ?? '', focusKeyword: kw, slug: tr.slug, content: body,
          hasImage: Boolean(a.cover_url), imageAlt: tr.cover_alt ?? '', internalLinks: links.internal, externalLinks: links.external, noindex: tr.noindex,
        })
      : null;
    return {
      id: a.id,
      title: tr?.title ?? '(sem título)',
      locales: a.article_translations.map((t) => t.locale),
      locale: tr?.locale ?? 'pt-BR',
      status: a.status,
      category: a.article_categories?.name_pt ?? null,
      author: a.author_name ?? 'FilmFlix',
      words: wordCount(body),
      score,
      densityPct: kw ? keywordStats(body, kw).density * 100 : null,
      densityOk: Boolean(kw) && a.article_translations.every((t) => t.focus_keyword && isDensityOk(t.body_markdown ?? '', t.focus_keyword)),
      ai: Boolean(a.related_titles?.some((r) => r.ai)),
      when: a.published_at ?? a.scheduled_at,
      updatedAt: a.updated_at,
    };
  });

  const aiReady = isAiConfigured() && catalogSource() === 'tmdb';
  const genres = { movie: [] as { id: number; name: string }[], tv: [] as { id: number; name: string }[] };
  if (!readOnly && aiReady) {
    const ctx = { region: REGIONS.br, language: 'pt-BR' };
    const [m, t] = await Promise.all([getCatalog().genres('movie', ctx), getCatalog().genres('tv', ctx)]);
    if (m.ok) genres.movie = m.data;
    if (t.ok) genres.tv = t.data;
  }
  const cronReady = Boolean(serverEnv.cronSecret && serverEnv.supabaseSecretKey);
  // Sugestões de autor: perfis configurados + nomes já usados nos artigos.
  const authors = [...new Set([DEFAULT_AUTHOR_NAME, ...rows.map((r) => r.author).filter((n) => n !== 'FilmFlix'), 'FilmFlix'])];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Artigos</h1>
        <Link href="/admin/articles/new" className="btn btn-primary">Novo artigo</Link>
      </div>
      <p className="text-sm text-muted">
        Nenhum conteúdo é publicado sem revisão editorial (exigida pelo banco). Selecione rascunhos revisados para publicar ou agendar em massa.
      </p>
      {!readOnly && <AiArticleGenerator configured={aiReady} />}
      {!readOnly && <AiBatchGenerator configured={aiReady} genres={genres} />}
      {sb ? <ArticlesBulkTable rows={rows} readOnly={readOnly} cronReady={cronReady} authors={authors} defaultAuthor={DEFAULT_AUTHOR_NAME} /> : <p className="text-muted">Supabase não configurado.</p>}
    </div>
  );
}
