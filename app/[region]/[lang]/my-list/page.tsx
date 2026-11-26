import type { Metadata } from 'next';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { homePath, sectionPath } from '@/lib/paths';
import { PageHeader } from '@/features/catalog/SimplePage';
import { UserListView } from '@/components/UserListView';

type Props = { params: Promise<{ region: string; lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, region } = await resolvePageContext(params);
  return buildMetadata({ title: t('pages.myList.title'), description: t('meta.description'), path: sectionPath(region.key, 'my-list'), region, noindex: true });
}

export default async function MyListPage({ params }: Props) {
  const { t, region } = await resolvePageContext(params);
  return (
    <>
      <PageHeader title={t('pages.myList.title')} crumbs={[{ name: t('nav.home'), href: homePath(region.key) }, { name: t('pages.myList.title'), href: sectionPath(region.key, 'my-list') }]} />
      <div className="container-ff py-6"><UserListView list="watchlist" /></div>
    </>
  );
}
