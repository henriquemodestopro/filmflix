'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { getBrowserSupabase } from '@/lib/supabase/browser';
import { track } from '@/lib/analytics';
import type { MediaType } from '@/types/catalog';
import {
  EMPTY_STATE,
  STORAGE_KEY,
  episodeKey,
  hasItem,
  keyOf,
  mergeItems,
  parseStored,
  pushHistory,
  toggleItem,
  toggleString,
  type ListItem,
  type UserListsState,
} from '@/features/user-lists/store';

type ItemInput = Omit<ListItem, 'addedAt'>;

interface Value {
  state: UserListsState;
  ready: boolean;
  user: User | null;
  isFavorite: (type: MediaType, id: number) => boolean;
  inWatchlist: (type: MediaType, id: number) => boolean;
  isWatched: (type: MediaType, id: number) => boolean;
  isEpisodeWatched: (tvId: number, s: number, e: number) => boolean;
  toggleFavorite: (item: ItemInput) => void;
  toggleWatchlist: (item: ItemInput) => void;
  toggleWatched: (type: MediaType, id: number) => void;
  toggleEpisode: (tvId: number, s: number, e: number) => void;
  setPreferences: (p: Partial<Pick<UserListsState, 'favoriteGenres' | 'favoriteProviders' | 'keepSearchHistory'>>) => void;
  addSearch: (q: string) => void;
  clearHistory: () => void;
}

const Ctx = createContext<Value | null>(null);

type Row = { media_type: MediaType; tmdb_id: number; title: string; poster_path: string | null; year: number | null; created_at: string };
const rowToItem = (r: Row): ListItem => ({ id: r.tmdb_id, type: r.media_type, title: r.title, posterPath: r.poster_path, year: r.year, addedAt: r.created_at });

export function UserListsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<UserListsState>(EMPTY_STATE);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const supabase = useMemo(() => getBrowserSupabase(), []);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Carrega do dispositivo
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura única do localStorage após hidratação
    setState(parseStored(window.localStorage.getItem(STORAGE_KEY)));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* quota */
    }
  }, [state, ready]);

  // Sessão Supabase e sincronização inicial (local ∪ remoto)
  useEffect(() => {
    if (!supabase || !ready) return;
    let cancelled = false;
    const load = async (u: User | null) => {
      setUser(u);
      if (!u) return;
      const [fav, wl, wt, we, pref] = await Promise.all([
        supabase.from('favorites').select('media_type,tmdb_id,title,poster_path,year,created_at').limit(500),
        supabase.from('watchlist').select('media_type,tmdb_id,title,poster_path,year,created_at').limit(500),
        supabase.from('watched_titles').select('media_type,tmdb_id').limit(5000),
        supabase.from('watched_episodes').select('tmdb_id,season_number,episode_number').limit(5000),
        supabase.from('user_preferences').select('favorite_genres,favorite_providers,keep_search_history').maybeSingle(),
      ]);
      if (cancelled) return;
      const local = stateRef.current;
      const remoteFav = ((fav.data ?? []) as Row[]).map(rowToItem);
      const remoteWl = ((wl.data ?? []) as Row[]).map(rowToItem);
      const next: UserListsState = {
        ...local,
        favorites: mergeItems(local.favorites, remoteFav),
        watchlist: mergeItems(local.watchlist, remoteWl),
        watched: [...new Set([...local.watched, ...((wt.data ?? []) as { media_type: string; tmdb_id: number }[]).map((r) => `${r.media_type}:${r.tmdb_id}`)])],
        watchedEpisodes: [
          ...new Set([
            ...local.watchedEpisodes,
            ...((we.data ?? []) as { tmdb_id: number; season_number: number; episode_number: number }[]).map((r) => episodeKey(r.tmdb_id, r.season_number, r.episode_number)),
          ]),
        ],
        favoriteGenres: pref.data?.favorite_genres ?? local.favoriteGenres,
        favoriteProviders: pref.data?.favorite_providers ?? local.favoriteProviders,
        keepSearchHistory: pref.data?.keep_search_history ?? local.keepSearchHistory,
      };
      setState(next);
      // Envia itens locais que ainda não existem no servidor
      const upsert = (table: string, items: ListItem[]) =>
        items.length
          ? supabase.from(table).upsert(
              items.map((i) => ({ user_id: u.id, media_type: i.type, tmdb_id: i.id, title: i.title, poster_path: i.posterPath, year: i.year })),
              { onConflict: 'user_id,media_type,tmdb_id', ignoreDuplicates: true },
            )
          : null;
      await Promise.all([
        upsert('favorites', local.favorites.filter((i) => !hasItem(remoteFav, i.type, i.id))),
        upsert('watchlist', local.watchlist.filter((i) => !hasItem(remoteWl, i.type, i.id))),
      ]);
    };
    supabase.auth.getUser().then(({ data }) => load(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      void load(session?.user ?? null);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [supabase, ready]);

  const remoteToggle = useCallback(
    async (table: 'favorites' | 'watchlist', item: ItemInput, adding: boolean) => {
      if (!supabase || !user) return;
      if (adding) {
        await supabase.from(table).upsert(
          { user_id: user.id, media_type: item.type, tmdb_id: item.id, title: item.title, poster_path: item.posterPath, year: item.year },
          { onConflict: 'user_id,media_type,tmdb_id', ignoreDuplicates: true },
        );
      } else {
        await supabase.from(table).delete().eq('user_id', user.id).eq('media_type', item.type).eq('tmdb_id', item.id);
      }
    },
    [supabase, user],
  );

  const value = useMemo<Value>(() => {
    const toggleList = (list: 'favorites' | 'watchlist', item: ItemInput) => {
      const adding = !hasItem(stateRef.current[list], item.type, item.id);
      setState((s) => ({ ...s, [list]: toggleItem(s[list], item) }));
      if (adding) track(list === 'favorites' ? 'add_to_favorites' : 'add_to_watchlist', { item_id: keyOf(item.type, item.id), content_type: item.type });
      void remoteToggle(list, item, adding);
    };
    return {
      state,
      ready,
      user,
      isFavorite: (t, id) => hasItem(state.favorites, t, id),
      inWatchlist: (t, id) => hasItem(state.watchlist, t, id),
      isWatched: (t, id) => state.watched.includes(keyOf(t, id)),
      isEpisodeWatched: (tv, s, e) => state.watchedEpisodes.includes(episodeKey(tv, s, e)),
      toggleFavorite: (i) => toggleList('favorites', i),
      toggleWatchlist: (i) => toggleList('watchlist', i),
      toggleWatched: (type, id) => {
        const k = keyOf(type, id);
        const adding = !stateRef.current.watched.includes(k);
        setState((s) => ({ ...s, watched: toggleString(s.watched, k) }));
        if (supabase && user) {
          if (adding) void supabase.from('watched_titles').upsert({ user_id: user.id, media_type: type, tmdb_id: id }, { onConflict: 'user_id,media_type,tmdb_id', ignoreDuplicates: true });
          else void supabase.from('watched_titles').delete().eq('user_id', user.id).eq('media_type', type).eq('tmdb_id', id);
        }
      },
      toggleEpisode: (tv, s, e) => {
        const k = episodeKey(tv, s, e);
        const adding = !stateRef.current.watchedEpisodes.includes(k);
        setState((st) => ({ ...st, watchedEpisodes: toggleString(st.watchedEpisodes, k) }));
        if (supabase && user) {
          if (adding) void supabase.from('watched_episodes').upsert({ user_id: user.id, tmdb_id: tv, season_number: s, episode_number: e }, { onConflict: 'user_id,tmdb_id,season_number,episode_number', ignoreDuplicates: true });
          else void supabase.from('watched_episodes').delete().eq('user_id', user.id).eq('tmdb_id', tv).eq('season_number', s).eq('episode_number', e);
        }
      },
      setPreferences: (p) => {
        setState((s) => ({ ...s, ...p, searchHistory: p.keepSearchHistory === false ? [] : s.searchHistory }));
        if (supabase && user) {
          const cur = { ...stateRef.current, ...p };
          void supabase.from('user_preferences').upsert({
            user_id: user.id,
            favorite_genres: cur.favoriteGenres,
            favorite_providers: cur.favoriteProviders,
            keep_search_history: cur.keepSearchHistory,
          });
        }
      },
      addSearch: (q) => setState((s) => (s.keepSearchHistory ? { ...s, searchHistory: pushHistory(s.searchHistory, q) } : s)),
      clearHistory: () => setState((s) => ({ ...s, searchHistory: [] })),
    };
  }, [state, ready, user, supabase, remoteToggle]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUserLists(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useUserLists outside provider');
  return v;
}
