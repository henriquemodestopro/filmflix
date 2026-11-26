'use client';
import { Check, Eye } from 'lucide-react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useUserLists } from '@/components/providers/UserListsProvider';
import type { MediaType } from '@/types/catalog';

export function WatchedToggle({ type, id }: { type: MediaType; id: number }) {
  const { t } = useI18n();
  const { isWatched, toggleWatched, ready } = useUserLists();
  const on = ready && isWatched(type, id);
  return (
    <button type="button" className="btn btn-ghost" aria-pressed={on} onClick={() => toggleWatched(type, id)}>
      {on ? <Check className="size-4 text-green-400" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      {on ? t('title.watched') : t('title.markWatched')}
    </button>
  );
}

export function EpisodeWatchedToggle({ tvId, season, episode, label }: { tvId: number; season: number; episode: number; label: string }) {
  const { t } = useI18n();
  const { isEpisodeWatched, toggleEpisode, ready } = useUserLists();
  const on = ready && isEpisodeWatched(tvId, season, episode);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${on ? t('title.watched') : t('title.markWatched')}: ${label}`}
      onClick={() => toggleEpisode(tvId, season, episode)}
      className={`grid size-10 shrink-0 place-items-center rounded-full border transition ${on ? 'border-green-500 bg-green-500/15 text-green-400' : 'border-line text-muted hover:text-white'}`}
    >
      <Check className="size-4" aria-hidden />
    </button>
  );
}
