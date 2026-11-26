import type { Metadata } from 'next';
import { getCatalog } from '@/services/catalog';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { homePath, sectionPath } from '@/lib/paths';
import { MovieCarousel } from '@/components/MovieCarousel';
import { PageHeader } from '@/features/catalog/SimplePage';

export const revalidate = 3600;
type Props = { params: Promise<{ region: string; lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, region, locale } = await resolvePageContext(params);
  return buildMetadata({
    title: t('pages.new.title'),
    description: t('pages.new.description', { region: region.name[locale === 'pt-BR' ? 'pt-BR' : 'en-US'] }),
    path: sectionPath(region.key, 'new'),
    region,
    alternates: (r) => sectionPath(r, 'new'),
  });
}

/** Lançamentos: cinemas (now_playing/upcoming da região) separados de streaming. */
export default async function NewReleasesPage({ params }: Props) {
  const { t, region, locale, catalog: ctx } = await resolvePageContext(params);
  const c = getCatalog();
  const [streamingMovies, streamingTv, cinemas, upcoming] = await Promise.all([
    c.streamingReleases('movie', ctx),
    c.streamingReleases('tv', ctx),
    c.nowPlaying(ctx),
    c.upcoming(ctx),
  ]);
  const r = region.key;
  return (
    <>
      <PageHeader
        title={t('pages.new.title')}
        intro={t('pages.new.description', { region: region.name[locale === 'pt-BR' ? 'pt-BR' : 'en-US'] })}
        crumbs={[{ name: t('nav.home'), href: homePath(r) }, { name: t('pages.new.title'), href: sectionPath(r, 'new') }]}
      />
      <MovieCarousel title={`${t('pages.new.streaming')} — ${t('nav.movies')}`} note={t('home.streamingReleasesNote')} result={streamingMovies} region={r} t={t} />
      <MovieCarousel title={`${t('pages.new.streaming')} — ${t('nav.tv')}`} note={t('home.streamingReleasesNote')} result={streamingTv} region={r} t={t} />
      <MovieCarousel title={t('pages.new.cinemas')} result={cinemas} region={r} t={t} />
      <MovieCarousel title={t('pages.new.upcoming')} result={upcoming} region={r} t={t} />
    </>
  );
}
