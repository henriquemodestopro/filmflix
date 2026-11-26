import { Suspense } from 'react';
import type { Metadata } from 'next';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { homePath, sectionPath } from '@/lib/paths';
import { getCatalog } from '@/services/catalog';
import { PageHeader } from '@/features/catalog/SimplePage';
import { AccountView } from '@/components/auth/AccountView';

type Props = { params: Promise<{ region: string; lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, region } = await resolvePageContext(params);
  return buildMetadata({ title: t('account.title'), description: t('meta.description'), path: sectionPath(region.key, 'account'), region, noindex: true, nofollow: true });
}

export default async function AccountPage({ params }: Props) {
  const { t, region, catalog: ctx } = await resolvePageContext(params);
  const [genres, providers] = await Promise.all([getCatalog().genres('movie', ctx), getCatalog().providers('movie', ctx)]);
  return (
    <>
      <PageHeader title={t('account.title')} crumbs={[{ name: t('nav.home'), href: homePath(region.key) }, { name: t('account.title'), href: sectionPath(region.key, 'account') }]} />
      <div className="container-ff max-w-4xl py-6">
        <Suspense>
          <AccountView genres={genres.ok ? genres.data : []} providers={providers.ok ? providers.data : []} />
        </Suspense>
      </div>
    </>
  );
}
