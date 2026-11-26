import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getCatalog } from '@/services/catalog';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { homePath, seasonPath, sectionPath } from '@/lib/paths';
import { skipOptimization, tmdbImage } from '@/lib/images';
import { formatDate, formatRuntime } from '@/utils/format';
import { truncate } from '@/utils/text';
import { loadTitle } from '@/features/title/load';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { EmptyState, ErrorState } from '@/components/states';
import { EpisodeWatchedToggle } from '@/components/WatchedToggle';
import { RatingBadge } from '@/components/RatingBadge';

export const revalidate = 43200;
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ region: string; lang: string; slug: string; season: string }> };

function parseSeason(raw: string): number | null {
  const m = /^(temporada|season)-(\d{1,3})$/.exec(raw);
  return m ? Number(m[2]) : null;
}

async function load(props: Props) {
  const ctx = await resolvePageContext(props.params);
  const { slug, season } = await props.params;
  const n = parseSeason(season);
  if (n == null) notFound();
  const loaded = await loadTitle(ctx, 'tv', slug, `/${season}`);
  if (loaded.kind !== 'ok') return { ctx, n, loaded, season: null } as const;
  const expected = seasonPath(ctx.region.key, loaded.data.title, loaded.data.id, n);
  if (!expected.endsWith(`/${season}`)) permanentRedirect(expected);
  const s = await getCatalog().season(loaded.data.id, n, ctx.catalog);
  if (!s.ok && s.error === 'not_found') notFound();
  return { ctx, n, loaded, season: s } as const;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { ctx, n, loaded } = await load(props);
  if (loaded.kind !== 'ok') return { robots: { index: false } };
  const d = loaded.data;
  const label = ctx.t('title.season', { n });
  return buildMetadata({
    title: `${d.title}: ${label}`,
    description: truncate(d.seasons.find((s) => s.seasonNumber === n)?.overview || d.overview, 155),
    path: seasonPath(ctx.region.key, d.title, d.id, n),
    region: ctx.region,
  });
}

export default async function SeasonPage(props: Props) {
  const { ctx, n, loaded, season } = await load(props);
  const { t, region, locale } = ctx;
  if (loaded.kind !== 'ok' || !season || !season.ok) {
    return <div className="container-ff py-16"><ErrorState title={t('states.errorTitle')} body={t('states.sourceError')} /></div>;
  }
  const d = loaded.data;
  const s = season.data;
  const r = region.key;
  return (
    <div className="container-ff py-6">
      <Breadcrumbs
        items={[
          { name: t('nav.home'), href: homePath(r) },
          { name: t('pages.tv.title'), href: sectionPath(r, 'tv') },
          { name: d.title, href: loaded.canonicalPath },
          { name: t('title.season', { n }), href: seasonPath(r, d.title, d.id, n) },
        ]}
      />
      <h1 className="mt-4 font-display text-5xl tracking-wide" style={{ fontFamily: 'var(--font-display)' }}>
        {d.title} — {s.name || t('title.season', { n })}
      </h1>
      {s.airDate && <p className="mt-1 text-sm text-muted">{formatDate(s.airDate, locale)}</p>}
      {s.overview && <p className="mt-3 max-w-3xl text-zinc-300">{s.overview}</p>}

      <nav aria-label={t('title.seasons')} className="mt-6 flex flex-wrap gap-2">
        {d.seasons.map((x) => (
          <Link key={x.seasonNumber} href={seasonPath(r, d.title, d.id, x.seasonNumber)} className="chip" data-active={x.seasonNumber === n} aria-current={x.seasonNumber === n ? 'page' : undefined}>
            {t('title.season', { n: x.seasonNumber })}
          </Link>
        ))}
      </nav>

      <h2 className="section-title mb-4 mt-8">{t('title.episodes')}</h2>
      {s.episodes.length === 0 ? (
        <EmptyState title={t('states.emptyTitle')} />
      ) : (
        <ol className="space-y-3">
          {s.episodes.map((e) => {
            const still = tmdbImage(e.stillPath, 'w300');
            const label = `T${n}E${e.episodeNumber} ${e.name}`;
            return (
              <li key={e.episodeNumber} className="flex gap-4 rounded-xl border border-line bg-card p-3">
                <div className="relative hidden aspect-video w-40 shrink-0 overflow-hidden rounded-lg bg-bg-2 sm:block">
                  {still && <Image src={still} alt="" fill sizes="160px" unoptimized={skipOptimization(still)} className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{e.episodeNumber}. {e.name}</p>
                  <p className="text-xs text-muted">
                    {[formatDate(e.airDate, locale), formatRuntime(e.runtime, locale)].filter(Boolean).join(' · ')}{' '}
                    {e.rating != null && <RatingBadge value={e.rating} source={d.ratingSource} />}
                  </p>
                  {e.overview && <p className="mt-1 line-clamp-3 text-sm text-zinc-300">{e.overview}</p>}
                </div>
                <EpisodeWatchedToggle tvId={d.id} season={n} episode={e.episodeNumber} label={label} />
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-6 text-xs text-muted">{t('title.episodesNote')}</p>
      <Link href={`${loaded.canonicalPath}#onde-assistir`} className="btn btn-primary mt-4">{t('hero.whereToWatch')}</Link>
    </div>
  );
}
