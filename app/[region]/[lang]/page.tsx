import Link from 'next/link';
import type { Metadata } from 'next';
import { getCatalog } from '@/services/catalog';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { websiteJsonLd } from '@/lib/seo/jsonld';
import { genrePath, homePath, sectionPath, withQuery } from '@/lib/paths';
import { buildHeroItems } from '@/features/home/hero-data';
import { HeroCarousel } from '@/components/HeroCarousel';
import { SearchBar } from '@/components/SearchBar';
import { ProviderFilter } from '@/components/ProviderFilter';
import { MovieCarousel, SectionHeader } from '@/components/MovieCarousel';
import { Recommendations } from '@/components/Recommendations';
import { AdSlot } from '@/components/AdSlot';
import { JsonLd } from '@/components/JsonLd';
import { ArticleCard } from '@/components/ArticleCard';
import { listPublishedArticles } from '@/repositories/articles';
import { listRecentlyAddedTitles } from '@/repositories/titles';
import { adFor, getActiveAds } from '@/repositories/ads';
import { DEFAULT_FILTERS } from '@/features/catalog/filters';
import { libraryHomeRows } from '@/features/omdb-import/home';

export const revalidate = 3600;

type Params = { params: Promise<{ region: string; lang: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { region, t } = await resolvePageContext(params);
  return buildMetadata({
    title: `FilmFlix — ${t('meta.slogan')}`,
    absoluteTitle: true,
    description: t('meta.description'),
    path: homePath(region.key),
    region,
    alternates: (r) => homePath(r),
  });
}

export default async function HomePage({ params }: Params) {
  const { region, locale, t, catalog: ctx } = await resolvePageContext(params);
  const catalog = getCatalog();
  const r = region.key;
  // Modo OMDb: fileiras com os títulos importados pelo painel, organizados por categoria.
  const libraryRows = catalog.mode === 'omdb' ? await libraryHomeRows(ctx, r, t) : [];

  const [showcase, trendingAll, trendingMovies, streamingNew, cinemas, trendingTv, free, topRated, genres, providers, articles, recent, ads] = await Promise.all([
    catalog.showcase && libraryRows.length === 0 ? catalog.showcase(ctx) : null,
    catalog.trending('all', 'week', ctx),
    catalog.trending('movie', 'day', ctx),
    catalog.streamingReleases('movie', ctx),
    catalog.nowPlaying(ctx),
    catalog.trending('tv', 'day', ctx),
    catalog.discover('movie', { ...DEFAULT_FILTERS, monetization: ['free', 'ads'] }, ctx),
    catalog.topRated('movie', ctx),
    catalog.genres('movie', ctx),
    catalog.providers('movie', ctx),
    listPublishedArticles(locale, 6),
    listRecentlyAddedTitles(locale, 20),
    getActiveAds(r, 'home'),
  ]);

  const hero = trendingAll.ok ? await buildHeroItems(trendingAll.data.results, ctx, locale) : [];
  const belowHero = adFor(ads, 'below-hero');
  const between = adFor(ads, 'between-sections');
  // Seções que a fonte atual não oferece (ex.: listas no modo OMDb) são omitidas na home.
  const offered = (res: { ok: boolean; error?: string }) => res.ok || res.error !== 'not_configured';

  return (
    <>
      <JsonLd data={websiteJsonLd(homePath(r), sectionPath(r, 'search'), locale)} />
      <h1 className="sr-only">FilmFlix — {t('meta.slogan')}</h1>
      {hero.length > 0 ? <HeroCarousel items={hero} /> : <div className="h-8" />}

      <section aria-labelledby="home-search" className="container-ff relative z-10 -mt-6 py-6">
        <div className="rounded-2xl border border-line bg-bg-2/90 p-5 backdrop-blur md:p-8">
          <h2 id="home-search" className="mb-4 text-xl font-bold md:text-2xl">{t('home.searchTitle')}</h2>
          <SearchBar size="lg" />
        </div>
      </section>

      {belowHero && <AdSlot placement="below-hero" slotId={belowHero.slotId} device={belowHero.device} className="container-ff" />}

      {providers.ok && providers.data.length > 0 && (
        <section aria-labelledby="home-providers" className="container-ff py-6">
          <SectionHeader id="home-providers" title={t('home.providersTitle')} note={t('home.providersHint')} href={sectionPath(r, 'providers')} seeAll={t('common.seeAll')} />
          <ProviderFilter providers={providers.data} />
        </section>
      )}

      {showcase && <MovieCarousel title={t('home.omdbShowcase')} note={t('home.omdbShowcaseNote')} result={showcase} region={r} t={t} />}
      {libraryRows.map((row) => (
        <MovieCarousel key={row.key} title={row.title} note={row.note} href={row.href} result={row.result} region={r} t={t} />
      ))}
      {offered(trendingMovies) && <MovieCarousel title={t('home.trendingMovies')} href={withQuery(sectionPath(r, 'movies'), { sort: 'trending' })} result={trendingMovies} region={r} t={t} />}
      {offered(streamingNew) && <MovieCarousel title={t('home.streamingReleases')} note={t('home.streamingReleasesNote')} href={sectionPath(r, 'new')} result={streamingNew} region={r} t={t} />}
      {offered(cinemas) && <MovieCarousel title={t('home.cinemaReleases')} href={sectionPath(r, 'new')} result={cinemas} region={r} t={t} />}
      {between && <AdSlot placement="between-sections" slotId={between.slotId} device={between.device} className="container-ff" />}
      {offered(trendingTv) && <MovieCarousel title={t('home.trendingTv')} href={withQuery(sectionPath(r, 'tv'), { sort: 'trending' })} result={trendingTv} region={r} t={t} />}
      {offered(trendingAll) && <MovieCarousel title={t('home.top10')} note={t('home.top10Method')} href={sectionPath(r, 'top-10')} result={trendingAll} region={r} t={t} ranked limit={10} />}
      {offered(free) && <MovieCarousel title={t('home.free')} href={sectionPath(r, 'free')} result={free} region={r} t={t} />}
      {offered(topRated) && libraryRows.length === 0 && <MovieCarousel title={t('home.topRated')} href={withQuery(sectionPath(r, 'movies'), { sort: 'rating' })} result={topRated} region={r} t={t} />}

      {genres.ok && genres.data.length > 0 && (
        <section aria-labelledby="home-genres" className="container-ff py-6">
          <SectionHeader id="home-genres" title={t('home.genres')} href={sectionPath(r, 'genres')} seeAll={t('common.seeAll')} />
          <ul className="flex flex-wrap gap-2">
            {genres.data.map((g) => (
              <li key={g.id}>
                <Link href={genrePath(r, g.name, g.id)} className="chip text-sm">{g.name}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Recommendations />

      {recent.length > 0 && (
        <MovieCarousel title={t('home.recentlyAdded')} result={{ ok: true, data: { page: 1, totalPages: 1, totalResults: recent.length, results: recent } }} region={r} t={t} />
      )}

      {articles.items.length > 0 && (
        <section aria-labelledby="home-news" className="container-ff py-6">
          <SectionHeader id="home-news" title={t('home.news')} href={sectionPath(r, 'blog')} seeAll={t('common.seeAll')} />
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {articles.items.slice(0, 3).map((a) => (
              <li key={a.id}><ArticleCard article={a} region={r} locale={locale} /></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
