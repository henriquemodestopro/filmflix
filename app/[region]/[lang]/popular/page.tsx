import type { Metadata } from 'next';
import { getCatalog } from '@/services/catalog';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { homePath, sectionPath } from '@/lib/paths';
import { MovieCarousel } from '@/components/MovieCarousel';
import { PageHeader } from '@/features/catalog/SimplePage';

export const revalidate = 3600;
type Props = { params: Promise<{ region: string; lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, region } = await resolvePageContext(params);
  return buildMetadata({
    title: t('pages.popular.seoTitle'),
    absoluteTitle: true,
    description: t('pages.popular.seoDescription'),
    path: sectionPath(region.key, 'popular'),
    region,
    alternates: (r) => sectionPath(r, 'popular'),
  });
}

export default async function PopularPage({ params }: Props) {
  const { t, region, catalog: ctx } = await resolvePageContext(params);
  const c = getCatalog();
  const [movies, tv] = await Promise.all([c.popular('movie', ctx), c.popular('tv', ctx)]);
  const r = region.key;
  return (
    <>
      <PageHeader
        title={t('pages.popular.title')}
        intro={`${t('pages.popular.description')} ${t('common.source')}: TMDB.`}
        crumbs={[{ name: t('nav.home'), href: homePath(r) }, { name: t('pages.popular.title'), href: sectionPath(r, 'popular') }]}
      />
      <MovieCarousel title={t('nav.movies')} href={sectionPath(r, 'movies')} result={movies} region={r} t={t} />
      <MovieCarousel title={t('nav.tv')} href={sectionPath(r, 'tv')} result={tv} region={r} t={t} />
    </>
  );
}
