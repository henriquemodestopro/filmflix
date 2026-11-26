import type { Metadata } from 'next';
import { z } from 'zod';
import { getCatalog } from '@/services/catalog';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { homePath, sectionPath, withQuery } from '@/lib/paths';
import { SearchBar } from '@/components/SearchBar';
import { MovieGrid } from '@/components/MovieCarousel';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState } from '@/components/states';
import { Breadcrumbs } from '@/components/Breadcrumbs';

type Props = {
  params: Promise<{ region: string; lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const sp = z.object({
  q: z.string().trim().max(100).catch(''),
  page: z.coerce.number().int().min(1).max(20).catch(1),
});

/** Busca interna: sempre noindex (evita páginas de resultados indexadas). */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ctx = await resolvePageContext(params);
  return buildMetadata({
    title: ctx.t('search.title'),
    description: ctx.t('meta.description'),
    path: sectionPath(ctx.region.key, 'search'),
    region: ctx.region,
    noindex: true,
  });
}

export default async function SearchPage({ params, searchParams }: Props) {
  const ctx = await resolvePageContext(params);
  const { t, region } = ctx;
  const raw = await searchParams;
  const { q, page } = sp.parse({ q: Array.isArray(raw.q) ? raw.q[0] : raw.q ?? '', page: Array.isArray(raw.page) ? raw.page[0] : raw.page });
  const base = sectionPath(region.key, 'search');
  const result = q.length >= 2 ? await getCatalog().search(q, ctx.catalog, page) : null;
  const movies = result?.ok ? result.data.results.filter((r) => r.mediaType === 'movie') : [];
  const shows = result?.ok ? result.data.results.filter((r) => r.mediaType === 'tv') : [];

  return (
    <div className="container-ff py-6">
      <Breadcrumbs items={[{ name: t('nav.home'), href: homePath(region.key) }, { name: t('search.title'), href: base }]} />
      <h1 className="mb-4 mt-4 font-display text-5xl tracking-wide" style={{ fontFamily: 'var(--font-display)' }}>
        {q ? t('search.resultsFor', { query: q }) : t('search.title')}
      </h1>
      <div className="mb-8 max-w-2xl">
        <SearchBar size="lg" defaultValue={q} autoFocus={!q} />
      </div>
      {q.length > 0 && q.length < 2 && <p className="text-muted">{t('search.typeMore')}</p>}
      {result && !result.ok && <ErrorState title={t('states.errorTitle')} body={t('states.sourceError')} />}
      {result?.ok && result.data.results.length === 0 && (
        <EmptyState title={t('search.noResults', { query: q })} body={t('search.noResultsHint')} />
      )}
      {movies.length > 0 && (
        <section aria-labelledby="r-movies" className="mb-10">
          <h2 id="r-movies" className="section-title mb-4">{t('search.movies')} <span className="text-muted">({movies.length})</span></h2>
          <MovieGrid items={movies} region={region.key} t={t} />
        </section>
      )}
      {shows.length > 0 && (
        <section aria-labelledby="r-tv" className="mb-10">
          <h2 id="r-tv" className="section-title mb-4">{t('search.tv')} <span className="text-muted">({shows.length})</span></h2>
          <MovieGrid items={shows} region={region.key} t={t} />
        </section>
      )}
      {result?.ok && (
        <Pagination page={result.data.page} totalPages={Math.min(result.data.totalPages, 20)} hrefFor={(p) => withQuery(base, { q, page: p > 1 ? p : null })} t={t} />
      )}
    </div>
  );
}
