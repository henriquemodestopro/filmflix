import 'server-only';
import type { RegionKey } from '@/config/regions';
import { genrePath, sectionPath, withQuery } from '@/lib/paths';
import { getPublishedLibrary } from '@/repositories/omdb-imports';
import type { CatalogContext, Paged, SourceResult, TitleSummary } from '@/types/catalog';
import type { TranslateFn } from '@/lib/i18n';
import { buildCollections, toSummaries } from './library';

export interface HomeRow {
  key: string;
  title: string;
  note?: string;
  href?: string;
  result: SourceResult<Paged<TitleSummary>>;
}

/** Fileiras da homepage montadas a partir dos títulos importados (modo OMDb). */
export async function libraryHomeRows(ctx: CatalogContext, region: RegionKey, t: TranslateFn): Promise<HomeRow[]> {
  const lib = await getPublishedLibrary();
  return buildCollections(lib, ctx.language).map((c) => {
    const results = toSummaries(c.items, ctx.region.apiRegion, ctx.language);
    const result = { ok: true as const, data: { page: 1, totalPages: 1, totalResults: results.length, results } };
    switch (c.kind) {
      case 'recent':
        return { key: c.key, title: t('home.libraryRecent'), note: t('home.libraryNote'), result };
      case 'top-movies':
        return { key: c.key, title: t('home.libraryTopMovies'), note: t('home.libraryTopNote'), href: withQuery(sectionPath(region, 'movies'), { sort: 'rating' }), result };
      case 'top-series':
        return { key: c.key, title: t('home.libraryTopSeries'), note: t('home.libraryTopNote'), href: withQuery(sectionPath(region, 'tv'), { sort: 'rating' }), result };
      default:
        return { key: c.key, title: c.genre!.name, href: genrePath(region, c.genre!.name, c.genre!.id), result };
    }
  });
}
