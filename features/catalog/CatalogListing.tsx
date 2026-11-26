import type { ReactNode } from 'react';
import { getCatalog } from '@/services/catalog';
import type { PageContext } from '@/lib/request-context';
import type { DiscoverFilters, MediaType } from '@/types/catalog';
import { FilterSidebar } from '@/components/FilterSidebar';
import { MovieGrid } from '@/components/MovieCarousel';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState } from '@/components/states';
import { Breadcrumbs, type Crumb } from '@/components/Breadcrumbs';
import { serializeFilters } from './filters';

/** Listagem filtrável (filmes, séries, gênero, plataforma, gratuitos). */
export async function CatalogListing({
  ctx,
  type,
  filters,
  basePath,
  title,
  intro,
  crumbs,
  lock,
  extraFilters,
  preserveQuery,
}: {
  ctx: PageContext;
  type: MediaType;
  filters: DiscoverFilters;
  basePath: string;
  title: string;
  intro?: string;
  crumbs: Crumb[];
  lock?: { genre?: number; provider?: number; monetization?: boolean };
  extraFilters?: Partial<DiscoverFilters>;
  preserveQuery?: Record<string, string>;
}) {
  const catalog = getCatalog();
  const { t, region } = ctx;
  const effective: DiscoverFilters = {
    ...filters,
    ...extraFilters,
    genres: [...new Set([...(extraFilters?.genres ?? []), ...filters.genres])],
    providers: [...new Set([...(extraFilters?.providers ?? []), ...filters.providers])],
    monetization: extraFilters?.monetization?.length ? extraFilters.monetization : filters.monetization,
  };
  const [result, genres, providers] = await Promise.all([
    catalog.discover(type, effective, ctx.catalog),
    catalog.genres(type, ctx.catalog),
    catalog.providers(type, ctx.catalog),
  ]);
  const hrefFor = (p: number) => {
    const qs = new URLSearchParams({ ...preserveQuery, ...serializeFilters({ ...filters, page: p }) }).toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  let content: ReactNode;
  if (!result.ok) content = <ErrorState title={t('states.errorTitle')} body={t('states.sourceError')} />;
  else if (result.data.results.length === 0) content = <EmptyState title={t('states.emptyTitle')} body={t('search.noResultsHint')} />;
  else
    content = (
      <>
        <MovieGrid items={result.data.results} region={region.key} t={t} priorityCount={6} />
        <Pagination page={result.data.page} totalPages={result.data.totalPages} hrefFor={hrefFor} t={t} />
      </>
    );

  return (
    <div className="container-ff py-6">
      <Breadcrumbs items={crumbs} />
      <header className="mb-6 mt-4">
        <h1 className="font-display text-5xl tracking-wide md:text-6xl" style={{ fontFamily: 'var(--font-display)' }}>{title}</h1>
        {intro && <p className="mt-2 max-w-3xl text-muted">{intro}</p>}
        {result.ok && result.data.page > 1 && (
          <p className="mt-1 text-sm text-muted">{t('common.page', { page: result.data.page, total: result.data.totalPages })}</p>
        )}
      </header>
      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        <FilterSidebar
          type={type}
          filters={filters}
          genres={genres.ok ? genres.data : []}
          providers={providers.ok ? providers.data : []}
          apiRegion={region.apiRegion}
          lock={lock}
          preserveQuery={preserveQuery}
        />
        <div>{content}</div>
      </div>
    </div>
  );
}
