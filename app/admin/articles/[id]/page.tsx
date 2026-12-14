import { notFound } from 'next/navigation';
import { adminReader } from '@/features/admin/data';
import { ArticleEditor, type ArticleEditorData } from '@/components/admin/ArticleEditor';
import { publicEnv } from '@/lib/env';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ locale?: string; ai?: string }> };

export default async function EditArticle({ params, searchParams }: Props) {
  const { id } = await params;
  const { locale: lp, ai } = await searchParams;
  const locale = lp === 'en-US' ? 'en-US' : 'pt-BR';
  const { sb, readOnly } = await adminReader();
  const cats = sb ? (await sb.from('article_categories').select('id,slug,name_pt').order('id')).data ?? [] : [];
  let data: ArticleEditorData = {
    id: '', locale, title: '', slug: '', excerpt: '', body: '', coverUrl: '', coverAlt: '', authorName: '', categoryId: '', tags: '',
    metaTitle: '', metaDescription: '', focusKeyword: '', canonicalUrl: '', noindex: false, status: 'draft', scheduledAt: '',
  };
  if (id !== 'new') {
    if (!/^[0-9a-f-]{36}$/.test(id) || !sb) notFound();
    const { data: a } = await sb.from('articles').select('*,article_translations(*)').eq('id', id).maybeSingle();
    if (!a) notFound();
    const tr = (a.article_translations as Record<string, unknown>[]).find((x) => x.locale === locale);
    data = {
      id: a.id, locale, title: (tr?.title as string) ?? '', slug: (tr?.slug as string) ?? '', excerpt: (tr?.excerpt as string) ?? '',
      body: (tr?.body_markdown as string) ?? '', coverUrl: a.cover_url ?? '', coverAlt: (tr?.cover_alt as string) ?? '', authorName: a.author_name ?? '',
      categoryId: a.category_id ? String(a.category_id) : '', tags: (a.tags ?? []).join(', '), metaTitle: (tr?.meta_title as string) ?? '',
      metaDescription: (tr?.meta_description as string) ?? '', focusKeyword: (tr?.focus_keyword as string) ?? '', canonicalUrl: (tr?.canonical_url as string) ?? '',
      noindex: Boolean(tr?.noindex), status: a.status, scheduledAt: a.scheduled_at ?? '',
      ai: ((a.related_titles ?? []) as { ai?: boolean }[]).some((r) => r.ai),
    };
  }
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{id === 'new' ? 'Novo artigo' : 'Editar artigo'}</h1>
      {ai === '1' && data.status === 'draft' && (
        <p role="status" className="rounded-lg border border-yellow-300/40 bg-yellow-300/10 p-3 text-sm">
          Rascunho gerado por IA com dados do TMDB. Antes de publicar: leia o texto inteiro, confira os fatos e a disponibilidade,
          ajuste o tom e marque a confirmação de revisão editorial.
        </p>
      )}
      <ArticleEditor data={data} categories={cats as { id: number; name_pt: string }[]} readOnly={readOnly} siteUrl={publicEnv.siteUrl} />
    </div>
  );
}
