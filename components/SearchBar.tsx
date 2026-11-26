'use client';
import { Clock, Loader2, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { useUserLists } from '@/components/providers/UserListsProvider';
import { tmdbImage } from '@/lib/images';
import { sectionPath, titlePath, withQuery } from '@/lib/paths';
import { track } from '@/lib/analytics';
import type { TitleSummary } from '@/types/catalog';

interface Props {
  size?: 'md' | 'lg';
  autoFocus?: boolean;
  onNavigate?: () => void;
  defaultValue?: string;
}

/** Busca com debounce (250 ms), autocomplete acessível (combobox ARIA) e histórico local opcional. */
export function SearchBar({ size = 'md', autoFocus, onNavigate, defaultValue = '' }: Props) {
  const { t, region } = useI18n();
  const { state, addSearch, clearHistory } = useUserLists();
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<TitleSummary[]>([]);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const abortRef = useRef<AbortController | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      abortRef.current?.abort();
      return;
    }
    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setLoading(true);
      try {
        const res = await fetch(withQuery('/api/search', { q: term, region }), { signal: ctrl.signal });
        if (res.ok) {
          const data = (await res.json()) as { results: TitleSummary[] };
          setResults(data.results.slice(0, 8));
          setActive(-1);
        } else setResults([]);
      } catch {
        /* abortado */
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [q, region]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    onNavigate?.();
    router.push(href);
  };

  const submit = (term = q) => {
    const v = term.trim();
    if (v.length < 2) return;
    addSearch(v);
    track('search', { search_term: v.slice(0, 60) });
    go(withQuery(sectionPath(region, 'search'), { q: v }));
  };

  const showResults = q.trim().length >= 2;
  const history = state.keepSearchHistory ? state.searchHistory : [];
  const visibleResults = showResults ? results : [];

  return (
    <div ref={boxRef} className="relative w-full">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (active >= 0 && visibleResults[active]) {
            const r = visibleResults[active];
            go(titlePath(region, r.mediaType, r.title, r.id));
          } else submit();
        }}
      >
        <label className="sr-only" htmlFor={`${listId}-input`}>{t('search.label')}</label>
        <div className="relative">
          <Search className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted ${size === 'lg' ? 'size-5' : 'size-4'}`} aria-hidden />
          <input
            id={`${listId}-input`}
            type="search"
            role="combobox"
            aria-expanded={open && (visibleResults.length > 0 || (!showResults && history.length > 0))}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-opt-${active}` : undefined}
            autoComplete="off"
            autoFocus={autoFocus}
            enterKeyHint="search"
            value={q}
            placeholder={t('search.placeholder')}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setOpen(true);
                setActive((a) => Math.min(a + 1, visibleResults.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, -1));
              } else if (e.key === 'Escape') setOpen(false);
            }}
            className={`input pl-10 pr-10 ${size === 'lg' ? 'h-14 rounded-xl text-base md:text-lg' : ''}`}
          />
          {loading ? (
            <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted" aria-label={t('common.loading')} />
          ) : q ? (
            <button type="button" onClick={() => { setQ(''); setResults([]); }} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded text-muted hover:text-white" aria-label={t('common.close')}>
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
      </form>

      {open && (visibleResults.length > 0 || (!showResults && history.length > 0)) && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-line bg-bg-2 shadow-2xl">
          {showResults ? (
            <ul id={listId} role="listbox" aria-label={t('search.label')}>
              {visibleResults.map((r, i) => {
                const img = tmdbImage(r.posterPath, 'w92');
                return (
                  <li key={`${r.mediaType}-${r.id}`} id={`${listId}-opt-${i}`} role="option" aria-selected={i === active}>
                    <Link
                      href={titlePath(region, r.mediaType, r.title, r.id)}
                      onClick={() => { setOpen(false); onNavigate?.(); addSearch(q); }}
                      className={`flex items-center gap-3 px-3 py-2 ${i === active ? 'bg-card' : 'hover:bg-card'}`}
                    >
                      <span className="relative h-14 w-10 shrink-0 overflow-hidden rounded bg-card">
                        {/* eslint-disable-next-line @next/next/no-img-element -- miniatura pequena do autocomplete */}
                        {img && <img src={img} alt="" width={40} height={56} loading="lazy" className="h-full w-full object-cover" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{r.title}</span>
                        <span className="block truncate text-xs text-muted">
                          {r.mediaType === 'movie' ? t('common.movie') : t('common.tv')}
                          {r.year ? ` · ${r.year}` : ''}
                          {r.originalTitle && r.originalTitle !== r.title ? ` · ${r.originalTitle}` : ''}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
              <li className="border-t border-line">
                <button type="button" onClick={() => submit()} className="w-full px-3 py-2.5 text-left text-sm font-semibold text-accent-hover hover:bg-card">
                  {t('search.seeAllResults')}
                </button>
              </li>
            </ul>
          ) : (
            <div id={listId}>
              <div className="flex items-center justify-between px-3 pt-2 text-xs text-muted">
                <span>{t('search.recent')}</span>
                <button type="button" className="underline hover:text-white" onClick={clearHistory}>{t('search.clearHistory')}</button>
              </div>
              <ul>
                {history.map((h) => (
                  <li key={h}>
                    <button type="button" onClick={() => { setQ(h); submit(h); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-card">
                      <Clock className="size-3.5 text-muted" aria-hidden /> {h}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
