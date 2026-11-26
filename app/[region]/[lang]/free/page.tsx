import type { Metadata } from 'next';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { homePath, sectionPath } from '@/lib/paths';
import { CatalogListing } from '@/features/catalog/CatalogListing';
import { isIndexableListing, parseFilters } from '@/features/catalog/filters';
import { TypeTabs } from '@/features/catalog/TypeTabs';

type Props = {
  params: Promise<{ region: string; lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { t, region } = await resolvePageContext(params);
  const sp = await searchParams;
  const f = parseFilters(sp);
  const base = sectionPath(region.key, 'free');
  const indexable = isIndexableListing(f) && sp.type !== 'tv';
  return buildMetadata({
    title: t('pages.free.seoTitle'),
    absoluteTitle: true,
    description: t('pages.free.seoDescription'),
    path: f.page > 1 && indexable ? `${base}?page=${f.page}` : base,
    region,
    alternates: f.page === 1 && indexable ? (r) => sectionPath(r, 'free') : undefined,
    noindex: !indexable,
  });
}

/** Gratuitos e legais: somente modalidades "free" e "ads" informadas pela fonte. */
export default async function FreePage({ params, searchParams }: Props) {
  const ctx = await resolvePageContext(params);
  const sp = await searchParams;
  const type = sp.type === 'tv' ? 'tv' : 'movie';
  const r = ctx.region.key;
  const base = sectionPath(r, 'free');
  return (
    <>
      <TypeTabs basePath={base} active={type} t={ctx.t} />
      <CatalogListing
        ctx={ctx}
        type={type}
        filters={parseFilters(sp)}
        basePath={base}
        preserveQuery={type === 'tv' ? { type: 'tv' } : undefined}
        title={ctx.t('pages.free.title')}
        intro={ctx.t('pages.free.description')}
        crumbs={[{ name: ctx.t('nav.home'), href: homePath(r) }, { name: ctx.t('pages.free.title'), href: base }]}
        lock={{ monetization: true }}
        extraFilters={{ monetization: ['free', 'ads'] }}
      />
    </>
  );
}
