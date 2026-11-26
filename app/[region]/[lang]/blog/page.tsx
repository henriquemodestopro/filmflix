import type { Metadata } from 'next';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { homePath, sectionPath } from '@/lib/paths';
import { listPublishedArticles } from '@/repositories/articles';
import { ArticleCard } from '@/components/ArticleCard';
import { EmptyState, ErrorState } from '@/components/states';
import { PageHeader } from '@/features/catalog/SimplePage';

export const revalidate = 300;
type Props = { params: Promise<{ region: string; lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, region, locale } = await resolvePageContext(params);
  const { items } = await listPublishedArticles(locale, 1);
  return buildMetadata({
    title: t('pages.blog.seoTitle'),
    absoluteTitle: true,
    description: t('pages.blog.seoDescription'),
    path: sectionPath(region.key, 'blog'),
    region,
    alternates: (r) => sectionPath(r, 'blog'),
    // Sem artigos publicados, a página não tem conteúdo útil (evita soft 404 indexado)
    noindex: items.length === 0,
  });
}

export default async function BlogPage({ params }: Props) {
  const { t, region, locale } = await resolvePageContext(params);
  const r = region.key;
  const res = await listPublishedArticles(locale, 24);
  return (
    <>
      <PageHeader title={t('pages.blog.title')} intro={t('pages.blog.description')} crumbs={[{ name: t('nav.home'), href: homePath(r) }, { name: t('pages.blog.title'), href: sectionPath(r, 'blog') }]} />
      <div className="container-ff py-6">
        {!res.ok ? (
          <ErrorState title={t('states.errorTitle')} body={t('states.errorBody')} />
        ) : res.items.length === 0 ? (
          <EmptyState title={t('pages.blog.empty')} />
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {res.items.map((a) => <li key={a.id}><ArticleCard article={a} region={r} locale={locale} /></li>)}
          </ul>
        )}
      </div>
    </>
  );
}
