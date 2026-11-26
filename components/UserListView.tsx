'use client';
import Image from 'next/image';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useUserLists } from '@/components/providers/UserListsProvider';
import { EmptyState } from '@/components/states';
import { GridSkeleton } from '@/components/LoadingSkeleton';
import { skipOptimization, tmdbImage } from '@/lib/images';
import { sectionPath, titlePath } from '@/lib/paths';

export function UserListView({ list }: { list: 'favorites' | 'watchlist' }) {
  const { t, region } = useI18n();
  const { state, ready, user, toggleFavorite, toggleWatchlist } = useUserLists();
  if (!ready) return <GridSkeleton count={6} />;
  const items = state[list];
  const remove = list === 'favorites' ? toggleFavorite : toggleWatchlist;
  return (
    <>
      <p className="mb-6 text-sm text-muted">
        {user ? t('lists.syncedNote') : (<>{t('lists.localNote')} <Link className="underline hover:text-white" href={sectionPath(region, 'login')}>{t('nav.login')}</Link></>)}
      </p>
      {items.length === 0 ? (
        <EmptyState
          title={list === 'favorites' ? t('lists.emptyFavorites') : t('lists.emptyWatchlist')}
          action={<Link href={sectionPath(region, 'popular')} className="btn btn-primary">{t('nav.popular')}</Link>}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {items.map((i) => {
            const src = tmdbImage(i.posterPath, 'w342');
            return (
              <li key={`${i.type}-${i.id}`} className="group relative">
                <Link href={titlePath(region, i.type, i.title, i.id)} className="block">
                  <div className="relative aspect-[2/3] overflow-hidden rounded-[var(--radius-card)] bg-card">
                    {src && <Image src={src} alt={t('card.poster', { title: i.title })} fill sizes="(min-width:1024px) 15vw, 45vw" unoptimized={skipOptimization(src)} className="object-cover" />}
                  </div>
                  <p className="mt-2 line-clamp-1 text-sm font-semibold">{i.title}</p>
                  <p className="text-xs text-muted">{i.type === 'movie' ? t('common.movie') : t('common.tv')}{i.year ? ` · ${i.year}` : ''}</p>
                </Link>
                <button
                  type="button"
                  onClick={() => remove({ id: i.id, type: i.type, title: i.title, posterPath: i.posterPath, year: i.year })}
                  className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-black/70 hover:bg-accent"
                  aria-label={`${t('common.delete')}: ${i.title}`}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
