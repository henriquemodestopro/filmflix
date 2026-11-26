'use client';
import { ChevronLeft, ChevronRight, Clock, Pause, Play, Tv } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { RatingBadge } from '@/components/RatingBadge';
import { TrailerModal } from '@/components/TrailerModal';
import { WatchlistButton } from '@/components/WatchlistButton';
import { skipOptimization, tmdbImage } from '@/lib/images';
import type { MediaType, RatingSource } from '@/types/catalog';

export interface HeroItem {
  id: number;
  type: MediaType;
  title: string;
  year: number | null;
  rating: number | null;
  ratingSource: RatingSource;
  runtimeLabel: string | null;
  genres: string[];
  certification: string | null;
  overview: string;
  backdropPath: string | null;
  posterPath: string | null;
  providers: string[];
  trailerKey: string | null;
  href: string;
}

const INTERVAL = 8000;

/** Hero cinematográfico com autoplay pausável, controles e indicadores acessíveis. */
export function HeroCarousel({ items }: { items: HeroItem[] }) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const count = items.length;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- respeita preferência do sistema na montagem
      setPlaying(false);
    }
  }, []);

  useEffect(() => {
    if (!playing || hovered || count < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), INTERVAL);
    return () => clearInterval(id);
  }, [playing, hovered, count]);

  const go = useCallback((d: number) => setIndex((i) => (i + d + count) % count), [count]);

  if (count === 0) return null;
  const item = items[index]!;
  const backdrop = tmdbImage(item.backdropPath, 'w1280');

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('hero.whereToWatch')}
      className="relative -mt-16 min-h-[78vh] overflow-hidden md:min-h-[86vh]"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setHovered(true)}
      onBlurCapture={() => setHovered(false)}
    >
      {items.map((it, i) => {
        const src = tmdbImage(it.backdropPath, 'w1280');
        return src ? (
          <Image
            key={it.id}
            src={src}
            alt=""
            fill
            priority={i === 0}
            sizes="100vw"
            unoptimized={skipOptimization(src)}
            className={`object-cover object-top transition-opacity duration-700 ${i === index ? 'opacity-100' : 'opacity-0'}`}
          />
        ) : null;
      })}
      {!backdrop && <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 to-black" />}
      <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/75 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/20 to-black/40" />

      <div className="container-ff relative flex min-h-[78vh] flex-col justify-end pb-16 pt-28 md:min-h-[86vh] md:pb-24">
        <div
          key={item.id}
          className="max-w-2xl motion-safe:animate-[fadeIn_.6s_ease]"
          role="group"
          aria-roledescription="slide"
          aria-label={t('common.slide', { n: index + 1 })}
        >
          <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-300">
            <span className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide">
              {item.type === 'movie' ? t('common.movie') : <><Tv className="size-3" aria-hidden /> {t('common.tv')}</>}
            </span>
            {item.year && <span>{item.year}</span>}
            <RatingBadge value={item.rating} source={item.ratingSource} size="md" />
            {item.runtimeLabel && (
              <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden /> {item.runtimeLabel}</span>
            )}
            {item.certification && <span className="rounded border border-zinc-500 px-1.5 text-xs">{item.certification}</span>}
            {item.genres.length > 0 && <span>{item.genres.slice(0, 3).join(' · ')}</span>}
          </p>
          <h2 className="font-display text-5xl leading-[0.95] tracking-wide md:text-7xl lg:text-8xl" style={{ fontFamily: 'var(--font-display)' }}>
            {item.title}
          </h2>
          {item.overview && <p className="mt-4 line-clamp-3 max-w-xl text-base text-zinc-300 md:text-lg">{item.overview}</p>}
          {item.providers.length > 0 && (
            <p className="mt-4 text-sm text-zinc-300">
              <span className="text-muted">{t('hero.whereToWatch')}: </span>
              {item.providers.slice(0, 4).join(' · ')}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={`${item.href}#onde-assistir`} className="btn btn-primary">
              {t('hero.whereToWatch')}
            </Link>
            {item.trailerKey && <TrailerModal videoKey={item.trailerKey} title={item.title} />}
            <WatchlistButton variant="hero" item={{ id: item.id, type: item.type, title: item.title, posterPath: item.posterPath, year: item.year }} />
          </div>
        </div>

        {count > 1 && (
          <div className="mt-10 flex items-center gap-3">
            <button type="button" onClick={() => go(-1)} className="grid size-10 place-items-center rounded-full border border-white/20 hover:bg-white/10" aria-label={t('common.previous')}>
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button type="button" onClick={() => setPlaying((p) => !p)} className="grid size-10 place-items-center rounded-full border border-white/20 hover:bg-white/10" aria-label={playing ? t('common.pause') : t('common.play')} aria-pressed={!playing}>
              {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
            </button>
            <button type="button" onClick={() => go(1)} className="grid size-10 place-items-center rounded-full border border-white/20 hover:bg-white/10" aria-label={t('common.next')}>
              <ChevronRight className="size-5" aria-hidden />
            </button>
            <div className="ml-2 flex gap-2" role="tablist" aria-label={t('hero.whereToWatch')}>
              {items.map((it, i) => (
                <button
                  key={it.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`${t('common.slide', { n: i + 1 })}: ${it.title}`}
                  onClick={() => setIndex(i)}
                  className="grid h-6 place-items-center"
                >
                  <span className={`block h-1 rounded-full transition-all ${i === index ? 'w-8 bg-accent' : 'w-4 bg-white/40 hover:bg-white/70'}`} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <p className="sr-only" aria-live={playing ? 'off' : 'polite'}>{item.title}</p>
    </section>
  );
}
