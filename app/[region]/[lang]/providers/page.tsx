import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getCatalog } from '@/services/catalog';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { homePath, providerPath, sectionPath } from '@/lib/paths';
import { skipOptimization, tmdbImage } from '@/lib/images';
import { ErrorState, EmptyState } from '@/components/states';
import { PageHeader } from '@/features/catalog/SimplePage';

export const revalidate = 86400;
type Props = { params: Promise<{ region: string; lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, region, locale } = await resolvePageContext(params);
  return buildMetadata({
    title: t('pages.providers.title'),
    description: t('pages.providers.description', { region: region.name[locale === 'pt-BR' ? 'pt-BR' : 'en-US'] }),
    path: sectionPath(region.key, 'providers'),
    region,
    alternates: (r) => sectionPath(r, 'providers'),
  });
}

export default async function ProvidersPage({ params }: Props) {
  const { t, region, locale, catalog: ctx } = await resolvePageContext(params);
  const res = await getCatalog().providers('movie', ctx);
  const r = region.key;
  return (
    <>
      <PageHeader
        title={t('pages.providers.title')}
        intro={t('pages.providers.description', { region: region.name[locale === 'pt-BR' ? 'pt-BR' : 'en-US'] })}
        crumbs={[{ name: t('nav.home'), href: homePath(r) }, { name: t('pages.providers.title'), href: sectionPath(r, 'providers') }]}
      />
      <div className="container-ff py-6">
        {!res.ok ? (
          <ErrorState title={t('states.errorTitle')} body={t('states.sourceError')} />
        ) : res.data.length === 0 ? (
          <EmptyState title={t('states.emptyTitle')} />
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {res.data.slice(0, 120).map((p) => {
              const logo = tmdbImage(p.logoPath, 'w92');
              return (
                <li key={p.id}>
                  <Link href={providerPath(r, p.name, p.id)} className="flex items-center gap-3 rounded-xl border border-line bg-card p-3 transition hover:border-accent">
                    {logo ? (
                      <Image src={logo} alt="" width={40} height={40} unoptimized={skipOptimization(logo)} className="size-10 rounded-lg" />
                    ) : (
                      <span className="grid size-10 place-items-center rounded-lg bg-bg-2 text-xs font-bold" aria-hidden>{p.name.slice(0, 2)}</span>
                    )}
                    <span className="line-clamp-2 text-sm font-semibold">{p.name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-6 text-xs text-muted">{t('footer.justwatch')}</p>
      </div>
    </>
  );
}
