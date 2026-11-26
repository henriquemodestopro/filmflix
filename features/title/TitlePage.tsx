import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Calendar, Clock, Globe2 } from 'lucide-react';
import { getStreamingService } from '@/services/streaming';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata, whereToWatchTitle } from '@/lib/seo/metadata';
import { titleJsonLd } from '@/lib/seo/jsonld';
import { absoluteUrl, genrePath, homePath, seasonPath, sectionPath } from '@/lib/paths';
import { skipOptimization, tmdbImage } from '@/lib/images';
import { regionIn } from '@/config/regions';
import { titleFaq, titleMetaDescription } from './title-seo';
import { formatDate, formatRuntime } from '@/utils/format';
import type { MediaType } from '@/types/catalog';
import { getSeoOverride } from '@/repositories/seo';
import { getAffiliateLinks } from '@/repositories/affiliates';
import { listArticlesForTitle } from '@/repositories/articles';
import { adFor, getActiveAds } from '@/repositories/ads';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { PosterImage } from '@/components/PosterImage';
import { RatingBadge } from '@/components/RatingBadge';
import { TrailerModal } from '@/components/TrailerModal';
import { FavoriteButton, WatchlistButton } from '@/components/WatchlistButton';
import { ShareButton } from '@/components/ShareButton';
import { WhereToWatch } from '@/components/WhereToWatch';
import { MovieCarousel } from '@/components/MovieCarousel';
import { JsonLd } from '@/components/JsonLd';
import { ErrorState } from '@/components/states';
import { ViewTracker } from '@/components/ViewTracker';
import { WatchedToggle } from '@/components/WatchedToggle';
import { AdSlot } from '@/components/AdSlot';
import { ArticleCard } from '@/components/ArticleCard';
import { alternatePaths, loadTitle } from './load';

export type TitleRouteProps = { params: Promise<{ region: string; lang: string; slug: string }> };

export async function titleMetadata(type: MediaType, { params }: TitleRouteProps): Promise<Metadata> {
  const ctx = await resolvePageContext(params);
  const { slug } = await params;
  const loaded = await loadTitle(ctx, type, slug);
  if (loaded.kind !== 'ok') return { title: ctx.t('states.errorTitle'), robots: { index: false } };
  const d = loaded.data;
  const [alts, override, offers] = await Promise.all([
    alternatePaths(type, d.id),
    getSeoOverride(type, String(d.id), ctx.region.key),
    getStreamingService().getOffers({ mediaType: type, tmdbId: d.id, apiRegion: ctx.region.apiRegion, currency: ctx.region.currency }).catch(() => null),
  ]);
  // Description própria com as plataformas reais (em vez da sinopse da TMDB cortada).
  const fallbackDesc = titleMetaDescription(d, offers, ctx.locale, regionIn(ctx.region, ctx.locale));
  return buildMetadata({
    title: override?.metaTitle ?? whereToWatchTitle(ctx.locale, d.title, d.year),
    absoluteTitle: true,
    description: override?.metaDescription ?? fallbackDesc,
    path: loaded.canonicalPath,
    region: ctx.region,
    alternates: (r) => alts[r] ?? null,
    image: override?.ogImage ?? tmdbImage(d.backdropPath ?? d.posterPath, 'w1280'),
    type: type === 'movie' ? 'video.movie' : 'video.tv_show',
    noindex: override?.noindex ?? false,
    nofollow: override?.nofollow ?? false,
  });
}

export async function TitlePage({ type, params }: { type: MediaType } & TitleRouteProps) {
  const ctx = await resolvePageContext(params);
  const { slug } = await params;
  const { t, region, locale } = ctx;
  const loaded = await loadTitle(ctx, type, slug);
  if (loaded.kind !== 'ok') {
    return (
      <div className="container-ff py-16">
        <ErrorState title={t('states.errorTitle')} body={t('states.sourceError')} />
      </div>
    );
  }
  const d = loaded.data;
  const r = region.key;
  const [offers, affiliates, articles, ads] = await Promise.all([
    getStreamingService().getOffers({ mediaType: type, tmdbId: d.id, apiRegion: region.apiRegion, currency: region.currency }),
    getAffiliateLinks(r),
    listArticlesForTitle(locale, type, d.id),
    getActiveAds(r, type),
  ]);
  const detailAd = adFor(ads, 'detail');
  const backdrop = tmdbImage(d.backdropPath, 'w1280');
  const listSection = type === 'movie' ? 'movies' : 'tv';
  const runtime = formatRuntime(d.runtime, locale);
  const crumbs = [
    { name: t('nav.home'), href: homePath(r) },
    { name: t(`pages.${listSection}.title`), href: sectionPath(r, listSection) },
    { name: d.title, href: loaded.canonicalPath },
  ];
  const listItem = { id: d.id, type, title: d.title, posterPath: d.posterPath, year: d.year };
  const faq = titleFaq(d, offers, locale, regionIn(region, locale));
  const pt = locale === 'pt-BR';

  return (
    <article>
      <ViewTracker itemId={d.id} type={type} name={d.title} />
      <JsonLd data={titleJsonLd(d, loaded.canonicalPath, locale, { offers: offers.offers, apiRegion: region.apiRegion })} />

      <div className="relative -mt-16 overflow-hidden">
        {backdrop && (
          <Image src={backdrop} alt="" fill priority sizes="100vw" unoptimized={skipOptimization(backdrop)} className="object-cover object-top opacity-40" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/80 to-bg/30" />
        <div className="container-ff relative pb-10 pt-24 md:pt-32">
          <Breadcrumbs items={crumbs} />
          <div className="mt-6 grid gap-8 md:grid-cols-[260px_1fr] lg:grid-cols-[300px_1fr]">
            <div className="mx-auto w-48 md:mx-0 md:w-full">
              <PosterImage path={d.posterPath} alt={t('card.poster', { title: d.title })} size="w500" priority sizes="(min-width:768px) 300px, 192px" className="shadow-[var(--shadow-poster)]" />
            </div>
            <div>
              <h1 className="font-display text-5xl leading-none tracking-wide md:text-7xl" style={{ fontFamily: 'var(--font-display)' }}>
                {d.title} {d.year && <span className="text-muted">({d.year})</span>}
              </h1>
              {d.originalTitle && d.originalTitle !== d.title && (
                <p className="mt-2 text-sm text-muted">{t('title.original')}: <span lang={d.originalLanguage ?? undefined}>{d.originalTitle}</span></p>
              )}
              {d.tagline && <p className="mt-3 italic text-zinc-300">{d.tagline}</p>}
              <ul className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-zinc-300">
                <li><RatingBadge value={d.rating} source={d.ratingSource} size="md" /></li>
                {d.externalRatings?.map((x) => (
                  <li key={x.source} className="text-sm" title={t('title.otherRatings')}>
                    <span className="font-semibold">{x.value}</span> <span className="text-muted">{x.source}</span>
                  </li>
                ))}
                {runtime && <li className="inline-flex items-center gap-1"><Clock className="size-4" aria-hidden /> {runtime}</li>}
                {d.certification && <li><span className="rounded border border-zinc-500 px-1.5 py-0.5 text-xs" title={t('title.certification')}>{d.certification}</span></li>}
                {type === 'tv' && d.firstAirDate && <li className="inline-flex items-center gap-1"><Calendar className="size-4" aria-hidden /> {formatDate(d.firstAirDate, locale)}</li>}
                {d.countries.length > 0 && <li className="inline-flex items-center gap-1"><Globe2 className="size-4" aria-hidden /> {d.countries.map((c) => c.name).join(', ')}</li>}
              </ul>
              {d.genres.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-2" aria-label={t('title.genres')}>
                  {d.genres.map((g) => (
                    <li key={g.id}><Link href={genrePath(r, g.name, g.id)} className="chip">{g.name}</Link></li>
                  ))}
                </ul>
              )}
              <div className="mt-6 flex flex-wrap gap-3">
                <a href="#onde-assistir" className="btn btn-primary">{t('hero.whereToWatch')}</a>
                {d.trailer && <TrailerModal videoKey={d.trailer.key} title={d.title} />}
                <WatchlistButton item={listItem} />
                <FavoriteButton item={listItem} />
                <WatchedToggle type={type} id={d.id} />
                <ShareButton title={d.title} url={absoluteUrl(loaded.canonicalPath)} />
              </div>
              <section className="mt-8 max-w-3xl" aria-labelledby="ov">
                <h2 id="ov" className="text-lg font-bold">{t('title.overview')}</h2>
                <p className="mt-2 leading-relaxed text-zinc-300">{d.overview || t('title.noOverview')}</p>
              </section>
              <dl className="mt-6 grid max-w-3xl gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
                {d.directors.length > 0 && (<div><dt className="text-muted">{t('title.director')}</dt><dd>{d.directors.join(', ')}</dd></div>)}
                {d.creators.length > 0 && (<div><dt className="text-muted">{t('title.creators')}</dt><dd>{d.creators.join(', ')}</dd></div>)}
                {type === 'tv' && d.status && (<div><dt className="text-muted">{t('title.status')}</dt><dd>{d.status}</dd></div>)}
                {type === 'tv' && d.numberOfSeasons != null && (<div><dt className="text-muted">{t('title.seasons')}</dt><dd>{d.numberOfSeasons}{d.numberOfEpisodes ? ` · ${t('title.episodesCount', { n: d.numberOfEpisodes })}` : ''}</dd></div>)}
                {type === 'tv' && d.lastEpisode && (<div><dt className="text-muted">{t('title.lastEpisode')}</dt><dd>T{d.lastEpisode.seasonNumber}E{d.lastEpisode.episodeNumber} — {d.lastEpisode.name} {d.lastEpisode.airDate && `(${formatDate(d.lastEpisode.airDate, locale)})`}</dd></div>)}
                {type === 'tv' && d.nextEpisode && (<div><dt className="text-muted">{t('title.nextEpisode')}</dt><dd>T{d.nextEpisode.seasonNumber}E{d.nextEpisode.episodeNumber} — {d.nextEpisode.name} {d.nextEpisode.airDate && `(${formatDate(d.nextEpisode.airDate, locale)})`}</dd></div>)}
              </dl>
            </div>
          </div>
        </div>
      </div>

      <div className="container-ff space-y-10 py-6">
        <WhereToWatch
          result={offers}
          title={d.title}
          titleId={d.id}
          titleType={type}
          affiliates={affiliates.map((a) => ({ providerName: a.providerName, url: a.url }))}
        />

        {detailAd && <AdSlot placement="detail" slotId={detailAd.slotId} device={detailAd.device} />}

        {type === 'tv' && d.seasons.length > 0 && (
          <section aria-labelledby="seasons">
            <h2 id="seasons" className="section-title mb-4">{t('title.seasons')}</h2>
            <ul className="scroll-row auto-cols-[40%] sm:auto-cols-[24%] lg:auto-cols-[14%]">
              {d.seasons.map((s) => (
                <li key={s.seasonNumber}>
                  <Link href={seasonPath(r, d.title, d.id, s.seasonNumber)} className="group block">
                    <PosterImage path={s.posterPath ?? d.posterPath} alt={`${d.title} — ${s.name}`} size="w342" />
                    <p className="mt-2 text-sm font-semibold group-hover:text-white">{s.name}</p>
                    <p className="text-xs text-muted">
                      {s.episodeCount != null && t('title.episodesCount', { n: s.episodeCount })}
                      {s.airDate && ` · ${s.airDate.slice(0, 4)}`}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">{t('title.episodesNote')}</p>
          </section>
        )}

        {d.cast.length > 0 && (
          <section aria-labelledby="cast">
            <h2 id="cast" className="section-title mb-4">{t('title.cast')}</h2>
            <ul className="scroll-row auto-cols-[30%] sm:auto-cols-[18%] lg:auto-cols-[10%]">
              {d.cast.map((c) => {
                const img = tmdbImage(c.profilePath, 'w185');
                return (
                  <li key={`${c.id}-${c.character}`} className="text-center">
                    <div className="relative mx-auto aspect-square w-full overflow-hidden rounded-full bg-card">
                      {img && <Image src={img} alt={c.name} fill sizes="120px" unoptimized={skipOptimization(img)} className="object-cover" />}
                    </div>
                    <p className="mt-2 line-clamp-1 text-sm font-semibold">{c.name}</p>
                    {c.character && <p className="line-clamp-1 text-xs text-muted">{c.character}</p>}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {faq.length > 0 && (
          <section aria-labelledby="faq" className="max-w-3xl">
            <h2 id="faq" className="section-title mb-4">{pt ? `Perguntas frequentes sobre ${d.title}` : `${d.title}: frequently asked questions`}</h2>
            <dl className="divide-y divide-line rounded-xl border border-line">
              {faq.map((f) => (
                <div key={f.q} className="p-4">
                  <dt className="font-semibold">{f.q}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-zinc-300">{f.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {articles.length > 0 && (
          <section aria-labelledby="articles">
            <h2 id="articles" className="section-title mb-4">{t('title.articles')}</h2>
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {articles.map((a) => <li key={a.id}><ArticleCard article={a} region={r} locale={locale} /></li>)}
            </ul>
          </section>
        )}
      </div>

      {d.recommendations.length > 0 && (
        <MovieCarousel title={t('title.recommendations')} result={{ ok: true, data: { page: 1, totalPages: 1, totalResults: d.recommendations.length, results: d.recommendations } }} region={r} t={t} />
      )}
      {d.similar.length > 0 && (
        <MovieCarousel title={t('title.related')} result={{ ok: true, data: { page: 1, totalPages: 1, totalResults: d.similar.length, results: d.similar } }} region={r} t={t} />
      )}
    </article>
  );
}
