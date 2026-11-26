'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useUserLists } from '@/components/providers/UserListsProvider';
import { SectionHeaderClient } from '@/components/SectionHeaderClient';
import { RowSkeleton } from '@/components/LoadingSkeleton';
import { skipOptimization, tmdbImage } from '@/lib/images';
import { titlePath, withQuery } from '@/lib/paths';
import type { TitleSummary } from '@/types/catalog';

/**
 * Recomendações sem IA paga: semente = item mais recente da lista/favoritos
 * (recomendações TMDB do título) + gêneros e plataformas preferidos + popularidade.
 * Itens já na lista ou assistidos são excluídos.
 */
export function Recommendations() {
  const { t, region } = useI18n();
  const { state, ready } = useUserLists();
  const [items, setItems] = useState<TitleSummary[] | null>(null);

  const seed = state.watchlist[0] ?? state.favorites[0] ?? null;
  const genres = state.favoriteGenres.join(',');
  const providers = state.favoriteProviders.join(',');
  const exclude = [...state.watchlist, ...state.favorites].map((i) => `${i.type}:${i.id}`).concat(state.watched);

  const hasSignal = Boolean(seed || genres || providers);
  const excludeKey = exclude.join(',');

  useEffect(() => {
    if (!ready || !hasSignal) return;
    const ctrl = new AbortController();
    fetch(withQuery('/api/recommendations', { region, seed: seed ? `${seed.type}:${seed.id}` : null, genres, providers }), { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { results: [] }))
      .then((d: { results: TitleSummary[] }) => {
        const ex = new Set(excludeKey.split(','));
        setItems(d.results.filter((x) => !ex.has(`${x.mediaType}:${x.id}`)).slice(0, 18));
      })
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [ready, hasSignal, region, seed?.type, seed?.id, genres, providers, excludeKey, seed]);

  if (!ready || !hasSignal) return null;
  return (
    <section aria-labelledby="sec-recommended" className="container-ff py-6">
      <SectionHeaderClient id="sec-recommended" title={t('home.recommended')} note={t('home.recommendedHint')} />
      {items === null ? (
        <RowSkeleton />
      ) : items.length === 0 ? null : (
        <ul className="scroll-row auto-cols-[42%] sm:auto-cols-[28%] md:auto-cols-[21%] lg:auto-cols-[15.5%] xl:auto-cols-[13.5%]">
          {items.map((it) => {
            const src = tmdbImage(it.posterPath, 'w342');
            return (
              <li key={`${it.mediaType}-${it.id}`}>
                <Link href={titlePath(region, it.mediaType, it.title, it.id)} className="group block">
                  <div className="relative aspect-[2/3] overflow-hidden rounded-[var(--radius-card)] bg-card">
                    {src && <Image src={src} alt={t('card.poster', { title: it.title })} fill sizes="(min-width:1024px) 15vw, 45vw" unoptimized={skipOptimization(src)} className="object-cover transition group-hover:scale-[1.03]" />}
                  </div>
                  <p className="mt-2 line-clamp-1 text-sm font-semibold">{it.title}</p>
                  {it.year && <p className="text-xs text-muted">{it.year}</p>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
