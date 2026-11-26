'use client';
import { SlidersHorizontal, X } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useState, useTransition } from 'react';
import { useI18n } from '@/components/providers/I18nProvider';
import { serializeFilters } from '@/features/catalog/filters';
import { MONETIZATIONS, SORTS, type DiscoverFilters, type Genre, type MediaType, type WatchProvider } from '@/types/catalog';

const COUNTRIES = ['BR', 'US', 'GB', 'FR', 'DE', 'IT', 'ES', 'MX', 'AR', 'JP', 'KR', 'IN', 'CA', 'AU', 'PT'];
const LANGS = ['pt', 'en', 'es', 'fr', 'de', 'it', 'ja', 'ko', 'hi', 'zh'];
const CERTS: Record<string, string[]> = {
  BR: ['L', '10', '12', '14', '16', '18'],
  US: ['G', 'PG', 'PG-13', 'R', 'NC-17'],
};

interface Props {
  type: MediaType;
  filters: DiscoverFilters;
  genres: Genre[];
  providers: WatchProvider[];
  apiRegion: string;
  /** Oculta filtros que a página já fixa (ex.: página de gênero) */
  lock?: { genre?: number; provider?: number; monetization?: boolean };
  preserveQuery?: Record<string, string>;
}

/** Filtros combináveis sincronizados com a URL (paginação volta para 1 a cada mudança). */
export function FilterSidebar({ type, filters, genres, providers, apiRegion, lock, preserveQuery }: Props) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [f, setF] = useState(filters);
  const [open, setOpen] = useState(false);
  const id = useId();
  const nameOf = (code: string, kind: 'region' | 'language') => {
    try {
      return new Intl.DisplayNames([locale], { type: kind }).of(code) ?? code;
    } catch {
      return code;
    }
  };

  // eslint-disable-next-line react-hooks/set-state-in-effect -- reflete navegação (voltar/avançar)
  useEffect(() => setF(filters), [filters]);

  const push = (next: DiscoverFilters) => {
    setF(next);
    const q = serializeFilters({ ...next, page: 1, genres: next.genres.filter((g) => g !== lock?.genre), providers: next.providers.filter((p) => p !== lock?.provider) });
    const qs = new URLSearchParams({ ...preserveQuery, ...q }).toString();
    start(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  const toggleNum = (list: number[], v: number) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const certs = CERTS[apiRegion] ?? [];
  const thisYear = new Date().getFullYear();

  const body = (
    <div className={`space-y-6 ${pending ? 'opacity-60' : ''}`} aria-busy={pending}>
      <div>
        <label htmlFor={`${id}-sort`} className="mb-2 block text-sm font-semibold">{t('filters.sort')}</label>
        <select id={`${id}-sort`} className="input" value={f.sort} onChange={(e) => push({ ...f, sort: e.target.value as DiscoverFilters['sort'] })}>
          {SORTS.map((s) => <option key={s} value={s}>{t(`filters.sorts.${s}`)}</option>)}
        </select>
        {f.sort === 'trending' && <p className="mt-2 text-xs text-muted">{t('filters.trendingNote')}</p>}
      </div>

      {!lock?.monetization && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('filters.monetization')}</legend>
          <div className="flex flex-wrap gap-2">
            {MONETIZATIONS.map((m) => (
              <button key={m} type="button" className="chip" aria-pressed={f.monetization.includes(m)}
                onClick={() => push({ ...f, monetization: f.monetization.includes(m) ? f.monetization.filter((x) => x !== m) : [...f.monetization, m] })}>
                {t(`filters.monetizations.${m}`)}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {!lock?.provider && providers.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('filters.providers')}</legend>
          <div className="flex max-h-52 flex-wrap gap-2 overflow-y-auto pr-1">
            {providers.slice(0, 40).map((p) => (
              <button key={p.id} type="button" className="chip" aria-pressed={f.providers.includes(p.id)} onClick={() => push({ ...f, providers: toggleNum(f.providers, p.id) })}>
                {p.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {!lock?.genre && genres.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t('filters.genres')}</legend>
          <div className="flex flex-wrap gap-2">
            {genres.map((g) => (
              <button key={g.id} type="button" className="chip" aria-pressed={f.genres.includes(g.id)} onClick={() => push({ ...f, genres: toggleNum(f.genres, g.id) })}>
                {g.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t('filters.years')}</legend>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-muted">{t('filters.from')}
            <input type="number" inputMode="numeric" min={1900} max={thisYear + 2} className="input mt-1" defaultValue={f.yearFrom ?? ''} key={`yf-${f.yearFrom}`}
              onBlur={(e) => { const v = Number(e.target.value) || null; if (v !== f.yearFrom) push({ ...f, yearFrom: v }); }} />
          </label>
          <label className="text-xs text-muted">{t('filters.to')}
            <input type="number" inputMode="numeric" min={1900} max={thisYear + 2} className="input mt-1" defaultValue={f.yearTo ?? ''} key={`yt-${f.yearTo}`}
              onBlur={(e) => { const v = Number(e.target.value) || null; if (v !== f.yearTo) push({ ...f, yearTo: v }); }} />
          </label>
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${id}-rating`} className="mb-2 block text-sm font-semibold">{t('filters.minRating')}: {f.minRating ?? t('filters.any')}</label>
        <input id={`${id}-rating`} type="range" min={0} max={9} step={1} defaultValue={f.minRating ?? 0} key={`r-${f.minRating}`}
          className="w-full accent-[var(--color-accent)]"
          onPointerUp={(e) => { const v = Number((e.target as HTMLInputElement).value); push({ ...f, minRating: v > 0 ? v : null }); }}
          onKeyUp={(e) => { const v = Number((e.target as HTMLInputElement).value); push({ ...f, minRating: v > 0 ? v : null }); }} />
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t('filters.runtime')}</legend>
        <div className="flex flex-wrap gap-2">
          {([[null, 90], [90, 120], [120, 150], [150, null]] as [number | null, number | null][]).map(([a, b]) => {
            const on = f.runtimeMin === a && f.runtimeMax === b;
            return (
              <button key={`${a}-${b}`} type="button" className="chip" aria-pressed={on}
                onClick={() => push({ ...f, runtimeMin: on ? null : a, runtimeMax: on ? null : b })}>
                {a == null ? `< ${b}` : b == null ? `> ${a}` : `${a}–${b}`}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-4">
        <div>
          <label htmlFor={`${id}-country`} className="mb-2 block text-sm font-semibold">{t('filters.country')}</label>
          <select id={`${id}-country`} className="input" value={f.country ?? ''} onChange={(e) => push({ ...f, country: e.target.value || null })}>
            <option value="">{t('filters.any')}</option>
            {COUNTRIES.map((c) => <option key={c} value={c}>{nameOf(c, 'region')}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-lang`} className="mb-2 block text-sm font-semibold">{t('filters.language')}</label>
          <select id={`${id}-lang`} className="input" value={f.language ?? ''} onChange={(e) => push({ ...f, language: e.target.value || null })}>
            <option value="">{t('filters.any')}</option>
            {LANGS.map((l) => <option key={l} value={l}>{nameOf(l, 'language')}</option>)}
          </select>
        </div>
        {type === 'movie' && certs.length > 0 && (
          <div>
            <label htmlFor={`${id}-cert`} className="mb-2 block text-sm font-semibold">{t('filters.certification')}</label>
            <select id={`${id}-cert`} className="input" value={f.certification ?? ''} onChange={(e) => push({ ...f, certification: e.target.value || null })}>
              <option value="">{t('filters.any')}</option>
              {certs.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        )}
      </div>

      <button type="button" className="btn btn-ghost w-full" onClick={() => push({ ...f, genres: [], providers: [], yearFrom: null, yearTo: null, minRating: null, runtimeMin: null, runtimeMax: null, country: null, language: null, certification: null, monetization: [], sort: 'popularity', page: 1 })}>
        {t('filters.clear')}
      </button>
    </div>
  );

  return (
    <>
      <button type="button" className="btn btn-ghost lg:hidden" onClick={() => setOpen(true)} aria-expanded={open} aria-controls={`${id}-drawer`}>
        <SlidersHorizontal className="size-4" aria-hidden /> {t('filters.open')}
      </button>
      <aside className="hidden lg:block" aria-label={t('filters.title')}>
        <h2 className="mb-4 text-lg font-bold">{t('filters.title')}</h2>
        {body}
      </aside>
      {open && (
        <div id={`${id}-drawer`} role="dialog" aria-modal="true" aria-label={t('filters.title')} className="fixed inset-0 z-50 overflow-y-auto bg-bg p-4 lg:hidden">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">{t('filters.title')}</h2>
            <button type="button" className="grid size-10 place-items-center rounded hover:bg-card" onClick={() => setOpen(false)} aria-label={t('common.close')}>
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {body}
          <button type="button" className="btn btn-primary mt-6 w-full" onClick={() => setOpen(false)}>{t('filters.apply')}</button>
        </div>
      )}
    </>
  );
}
