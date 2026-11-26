import type { Metadata } from 'next';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { homePath, sectionPath } from '@/lib/paths';
import type { MediaType } from '@/types/catalog';
import { CatalogListing } from './CatalogListing';
import { isIndexableListing, parseFilters } from './filters';

type Props = {
  params: Promise<{ region: string; lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Fábrica das páginas /filmes e /series (mesma lógica, tipos diferentes). */
export function makeListingPage(type: MediaType) {
  const section = type === 'movie' ? 'movies' : 'tv';

  async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
    const ctx = await resolvePageContext(params);
    const filters = parseFilters(await searchParams);
    const regionName = ctx.region.name[ctx.locale === 'pt-BR' ? 'pt-BR' : 'en-US'];
    const base = sectionPath(ctx.region.key, section);
    const page = filters.page > 1 ? ` — ${filters.page}` : '';
    return buildMetadata({
      title: `${ctx.t(`pages.${section}.title`)}${page}`,
      description: ctx.t(`pages.${section}.description`, { region: regionName }),
      // Canonical autorreferente: inclui ?page=N apenas para listagem sem filtros
      path: filters.page > 1 && isIndexableListing(filters) ? `${base}?page=${filters.page}` : base,
      region: ctx.region,
      alternates: filters.page === 1 && isIndexableListing(filters) ? (r) => sectionPath(r, section) : undefined,
      noindex: !isIndexableListing(filters),
    });
  }

  async function Page({ params, searchParams }: Props) {
    const ctx = await resolvePageContext(params);
    const filters = parseFilters(await searchParams);
    const regionName = ctx.region.name[ctx.locale === 'pt-BR' ? 'pt-BR' : 'en-US'];
    return (
      <CatalogListing
        ctx={ctx}
        type={type}
        filters={filters}
        basePath={sectionPath(ctx.region.key, section)}
        title={ctx.t(`pages.${section}.title`)}
        intro={ctx.t(`pages.${section}.description`, { region: regionName })}
        crumbs={[
          { name: ctx.t('nav.home'), href: homePath(ctx.region.key) },
          { name: ctx.t(`pages.${section}.title`), href: sectionPath(ctx.region.key, section) },
        ]}
      />
    );
  }

  return { generateMetadata, Page };
}
