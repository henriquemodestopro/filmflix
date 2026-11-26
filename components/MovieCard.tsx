import Link from 'next/link';
import type { RegionKey } from '@/config/regions';
import type { TranslateFn } from '@/lib/i18n';
import { titlePath } from '@/lib/paths';
import type { TitleSummary } from '@/types/catalog';
import { PosterImage } from './PosterImage';
import { RatingBadge } from './RatingBadge';
import { FavoriteButton } from './WatchlistButton';

const NEW_DAYS = 30;

/** "Novo" somente se a data real de lançamento estiver nos últimos 30 dias (e não no futuro). */
export function isRecentRelease(date: string | null, now = Date.now()): boolean {
  if (!date) return false;
  const ts = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(ts)) return false;
  const diff = now - ts;
  return diff >= 0 && diff <= NEW_DAYS * 86_400_000;
}

export interface TitleCardProps {
  item: TitleSummary;
  region: RegionKey;
  t: TranslateFn;
  priority?: boolean;
  rank?: number;
  providers?: string[];
  /** Botão de favorito no card. Desligado nos carrosséis da home para manter o HTML leve. */
  favorite?: boolean;
}

/** Card de filme/série (MovieCard e TVShowCard compartilham o layout). */
export function MovieCard({ item, region, t, priority, rank, providers, favorite = true }: TitleCardProps) {
  const href = titlePath(region, item.mediaType, item.title, item.id);
  const typeLabel = item.mediaType === 'movie' ? t('common.movie') : t('common.tv');
  return (
    <article className="group relative">
      <Link href={href} className="block rounded-[var(--radius-card)]" aria-label={`${item.title}${item.year ? ` (${item.year})` : ''} — ${typeLabel}`}>
        <div className="relative transition duration-200 group-hover:-translate-y-1 group-hover:shadow-[var(--shadow-poster)]">
          <PosterImage path={item.posterPath} alt={t('card.poster', { title: item.title })} priority={priority} />
          <div className="pointer-events-none absolute inset-0 rounded-[var(--radius-card)] ring-1 ring-inset ring-white/10 transition group-hover:ring-white/30" />
          {rank != null && (
            <span className="absolute bottom-1 left-2 font-display text-6xl leading-none text-white drop-shadow-[0_2px_6px_rgba(0,0,0,.9)]" style={{ fontFamily: 'var(--font-display)' }} aria-hidden>
              {rank}
            </span>
          )}
          <div className="absolute left-2 top-2 flex gap-1">
            <span className="rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-200">{typeLabel}</span>
            {isRecentRelease(item.releaseDate) && (
              <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">{t('common.new')}</span>
            )}
          </div>
        </div>
        <h3 className="mt-2 line-clamp-1 text-sm font-semibold group-hover:text-white">{item.title}</h3>
      </Link>
      <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
        {item.year && <span>{item.year}</span>}
        <RatingBadge value={item.rating} source={item.ratingSource} />
      </div>
      {providers && providers.length > 0 && <p className="mt-0.5 line-clamp-1 text-xs text-muted">{providers.join(' · ')}</p>}
      {favorite && (
        <div className="absolute right-2 top-2 opacity-100 md:opacity-0 md:transition md:group-hover:opacity-100 md:focus-within:opacity-100">
          <FavoriteButton compact item={{ id: item.id, type: item.mediaType, title: item.title, posterPath: item.posterPath, year: item.year }} />
        </div>
      )}
    </article>
  );
}

export function TVShowCard(props: TitleCardProps) {
  return <MovieCard {...props} />;
}
