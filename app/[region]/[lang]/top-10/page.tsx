import type { Metadata } from 'next';
import { getCatalog } from '@/services/catalog';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { homePath, sectionPath } from '@/lib/paths';
import { MovieCard } from '@/components/MovieCard';
import { SourceErrorState } from '@/components/states';
import { PageHeader } from '@/features/catalog/SimplePage';
import { formatDate } from '@/utils/format';

export const revalidate = 21600;
type Props = { params: Promise<{ region: string; lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, region } = await resolvePageContext(params);
  return buildMetadata({
    title: t('pages.top10.seoTitle'),
    absoluteTitle: true,
    description: t('pages.top10.seoDescription'),
    path: sectionPath(region.key, 'top-10'),
    region,
    alternates: (r) => sectionPath(r, 'top-10'),
  });
}

/** Top 10 semanal com fonte e metodologia explícitas (não é audiência). */
export default async function Top10Page({ params }: Props) {
  const { t, region, locale, catalog: ctx } = await resolvePageContext(params);
  const result = await getCatalog().trending('all', 'week', ctx);
  const r = region.key;
  return (
    <>
      <PageHeader
        title={t('pages.top10.title')}
        intro={t('pages.top10.description')}
        crumbs={[{ name: t('nav.home'), href: homePath(r) }, { name: t('pages.top10.title'), href: sectionPath(r, 'top-10') }]}
      >
        <p className="mt-3 max-w-3xl rounded-lg border border-line bg-bg-2 p-3 text-sm text-muted">
          {t('pages.top10.methodology')} {t('common.updatedAt', { date: formatDate(new Date().toISOString().slice(0, 10), locale) ?? '' })}
        </p>
      </PageHeader>
      <div className="container-ff py-6">
        {!result.ok ? (
          <SourceErrorState error={result.error} t={t} />
        ) : (
          <ol className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-5">
            {result.data.results.slice(0, 10).map((item, i) => (
              <li key={`${item.mediaType}-${item.id}`}>
                <MovieCard item={item} region={r} t={t} rank={i + 1} priority={i < 5} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  );
}
