import Link from 'next/link';
import type { Metadata } from 'next';
import { getCatalog } from '@/services/catalog';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { genrePath, homePath, sectionPath } from '@/lib/paths';
import { SourceErrorState } from '@/components/states';
import { PageHeader } from '@/features/catalog/SimplePage';

export const revalidate = 86400;
type Props = { params: Promise<{ region: string; lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, region } = await resolvePageContext(params);
  return buildMetadata({ title: t('pages.genres.seoTitle'), absoluteTitle: true, description: t('pages.genres.seoDescription'), path: sectionPath(region.key, 'genres'), region, alternates: (r) => sectionPath(r, 'genres') });
}

export default async function GenresPage({ params }: Props) {
  const { t, region, catalog: ctx } = await resolvePageContext(params);
  const [movie, tv] = await Promise.all([getCatalog().genres('movie', ctx), getCatalog().genres('tv', ctx)]);
  const r = region.key;
  const block = (title: string, res: typeof movie) => (
    <section className="container-ff py-6" aria-label={title}>
      <h2 className="section-title mb-4">{title}</h2>
      {!res.ok ? (
        <SourceErrorState error={res.error} t={t} />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {res.data.map((g) => (
            <li key={g.id}>
              <Link href={genrePath(r, g.name, g.id) + (title === t('nav.tv') ? '?type=tv' : '')} className="flex h-20 items-center justify-center rounded-xl border border-line bg-gradient-to-br from-card to-bg-2 px-3 text-center font-semibold transition hover:border-accent">
                {g.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
  return (
    <>
      <PageHeader title={t('pages.genres.title')} intro={t('pages.genres.description')} crumbs={[{ name: t('nav.home'), href: homePath(r) }, { name: t('pages.genres.title'), href: sectionPath(r, 'genres') }]} />
      {block(t('nav.movies'), movie)}
      {block(t('nav.tv'), tv)}
    </>
  );
}
