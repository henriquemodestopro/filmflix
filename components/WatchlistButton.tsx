'use client';
import { Bookmark, BookmarkCheck, Heart } from 'lucide-react';
import { useUserLists } from '@/components/providers/UserListsProvider';
import { useI18n } from '@/components/providers/I18nProvider';
import type { MediaType } from '@/types/catalog';

interface ItemProps {
  id: number;
  type: MediaType;
  title: string;
  posterPath: string | null;
  year: number | null;
}

export function WatchlistButton({ item, variant = 'button' }: { item: ItemProps; variant?: 'button' | 'hero' }) {
  const { inWatchlist, toggleWatchlist, ready } = useUserLists();
  const { t } = useI18n();
  const active = ready && inWatchlist(item.type, item.id);
  return (
    <button
      type="button"
      onClick={() => toggleWatchlist(item)}
      aria-pressed={active}
      className={variant === 'hero' ? 'btn btn-ghost' : 'btn btn-ghost'}
    >
      {active ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
      {active ? t('hero.inList') : t('hero.addToList')}
    </button>
  );
}

export function FavoriteButton({ item, compact = false }: { item: ItemProps; compact?: boolean }) {
  const { isFavorite, toggleFavorite, ready } = useUserLists();
  const { t } = useI18n();
  const active = ready && isFavorite(item.type, item.id);
  const label = active ? t('card.removeFavorite') : t('card.addFavorite');
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(item);
      }}
      aria-pressed={active}
      aria-label={`${label}: ${item.title}`}
      title={label}
      className={
        compact
          ? 'grid size-9 place-items-center rounded-full bg-black/60 backdrop-blur transition hover:bg-black/80'
          : 'btn btn-ghost'
      }
    >
      <Heart className={`size-4 ${active ? 'fill-accent text-accent' : 'text-white'}`} aria-hidden />
      {!compact && label}
    </button>
  );
}
