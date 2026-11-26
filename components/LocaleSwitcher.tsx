'use client';
import { Globe } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { enabledRegions, REGIONS, isRegionKey, type RegionKey } from '@/config/regions';
import { sectionFromSlug, sectionSlug } from '@/config/routes';
import { useI18n } from '@/components/providers/I18nProvider';
import { LOCALE_COOKIE, REGION_COOKIE, UI_LOCALES } from '@/lib/i18n';

const LANG_NAMES: Record<string, string> = { 'pt-BR': 'Português (Brasil)', 'en-US': 'English (US)' };

function setCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
}

/** Converte o caminho atual para a região de destino, traduzindo o slug da seção. */
export function pathForRegion(pathname: string, to: RegionKey): string {
  const [, from, sec, ...rest] = pathname.split('/');
  if (!from || !isRegionKey(from)) return `/${to}`;
  if (!sec) return `/${to}`;
  const section = sectionFromSlug(from, sec);
  if (!section) return `/${to}`;
  return '/' + [to, sectionSlug(to, section), ...rest].filter(Boolean).join('/');
}

export function CountrySelector({ value, onChange }: { value: RegionKey; onChange: (r: RegionKey) => void }) {
  const { t, locale } = useI18n();
  const id = useId();
  const nameKey = locale === 'pt-BR' ? 'pt-BR' : 'en-US';
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">{t('locale.country')}</label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value as RegionKey)}>
        {enabledRegions().map((r) => (
          <option key={r.key} value={r.key}>{r.flag} {r.name[nameKey]}</option>
        ))}
      </select>
    </div>
  );
}

export function LanguageSelector({ value, onChange }: { value: string; onChange: (l: string) => void }) {
  const { t } = useI18n();
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">{t('locale.language')}</label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {UI_LOCALES.map((l) => (
          <option key={l} value={l}>{LANG_NAMES[l] ?? l}</option>
        ))}
      </select>
    </div>
  );
}

export function LocaleSwitcher() {
  const { t, region, locale } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [r, setR] = useState<RegionKey>(region);
  const [l, setL] = useState<string>(locale);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const apply = () => {
    setCookie(REGION_COOKIE, r);
    setCookie(LOCALE_COOKIE, l);
    const target = r !== region ? pathForRegion(pathname, r) : pathname;
    // Recarga completa: o idioma da interface é resolvido no servidor a partir do cookie.
    window.location.assign(target);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex h-10 items-center gap-1.5 rounded-lg px-2 text-sm text-zinc-300 hover:bg-white/10 hover:text-white"
        aria-label={`${t('locale.choose')}: ${REGIONS[region].name[locale === 'pt-BR' ? 'pt-BR' : 'en-US']}, ${LANG_NAMES[locale] ?? locale}`}
      >
        <Globe className="size-4" aria-hidden />
        <span className="font-semibold uppercase">{region}</span>
      </button>
      {open && (
        <div id={panelId} className="absolute right-0 top-full z-50 mt-2 w-72 space-y-3 rounded-xl border border-line bg-bg-2 p-4 shadow-2xl">
          <p className="text-sm font-semibold">{t('locale.choose')}</p>
          <CountrySelector value={r} onChange={setR} />
          <LanguageSelector value={l} onChange={setL} />
          <button type="button" className="btn btn-primary w-full" onClick={apply}>{t('locale.apply')}</button>
        </div>
      )}
    </div>
  );
}
