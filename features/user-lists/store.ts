/**
 * Estado de listas do usuário (favoritos, watchlist, assistidos, preferências).
 * Funciona sem login (localStorage) e sincroniza com Supabase quando há sessão.
 * Lógica pura separada da UI para testes.
 */
import type { MediaType } from '@/types/catalog';

export interface ListItem {
  id: number;
  type: MediaType;
  title: string;
  posterPath: string | null;
  year: number | null;
  addedAt: string;
}

export interface UserListsState {
  favorites: ListItem[];
  watchlist: ListItem[];
  watched: string[]; // "movie:123"
  watchedEpisodes: string[]; // "tv:1396:1:3"
  favoriteGenres: number[];
  favoriteProviders: number[];
  keepSearchHistory: boolean;
  searchHistory: string[];
}

export const EMPTY_STATE: UserListsState = {
  favorites: [],
  watchlist: [],
  watched: [],
  watchedEpisodes: [],
  favoriteGenres: [],
  favoriteProviders: [],
  keepSearchHistory: true,
  searchHistory: [],
};

export const STORAGE_KEY = 'ff_lists_v1';
const MAX_ITEMS = 500;

export const keyOf = (type: MediaType, id: number) => `${type}:${id}`;
export const episodeKey = (tvId: number, s: number, e: number) => `tv:${tvId}:${s}:${e}`;

export function hasItem(list: ListItem[], type: MediaType, id: number): boolean {
  return list.some((i) => i.type === type && i.id === id);
}

export function toggleItem(list: ListItem[], item: Omit<ListItem, 'addedAt'>, now = new Date()): ListItem[] {
  if (hasItem(list, item.type, item.id)) return list.filter((i) => !(i.type === item.type && i.id === item.id));
  return [{ ...item, addedAt: now.toISOString() }, ...list].slice(0, MAX_ITEMS);
}

export function toggleString(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [value, ...list].slice(0, 5000);
}

export function pushHistory(history: string[], query: string, max = 10): string[] {
  const q = query.trim();
  if (q.length < 2) return history;
  return [q, ...history.filter((h) => h.toLowerCase() !== q.toLowerCase())].slice(0, max);
}

/** Valida/repara dados lidos do localStorage (podem estar corrompidos ou de versão antiga). */
export function parseStored(raw: string | null): UserListsState {
  if (!raw) return EMPTY_STATE;
  try {
    const v = JSON.parse(raw) as Partial<UserListsState>;
    const items = (x: unknown): ListItem[] =>
      Array.isArray(x)
        ? x
            .filter(
              (i): i is ListItem =>
                !!i && typeof i === 'object' && typeof (i as ListItem).id === 'number' &&
                ((i as ListItem).type === 'movie' || (i as ListItem).type === 'tv') && typeof (i as ListItem).title === 'string',
            )
            .slice(0, MAX_ITEMS)
        : [];
    const strs = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);
    const nums = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is number => typeof s === 'number') : []);
    return {
      favorites: items(v.favorites),
      watchlist: items(v.watchlist),
      watched: strs(v.watched),
      watchedEpisodes: strs(v.watchedEpisodes),
      favoriteGenres: nums(v.favoriteGenres),
      favoriteProviders: nums(v.favoriteProviders),
      keepSearchHistory: typeof v.keepSearchHistory === 'boolean' ? v.keepSearchHistory : true,
      searchHistory: strs(v.searchHistory).slice(0, 10),
    };
  } catch {
    return EMPTY_STATE;
  }
}

/** União de listas local + remota (sem duplicar, mais recente primeiro). */
export function mergeItems(a: ListItem[], b: ListItem[]): ListItem[] {
  const map = new Map<string, ListItem>();
  for (const i of [...a, ...b]) {
    const k = keyOf(i.type, i.id);
    const prev = map.get(k);
    if (!prev || prev.addedAt < i.addedAt) map.set(k, i);
  }
  return [...map.values()].sort((x, y) => (x.addedAt < y.addedAt ? 1 : -1));
}
