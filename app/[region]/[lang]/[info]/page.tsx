import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { INFO_PAGES, getInfoDoc, type InfoPage } from '@/content/institutional';
import { SITE } from '@/config/site';
import { enabledRegions } from '@/config/regions';
import { UI_LOCALES } from '@/lib/i18n';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { homePath, sectionPath } from '@/lib/paths';
import { renderMarkdown } from '@/lib/markdown';
import { PageHeader } from '@/features/catalog/SimplePage';

export const dynamicParams = false;
export const revalidate = 86400;

export function generateStaticParams() {
  return enabledRegions().flatMap((r) => UI_LOCALES.flatMap((lang) => INFO_PAGES.map((info) => ({ region: r.key, lang, info }))));
}

type Props = { params: Promise<{ region: string; lang: string; info: string }> };
const UPDATED = '2026-11-25';

async function load(props: Props) {
  const ctx = await resolvePageContext(props.params);
  const { info } = await props.params;
  if (!(INFO_PAGES as readonly string[]).includes(info)) notFound();
  return { ctx, page: info as InfoPage, doc: getInfoDoc(info as InfoPage, ctx.locale) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { ctx, page, doc } = await load(props);
  return buildMetadata({
    title: doc.title,
    description: doc.description,
    path: sectionPath(ctx.region.key, page),
    region: ctx.region,
    alternates: (r) => sectionPath(r, page),
  });
}

export default async function InfoPageRoute(props: Props) {
  const { ctx, page, doc } = await load(props);
  const { t, region, locale } = ctx;
  const pending = locale.startsWith('pt') ? 'a definir (configure em Administração › Configurações)' : 'to be defined (set in Admin › Settings)';
  const body = doc.body
    .replaceAll('{{company}}', pending)
    .replaceAll('{{email}}', SITE.contactEmail ?? pending)
    .replaceAll('{{updated}}', UPDATED)
    .replaceAll('{{copyrightPath}}', sectionPath(region.key, 'copyright'))
    .replaceAll('{{correctionsPath}}', sectionPath(region.key, 'corrections'));
  return (
    <>
      <PageHeader title={doc.title} intro={doc.description} crumbs={[{ name: t('nav.home'), href: homePath(region.key) }, { name: doc.title, href: sectionPath(region.key, page) }]} />
      <div className="container-ff max-w-3xl py-6">
        <div className="prose-ff" dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }} />
      </div>
    </>
  );
}
